import type { InvokeResult } from "../_core/llm";

/** A run receives one approved native research turn and may display at most five validated sources. */
export const MAX_WEB_RESEARCH_TURNS_PER_RUN = 1;
export const MAX_WEB_SOURCES_PER_RUN = 5;

export type GlowAgentWebSource = {
  citationKey: string;
  title: string;
  url: string;
  domain: string;
  sourceType: "web_search";
};

function canonicalizeUrl(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (!url.hostname || url.hostname === "localhost") return null;
    url.hash = "";
    for (const key of Array.from(url.searchParams.keys())) {
      if (key.toLowerCase().startsWith("utm_") || ["gclid", "fbclid", "mc_cid", "mc_eid"].includes(key.toLowerCase())) {
        url.searchParams.delete(key);
      }
    }
    return url.toString();
  } catch {
    return null;
  }
}

function titleFor(title: string | undefined, domain: string) {
  const normalized = title?.replace(/\s+/g, " ").trim();
  return normalized ? normalized.slice(0, 500) : domain;
}

/**
 * Only native provider annotation metadata is allowed to create a citation.
 * Model-written URLs or citation labels never become a persisted source record.
 */
export function sourcesFromNativeWebSearch(response: InvokeResult): GlowAgentWebSource[] {
  const annotations = response.choices[0]?.message.metadata?.annotations ?? [];
  const uniqueByUrl = new Map<string, GlowAgentWebSource>();

  for (const annotation of annotations) {
    if (annotation.type !== "url_citation") continue;
    const normalizedUrl = canonicalizeUrl(annotation.url_citation?.url);
    if (!normalizedUrl || uniqueByUrl.has(normalizedUrl)) continue;
    const domain = new URL(normalizedUrl).hostname.replace(/^www\./, "");
    const position = uniqueByUrl.size + 1;
    uniqueByUrl.set(normalizedUrl, {
      citationKey: `S${position}`,
      title: titleFor(annotation.url_citation?.title, domain),
      url: normalizedUrl,
      domain,
      sourceType: "web_search",
    });
    if (uniqueByUrl.size >= MAX_WEB_SOURCES_PER_RUN) break;
  }

  return Array.from(uniqueByUrl.values());
}

export function sourceDirectory(sources: GlowAgentWebSource[]) {
  if (sources.length === 0) return "No validated public sources were returned.";
  return sources.map((source) => `[[${source.citationKey}]] ${source.title} — ${source.url}`).join("\n");
}

/** Retain only the explicit source keys persisted for this run. */
export function keepValidCitationMarkers(content: string, sources: GlowAgentWebSource[]) {
  const validKeys = new Set(sources.map((source) => source.citationKey));
  return content.replace(/\[\[?(S\d+)\]?\]/g, (_match, key: string) => validKeys.has(key) ? `[[${key}]]` : "");
}

function escapeMarkdownLinkLabel(value: string) {
  return value.replace(/[\\\[\]`*_<>]/g, "\\$&");
}

export function sourceAppendix(sources: GlowAgentWebSource[]) {
  if (sources.length === 0) return "";
  return `\n\n## Sources\n${sources.map((source) => `- [[${source.citationKey}]] [${escapeMarkdownLinkLabel(source.title)}](${source.url})`).join("\n")}`;
}
