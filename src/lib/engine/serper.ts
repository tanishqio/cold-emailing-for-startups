import { isNeverFetch } from "@/lib/engine/blocklist";

// Full Serper results (title, link, snippet) for 3B. Only the API's own JSON is
// read: result pages on LinkedIn, X and similar are never opened.
export type SearchHit = { title: string; link: string; snippet: string; host: string };

// The host used for results whose real site Google hides (see hostOf below).
export const HIDDEN_SOURCE = "hidden-source.search";

let used = 0;

export function serperEnabled(): boolean {
  return !!process.env.SERPER_API_KEY;
}

export function searchesUsed(): number {
  return used;
}

export async function searchHits(query: string): Promise<SearchHit[] | null> {
  const key = process.env.SERPER_API_KEY;
  if (!key) return null;
  try {
    used++;
    const response = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "X-API-KEY": key, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ q: query, gl: "in", num: 10 }),
    });
    if (!response.ok) {
      console.warn(`Search failed (${response.status}): ${query}`);
      return null;
    }
    const body = (await response.json()) as { organic?: { title?: string; link?: string; snippet?: string; subtitle?: string }[] };
    return (body.organic ?? [])
      .filter((r) => r.link)
      .map((r) => ({
        title: r.title ?? "",
        link: r.link!,
        // LinkedIn results carry "City - Role - Company" in a subtitle.
        snippet: [r.subtitle, r.snippet].filter(Boolean).join(" - "),
        host: hostOf(r.link!),
      }));
  } catch {
    return null;
  }
}

// LinkedIn and X result TITLES may be read (never fetched) to find a founder's
// name and role. Data brokers and email finders are dropped completely: their
// snippets often show guessed addresses.
const TITLE_ONLY_HOSTS = ["linkedin.com", "x.com", "twitter.com", HIDDEN_SOURCE];

export function usableForFounders(hit: SearchHit): boolean {
  const titleOnly = TITLE_ONLY_HOSTS.some((h) => hit.host === h || hit.host.endsWith("." + h));
  return titleOnly || !isNeverFetch(hit.host);
}

// For email evidence, only results from sites we would be allowed to fetch.
export function usableForEmails(hit: SearchHit): boolean {
  return hit.host !== HIDDEN_SOURCE && !isNeverFetch(hit.host);
}
// Some results come back as Google redirect links that hide the real site. Their
// title and snippet may still name a founder, so they are kept for Stage 0 under
// one shared "hidden source" host: they count as a single source at most, are
// never fetched, and never count as email evidence.

function hostOf(link: string): string {
  if (/^https?:\/\/(www\.)?google\.[a-z.]+\/(goto|url)\b/.test(link)) return HIDDEN_SOURCE;
  return new URL(link).hostname.toLowerCase().replace(/^www\./, "");
}