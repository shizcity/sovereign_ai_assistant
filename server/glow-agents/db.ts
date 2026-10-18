import { and, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import {
  glowAgentArtifacts,
  glowAgentSources,
  glowAgentRuns,
  glowAgentRunSteps,
  glowAgents,
  type InsertGlowAgent,
  type InsertGlowAgentArtifact,
  type InsertGlowAgentSource,
  type InsertGlowAgentRun,
  type InsertGlowAgentRunStep,
} from "../../drizzle/schema";
import { getDb } from "../db";

export const parseJson = <T>(value: string | null | undefined, fallback: T): T => {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

export async function createGlowAgent(data: Omit<InsertGlowAgent, "uuid"> & { uuid?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const uuid = data.uuid ?? crypto.randomUUID();
  const result = await db.insert(glowAgents).values({ ...data, uuid });
  return { id: Number(result[0].insertId), uuid };
}

export async function listGlowAgents(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(glowAgents)
    .where(and(eq(glowAgents.userId, userId), eq(glowAgents.isArchived, false)))
    .orderBy(desc(glowAgents.updatedAt));
}

export async function getGlowAgentByUuid(userId: number, uuid: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(glowAgents)
    .where(and(eq(glowAgents.userId, userId), eq(glowAgents.uuid, uuid)))
    .limit(1);
  return rows[0] ?? null;
}

export async function archiveGlowAgent(userId: number, uuid: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.update(glowAgents).set({ isArchived: true })
    .where(and(eq(glowAgents.userId, userId), eq(glowAgents.uuid, uuid)));
  return Number(result[0].affectedRows ?? 0) > 0;
}

export async function createGlowAgentRun(data: Omit<InsertGlowAgentRun, "uuid"> & { uuid?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const uuid = data.uuid ?? crypto.randomUUID();
  const result = await db.insert(glowAgentRuns).values({ ...data, uuid });
  return { id: Number(result[0].insertId), uuid };
}

export async function getGlowAgentRunByUuid(userId: number, uuid: string) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(glowAgentRuns)
    .where(and(eq(glowAgentRuns.userId, userId), eq(glowAgentRuns.uuid, uuid)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getGlowAgentRunForWorker(runId: number) {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(glowAgentRuns).where(eq(glowAgentRuns.id, runId)).limit(1);
  return rows[0] ?? null;
}

export async function listGlowAgentRuns(userId: number, limit = 30) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(glowAgentRuns)
    .where(eq(glowAgentRuns.userId, userId))
    .orderBy(desc(glowAgentRuns.createdAt))
    .limit(limit);
}

export async function getGlowAgentRunDetail(userId: number, uuid: string) {
  const db = await getDb();
  if (!db) return null;
  const run = await getGlowAgentRunByUuid(userId, uuid);
  if (!run) return null;
  const [steps, artifacts, sources] = await Promise.all([
    db.select().from(glowAgentRunSteps).where(eq(glowAgentRunSteps.runId, run.id))
      .orderBy(glowAgentRunSteps.stepNumber, glowAgentRunSteps.createdAt),
    db.select().from(glowAgentArtifacts).where(eq(glowAgentArtifacts.runId, run.id))
      .orderBy(desc(glowAgentArtifacts.createdAt)),
    db.select().from(glowAgentSources).where(eq(glowAgentSources.runId, run.id))
      .orderBy(glowAgentSources.position, glowAgentSources.createdAt),
  ]);
  return { run, steps, artifacts, sources };
}

export async function updateGlowAgentRun(runId: number, data: Partial<InsertGlowAgentRun>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(glowAgentRuns).set(data).where(eq(glowAgentRuns.id, runId));
}

export async function cancelGlowAgentRun(userId: number, uuid: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const run = await getGlowAgentRunByUuid(userId, uuid);
  if (!run) return null;
  if (!["queued", "planning", "running"].includes(run.status)) return run;
  await db.update(glowAgentRuns).set({
    status: "cancelled",
    currentStep: "Cancelled by you",
    completedAt: new Date(),
  }).where(eq(glowAgentRuns.id, run.id));
  return { ...run, status: "cancelled" as const };
}

export async function deleteGlowAgentRun(userId: number, uuid: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const run = await getGlowAgentRunByUuid(userId, uuid);
  if (!run) return false;
  await db.update(glowAgentRuns).set({ parentRunId: null }).where(eq(glowAgentRuns.parentRunId, run.id));
  await db.delete(glowAgentSources).where(eq(glowAgentSources.runId, run.id));
  await db.delete(glowAgentArtifacts).where(eq(glowAgentArtifacts.runId, run.id));
  await db.delete(glowAgentRunSteps).where(eq(glowAgentRunSteps.runId, run.id));
  await db.delete(glowAgentRuns).where(and(eq(glowAgentRuns.id, run.id), eq(glowAgentRuns.userId, userId)));
  return true;
}

export async function createGlowAgentRunStep(data: Omit<InsertGlowAgentRunStep, "uuid"> & { uuid?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const uuid = data.uuid ?? crypto.randomUUID();
  const result = await db.insert(glowAgentRunSteps).values({ ...data, uuid });
  return { id: Number(result[0].insertId), uuid };
}

export async function updateGlowAgentRunStep(stepId: number, data: Partial<InsertGlowAgentRunStep>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(glowAgentRunSteps).set(data).where(eq(glowAgentRunSteps.id, stepId));
}

export async function createGlowAgentArtifact(data: Omit<InsertGlowAgentArtifact, "uuid"> & { uuid?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const uuid = data.uuid ?? crypto.randomUUID();
  const result = await db.insert(glowAgentArtifacts).values({ ...data, uuid });
  return { id: Number(result[0].insertId), uuid };
}

export async function createGlowAgentSources(sources: Array<Omit<InsertGlowAgentSource, "uuid"> & { uuid?: string }>) {
  if (sources.length === 0) return [];
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const values = sources.map((source) => ({ ...source, uuid: source.uuid ?? crypto.randomUUID() }));
  await db.insert(glowAgentSources).values(values);
  return values.map(({ uuid, citationKey, url }) => ({ uuid, citationKey, url }));
}

export async function countGlowAgentRunsForMonth(userId: number, start: Date, end: Date) {
  const db = await getDb();
  if (!db) return 0;
  const rows = await db.select({ count: sql<number>`count(*)` }).from(glowAgentRuns)
    .where(and(
      eq(glowAgentRuns.userId, userId),
      gte(glowAgentRuns.createdAt, start),
      lt(glowAgentRuns.createdAt, end),
    ));
  return Number(rows[0]?.count ?? 0);
}

export async function getSentinelsForGlowAgentRun(sentinelIds: number[]) {
  const db = await getDb();
  if (!db || sentinelIds.length === 0) return [];
  const { sentinels } = await import("../../drizzle/schema");
  return db.select().from(sentinels).where(and(inArray(sentinels.id, sentinelIds), eq(sentinels.isActive, 1)));
}
