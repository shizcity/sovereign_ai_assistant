import type { Request } from "express";

export const ANALYTICS_EVENTS = [
  "landing_viewed",
  "cta_clicked",
  "signup_started",
  "signup_completed",
  "first_message_sent",
  "trial_round_table_started",
  "trial_round_table_completed",
  "trial_limit_hit",
  "free_round_table_limit_hit",
  "upgrade_clicked",
  "checkout_completed",
  "session_started",
  "nudge_shown",
  "nudge_clicked",
  "decision_brief_viewed",
] as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];
type AnalyticsProperties = Record<string, string | number | boolean | null | undefined>;

const EVENT_SET = new Set<string>(ANALYTICS_EVENTS);
const SENSITIVE_KEY = /email|message|content|prompt|question|token|password|answer|text|cost/i;

function sanitizeProperties(properties: unknown): Record<string, string | number | boolean | null> {
  if (!properties || typeof properties !== "object" || Array.isArray(properties)) return {};
  const safe: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(properties as Record<string, unknown>)) {
    if (!/^[a-z][a-z0-9_]{0,48}$/.test(key) || (key !== "utm_content" && SENSITIVE_KEY.test(key))) continue;
    if (typeof value === "string" && value.length <= 120 && (key === "utm_content" || !SENSITIVE_KEY.test(key))) safe[key] = value;
    else if (typeof value === "number" && Number.isFinite(value)) safe[key] = value;
    else if (typeof value === "boolean" || value === null) safe[key] = value;
  }
  return safe;
}

function getPostHogConfig() {
  const apiKey = (process.env.POSTHOG_PROJECT_KEY || process.env.VITE_POSTHOG_KEY)?.trim();
  if (!apiKey) return null;
  const host = (process.env.POSTHOG_HOST || "https://us.i.posthog.com").replace(/\/$/, "");
  return { apiKey, host };
}

function requestDistinctId(req: Request): string {
  const forwarded = req.body?.distinctId;
  if (typeof forwarded === "string" && /^[a-zA-Z0-9_-]{12,80}$/.test(forwarded)) return forwarded;
  return `server_${(req.ip || "unknown").replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48)}`;
}

export async function trackServerEvent(
  event: AnalyticsEvent,
  distinctId: string | number,
  properties: AnalyticsProperties = {},
): Promise<void> {
  const config = getPostHogConfig();
  if (!config) return;

  const safeProperties = sanitizeProperties(properties);
  try {
    const response = await fetch(`${config.host}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: config.apiKey,
        event,
        distinct_id: `user_${String(distinctId).replace(/[^a-zA-Z0-9_-]/g, "_")}`,
        properties: { ...safeProperties, $process_person_profile: false },
      }),
    });
    if (!response.ok) console.warn(`[Analytics] PostHog capture returned ${response.status}`);
  } catch (error) {
    console.warn("[Analytics] PostHog capture failed", error instanceof Error ? error.message : "unknown error");
  }
}

export async function trackBrowserEvent(
  req: Request,
  event: unknown,
  properties: unknown,
): Promise<boolean> {
  if (typeof event !== "string" || !EVENT_SET.has(event)) return false;
  await trackServerEvent(event as AnalyticsEvent, requestDistinctId(req), sanitizeProperties(properties));
  return true;
}
