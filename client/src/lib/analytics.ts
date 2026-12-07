import posthog from "posthog-js";

export const ANALYTICS_EVENTS = [
  "landing_viewed",
  "cta_clicked",
  "signup_started",
  "signup_completed",
  "first_message_sent",
  "trial_round_table_started",
  "trial_round_table_completed",
  "trial_limit_hit",
  "upgrade_clicked",
  "checkout_completed",
  "session_started",
] as const;

export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number];
export type AnalyticsProperties = Record<string, string | number | boolean | null | undefined>;

let initialized = false;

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

export function initializeAnalytics(): void {
  const key = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
  if (initialized || !key) return;
  posthog.init(key, {
    api_host: (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || "https://us.i.posthog.com",
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    disable_session_recording: true,
    persistence: "localStorage",
    person_profiles: "identified_only",
  });
  initialized = true;
}

export function trackEvent(event: AnalyticsEvent, properties: AnalyticsProperties = {}): void {
  if (typeof window === "undefined" || !initialized) return;
  posthog.capture(event, sanitizeProperties(properties));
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
