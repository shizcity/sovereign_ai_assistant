import { and, eq, gte, sql } from "drizzle-orm";
import { getDb } from "./db";
import { ENV } from "./_core/env";
import { messages, roundTableSessions, roundTableUsage } from "../drizzle/schema";

export type UsageSource = "provider" | "estimated";

export type RoundTableCallUsage = {
  sessionId?: number;
  trialId?: string;
  userId?: number;
  isAnonymous: boolean;
  callType: string;
  sentinelId?: number | null;
  round?: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  latencyMs: number;
  model: string;
  tokenSource: UsageSource;
};

function asNonNegativeInt(value: number | undefined): number {
  return Number.isFinite(value) && (value ?? 0) >= 0 ? Math.round(value ?? 0) : 0;
}

/** Store counts and metadata only; prompts, questions, and model output never enter this table. */
export async function recordRoundTableCallUsage(record: RoundTableCallUsage): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(roundTableUsage).values({
    sessionId: record.sessionId ?? null,
    trialId: record.trialId ?? null,
    userId: record.userId ?? null,
    isAnonymous: record.isAnonymous,
    callType: record.callType,
    sentinelId: record.sentinelId ?? null,
    round: asNonNegativeInt(record.round),
    promptTokens: asNonNegativeInt(record.promptTokens),
    completionTokens: asNonNegativeInt(record.completionTokens),
    totalTokens: asNonNegativeInt(record.totalTokens),
    latencyMs: asNonNegativeInt(record.latencyMs),
    model: record.model || "gemini-2.5-flash",
    tokenSource: record.tokenSource,
  });
}

export async function finalizeRoundTableUsage(sessionId: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const rows = await db.select({
    promptTokens: roundTableUsage.promptTokens,
    completionTokens: roundTableUsage.completionTokens,
    totalTokens: roundTableUsage.totalTokens,
    tokenSource: roundTableUsage.tokenSource,
  }).from(roundTableUsage).where(eq(roundTableUsage.sessionId, sessionId));

  const totalInputTokens = rows.reduce((sum, row) => sum + (row.promptTokens ?? 0), 0);
  const totalOutputTokens = rows.reduce((sum, row) => sum + (row.completionTokens ?? 0), 0);
  const totalTokens = rows.reduce((sum, row) => sum + (row.totalTokens ?? 0), 0);
  const tokenSource: UsageSource = rows.some((row) => row.tokenSource === "estimated") ? "estimated" : "provider";

  await db.update(roundTableSessions).set({
    totalInputTokens,
    totalOutputTokens,
    totalTokens,
    callCount: rows.length,
    tokenSource,
  }).where(eq(roundTableSessions.id, sessionId));
}

function sinceDays(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function getWindowReport(since: Date) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const [chat] = await db.select({
    inputTokens: sql<number>`COALESCE(SUM(${messages.promptTokens}), 0)`,
    outputTokens: sql<number>`COALESCE(SUM(${messages.completionTokens}), 0)`,
    totalTokens: sql<number>`COALESCE(SUM(${messages.totalTokens}), 0)`,
  }).from(messages).where(and(eq(messages.role, "assistant"), gte(messages.createdAt, since)));

  const [roundTables] = await db.select({
    count: sql<number>`COUNT(*)`,
    inputTokens: sql<number>`COALESCE(SUM(${roundTableSessions.totalInputTokens}), 0)`,
    outputTokens: sql<number>`COALESCE(SUM(${roundTableSessions.totalOutputTokens}), 0)`,
    totalTokens: sql<number>`COALESCE(SUM(${roundTableSessions.totalTokens}), 0)`,
  }).from(roundTableSessions).where(and(
    eq(roundTableSessions.status, "completed"),
    gte(roundTableSessions.createdAt, since),
  ));

  const [anonymous] = await db.select({
    count: sql<number>`COUNT(DISTINCT ${roundTableUsage.trialId})`,
    inputTokens: sql<number>`COALESCE(SUM(${roundTableUsage.promptTokens}), 0)`,
    outputTokens: sql<number>`COALESCE(SUM(${roundTableUsage.completionTokens}), 0)`,
    totalTokens: sql<number>`COALESCE(SUM(${roundTableUsage.totalTokens}), 0)`,
  }).from(roundTableUsage).where(and(
    eq(roundTableUsage.isAnonymous, true),
    gte(roundTableUsage.createdAt, since),
  ));

  const chatInputTokens = Number(chat?.inputTokens ?? 0);
  const chatOutputTokens = Number(chat?.outputTokens ?? 0);
  const chatTotalTokens = Number(chat?.totalTokens ?? 0);
  const roundTableCount = Number(roundTables?.count ?? 0);
  const roundTableInputTokens = Number(roundTables?.inputTokens ?? 0);
  const roundTableOutputTokens = Number(roundTables?.outputTokens ?? 0);
  const roundTableTotalTokens = Number(roundTables?.totalTokens ?? 0);
  const anonymousCount = Number(anonymous?.count ?? 0);
  const anonymousInputTokens = Number(anonymous?.inputTokens ?? 0);
  const anonymousOutputTokens = Number(anonymous?.outputTokens ?? 0);
  const anonymousTotalTokens = Number(anonymous?.totalTokens ?? 0);
  const estimatedCostUsd =
    ((chatInputTokens + roundTableInputTokens + anonymousInputTokens) / 1_000_000) * ENV.roundTableInputCostPer1M +
    ((chatOutputTokens + roundTableOutputTokens + anonymousOutputTokens) / 1_000_000) * ENV.roundTableOutputCostPer1M;

  return {
    chat: {
      inputTokens: chatInputTokens,
      outputTokens: chatOutputTokens,
      totalTokens: chatTotalTokens,
    },
    roundTables: {
      count: roundTableCount,
      inputTokens: roundTableInputTokens,
      outputTokens: roundTableOutputTokens,
      totalTokens: roundTableTotalTokens,
      averageTokens: roundTableCount > 0 ? Math.round(roundTableTotalTokens / roundTableCount) : 0,
    },
    anonymousTrials: {
      count: anonymousCount,
      inputTokens: anonymousInputTokens,
      outputTokens: anonymousOutputTokens,
      totalTokens: anonymousTotalTokens,
    },
    totalTokens: chatTotalTokens + roundTableTotalTokens + anonymousTotalTokens,
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(8)),
    costRate: {
      inputUsdPer1M: ENV.roundTableInputCostPer1M,
      outputUsdPer1M: ENV.roundTableOutputCostPer1M,
    },
  };
}

export async function getAdminUsageReport() {
  return {
    generatedAt: new Date().toISOString(),
    last7Days: await getWindowReport(sinceDays(7)),
    last30Days: await getWindowReport(sinceDays(30)),
  };
}
