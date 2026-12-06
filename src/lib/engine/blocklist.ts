// Sites the engine never fetches: their terms forbid scraping, or they sell
// personal data. The engine may still store a link to them; it never requests one.
const NEVER_FETCH = [
  "linkedin.com",
  "x.com",
  "twitter.com",
  "facebook.com",
  "instagram.com",
  "crunchbase.com",
  "tracxn.com",
  "wellfound.com",
  "angel.co",
  "glassdoor.com",
  "glassdoor.co.in",
  "zoominfo.com",
  "apollo.io",
  "rocketreach.co",
  "lusha.com",
  "signalhire.com",
  "contactout.com",
  "hunter.io",
  "leadiq.com",
  "zaubacorp.com",
  "tofler.in",
];

// Search results on these hosts are never a company's own website.
const NOT_A_COMPANY_SITE = [
  ...NEVER_FETCH,
  "youtube.com",
  "ambitionbox.com",
  "naukri.com",
  "indeed.com",
  "internshala.com",
  "wikipedia.org",
  "play.google.com",
  "apps.apple.com",
  "medium.com",
  "github.com",
  "producthunt.com",
  "ycombinator.com",
  "f6s.com",
  "g2.com",
  "clutch.co",
  "justdial.com",
  "indiamart.com",
  "thecompanycheck.com",
  "economictimes.indiatimes.com",
  "indiatimes.com",
  "yourstory.com",
  "inc42.com",
  "entrackr.com",
  "livemint.com",
  "moneycontrol.com",
  "business-standard.com",
  "thehindu.com",
  "hindustantimes.com",
  "ndtv.com",
  "techcrunch.com",
  "forbes.com",
  "forbesindia.com",
  "businessinsider.com",
  "vccircle.com",
  "startupindia.gov.in",
];

function matches(host: string, list: string[]): boolean {
  const h = host.toLowerCase().replace(/^www\./, "");
  return list.some((blocked) => h === blocked || h.endsWith("." + blocked));
}

export function isNeverFetch(host: string): boolean {
  return matches(host, NEVER_FETCH);
}

export function isNotCompanySite(host: string): boolean {
  return matches(host, NOT_A_COMPANY_SITE);
}
