type SentryClient = {
  captureMessage: (message: string, context?: { level?: "error" | "warning"; tags?: Record<string, string> }) => void;
};

type PendingError = { error: unknown; context: Record<string, string> };

let sentry: SentryClient | null = null;
let loadStarted = false;
const pendingErrors: PendingError[] = [];

function runWhenInteractive(callback: () => void): void {
  if (typeof window === "undefined") return;
  const start = () => {
    if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(callback, { timeout: 2000 });
    else window.setTimeout(callback, 0);
  };
  if (document.readyState === "loading") window.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}

export function initializeMonitoring(): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
  if (typeof window === "undefined" || !dsn || loadStarted) return;
  loadStarted = true;
  runWhenInteractive(() => {
    void import("@sentry/react")
      .then(({ init, captureMessage }) => {
        init({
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
        sentry = { captureMessage };
        while (pendingErrors.length) {
          const pending = pendingErrors.shift();
          if (pending) sentry.captureMessage("Glow frontend error", { level: "error", tags: pending.context });
        }
      })
      .catch(() => {
        pendingErrors.length = 0;
      });
  });
}

export function reportFrontendError(error: unknown, context: Record<string, string> = {}): void {
  if (!loadStarted) return;
  if (sentry) sentry.captureMessage("Glow frontend error", { level: "error", tags: context });
  else pendingErrors.push({ error, context });
  console.error("[FrontendError]", error);
}
