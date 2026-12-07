import { isNotCompanySite } from "@/lib/engine/blocklist";

type SerperResponse = { organic?: { link?: string }[] };

// One Serper query, only when SERPER_API_KEY is set (free tier). Returns the
// hosts that could be a company's own site, in result order, or null without a
// key or on any error (the engine then relies on guessed domains).
export async function searchDomains(query: string): Promise<string[] | null> {
  const key = process.env.SERPER_API_KEY;
  if (!key) return null;

  try {
    const response = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ q: query, gl: "in", num: 10 }),
    });
    if (!response.ok) {
      console.warn(`Search failed for ${query}: HTTP ${response.status}`);
      return null;
    }
    const results = ((await response.json()) as SerperResponse).organic ?? [];
    return candidateDomains(results.map((r) => r.link ?? ""));
  } catch (error) {
    console.warn(`Search failed for ${query}:`, error instanceof Error ? error.message : error);
    return null;
  }
}

// Hosts from search results that could be the company's own site, in result order.
// LinkedIn, X, Tracxn, news, job and app-store sites are dropped.
function candidateDomains(links: string[]): string[] {
  const domains: string[] = [];
  for (const link of links) {
    try {
      const host = new URL(link).hostname.toLowerCase().replace(/^www\./, "");
      if (!isNotCompanySite(host) && !domains.includes(host)) domains.push(host);
    } catch {
      // Ignore malformed result links.
    }
  }
  return domains;
}
