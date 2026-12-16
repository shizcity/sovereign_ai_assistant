import { renderToString } from "react-dom/server";
import { QueryClient, QueryClientProvider, dehydrate } from "@tanstack/react-query";
import { httpBatchLink } from "@trpc/client";
import { Router } from "wouter";
import superjson from "superjson";
import { trpc } from "@/lib/trpc";
import PublicApp from "./PublicApp";
import { getPublicRouteMeta } from "./publicRoutes";

export type HeadMeta = {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: "website" | "article";
  structuredData?: Record<string, unknown>;
  noindex?: boolean;
  notFound?: boolean;
  clientOnly?: boolean;
};

const DEFAULT_HEAD: Pick<HeadMeta, "title" | "description"> = {
  title: "Glow | Multi-Perspective AI for Deliberate Thinking",
  description: "A multi-perspective AI workspace for deliberate thinking.",
};

function splitRequestUrl(url: string) {
  const queryIndex = url.indexOf("?");
  const path = queryIndex === -1 ? url : url.slice(0, queryIndex);
  const search = queryIndex === -1 ? "" : url.slice(queryIndex + 1);
  return { path, search };
}

export function getSsrHead(url: string): HeadMeta {
  const { path } = splitRequestUrl(url);
  const publicRoute = getPublicRouteMeta(path);
  if (publicRoute) return { ...publicRoute };

  if (path === "/404" || path.startsWith("/api/")) {
    return { ...DEFAULT_HEAD, noindex: true, notFound: true, clientOnly: true };
  }

  const appRoutePrefixes = [
    "/chat", "/new-decision", "/decision", "/settings", "/analytics", "/templates", "/template-gallery", "/category-gallery",
    "/sentinels", "/memories", "/insights", "/voice", "/my-sentinels", "/round-table",
    "/decisions", "/agents", "/agent-builder", "/agent-templates", "/code-playground", "/blueprint", "/my-blueprints",
    "/marketplace", "/agent-progress", "/orchestration", "/achievements", "/referrals", "/help",
    "/admin", "/suggestions", "/session", "/store",
  ];
  const isAppRoute = appRoutePrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

  return {
    ...DEFAULT_HEAD,
    noindex: true,
    // Decision pages are private and cannot be authorized during public SSR.
    // Return a 404 shell for crawlers/logged-out requests; the client route
    // still hydrates for an authenticated owner and performs the real check.
    notFound: !isAppRoute || path === "/decision" || path.startsWith("/decision/"),
    clientOnly: true,
  };
}

export async function render(url: string) {
  const { path, search } = splitRequestUrl(url);
  const head = getSsrHead(url);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });

  if (head.clientOnly) {
    return { html: "", dehydratedState: dehydrate(queryClient), head };
  }

  const trpcClient = trpc.createClient({
    links: [httpBatchLink({ url: "/api/trpc", transformer: superjson })],
  });

  const html = renderToString(
    <trpc.Provider client={trpcClient} queryClient={queryClient}>
      <QueryClientProvider client={queryClient}>
        <Router ssrPath={path} ssrSearch={search}>
          <PublicApp />
        </Router>
      </QueryClientProvider>
    </trpc.Provider>,
  );

  return { html, dehydratedState: dehydrate(queryClient), head };
}
