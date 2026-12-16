import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = resolve(import.meta.dirname, "..");
const readClientSource = (relativePath: string) =>
  readFileSync(resolve(projectRoot, "client", "src", relativePath), "utf8");

describe("public entry-point smoke-test contracts", () => {
  it("gives anonymous chat visitors a free Round Table trial and account handoff", () => {
    const chatPage = readClientSource("pages/Chat.tsx");
    const trial = readClientSource("components/AnonymousRoundTableTrial.tsx");

    expect(chatPage).toContain('import { getLoginUrl } from "@/const"');
    expect(chatPage).toContain("AnonymousRoundTableTrial");
    expect(chatPage).toContain("PENDING_QUESTION_KEY");
    expect(trial).toContain("Ask a question and watch three Sentinels answer.");
    expect(trial).toContain("One free round table, no account needed.");
    expect(trial).toContain("window.location.href = getLoginUrl()");
    expect(chatPage).toContain('setLocation("/")');
  });

  it("keeps the anonymous trial bounded with durable server enforcement", () => {
    const index = readFileSync(resolve(projectRoot, "server", "_core", "index.ts"), "utf8");
    const roundTable = readFileSync(resolve(projectRoot, "server", "roundtable.ts"), "utf8");
    const limiter = readFileSync(resolve(projectRoot, "server", "anonymous-trial.ts"), "utf8");

    expect(index).toContain('app.post("/api/anonymous-trial"');
    expect(index).toContain("reserveAnonymousTrial");
    expect(limiter).toContain("HttpOnly");
    expect(limiter).toContain("ANONYMOUS_TRIAL_LIMIT");
    expect(limiter).toContain("DATE_SUB(NOW(), INTERVAL 24 HOUR)");
    expect(limiter).toContain("Fail closed");
    expect(roundTable).toContain("runAnonymousRoundTable");
    expect(roundTable).toContain("preferredSlugs = [\"vixens-den\", \"lunaris-vault\", \"mischief-exe\"]");
    expect(roundTable).not.toContain("roundTableSessions).values({\n    userId: 0");
  });

  it("does not leave public footer navigation pointing at placeholder hashes", () => {
    const landingPage = readClientSource("pages/Landing.tsx");

    expect(landingPage).toContain("showComingSoon");
    expect(landingPage).not.toMatch(/href=[\"']#[\"']/);
    expect(landingPage).toContain('href="/about"');
    expect(landingPage).toContain('href="/blog"');
    expect(landingPage).toContain('href="/careers"');
    expect(landingPage).toContain('href="/terms"');
  });

  it("explains Sentinels and standardizes logged-out landing CTAs", () => {
    const landingPage = readClientSource("pages/Landing.tsx");

    expect(landingPage).not.toContain("Initialize");
    expect(landingPage).not.toContain("Launch Glow");
    expect((landingPage.match(/Start free/g) ?? []).length).toBeGreaterThanOrEqual(5);
    expect(landingPage).toContain("Sentinels are AI personas with fixed viewpoints — a strategist, a skeptic, a creative — so you see a decision from more than one angle.");
    for (const description of [
      "Turns messy choices into practical next steps and workable plans.",
      "Examines the evidence, assumptions, and risks beneath a decision.",
      "Breaks stale assumptions and generates bold, unexpected possibilities.",
      "A custom AI persona shaped around your work, voice, and goals.",
    ]) {
      expect(landingPage).toContain(description);
    }
  });

  it("places a labeled Round Table exchange before the FAQ", () => {
    const landingPage = readClientSource("pages/Landing.tsx");
    const exampleIndex = landingPage.indexOf("Real example · Round Table exchange");
    const faqIndex = landingPage.indexOf("{/* FAQ Section */}");

    expect(exampleIndex).toBeGreaterThan(-1);
    expect(exampleIndex).toBeLessThan(faqIndex);
    for (const name of ["Vixen's Den", "Lunaris.Vault", "Mischief.EXE"]) {
      expect(landingPage.slice(exampleIndex, faqIndex)).toContain(name);
    }
  });

  it("registers substantive public company and legal pages", () => {
    const app = readClientSource("App.tsx");

    for (const route of ["/about", "/blog", "/careers", "/terms", "/security", "/pricing"]) {
      expect(app).toContain(`<Route path="${route}"`);
      expect(app).toContain(`"${route}"`);
    }

    expect(app).toContain("PUBLIC_INFORMATION_PATHS");
    expect(app).toContain("isPublicInformationPage");
    expect(readClientSource("pages/About.tsx")).toContain("What we are building");
    expect(readClientSource("pages/Blog.tsx")).toContain("The Glow Journal");
    expect(readClientSource("pages/Careers.tsx")).toContain("Our hiring status");
    expect(readClientSource("pages/Terms.tsx")).toContain("Terms of Service");
    expect(readClientSource("pages/Pricing.tsx")).toContain("Glow plans");
  });

  it("keeps pricing privacy navigation canonical and redirects retired privacy links", () => {
    const publicLayout = readClientSource("components/PublicPageLayout.tsx");
    const serverVite = readFileSync(resolve(projectRoot, "server", "_core", "vite.ts"), "utf8");

    expect(publicLayout).toContain('href="/security"');
    expect(publicLayout).not.toContain('href="/privacy"');
    expect(serverVite).toContain('pathname === "/privacy" || pathname === "/privacy/"');
    expect(serverVite).toContain('return `/security${search}`');
  });

  it("provides a dedicated public SSR boundary and an indexability registry", () => {
    const publicRoutes = readClientSource("publicRoutes.ts");
    const publicApp = readClientSource("PublicApp.tsx");
    const serverEntry = readClientSource("entry-server.tsx");
    const clientEntry = readClientSource("entry-client.tsx");

    for (const route of ["/", "/pricing", "/about", "/blog", "/careers", "/security", "/terms"]) {
      expect(publicRoutes).toContain(`"${route}"`);
    }

    expect(publicApp).toContain("PublicRouter");
    expect(serverEntry).toContain("renderToString");
    expect(clientEntry).toContain("hydrateRoot");
    expect(clientEntry).toContain("isPublicRoute");
  });

  it("treats the authenticated Agents workspace as a valid client-side production route", () => {
    const serverEntry = readClientSource("entry-server.tsx");
    const app = readClientSource("App.tsx");

    expect(serverEntry).toContain('"/agents"');
    expect(app).toContain('<Route path="/agents"');
  });

  it("treats the private Decisions hub as a valid client-side production route", () => {
    const serverEntry = readClientSource("entry-server.tsx");
    const app = readClientSource("App.tsx");

    expect(serverEntry).toContain('"/decisions"');
    expect(app).toContain('<Route path="/decisions"');
  });

  it("recovers once from retired hashed assets and keeps HTML uncached across deploys", () => {
    const errorBoundary = readClientSource("components/ErrorBoundary.tsx");
    const clientEntry = readClientSource("entry-client.tsx");
    const staticServer = readFileSync(resolve(projectRoot, "server", "_core", "vite.ts"), "utf8");

    expect(errorBoundary).toContain("glow:asset-recovery-attempted");
    expect(errorBoundary).toContain("failed to fetch dynamically imported module");
    expect(clientEntry).toContain("glow:asset-recovery-attempted");
    expect(staticServer).toContain('Cache-Control", "no-store, max-age=0"');
    expect(staticServer).toContain('app.use("/assets", express.static');
    expect(staticServer).toContain('maxAge: "1y"');
    expect(staticServer).toContain("immutable: true");
  });

  it("names the operating entity and chosen cancellation policy in the published terms", () => {
    const terms = readClientSource("pages/Terms.tsx");

    expect(terms).toContain("OneLove Photographics LLC");
    expect(terms).toContain("doing business as GlowLabsPlus");
    expect(terms).toContain("Cancellation stops the next renewal");
    expect(terms).toContain("prorated credits are not refundable");
    expect(terms).toContain("laws of the United States");
  });
});
