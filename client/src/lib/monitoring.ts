import * as Sentry from "@sentry/react";

let initialized = false;

export function initializeMonitoring(): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
  if (!dsn || initialized) return;
  Sentry.init({
    dsn,
    environment: import.meta.env.MODE,
    tracesSampleRate: 0,
    maxBreadcrumbs: 50,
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

export function reportFrontendError(error: unknown, context: Record<string, string> = {}): void {
  if (!initialized) return;
  Sentry.captureMessage("Glow frontend error", {
    level: "error",
    tags: context,
  });
  console.error("[FrontendError]", error);
}
