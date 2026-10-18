import { describe, expect, it } from "vitest";
import { keepValidCitationMarkers, sourceAppendix, sourceDirectory, sourcesFromNativeWebSearch } from "./glow-agents/retrieval";

const nativeResponse = {
  id: "test",
  created: 0,
  model: "gemini-3.1-pro-preview",
  choices: [{
    index: 0,
    finish_reason: "stop",
    message: {
      role: "assistant" as const,
      content: "A retrieval digest.",
      metadata: {
        annotations: [
          { type: "url_citation", url_citation: { title: "Primary evidence", url: "https://example.com/evidence?utm_source=search#summary" } },
          { type: "url_citation", url_citation: { title: "Duplicate", url: "https://example.com/evidence?utm_medium=referral" } },
          { type: "url_citation", url_citation: { title: "Valid second source", url: "https://www.example.org/report" } },
          { type: "url_citation", url_citation: { title: "Invalid scheme", url: "javascript:alert(1)" } },
          { type: "other", url_citation: { title: "Not a citation", url: "https://not-used.example" } },
        ],
      },
    },
  }],
} as const;

describe("Glow Agent cited web retrieval", () => {
  it("persists only validated, canonical, provider-returned URL citations", () => {
    const sources = sourcesFromNativeWebSearch(nativeResponse);
    expect(sources).toEqual([
      expect.objectContaining({ citationKey: "S1", title: "Primary evidence", url: "https://example.com/evidence", domain: "example.com" }),
      expect.objectContaining({ citationKey: "S2", title: "Valid second source", url: "https://www.example.org/report", domain: "example.org" }),
    ]);
  });

  it("renders a bounded source directory and removes hallucinated citation markers", () => {
    const sources = sourcesFromNativeWebSearch(nativeResponse);
    expect(sourceDirectory(sources)).toContain("[[S1]] Primary evidence");
    expect(keepValidCitationMarkers("Grounded claim [[S1]]; invented claim [[S99]].", sources)).toBe("Grounded claim [[S1]]; invented claim .");
    expect(sourceAppendix(sources)).toContain("## Sources");
    expect(sourceAppendix(sources)).toContain("https://example.com/evidence");
  });
});
