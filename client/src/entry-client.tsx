import { hydrateRoot, createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider, HydrationBoundary, type DehydratedState } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { HelmetProvider } from "react-helmet-async";
import superjson from "superjson";
import { trpc } from "@/lib/trpc";
import { UNAUTHED_ERR_MSG } from "@shared/const";
import { getLoginUrl } from "./const";
import PublicApp from "./PublicApp";
import { isPublicRoute } from "./publicRoutes";
import { initializeMonitoring, reportFrontendError } from "./lib/monitoring";
import { initializeAnalytics } from "./lib/analytics";
import "./index.css";

declare global {
  interface Window {
    __RQ_STATE__?: unknown;
  }
}

initializeMonitoring();
initializeAnalytics();

window.onerror = (message, source, lineno, colno, error) => {
  reportFrontendError(error ?? new Error(String(message)), { source: "window.onerror" });
  console.error("[GlobalError] Uncaught exception:", { message, source, lineno, colno, error });
  return false;
};

window.addEventListener("unhandledrejection", (event) => {
  reportFrontendError(event.reason, { source: "unhandledrejection" });
  console.error("[GlobalError] Unhandled promise rejection:", event.reason);
});

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000 } },
});

const redirectToLoginIfUnauthorized = (error: unknown) => {
  if (!(error instanceof TRPCClientError)) return;
  if (error.message !== UNAUTHED_ERR_MSG) return;
  window.location.href = getLoginUrl();
};

queryClient.getQueryCache().subscribe((event) => {
  if (event.type === "updated" && event.action.type === "error") {
    redirectToLoginIfUnauthorized(event.query.state.error);
    reportFrontendError(event.query.state.error, { source: "query" });
    console.error("[API Query Error]", event.query.state.error);
  }
});

queryClient.getMutationCache().subscribe((event) => {
  if (event.type === "updated" && event.action.type === "error") {
    redirectToLoginIfUnauthorized(event.mutation.state.error);
    reportFrontendError(event.mutation.state.error, { source: "mutation" });
    console.error("[API Mutation Error]", event.mutation.state.error);
  }
});

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: "/api/trpc",
      transformer: superjson,
      fetch(input, init) {
        return globalThis.fetch(input, { ...(init ?? {}), credentials: "include" });
      },
    }),
  ],
});

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

const ASSET_RECOVERY_KEY = "glow:asset-recovery-attempted";
const dynamicImportFailure = /failed to fetch dynamically imported module|importing a module script failed|chunkloaderror/i;

function recoverFromRetiredAsset(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (!dynamicImportFailure.test(message)) return false;
  if (window.sessionStorage.getItem(ASSET_RECOVERY_KEY) === "1") return false;

  window.sessionStorage.setItem(ASSET_RECOVERY_KEY, "1");
  window.location.reload();
  return true;
}

const rawState = window.__RQ_STATE__;
const dehydratedState = rawState
  ? (superjson.deserialize(rawState as any) as DehydratedState)
  : undefined;

function withProviders(content: React.ReactNode) {
  return (
  <HelmetProvider>
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <HydrationBoundary state={dehydratedState}>
          {content}
        </HydrationBoundary>
      </QueryClientProvider>
    </trpc.Provider>
  </HelmetProvider>
  );
}

if (isPublicRoute(window.location.pathname)) {
  const publicApplication = withProviders(<PublicApp />);
  if (root.hasChildNodes()) {
    hydrateRoot(root, publicApplication);
  } else {
    createRoot(root).render(publicApplication);
  }
} else {
  void import("./App")
    .then(({ default: App }) => {
      createRoot(root).render(withProviders(<App />));
    })
    .catch((error: unknown) => {
      if (!recoverFromRetiredAsset(error)) throw error;
    });
}
