import * as Sentry from "@sentry/node";

let initialized = false;

export function initializeServerMonitoring(): void {
  const dsn = process.env.SENTRY_DSN?.trim() || process.env.VITE_SENTRY_DSN?.trim();
  if (!dsn || initialized) return;
  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV || "development",
    tracesSampleRate: 0,
    beforeSend(event) {
      delete event.user;
      if (event.request) {
        delete event.request.data;
        delete event.request.cookies;
      }
      return event;
    },
  });
  initialized = true;
}

export function reportTrialError(error: unknown, status: string): void {
  if (!initialized) return;
  Sentry.withScope((scope) => {
    scope.setTag("source", "anonymous-trial");
    scope.setTag("status", status);
    Sentry.captureMessage("Anonymous trial failed", "error");
  });
  console.error("[AnonymousTrial] failure", error instanceof Error ? error.message : "unknown error");
}

export function reportTrialRejection(reason: string): void {
  if (!initialized) return;
  Sentry.withScope((scope) => {
    scope.setTag("source", "anonymous-trial-rate-limit");
    scope.setTag("reason", reason);
  Sentry.captureMessage("Anonymous trial rejected", "warning");
  });
}

export function reportDecisionBriefRejection(error: unknown): void {
  if (!initialized) return;
  Sentry.withScope((scope) => {
    scope.setTag("source", "decision-brief-validation");
    scope.setTag("status", "rejected");
    scope.setExtra("error_type", error instanceof Error ? error.name : "unknown");
    Sentry.captureMessage("Decision Brief validation rejected", "error");
  });
  console.error("[DecisionBrief] validation rejected", error instanceof Error ? error.message : "unknown error");
}
