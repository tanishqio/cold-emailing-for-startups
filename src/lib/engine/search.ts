import { isNeverFetch, isNotCompanySite } from "@/lib/engine/blocklist";

export type Snippet = { url: string; text: string };
export type SearchResult = { domains: string[]; snippets: Snippet[] };

type SerperResponse = { organic?: { title?: string; link?: string; snippet?: string }[] };

// One Serper query, only when SERPER_API_KEY is set (free tier). Returns null
// without a key or on any error, so the engine falls back to guessing.
export async function searchCompany(name: string): Promise<SearchResult | null> {
  const key = process.env.SERPER_API_KEY;
  if (!key) return null;

  try {
    const response = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ q: `"${name}" startup India`, gl: "in", num: 10 }),
    });
    if (!response.ok) {
      console.warn(`Search failed for ${name}: HTTP ${response.status}`);
      return null;
    }
    const results = ((await response.json()) as SerperResponse).organic ?? [];

    // Snippets are Google's text, not fetched pages. Only those naming the company
    // are kept, and none from LinkedIn, X, Tracxn, data brokers and similar sites:
    // their data may not be reused, and the snippets often describe someone else.
    const lower = name.toLowerCase();
    const snippets = results
      .filter((r) => r.link && !isNeverFetch(new URL(r.link).hostname))
      .filter((r) => `${r.title} ${r.snippet}`.toLowerCase().includes(lower))
      .map((r) => ({ url: r.link as string, text: `${r.title ?? ""}. ${r.snippet ?? ""}` }));

    return { domains: candidateDomains(results.map((r) => r.link ?? "")), snippets };
  } catch (error) {
    console.warn(`Search failed for ${name}:`, error instanceof Error ? error.message : error);
    return null;
  }
}

// Hosts from search results that could be the company's own site, in result order.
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