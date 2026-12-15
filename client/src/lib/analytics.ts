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
export type AnalyticsProperties = Record<string, string | number | boolean | null | undefined>;
type PostHogClient = { capture: (event: string, properties?: Record<string, string | number | boolean | null>) => void };
type QueuedEvent = { event: AnalyticsEvent; properties: Record<string, string | number | boolean | null> };

let posthog: PostHogClient | null = null;
let loadStarted = false;
const queuedEvents: QueuedEvent[] = [];

function sanitizeProperties(properties: AnalyticsProperties): Record<string, string | number | boolean | null> {
  const safe: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (!/^[a-z][a-z0-9_]{0,48}$/.test(key)) continue;
    if (typeof value === "string") {
      if (value.length <= 120 && (key === "utm_content" || !/email|message|content|prompt|question|token|password|answer|text/i.test(key))) safe[key] = value;
    } else if (typeof value === "number" || typeof value === "boolean" || value === null) {
      safe[key] = value;
    }
  }
  return safe;
}

function runWhenInteractive(callback: () => void): void {
  if (typeof window === "undefined") return;
  const start = () => {
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(callback, { timeout: 2000 });
    else window.setTimeout(callback, 0);
  };
  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}

export function initializeAnalytics(): void {
  const key = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
  if (typeof window === "undefined" || loadStarted || !key) return;
  loadStarted = true;
  runWhenInteractive(() => {
    void import("posthog-js/dist/module.slim.js")
      .then(({ default: client }) => {
        client.init(key, {
          api_host: (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || "https://us.i.posthog.com",
          autocapture: false,
          capture_pageview: false,
          capture_pageleave: false,
          disable_session_recording: true,
          disable_surveys: true,
          disable_web_experiments: true,
          persistence: "localStorage",
          person_profiles: "identified_only",
        });
        posthog = client;
        while (queuedEvents.length) {
          const queued = queuedEvents.shift();
          if (queued) posthog.capture(queued.event, queued.properties);
        }
      })
      .catch(() => {
        // Analytics is optional; an ad blocker or unavailable SDK must not affect Glow.
        queuedEvents.length = 0;
      });
  });
}

export function trackEvent(event: AnalyticsEvent, properties: AnalyticsProperties = {}): void {
  if (typeof window === "undefined") return;
  const sanitized = sanitizeProperties(properties);
  if (posthog) posthog.capture(event, sanitized);
  else queuedEvents.push({ event, properties: sanitized });
}

export function getMarketingContext(): AnalyticsProperties {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  let referrer: string | null = null;
  try { referrer = document.referrer ? new URL(document.referrer).origin : null; } catch { /* Ignore malformed browser referrers. */ }
  const properties: AnalyticsProperties = { referrer };
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"]) {
    const value = params.get(key);
    if (value) properties[key] = value;
  }
  return properties;
}

export function trackSignupStarted(source: string): void {
  trackEvent("signup_started", { source });
}

export function trackCtaClicked(button: "header" | "hero" | "pricing" | "feature_card"): void {
  trackEvent("cta_clicked", { button });
}

export type UpgradePlacement =
  | "pricing"
  | "subscription_card"
  | "round_table_limit"
  | "custom_sentinel_limit"
  | "studio_publish"
  | "sentinel_gallery";

/**
 * `creator` remains the analytics value for compatibility with historical
 * dashboards; only the user-facing label changes to Studio.
 */
export function trackUpgradeClicked(plan: "pro" | "creator", placement: UpgradePlacement = "subscription_card"): void {
  trackEvent("upgrade_clicked", { plan, placement });
}
