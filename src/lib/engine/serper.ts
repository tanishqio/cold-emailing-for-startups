import { isNeverFetch } from "@/lib/engine/blocklist";

// Full Serper results (title, link, snippet) for 3B. Only the API's own JSON is
// read: result pages on LinkedIn, X and similar are never opened.
// `approximate` = Google hid the real link; `link` is then rebuilt from the
// result's displayed URL (see realLink below) and cannot be trusted as a page.
export type SearchHit = { title: string; link: string; snippet: string; host: string; approximate: boolean };

// The host used for results whose real site Google hides completely.
export const HIDDEN_SOURCE = "hidden-source.search";

let used = 0;

export function serperEnabled(): boolean {
  return !!process.env.SERPER_API_KEY;
}

export function searchesUsed(): number {
  return used;
}

type OrganicResult = { title?: string; link?: string; snippet?: string; subtitle?: string; displayedLink?: string };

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
    const body = (await response.json()) as { organic?: OrganicResult[] };
    return (body.organic ?? [])
      .filter((r) => r.link)
      .map((r) => {
        const real = isGoogleRedirect(r.link!) ? realLink(r.displayedLink) : r.link!;
        return {
          title: r.title ?? "",
          link: real ?? r.link!,
          // LinkedIn results carry "City - Role - Company" in a subtitle.
          snippet: [r.subtitle, r.snippet].filter(Boolean).join(" - "),
          host: real ? new URL(real).hostname.toLowerCase().replace(/^www\./, "") : HIDDEN_SOURCE,
          approximate: real !== r.link,
        };
      });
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

// For email evidence, only real links on sites we would be allowed to fetch.
export function usableForEmails(hit: SearchHit): boolean {
  return !hit.approximate && !isNeverFetch(hit.host);
}

// Some results come back as Google redirect links (google.com/goto?url=...) that
// hide the real page. Serper still returns the displayed URL, a breadcrumb such as
// "https://www.instagram.com > some_account", which gives the real site and, if no
// part is cut off with "...", the path. With no displayed URL the result keeps the
// shared HIDDEN_SOURCE host. Either way it is never fetched, never counts as email
// evidence, and cannot confirm a founder on its own (see isOpenableSource).
export function isGoogleRedirect(link: string): boolean {
  return /^https?:\/\/(www\.)?google\.[a-z.]+\/(goto|url)\b/.test(link);
}

const rebuilt = new Set<string>();

function realLink(displayed: string | undefined): string | null {
  const m = displayed?.match(/^(https?:\/\/[^\s>/]+)((?:\s*>\s*[^>]+)*)$/);
  if (!m) return null;
  const parts: string[] = [];
  for (const p of m[2].split(">").map((s) => s.trim()).filter(Boolean)) {
    if (/\.\.\.|…/.test(p)) break;
    parts.push(encodeURIComponent(p));
  }
  try {
    const url = new URL(parts.length ? `${m[1]}/${parts.join("/")}` : m[1]).toString();
    rebuilt.add(url);
    return url;
  } catch {
    return null;
  }
}

// A source a person can open as-is: not a Google redirect and not rebuilt from a breadcrumb.
export function isOpenableSource(url: string): boolean {
  return !isGoogleRedirect(url) && !rebuilt.has(url);
}
