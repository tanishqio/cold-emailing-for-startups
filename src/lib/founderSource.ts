// Where a founder came from, shown as a small badge everywhere a founder appears,
// so the user can see how much to trust each person.
//
// TODO after merge: use foundVia/confidence, show a "Likely" chip.
// The engine branch adds Founder.foundVia (site | schema | search | news | wayback | accelerator | manual)
// and Founder.confidence (confirmed | likely | manual). Once merged, map foundVia straight to a label
// here instead of guessing from sourceUrls, and return a "Likely" chip when confidence is "likely".
// Show Startup.companyEmail later the same way (one helper, used by every page).

export type FounderSourceLabel = "Company site" | "News" | "Search" | "Manual" | "Demo";

// News sites the engine (or a person) may cite for a founder.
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

export function founderSourceLabel(
  founder: { sourceUrls: string[] },
  startupDomain?: string | null,
): FounderSourceLabel {
  const urls = founder.sourceUrls;
  if (urls.includes("demo")) return "Demo";

  const hosts = urls.map(hostOf).filter((h): h is string => h !== null);
  if (hosts.length === 0) return "Manual";

  const domain = startupDomain?.toLowerCase();
  if (domain && hosts.some((h) => h === domain || h.endsWith(`.${domain}`))) return "Company site";
  if (hosts.some((h) => hostIs(h, NEWS_HOSTS))) return "News";
  if (hosts.some((h) => hostIs(h, SEARCH_HOSTS))) return "Search";
  // The engine only takes founders from the company's own pages, so an unknown host
  // without a known startup domain is most likely the company site too.
  return domain ? "Search" : "Company site";
}
