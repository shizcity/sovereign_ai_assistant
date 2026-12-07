import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { parse } from "cookie";
import { sql } from "drizzle-orm";
import type { Request, Response } from "express";
import { anonymousTrialUsage } from "../drizzle/schema";
import { getDb } from "./db";
import { ENV } from "./_core/env";
import { trackServerEvent } from "./analytics";
import { reportTrialRejection } from "./monitoring";

export const ANONYMOUS_TRIAL_LIMIT = Math.max(1, Number.parseInt(process.env.ANONYMOUS_TRIAL_LIMIT || "1", 10) || 1);
export const ANONYMOUS_TRIAL_WINDOW_MS = 24 * 60 * 60 * 1000;
const TRIAL_COOKIE_NAME = "glow_trial_used";
let usageTableReady = false;

function signingSecret(): string {
  return process.env.TRIAL_COOKIE_SECRET || ENV.cookieSecret || "glow-development-trial-secret";
}

function getClientIp(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  const firstForwarded = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(",")[0];
  return (firstForwarded || req.ip || "unknown").trim();
}

export function hashClientIp(req: Request): string {
  return createHash("sha256").update(`${signingSecret()}:${getClientIp(req)}`).digest("hex");
}

function sign(value: string): string {
  return createHmac("sha256", signingSecret()).update(value).digest("base64url");
}

function hasValidTrialCookie(req: Request): boolean {
  const raw = parse(req.headers.cookie || "")[TRIAL_COOKIE_NAME];
  if (!raw) return false;
  const separator = raw.lastIndexOf(".");
  if (separator <= 0) return false;
  const payload = raw.slice(0, separator);
  const signature = raw.slice(separator + 1);
  const expected = sign(payload);
  if (signature.length !== expected.length) return false;
  try {
    if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return false;
  } catch {
    return false;
  }
  const usedAt = Number(payload);
  return Number.isFinite(usedAt) && Date.now() - usedAt < ANONYMOUS_TRIAL_WINDOW_MS;
}

function setTrialCookie(res: Response): void {
  const payload = String(Date.now());
  const value = encodeURIComponent(`${payload}.${sign(payload)}`);
  const secure = ENV.isProduction ? "; Secure" : "";
  res.setHeader("Set-Cookie", `${TRIAL_COOKIE_NAME}=${value}; Max-Age=${Math.floor(ANONYMOUS_TRIAL_WINDOW_MS / 1000)}; Path=/; HttpOnly; SameSite=Lax${secure}`);
}

async function reserveIpTrial(ipHash: string): Promise<boolean> {
  const db = await getDb();
  if (!db) return false; // Fail closed: never spend model credits without a durable limiter.

  if (!usageTableReady) {
    await db.execute(sql`CREATE TABLE IF NOT EXISTS ${anonymousTrialUsage} (
      id INT AUTO_INCREMENT PRIMARY KEY,
      ipHash VARCHAR(64) NOT NULL UNIQUE,
      windowStartedAt TIMESTAMP NOT NULL,
      usageCount INT NOT NULL DEFAULT 0,
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`);
    usageTableReady = true;
  }

  await db.execute(sql`
    INSERT INTO ${anonymousTrialUsage} (ipHash, windowStartedAt, usageCount, createdAt, updatedAt)
    VALUES (${ipHash}, NOW(), 1, NOW(), NOW())
    ON DUPLICATE KEY UPDATE
      usageCount = IF(windowStartedAt <= DATE_SUB(NOW(), INTERVAL 24 HOUR), 1, usageCount + 1),
      windowStartedAt = IF(windowStartedAt <= DATE_SUB(NOW(), INTERVAL 24 HOUR), NOW(), windowStartedAt),
      updatedAt = NOW()
  `);

  const rows = await db.select({ usageCount: anonymousTrialUsage.usageCount })
    .from(anonymousTrialUsage)
    .where(sql`${anonymousTrialUsage.ipHash} = ${ipHash}`)
    .limit(1);
  return (rows[0]?.usageCount ?? ANONYMOUS_TRIAL_LIMIT + 1) <= ANONYMOUS_TRIAL_LIMIT;
}

export async function reserveAnonymousTrial(req: Request, res: Response): Promise<{ allowed: boolean; ipHash: string; reason?: string }> {
  const ipHash = hashClientIp(req);
  if (hasValidTrialCookie(req)) {
    const reason = "signed_cookie";
    console.warn("[AnonymousTrial] Rejected", { reason, ipHash });
    reportTrialRejection(reason);
    await trackServerEvent("trial_limit_hit", ipHash, { reason });
    return { allowed: false, ipHash, reason };
  }

  try {
    const allowed = await reserveIpTrial(ipHash);
    if (!allowed) {
      const reason = "ip_window";
      console.warn("[AnonymousTrial] Rejected", { reason, ipHash });
      reportTrialRejection(reason);
      await trackServerEvent("trial_limit_hit", ipHash, { reason });
      return { allowed: false, ipHash, reason };
    }
  } catch (error) {
    const reason = "limiter_unavailable";
    console.error("[AnonymousTrial] Limiter unavailable; failing closed", error instanceof Error ? error.message : "unknown error");
    reportTrialRejection(reason);
    await trackServerEvent("trial_limit_hit", ipHash, { reason });
    return { allowed: false, ipHash, reason };
  }

  setTrialCookie(res);
  await trackServerEvent("trial_round_table_started", ipHash);
  return { allowed: true, ipHash };
}
