import { readFile } from "node:fs/promises";
import { isNeverFetch } from "@/lib/engine/blocklist";
import { nameParts, patternOf, isGeneric } from "@/lib/engine/emailPatterns";
import { extractFounders, norm } from "@/lib/engine/extractFounders";
import { fetchPage, type Page } from "@/lib/engine/fetchPages";
import {
  aboutCompany,
  claimsFromTexts,
  claimsFromTitles,
  companyHints,
  type DroppedClaim,
  type FounderClaim,
  type TextSource,
  type Via,
} from "@/lib/engine/founderClaims";
import { OUTPUT_DIR } from "@/lib/engine/http";
import { isOpenableSource, searchHits, usableForFounders, type SearchHit } from "@/lib/engine/serper";
import { fetchWayback } from "@/lib/engine/wayback";

// Stage 0: find founders for a startup with no confirmed founder, or fewer than 2.
// F2 search results -> F3 trusted third-party pages -> F4 Wayback copies of the
// company's own pages, with F5 (personal emails on the site) as corroboration.

export type FoundFounder = {
  name: string;
  role: string;
  foundVia: Via;
  confidence: "confirmed" | "likely";
  sourceUrls: string[];
  reasons: string[];
};

export type DiscoveryReport = {
  steps: string[];
  claims: FounderClaim[];
  dropped: DroppedClaim[];
  founders: FoundFounder[];
};

type StartupInput = {
  name: string;
  domain: string;
  website: string;
  city: string | null;
  description: string | null;
  sector: string | null;
  sourceUrls: string[];
};

export const MAX_FOUNDERS = 3;
const MAX_TRUSTED_PAGES = 3;
const NEWS_HOSTS = ["yourstory.com", "inc42.com", "entrackr.com", "economictimes.indiatimes.com", "techcrunch.com", "vccircle.com", "thehindubusinessline.com"];
const ACCELERATOR_HOSTS = ["ycombinator.com", "producthunt.com", "startupindia.gov.in"];
const ACCELERATOR_RE = /e-?cell|incubat|accelerat|\.ac\.in$|\.edu$/;
const VIA_STRENGTH: Via[] = ["wayback", "accelerator", "news", "search"];

export async function discoverFounders(s: StartupInput): Promise<DiscoveryReport> {
  const report: DiscoveryReport = { steps: [], claims: [], dropped: [], founders: [] };
  const hints = companyHints(s);
  const siteLocals = await siteEmailLocals(s.domain);
  let siteText: string | null = null; // the current site's about pages, loaded only if needed

  const decide = async () => {
    siteText ??= await currentSiteText(s.website);
    report.founders = confirm(report.claims, siteLocals, siteText, s.domain);
    return report.founders.some((f) => f.confidence === "confirmed");
  };

  // F2: search results, read from the API only.
  const hits: SearchHit[] = [];
  const queries = [`"${s.name}" founder OR co-founder OR CEO`, ...(hints.legalName ? [`"${hints.legalName}" director founder`] : [])];
  for (const query of queries) {
    const found = await searchHits(query);
    if (found) hits.push(...found.filter((h) => usableForFounders(h) && !hits.some((x) => x.link === h.link)));
  }
  report.steps.push(`F2: ${queries.length} search(es), ${hits.length} results`);
  const results = hits.map((h) => ({ ...h, text: `${h.title}. ${h.snippet}` }));
  const ownSite = (host: string) => host === s.domain || host.endsWith("." + s.domain);
  const aboutUs = results.filter((r) => ownSite(r.host) || aboutCompany(r.text, hints).length > 0);
  // Results about a same-name company are dropped before any extraction.
  for (const r of results) if (!aboutUs.includes(r)) report.dropped.push({ name: "-", reason: "result not about our company", sourceUrl: r.link });

  report.claims.push(...claimsFromTitles(s.name, aboutUs));
  const snippetSources: TextSource[] = aboutUs.map((r) => ({ url: r.link, host: r.host, text: r.text, via: "search" }));
  const fromSnippets = await claimsFromTexts(s.name, snippetSources);
  report.claims.push(...fromSnippets.claims);
  report.dropped.push(...fromSnippets.dropped);
  if (await decide()) return finish(report, "confirmed after F2");

  // F3: trusted third-party pages from the same results, if robots.txt allows.
  const trusted = hits.filter((h) => !h.approximate && viaFor(h.host) && !isNeverFetch(h.host)).slice(0, MAX_TRUSTED_PAGES);
  const pageSources: TextSource[] = [];
  for (const h of trusted) {
    const page = await fetchPage(h.link);
    if (!page || !aboutCompany(page.text, hints).length) continue;
    pageSources.push({ url: page.url, host: h.host, text: aroundName(page.text, s.name), via: viaFor(h.host)! });
  }
  report.steps.push(`F3: ${trusted.length} trusted page(s) tried, ${pageSources.length} about our company`);
  const fromPages = await claimsFromTexts(s.name, pageSources);
  report.claims.push(...fromPages.claims);
  report.dropped.push(...fromPages.dropped);
  if (await decide()) return finish(report, "confirmed after F3");

  // F4: older copies of the company's own about/team pages.
  const snapshots: Page[] = await fetchWayback(s.domain);
  report.steps.push(`F4: ${snapshots.length} Wayback snapshot(s)`);
  if (snapshots.length) {
    const result = await extractFounders(s.name, snapshots, []);
    if (result.status === "ok") {
      for (const f of result.facts.founders) {
        report.claims.push({ name: f.name, role: f.role ?? "Founder", quote: f.evidence ?? f.name, via: "wayback", sourceUrl: f.sourceUrls[0], sourceHost: "web.archive.org" });
      }
      for (const d of result.droppedFounders) report.dropped.push({ name: d.name, reason: d.reason, sourceUrl: "wayback" });
    }
  }
  await decide();
  return finish(report, "done");
}

function finish(report: DiscoveryReport, note: string) {
  report.steps.push(note);
  return report;
}

// Confirmed = 2 independent sources (different domains) agree, or 1 source plus
// company evidence (a Wayback copy of their own page, the name on the current
// site, or a personal email on the site that matches the first name).
// Likely = a single source that passed the grounding rules.
function confirm(claims: FounderClaim[], siteLocals: string[], siteText: string, domain: string): FoundFounder[] {
  const people = new Map<string, FounderClaim[]>();
  for (const c of claims) {
    const key = norm(c.name);
    people.set(key, [...(people.get(key) ?? []), c]);
  }

  const founders: FoundFounder[] = [];
  for (const [key, list] of people) {
    const hosts = new Set(list.map((c) => c.sourceHost));
    const reasons: string[] = [];
    // Sources must include a page a person can open (not only Google redirect links).
    const openable = list.some((c) => isOpenableSource(c.sourceUrl));
    if (hosts.size >= 2 && openable) reasons.push(`${hosts.size} independent sources (${[...hosts].join(", ")})`);
    if (list.some((c) => c.via === "wayback")) reasons.push("named on an archived copy of the company's own page");
    if (list.some((c) => (c.sourceHost === domain || c.sourceHost.endsWith("." + domain)) && isOpenableSource(c.sourceUrl))) reasons.push("named on the company's own site (a page 3A did not read)");
    if (siteText.includes(key)) reasons.push("name appears on the company's current site");
    const parts = nameParts(list[0].name);
    const email = parts && siteLocals.find((l) => patternOf(l, parts) !== null);
    if (email) reasons.push(`site email ${email}@ matches the name`);

    founders.push({
      name: list[0].name,
      role: list[0].role,
      foundVia: VIA_STRENGTH.find((v) => list.some((c) => c.via === v)) ?? "search",
      confidence: reasons.length ? "confirmed" : "likely",
      sourceUrls: [...new Set(list.map((c) => c.sourceUrl))],
      reasons: reasons.length ? reasons : [hosts.size >= 2 ? "no source that can be opened (Google hid the links)" : "one source only"],
    });
  }
  return founders
    .sort((a, b) => (a.confidence === b.confidence ? b.sourceUrls.length - a.sourceUrls.length : a.confidence === "confirmed" ? -1 : 1))
    .slice(0, MAX_FOUNDERS);
}

function viaFor(host: string): Via | null {
  const is = (list: string[]) => list.some((h) => host === h || host.endsWith("." + h));
  if (is(NEWS_HOSTS)) return "news";
  if (is(ACCELERATOR_HOSTS) || ACCELERATOR_RE.test(host)) return "accelerator";
  return null;
}

// Long articles: only the text around each mention of the startup goes to the model.
function aroundName(text: string, name: string): string {
  const lower = text.toLowerCase();
  const n = name.toLowerCase();
  const parts: string[] = [];
  for (let i = lower.indexOf(n); i >= 0 && parts.length < 3; i = lower.indexOf(n, i + 700)) {
    parts.push(text.slice(Math.max(0, i - 700), i + 700));
  }
  return (parts.length ? parts.join(" … ") : text.slice(0, 2000)).slice(0, 3000);
}

// Personal (non-generic) addresses 3A found on the site: name hints and pattern examples.
export async function siteEmailLocals(domain: string): Promise<string[]> {
  return (await siteEmails(domain)).map((e) => e.email.split("@")[0]).filter((l) => !isGeneric(l));
}

export async function siteEmails(domain: string): Promise<{ email: string; url: string }[]> {
  try {
    const file = JSON.parse(await readFile(`${OUTPUT_DIR}/${domain}.emails.json`, "utf8")) as { emails: { email: string; url: string }[] };
    return file.emails;
  } catch {
    return [];
  }
}

async function currentSiteText(website: string): Promise<string> {
  const texts: string[] = [];
  for (const path of ["/", "/about", "/about-us", "/team"]) {
    const page = await fetchPage(new URL(path, website).toString());
    if (page) texts.push(norm(page.text));
  }
  return texts.join(" ");
}
