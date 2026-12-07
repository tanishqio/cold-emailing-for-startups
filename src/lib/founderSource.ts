// Where a founder came from, shown as a small badge everywhere a founder appears,
// so the user can see how much to trust each person.
//
// The engine records this in Founder.foundVia (site | schema | search | news | wayback |
// accelerator | manual) and Founder.confidence (confirmed | likely | manual). "Likely" means
// only one source named this person, so the badge adds a "Likely" chip. The old guess from
// sourceUrls is kept only for founders with no foundVia (older rows and the demo seed).

export type FounderSourceLabel = "Company site" | "Site data" | "Search" | "News" | "Archive" | "Accelerator" | "Manual" | "Demo";

export type FounderSource = { label: FounderSourceLabel; likely: boolean };

type FounderSourceInput = { sourceUrls: string[]; foundVia: string | null; confidence: string | null };

const FOUND_VIA_LABELS: Record<string, FounderSourceLabel> = {
  site: "Company site",
  schema: "Site data",
  search: "Search",
  news: "News",
  wayback: "Archive",
  accelerator: "Accelerator",
  manual: "Manual",
};

export function founderSource(founder: FounderSourceInput, startupDomain?: string | null): FounderSource {
  return { label: founderSourceLabel(founder, startupDomain), likely: founder.confidence === "likely" };
}

export function founderSourceLabel(founder: FounderSourceInput, startupDomain?: string | null): FounderSourceLabel {
  const fromEngine = founder.foundVia ? FOUND_VIA_LABELS[founder.foundVia] : undefined;
  return fromEngine ?? guessFromUrls(founder.sourceUrls, startupDomain);
}

// Fallback for founders with no foundVia: guess from the source links.
const NEWS_HOSTS = [
  "economictimes.indiatimes.com",
  "inc42.com",
  "yourstory.com",
  "techcrunch.com",
  "livemint.com",
  "moneycontrol.com",
  "entrackr.com",
  "thehindu.com",
  "business-standard.com",
  "vccircle.com",
  "the-ken.com",
  "medianama.com",
  "ndtv.com",
  "forbesindia.com",
  "businesstoday.in",
  "financialexpress.com",
];

const SEARCH_HOSTS = ["google.com", "bing.com", "duckduckgo.com", "serper.dev"];

function hostOf(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

function hostIs(host: string, list: string[]): boolean {
  return list.some((h) => host === h || host.endsWith(`.${h}`));
}

function guessFromUrls(urls: string[], startupDomain?: string | null): FounderSourceLabel {
  if (urls.includes("demo")) return "Demo";

  const hosts = urls.map(hostOf).filter((h): h is string => h !== null);
  if (hosts.length === 0) return "Manual";

  const domain = startupDomain?.toLowerCase();
  if (domain && hosts.some((h) => h === domain || h.endsWith(`.${domain}`))) return "Company site";
  if (hosts.some((h) => hostIs(h, NEWS_HOSTS))) return "News";
  if (hosts.some((h) => hostIs(h, SEARCH_HOSTS))) return "Search";
  // An unknown host without a known startup domain is most likely the company site.
  return domain ? "Search" : "Company site";
}
