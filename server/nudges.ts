import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { userNudgeEvents, userNudgeReasons, users, roundTableSessions, customSentinels } from "../drizzle/schema";
import { getDb } from "./db";
import { ENV } from "./_core/env";
import { trackServerEvent } from "./analytics";

export const NUDGE_REASON_KEYS = ["return_to_round_table", "sentinel_slot", "publish", "annual_switch"] as const;
export type NudgeReasonKey = (typeof NUDGE_REASON_KEYS)[number];
export type NudgeActionType = "round_table_complete" | "sentinel_saved" | "publish_complete" | "billing_saved";

export const NUDGE_COPY: Record<NudgeReasonKey, string> = {
  return_to_round_table: "Your last Round Table was four days ago. Bring a decision back to the council.",
  sentinel_slot: "A second custom Sentinel is $5 a month.",
  publish: "Give this Sentinel a public page and a share link.",
  annual_switch: "Switch to annual and get two months free.",
};

const ROLLING_DAYS = 7;
const REASON_SUPPRESSION_DAYS = 30;
const MAX_MONTHLY_NUDGES = 3;
const ACTION_WINDOW_MINUTES = 30;

export type NudgeCard = { reasonKey: NudgeReasonKey; copy: string };

function recentCutoff(minutes: number): Date {
  return new Date(Date.now() - minutes * 60 * 1000);
}

async function actionIsEligible(
  tx: any,
  user: any,
  actionType: NudgeActionType,
  actionId?: number,
): Promise<boolean> {
  const cutoff = recentCutoff(ACTION_WINDOW_MINUTES);
  if (actionType === "round_table_complete") {
    if (!actionId) return false;
    const rows = await tx.select({ id: roundTableSessions.id })
      .from(roundTableSessions)
      .where(and(eq(roundTableSessions.id, actionId), eq(roundTableSessions.userId, user.id), eq(roundTableSessions.status, "completed"), gt(roundTableSessions.completedAt, cutoff)))
      .limit(1);
    return rows.length > 0;
  }
  if (actionType === "sentinel_saved") {
    if (!actionId) return false;
    const rows = await tx.select({ id: customSentinels.id })
      .from(customSentinels)
      .where(and(eq(customSentinels.id, actionId), eq(customSentinels.userId, user.id), gt(customSentinels.updatedAt, cutoff)))
      .limit(1);
    return rows.length > 0;
  }
  if (actionType === "publish_complete") {
    if (!actionId) return false;
    const result = await tx.execute(sql`
      SELECT l.id
      FROM sentinel_store_listings l
      INNER JOIN custom_sentinels s ON s.id = l.customSentinelId AND s.userId = ${user.id}
      WHERE l.id = ${actionId}
        AND l.creatorId = ${user.id}
        AND l.status IN ('pending', 'published')
        AND l.updatedAt > ${cutoff}
      LIMIT 1
    `);
    return Array.isArray(result) ? result.length > 0 : Boolean((result as any)?.[0]?.length);
  }
  // Billing settings are represented by the server-owned users.updatedAt write.
  return user.updatedAt instanceof Date && user.updatedAt > cutoff;
}

async function reasonEligible(tx: any, userId: number, reasonKey: NudgeReasonKey): Promise<boolean> {
  const rows = await tx.select().from(userNudgeReasons)
    .where(and(eq(userNudgeReasons.userId, userId), eq(userNudgeReasons.reasonKey, reasonKey)))
    .limit(1);
  const reason = rows[0];
  if (!reason) return true;
  if (reason.dismissedAt) return false;
  return !reason.shownAt || reason.shownAt < new Date(Date.now() - REASON_SUPPRESSION_DAYS * 24 * 60 * 60 * 1000);
}

async function monthlyShownCount(tx: any, userId: number): Promise<number> {
  const result = await tx.execute(sql`
    SELECT COUNT(*) AS count
    FROM user_nudge_events
    WHERE userId = ${userId}
      AND eventType = 'shown'
      AND createdAt >= DATE_FORMAT(CURRENT_DATE, '%Y-%m-01')
  `);
  const row = Array.isArray(result) ? (result as any)[0]?.[0] : (result as any)?.[0]?.[0];
  return Number(row?.count ?? 0);
}

async function eligibleReasons(tx: any, user: any, actionType: NudgeActionType, actionId?: number): Promise<NudgeReasonKey[]> {
  if (!await actionIsEligible(tx, user, actionType, actionId)) return [];
  const tier = String(user.subscriptionTier ?? "free").toLowerCase();
  const reasons: NudgeReasonKey[] = [];

  if (actionType === "round_table_complete") reasons.push("return_to_round_table");
  if (actionType === "sentinel_saved" && (tier === "pro" || tier === "creator")) reasons.push("sentinel_slot");
  if (actionType === "publish_complete" && tier === "creator") reasons.push("publish");
  const subscriptionAgeDays = user.subscriptionStartedAt
    ? (Date.now() - new Date(user.subscriptionStartedAt).getTime()) / (24 * 60 * 60 * 1000)
    : 0;
  if (tier !== "free" && user.subscriptionInterval === "month" && subscriptionAgeDays > 45) reasons.push("annual_switch");

  const available: NudgeReasonKey[] = [];
  for (const reason of reasons) if (await reasonEligible(tx, user.id, reason)) available.push(reason);
  return available;
}

/**
 * Claims and records an impression before returning a card. The client never
 * chooses eligibility, and the same request cannot claim two reasons.
 */
export async function claimNudge(userId: number, actionType: NudgeActionType, actionId?: number): Promise<NudgeCard | null> {
  if (ENV.nudgesDisabled) return null;
  const db = await getDb();
  if (!db) return null;
  const now = new Date();
  const rollingCutoff = new Date(now.getTime() - ROLLING_DAYS * 24 * 60 * 60 * 1000);

  return db.transaction(async (tx: any) => {
    const userRows = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
    const user = userRows[0];
    if (!user || !user.lastSignedIn || user.lastSignedIn < new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)) return null;

    if (await monthlyShownCount(tx, userId) >= MAX_MONTHLY_NUDGES) return null;
    const reasons = await eligibleReasons(tx, user, actionType, actionId);
    if (!reasons.length) return null;

    // Claim only after all other rules pass. The conditional update is the
    // server-side race guard that enforces one impression per rolling week.
    const claim = await tx.update(users).set({ lastNudgeShownAt: now }).where(and(
      eq(users.id, userId),
      or(isNull(users.lastNudgeShownAt), lt(users.lastNudgeShownAt, rollingCutoff)),
    ));
    const affectedRows = Number((claim as any)?.affectedRows ?? (claim as any)?.[0]?.affectedRows ?? 0);
    if (affectedRows !== 1) return null;

    const reasonKey = reasons[0];
    const existing = await tx.select().from(userNudgeReasons)
      .where(and(eq(userNudgeReasons.userId, userId), eq(userNudgeReasons.reasonKey, reasonKey))).limit(1);
    if (existing.length) {
      await tx.update(userNudgeReasons).set({ shownAt: now, updatedAt: now })
        .where(and(eq(userNudgeReasons.userId, userId), eq(userNudgeReasons.reasonKey, reasonKey)));
    } else {
      await tx.insert(userNudgeReasons).values({ userId, reasonKey, shownAt: now });
    }
    await tx.insert(userNudgeEvents).values({ userId, reasonKey, eventType: "shown", actionType, createdAt: now });
    void trackServerEvent("nudge_shown", userId, { reason_key: reasonKey });
    return { reasonKey, copy: NUDGE_COPY[reasonKey] };
  });
}

export async function dismissNudge(userId: number, reasonKey: NudgeReasonKey): Promise<void> {
  const db = await getDb();
  if (!db) return;
  const now = new Date();
  const existing = await db.select().from(userNudgeReasons).where(and(eq(userNudgeReasons.userId, userId), eq(userNudgeReasons.reasonKey, reasonKey))).limit(1);
  if (existing.length) await db.update(userNudgeReasons).set({ dismissedAt: now, updatedAt: now }).where(and(eq(userNudgeReasons.userId, userId), eq(userNudgeReasons.reasonKey, reasonKey)));
  else await db.insert(userNudgeReasons).values({ userId, reasonKey, dismissedAt: now });
  await db.insert(userNudgeEvents).values({ userId, reasonKey, eventType: "dismissed", createdAt: now });
}

export async function recordNudgeClick(userId: number, reasonKey: NudgeReasonKey): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.insert(userNudgeEvents).values({ userId, reasonKey, eventType: "clicked" });
  void trackServerEvent("nudge_clicked", userId, { reason_key: reasonKey });
}
