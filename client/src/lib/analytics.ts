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

const ANONYMOUS_ID_KEY = "glow_analytics_anonymous_id";

function getAnonymousId(): string {
  try {
    const existing = window.localStorage.getItem(ANONYMOUS_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{12,80}$/.test(existing)) return existing;
    const generated = `anon_${crypto.randomUUID().replace(/-/g, "")}`;
    window.localStorage.setItem(ANONYMOUS_ID_KEY, generated);
    return generated;
  } catch {
    return `anon_session_${Math.random().toString(36).slice(2)}`;
  }
}

function sanitizeProperties(properties: AnalyticsProperties): AnalyticsProperties {
  const safe: AnalyticsProperties = {};
  for (const [key, value] of Object.entries(properties)) {
    if (!/^[a-z][a-z0-9_]{0,48}$/.test(key)) continue;
    if (typeof value === "string") {
      if (value.length <= 120 && (key === "utm_content" || !/email|message|content|prompt|question|token|password/i.test(key))) safe[key] = value;
    } else if (typeof value === "number" || typeof value === "boolean" || value === null) {
      safe[key] = value;
    }
  }
  return safe;
}

export function trackEvent(event: AnalyticsEvent, properties: AnalyticsProperties = {}): void {
  if (typeof window === "undefined") return;
  const body = {
    event,
    distinctId: getAnonymousId(),
    properties: sanitizeProperties(properties),
  };

  void fetch("/api/analytics/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
    credentials: "same-origin",
  }).catch(() => {
    // Analytics must never interrupt the product experience.
  });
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
