import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const projectRoot = resolve(import.meta.dirname, "..");
const readClientSource = (relativePath: string) =>
  readFileSync(resolve(projectRoot, "client", "src", relativePath), "utf8");

describe("public entry-point smoke-test contracts", () => {
  it("gives anonymous chat visitors a way to authenticate or return home", () => {
    const chatPage = readClientSource("pages/Chat.tsx");

    expect(chatPage).toContain('import { getLoginUrl } from "@/const"');
    expect(chatPage).toContain("Sign in to Glow");
    expect(chatPage).toContain("window.location.href = getLoginUrl()");
    expect(chatPage).toContain('setLocation("/")');
  });

  it("does not leave public footer navigation pointing at placeholder hashes", () => {
    const landingPage = readClientSource("pages/Landing.tsx");

    expect(landingPage).toContain("showComingSoon");
    expect(landingPage).not.toMatch(/href=[\"']#[\"']/);
  });
});
