import { and, eq, gte, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "./db";
import { users } from "../drizzle/schema";
import { FREE_ROUND_TABLE_LIMIT } from "@shared/roundTableLimits";

export type FreeRoundTableUsage = {
  used: number;
  remaining: number;
  limit: number;
  resetAt: Date;
};

function calendarMonthStart(date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function nextCalendarMonthStart(date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 1);
}

/**
 * Read the current month's Free Round Table allowance without trusting browser state.
 * An old counter is treated as zero; the first reservation performs the durable reset.
 */
export async function getFreeRoundTableUsage(userId: number): Promise<FreeRoundTableUsage> {
  const db = await getDb();
  if (!db) throw new Error("Database connection failed");

  const [user] = await db
    .select({
      used: users.roundTablesUsedThisMonth,
      resetAt: users.roundTablesUsageResetAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!user) throw new Error("User not found");

  const monthStart = calendarMonthStart();
  const storedResetAt = user.resetAt ? new Date(user.resetAt) : null;
  const isCurrentMonth = storedResetAt !== null && storedResetAt >= monthStart;
  const used = isCurrentMonth ? Math.max(0, user.used ?? 0) : 0;

  return {
    used,
    remaining: Math.max(0, FREE_ROUND_TABLE_LIMIT - used),
    limit: FREE_ROUND_TABLE_LIMIT,
    resetAt: nextCalendarMonthStart(),
  };
}

/**
 * Reserve one Free Round Table before any model call is started.
 * The conditional update makes two concurrent requests consume at most the two
 * monthly slots, and resets an old counter atomically at the first request of a new month.
 */
export async function reserveFreeRoundTable(userId: number): Promise<FreeRoundTableUsage | null> {
  const db = await getDb();
  if (!db) throw new Error("Database connection failed");

  const monthStart = calendarMonthStart();
  const updateResult = await db
    .update(users)
    .set({
      roundTablesUsedThisMonth: sql`CASE
        WHEN ${users.roundTablesUsageResetAt} IS NULL
          OR ${users.roundTablesUsageResetAt} < ${monthStart}
        THEN 1
        ELSE ${users.roundTablesUsedThisMonth} + 1
      END`,
      roundTablesUsageResetAt: monthStart,
    })
    .where(
      and(
        eq(users.id, userId),
        or(
          isNull(users.roundTablesUsageResetAt),
          lt(users.roundTablesUsageResetAt, monthStart),
          and(
            gte(users.roundTablesUsageResetAt, monthStart),
            lt(users.roundTablesUsedThisMonth, FREE_ROUND_TABLE_LIMIT),
          ),
        ),
      ),
    );

  if (!updateResult[0] || Number(updateResult[0].affectedRows ?? 0) !== 1) {
    return null;
  }

  return getFreeRoundTableUsage(userId);
}

/**
 * Return a reservation that will not be used because the Round Table or its
 * linked Decision Brief failed. The month guard prevents a late failure from
 * decrementing a reservation made in an earlier allowance window.
 */
export async function refundFreeRoundTable(userId: number): Promise<boolean> {
  const db = await getDb();
  if (!db) throw new Error("Database connection failed");

  const monthStart = calendarMonthStart();
  const updateResult = await db
    .update(users)
    .set({
      roundTablesUsedThisMonth: sql`GREATEST(0, ${users.roundTablesUsedThisMonth} - 1)`,
    })
    .where(
      and(
        eq(users.id, userId),
        gte(users.roundTablesUsageResetAt, monthStart),
        sql`${users.roundTablesUsedThisMonth} > 0`,
      ),
    );

  return Boolean(updateResult[0] && Number(updateResult[0].affectedRows ?? 0) === 1);
}
