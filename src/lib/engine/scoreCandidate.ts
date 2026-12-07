import { dnsCheck } from "@/lib/engine/dnsCheck";
import { fetchPage, pageInfo, type Page } from "@/lib/engine/fetchPages";
import { mcaFromSite, type McaMatch } from "@/lib/engine/mca";
import { isAmbiguous, nameMatches, nameVariants } from "@/lib/engine/names";
import { siteSignals, type SiteSignals } from "@/lib/engine/siteSignals";

export type Signal = { signal: string; points: number };

export type Candidate = {
  domain: string;
  website: string;
  title: string;
  source: "search" | "guess" | "form";
  score: number;
  signals: Signal[];
  pages: Page[];
  site: SiteSignals;
  mcaSite: McaMatch | null;
};

// Points per signal, in the spirit of record linkage (Fellegi-Sunter): each
// piece of evidence for or against "this is the startup's own site" adds or
// subtracts points, and the total decides. Tuned on the hand-checked startups
// in engine/eval/gold3a.json.
const POINTS = {
  nameInTitle: 3, // name in <title> or og:site_name
  nameInH1Only: 2,
  domainIsName: 2, // krystelis.com for "Krystelis"
  domainStartsWithName: 1, // qneuroai.com for "Qneuro"
  searchFirst: 2,
  searchTop3: 1,
  indiaOnSite: 2, // +91, rupees, GSTIN, an Indian city or "India"
  inDomain: 1, // .in / .co.in
  legalNameOnSite: 1, // "<Name> Private Limited"
  mcaSiteMatch: 5, // the CIN or legal name on the site is in the MCA register
  mcaNameMatch: 1, // MCA has an Indian company with this name (may be another one)
  structuredDataIndia: 2,
  structuredDataForeign: -4,
  foreignLanguage: -4, // <html lang="sv">
  foreignDomain: -2, // .se, .fr, .co.uk ...
  parked: -6, // "this domain is for sale"
};

// Country-code endings startups worldwide use as generic names; not a sign of a country.
const GENERIC_ENDINGS = new Set(["ai", "io", "co", "me", "tv", "so", "gg", "sh", "to", "ly", "fm", "cc", "ws", "bz", "vc", "am", "is", "it"]);
const PARKED_RE = /domain (name )?(is )?for sale|buy this domain|this domain may be for sale|parked (free|domain)|domain has expired/i;
const EXTRA_PATHS = ["/contact", "/contact-us", "/about", "/about-us"];

type ScoreInput = {
  name: string;
  domain: string;
  source: Candidate["source"];
  searchRank: number | null; // 1-based position in search results
  mcaByName: McaMatch | null;
};

// Loads a candidate site and scores it. Returns null when the domain is not live
// (no A or MX record), has no homepage, or never mentions the company's name.
export async function scoreCandidate(input: ScoreInput): Promise<Candidate | null> {
  const dns = await dnsCheck(input.domain);
  if (!dns.hasA || dns.mxHosts.length === 0) return null;

  const home = (await fetchPage(`https://${input.domain}/`)) ?? (await fetchPage(`http://${input.domain}/`));
  if (!home?.html) return null;
  const info = pageInfo(home);
  const inTitle = nameMatches(input.name, info.title) || nameMatches(input.name, info.siteName);
  const inH1 = nameMatches(input.name, info.h1);
  const variants = nameVariants(input.name);
  const host = new URL(home.url).hostname.replace(/^www\./, "");
  const label = host.split(".")[0];
  // A JavaScript-only page has no readable title; then the domain must be the name itself.
  const unreadable = !info.title && !info.siteName && !info.h1;
  if (!inTitle && !inH1 && !(unreadable && variants.includes(label))) return null;

  const website = new URL(home.url).origin;
  const pages = [home, ...(await extraPages(website))];
  const site = siteSignals(pages, input.name);
  const mcaSite = await mcaFromSite(site.cins, site.legalNames);

  const signals: Signal[] = [];
  const add = (signal: string, points: number) => signals.push({ signal, points });

  if (inTitle) add("name in title", POINTS.nameInTitle);
  else if (inH1) add("name in h1 only", POINTS.nameInH1Only);
  else add("no readable title (JavaScript page)", 0);

  if (variants.includes(label)) add("domain is the name", POINTS.domainIsName);
  // "irccl.in" starts with "irc": too weak a link for short or common names.
  else if (!isAmbiguous(input.name) && variants.some((v) => label.startsWith(v))) add("domain starts with the name", POINTS.domainStartsWithName);

  if (input.searchRank === 1) add("first search result", POINTS.searchFirst);
  else if (input.searchRank !== null && input.searchRank <= 3) add("top-3 search result", POINTS.searchTop3);

  if (site.indiaHints.length) add(`India on site (${site.indiaHints.slice(0, 3).join(", ")})`, POINTS.indiaOnSite);
  if (/\.in$/.test(host)) add(".in domain", POINTS.inDomain);
  else if (foreignEnding(host)) add(`foreign domain ending (.${foreignEnding(host)})`, POINTS.foreignDomain);

  if (site.legalNames.length) add(`legal name on site (${site.legalNames[0]})`, POINTS.legalNameOnSite);
  if (mcaSite) add(`MCA register match (${mcaSite.record.cin})`, POINTS.mcaSiteMatch);
  else if (input.mcaByName) add("MCA has a company with this name", POINTS.mcaNameMatch);

  const declared = site.jsonLd.countries[0];
  if (declared) {
    const inIndia = /^(in|ind|india|bharat)$/i.test(declared);
    add(`structured data country "${declared}"`, inIndia ? POINTS.structuredDataIndia : POINTS.structuredDataForeign);
  }
  for (const hint of site.foreignHints) add(hint, POINTS.foreignLanguage);
  if (PARKED_RE.test(home.text)) add("parked or for-sale page", POINTS.parked);

  return {
    domain: host,
    website,
    title: info.title || info.siteName || info.h1,
    source: input.source,
    score: signals.reduce((sum, s) => sum + s.points, 0),
    signals,
    pages,
    site,
    mcaSite,
  };
}

// A known website (from the form or an earlier run): no scoring, just the facts
// it states about itself, for the India check.
export async function inspectKnownSite(website: string, name: string) {
  const home = await fetchPage(new URL("/", website).toString());
  const base = home ? new URL(home.url).origin : website;
  const pages = home ? [home, ...(await extraPages(base))] : [];
  const site = siteSignals(pages, name);
  return { pages, site, mcaSite: await mcaFromSite(site.cins, site.legalNames) };
}

// Up to two of the contact and about pages: they carry the address, phone and legal name.
async function extraPages(website: string): Promise<Page[]> {
  const pages: Page[] = [];
  for (const path of EXTRA_PATHS) {
    if (pages.length >= 2) break;
    const page = await fetchPage(website + path);
    if (page && !pages.some((p) => p.url === page.url)) pages.push(page);
  }
  return pages;
}

// "alchemystai.co.uk" -> "uk"; "krystelis.com" -> null; "dxora.ai" -> null.
function foreignEnding(host: string): string | null {
  const last = host.split(".").pop() ?? "";
  return last.length === 2 && last !== "in" && !GENERIC_ENDINGS.has(last) ? last : null;
}
