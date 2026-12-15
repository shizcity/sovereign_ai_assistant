import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { getFreeRoundTableUsage, refundFreeRoundTable, reserveFreeRoundTable } from "./roundtable-limits";
import { users } from "../drizzle/schema";

describe("authenticated Free Round Table monthly limits", () => {
  let userId: number;
  const openId = `test-roundtable-limit-${Date.now()}`;

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database connection failed");
    const [created] = await db.insert(users).values({
      openId,
      name: "Round Table Limit Test",
      email: `${openId}@example.com`,
      loginMethod: "test",
      subscriptionTier: "free",
      subscriptionStatus: "active",
      roundTablesUsedThisMonth: 0,
      roundTablesUsageResetAt: new Date(),
    }).$returningId();
    userId = created.id;
  });

  afterAll(async () => {
    const db = await getDb();
    if (db && userId) await db.delete(users).where(eq(users.id, userId));
  });

  it("allows two reservations and rejects the third", async () => {
    const initial = await getFreeRoundTableUsage(userId);
    expect(initial.used).toBe(0);
    expect(initial.remaining).toBe(2);

    const first = await reserveFreeRoundTable(userId);
    const second = await reserveFreeRoundTable(userId);
    const third = await reserveFreeRoundTable(userId);

    expect(first?.used).toBe(1);
    expect(first?.remaining).toBe(1);
    expect(second?.used).toBe(2);
    expect(second?.remaining).toBe(0);
    expect(third).toBeNull();
  });

  it("resets an old counter at the first reservation of a new month", async () => {
    const db = await getDb();
    if (!db) throw new Error("Database connection failed");
    await db.update(users).set({
      roundTablesUsedThisMonth: 2,
      roundTablesUsageResetAt: new Date(2000, 0, 1),
    }).where(eq(users.id, userId));

    const beforeReservation = await getFreeRoundTableUsage(userId);
    expect(beforeReservation.used).toBe(0);
    expect(beforeReservation.remaining).toBe(2);

    const reservation = await reserveFreeRoundTable(userId);
    expect(reservation?.used).toBe(1);
    expect(reservation?.remaining).toBe(1);
  });

  it("allows at most two concurrent reservations", async () => {
    const db = await getDb();
    if (!db) throw new Error("Database connection failed");
    await db.update(users).set({
      roundTablesUsedThisMonth: 0,
      roundTablesUsageResetAt: new Date(),
    }).where(eq(users.id, userId));

    const reservations = await Promise.all([
      reserveFreeRoundTable(userId),
      reserveFreeRoundTable(userId),
      reserveFreeRoundTable(userId),
    ]);
    expect(reservations.filter(Boolean)).toHaveLength(2);
    expect(reservations.filter((value) => value === null)).toHaveLength(1);

    const final = await getFreeRoundTableUsage(userId);
    expect(final.used).toBe(2);
    expect(final.remaining).toBe(0);
  });

  it("refunds one current-month reservation and never decrements below zero", async () => {
    const db = await getDb();
    if (!db) throw new Error("Database connection failed");
    await db.update(users).set({
      roundTablesUsedThisMonth: 1,
      roundTablesUsageResetAt: new Date(),
    }).where(eq(users.id, userId));

    expect(await refundFreeRoundTable(userId)).toBe(true);
    expect((await getFreeRoundTableUsage(userId)).used).toBe(0);
    expect(await refundFreeRoundTable(userId)).toBe(false);
    expect((await getFreeRoundTableUsage(userId)).used).toBe(0);
  });
});
