import express, { type Express, type Request, type Response } from "express";
import fs from "fs";
import { type Server } from "http";
import { nanoid } from "nanoid";
import path from "path";
import { pathToFileURL } from "url";
import { createServer as createViteServer, type ViteDevServer } from "vite";
import viteConfig from "../../vite.config";

type SsrHead = {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: "website" | "article";
  structuredData?: Record<string, unknown>;
  noindex?: boolean;
  notFound?: boolean;
  clientOnly?: boolean;
};

type SsrRenderResult = {
  html: string;
  dehydratedState: unknown;
  head: SsrHead;
};

type SsrModule = {
  render: (url: string) => Promise<SsrRenderResult>;
};

const SITE_ORIGIN = "https://glowlabsplus.com";
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/brand/og-image.jpg`;

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildHeadTags(head: SsrHead) {
  const title = escapeHtml(head.title);
  const description = escapeHtml(head.description);
  const robots = head.noindex ? '<meta name="robots" content="noindex, follow" />' : '<meta name="robots" content="index, follow" />';
  const canonical = head.canonicalPath ? `${SITE_ORIGIN}${head.canonicalPath}` : undefined;
  const canonicalTags = canonical
    ? [
        `<link rel="canonical" href="${canonical}" />`,
        `<meta property="og:url" content="${canonical}" />`,
      ].join("\n    ")
    : "";
  const structuredData = head.structuredData
    ? `<script type="application/ld+json">${JSON.stringify(head.structuredData).replace(/</g, "\\u003c")}</script>`
    : "";

  return [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    robots,
    canonicalTags,
    `<meta property="og:type" content="${head.ogType ?? "website"}" />`,
    '<meta property="og:site_name" content="Glow" />',
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:image" content="${DEFAULT_OG_IMAGE}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:alt" content="Glow" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
    `<meta name="twitter:image" content="${DEFAULT_OG_IMAGE}" />`,
    structuredData,
  ].filter(Boolean).join("\n    ");
}

function injectRenderedPage(template: string, rendered: SsrRenderResult) {
  return template
    .replace('<template id="glow-head-placeholder"></template>', buildHeadTags(rendered.head))
    .replace('<template id="glow-app-placeholder"></template>', rendered.html);
}

function shouldRedirectToCanonical(pathname: string) {
  return pathname === "/index.html" || (pathname.length > 1 && pathname.endsWith("/"));
}

function canonicalTarget(pathname: string, search: string) {
  if (pathname === "/index.html") return `/${search}`;
  return `${pathname.slice(0, -1)}${search}`;
}

function redirectTarget(pathname: string, search: string) {
  if (pathname === "/privacy" || pathname === "/privacy/") return `/security${search}`;
  if (shouldRedirectToCanonical(pathname)) return canonicalTarget(pathname, search);
  return undefined;
}

function isStaticAsset(pathname: string) {
  return path.extname(pathname) !== "";
}

async function renderRequest(
  req: Request,
  res: Response,
  template: string,
  renderer: SsrModule,
) {
  const requestUrl = req.originalUrl || req.url;
  const rendered = await renderer.render(requestUrl);
  const page = injectRenderedPage(template, rendered);

  if (rendered.head.noindex) {
    res.setHeader("X-Robots-Tag", "noindex, follow");
  }
  res
    .status(rendered.head.notFound ? 404 : 200)
    .setHeader("Content-Type", "text/html")
    .setHeader("Cache-Control", "no-store, max-age=0")
    .end(page);
}

export async function setupVite(app: Express, server: Server) {
  const serverOptions = {
    middlewareMode: true,
    hmr: { server },
    allowedHosts: true as const,
  };

  const vite = await createViteServer({
    ...viteConfig,
    configFile: false,
    server: serverOptions,
    appType: "custom",
  });

  app.use(vite.middlewares);
  app.use("*", async (req, res, next) => {
    try {
      if (req.method !== "GET") return next();
      const parsedUrl = new URL(req.originalUrl, "http://localhost");
      const redirect = redirectTarget(parsedUrl.pathname, parsedUrl.search);
      if (redirect) {
        return res.redirect(301, redirect);
      }
      if (isStaticAsset(parsedUrl.pathname)) return next();

      const clientTemplate = path.resolve(import.meta.dirname, "../..", "client", "index.html");
      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      template = template.replace(
        `src="/src/entry-client.tsx"`,
        `src="/src/entry-client.tsx?v=${nanoid()}"`,
      );
      template = await vite.transformIndexHtml(req.originalUrl, template);
      const renderer = await vite.ssrLoadModule("/src/entry-server.tsx") as SsrModule;
      await renderRequest(req, res, template, renderer);
    } catch (error) {
      vite.ssrFixStacktrace(error as Error);
      next(error);
    }
  });
}

export async function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");
  const ssrEntry = path.resolve(import.meta.dirname, "server-ssr", "entry-server.js");
  const templatePath = path.resolve(distPath, "index.html");

  if (!fs.existsSync(distPath) || !fs.existsSync(ssrEntry) || !fs.existsSync(templatePath)) {
    throw new Error("Missing production client or SSR build output. Run pnpm build before starting the server.");
  }

  const [template, rendererModule] = await Promise.all([
    fs.promises.readFile(templatePath, "utf-8"),
    import(pathToFileURL(ssrEntry).href),
  ]);
  const renderer = rendererModule as SsrModule;

  app.use((req, res, next) => {
    const parsedUrl = new URL(req.originalUrl, "http://localhost");
    const redirect = req.method === "GET"
      ? redirectTarget(parsedUrl.pathname, parsedUrl.search)
      : undefined;
    if (redirect) {
      return res.redirect(301, redirect);
    }
    return next();
  });

  app.use("/assets", express.static(path.join(distPath, "assets"), {
    immutable: true,
    maxAge: "1y",
    redirect: false,
  }));
  app.use(express.static(distPath, { dotfiles: "allow", redirect: false, index: false }));

  app.use("*", async (req, res, next) => {
    try {
      if (req.method !== "GET") return next();
      const parsedUrl = new URL(req.originalUrl, "http://localhost");
      if (isStaticAsset(parsedUrl.pathname)) return next();
      await renderRequest(req, res, template, renderer);
    } catch (error) {
      next(error);
    }
  });
}
