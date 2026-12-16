import { and, desc, eq } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { decisionShares, decisions, users } from "../drizzle/schema";
import { getDb } from "./db";
import { DecisionNotFoundError, getOwnedDecision } from "./decisions";

export class DecisionShareValidationError extends Error {
  name = "DecisionShareValidationError";
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function createInviteToken() {
  return randomBytes(24).toString("base64url");
}

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db;
}

export async function listOwnedDecisionShares(ownerUserId: number, uuid: string) {
  const db = await requireDb();
  const decision = await getOwnedDecision(ownerUserId, uuid);
  return db.select({
    id: decisionShares.id,
    viewerEmail: decisionShares.viewerEmail,
    viewerUserId: decisionShares.viewerUserId,
    status: decisionShares.status,
    inviteToken: decisionShares.inviteToken,
    createdAt: decisionShares.createdAt,
    acceptedAt: decisionShares.acceptedAt,
    revokedAt: decisionShares.revokedAt,
  }).from(decisionShares)
    .where(eq(decisionShares.decisionId, decision.id))
    .orderBy(desc(decisionShares.createdAt));
}

export async function createDecisionShare(ownerUserId: number, uuid: string, viewerEmail: string) {
  const db = await requireDb();
  const decision = await getOwnedDecision(ownerUserId, uuid);
  const normalizedEmail = normalizeEmail(viewerEmail);
  if (!normalizedEmail.includes("@") || normalizedEmail.length > 320) {
    throw new DecisionShareValidationError("Enter a valid Viewer email address.");
  }

  const owner = await db.select({ email: users.email }).from(users).where(eq(users.id, ownerUserId)).limit(1);
  if (owner[0]?.email && normalizeEmail(owner[0].email) === normalizedEmail) {
    throw new DecisionShareValidationError("You already own this Decision.");
  }

  const existing = await db.select().from(decisionShares)
    .where(and(eq(decisionShares.decisionId, decision.id), eq(decisionShares.viewerEmail, normalizedEmail)))
    .limit(1);
  if (existing[0]) {
    if (existing[0].status === "active") throw new DecisionShareValidationError("This Viewer already has access.");
    await db.update(decisionShares).set({
      status: "pending",
      inviteToken: createInviteToken(),
      revokedAt: null,
      acceptedAt: null,
    }).where(eq(decisionShares.id, existing[0].id));
    const rows = await db.select().from(decisionShares).where(eq(decisionShares.id, existing[0].id)).limit(1);
    return rows[0];
  }

  const inviteToken = createInviteToken();
  const [result] = await db.insert(decisionShares).values({
    decisionId: decision.id,
    ownerUserId,
    viewerEmail: normalizedEmail,
    inviteToken,
    status: "pending",
  });
  const id = Number((result as { insertId: number }).insertId);
  const rows = await db.select().from(decisionShares).where(eq(decisionShares.id, id)).limit(1);
  return rows[0];
}

export async function acceptDecisionShare(viewerUserId: number, inviteToken: string) {
  const db = await requireDb();
  const viewer = await db.select({ email: users.email }).from(users).where(eq(users.id, viewerUserId)).limit(1);
  const email = viewer[0]?.email ? normalizeEmail(viewer[0].email) : null;
  if (!email) throw new DecisionShareValidationError("A verified account email is required to accept this invitation.");

  const rows = await db.select().from(decisionShares).where(eq(decisionShares.inviteToken, inviteToken)).limit(1);
  const share = rows[0];
  if (!share || share.status === "revoked") throw new DecisionNotFoundError();
  if (share.viewerEmail !== email) throw new DecisionNotFoundError();

  await db.update(decisionShares).set({
    viewerUserId,
    status: "active",
    acceptedAt: new Date(),
    inviteToken: null,
  }).where(eq(decisionShares.id, share.id));
  return { decisionUuid: (await db.select({ uuid: decisions.uuid }).from(decisions).where(eq(decisions.id, share.decisionId)).limit(1))[0]?.uuid };
}

export async function revokeDecisionShare(ownerUserId: number, uuid: string, shareId: number) {
  const db = await requireDb();
  const decision = await getOwnedDecision(ownerUserId, uuid);
  const result = await db.update(decisionShares).set({ status: "revoked", revokedAt: new Date(), inviteToken: null })
    .where(and(eq(decisionShares.id, shareId), eq(decisionShares.decisionId, decision.id), eq(decisionShares.ownerUserId, ownerUserId)));
  if (Number((result as { affectedRows?: number }).affectedRows ?? 0) !== 1) throw new DecisionNotFoundError();
  return { success: true };
}

export async function listSharedDecisions(viewerUserId: number) {
  const db = await requireDb();
  return db.select({
    decision: decisions,
    share: decisionShares,
  }).from(decisionShares)
    .innerJoin(decisions, eq(decisions.id, decisionShares.decisionId))
    .where(and(eq(decisionShares.viewerUserId, viewerUserId), eq(decisionShares.status, "active")))
    .orderBy(desc(decisions.updatedAt));
}

export async function getAccessibleDecision(viewerUserId: number, uuid: string) {
  const db = await requireDb();
  const owned = await db.select().from(decisions).where(and(eq(decisions.uuid, uuid), eq(decisions.userId, viewerUserId))).limit(1);
  if (owned[0]) return { decision: owned[0], access: "owner" as const };
  const shared = await db.select({ decision: decisions }).from(decisionShares)
    .innerJoin(decisions, eq(decisions.id, decisionShares.decisionId))
    .where(and(eq(decisions.uuid, uuid), eq(decisionShares.viewerUserId, viewerUserId), eq(decisionShares.status, "active")))
    .limit(1);
  if (!shared[0]) throw new DecisionNotFoundError();
  return { decision: shared[0].decision, access: "viewer" as const };
}

export async function getAccessibleDecisionChild(viewerUserId: number, uuid: string) {
  return getAccessibleDecision(viewerUserId, uuid);
}
