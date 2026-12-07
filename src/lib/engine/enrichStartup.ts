import { db } from "@/lib/db";
import { dnsCheck, type DnsInfo } from "@/lib/engine/dnsCheck";
import { extractEmails, saveEmailFindings } from "@/lib/engine/extractEmails";
import { extractFounders, type CompanyFacts, type DroppedFounder } from "@/lib/engine/extractFounders";
import { fetchPages, type Page } from "@/lib/engine/fetchPages";
import { findDomain, type DomainMethod } from "@/lib/engine/findDomain";
import { decideCountry } from "@/lib/engine/indiaCheck";
import { mcaByName, mcaEnabled, mcaFromSite, type McaMatch } from "@/lib/engine/mca";
import { writeReport } from "@/lib/engine/report";
import { saveStartup } from "@/lib/engine/saveStartup";
import { inspectKnownSite, type Candidate } from "@/lib/engine/scoreCandidate";
import { siteSignals } from "@/lib/engine/siteSignals";
import { FORM_SOURCE } from "@/lib/startups/addStartup";

export type EnrichResult = {
  startupId: string;
  name: string;
  // confirmed: the engine chose a site; kept: the website was already known;
  // needs_review: a likely site, but not certain enough; not_found: nothing good enough.
  decision: "confirmed" | "kept" | "needs_review" | "not_found";
  domain: string | null;
  method: DomainMethod | "existing" | null;
  score: number | null;
  reviewCandidates: { domain: string; score: number }[];
  provider: string | null;
  pagesFetched: number;
  founders: string[];
  droppedFounders: DroppedFounder[];
  emailsOnSite: number;
  mca: { cin: string; legalName: string; state: string; via: McaMatch["via"] } | null;
  country: string | null;
  countryBasis: string;
  flags: string[];
  searchesUsed: number;
  llm: "ok" | "skipped" | "failed" | "not_run";
  llmReason: string | null;
  durationMs: number;
};

// A homepage with less visible text than this is probably built by JavaScript.
const MIN_HOME_TEXT = 300;

// Startups being enriched right now in this process, so a double click does not run twice.
const running = new Set<string>();

// Steps 1-8 for one startup (see docs/engine-3a.md). Used by the CLI and the Enrich button.
export async function enrichStartup(startupId: string, options: { force?: boolean } = {}): Promise<EnrichResult> {
  if (running.has(startupId)) throw new Error("This startup is already being enriched.");
  running.add(startupId);
  try {
    return await run(startupId, options.force ?? false);
  } finally {
    running.delete(startupId);
  }
}

async function run(startupId: string, force: boolean): Promise<EnrichResult> {
  const startedAt = Date.now();
  const startup = await db.startup.findUniqueOrThrow({ where: { id: startupId } });
  const flags: string[] = [];

  // Step 1: the domain. A website from the form, or one set before (without --force), is kept.
  const fromForm = startup.sourceUrls.includes(FORM_SOURCE);
  let decision: EnrichResult["decision"];
  let domain: string | null = null;
  let website: string | null = null;
  let method: EnrichResult["method"] = null;
  let chosen: Candidate | null = null;
  let candidates: Candidate[] = [];
  let knownPages: Page[] = [];
  let mcaSite: McaMatch | null = null;
  let mcaName: McaMatch | null = null;
  let searchesUsed = 0;

  if (startup.website && (fromForm || !force)) {
    decision = "kept";
    website = startup.website;
    domain = startup.domain ?? new URL(startup.website).hostname.replace(/^www\./, "");
    method = fromForm ? "form" : "existing";
    const known = await inspectKnownSite(website, startup.name);
    knownPages = known.pages;
    mcaSite = known.mcaSite;
  } else {
    const found = await findDomain(startup.name);
    decision = found.status;
    candidates = found.candidates;
    mcaName = found.mcaByName;
    searchesUsed = found.searchesUsed;
    flags.push(...found.flags);
    // Only a confirmed site is used. A "needs review" site is recorded, not trusted.
    if (found.status === "confirmed" && found.chosen) {
      chosen = found.chosen;
      domain = chosen.domain;
      website = chosen.website;
      method = chosen.source;
      knownPages = chosen.pages;
      mcaSite = chosen.mcaSite;
    }
  }

  // Step 2: DNS (A and MX records).
  const dns: DnsInfo | null = domain ? await dnsCheck(domain) : null;
  if (dns && !dns.hasA) flags.push("no_dns");

  // Step 3: company pages.
  const pages: Page[] = website && dns?.hasA ? await fetchPages(website, knownPages) : [];
  const home = pages.find((p) => new URL(p.url).pathname === "/");
  if (website && dns?.hasA && !home) flags.push("site_unreachable");
  if (home && home.text.length < MIN_HOME_TEXT) flags.push("js_only_site");

  // Step 4: what the site states about itself (CIN, legal name, schema.org data),
  // checked in the MCA register. The privacy and terms pages often carry the CIN.
  const site = siteSignals(pages, startup.name);
  if (!mcaSite && pages.length) mcaSite = await mcaFromSite(site.cins, site.legalNames);
  if (!mcaSite && !mcaName && domain && mcaEnabled()) mcaName = await mcaByName(startup.name);

  // Step 5: emails published on the site, saved for Part 3B.
  const emails = domain ? extractEmails(pages, domain) : [];
  if (domain && pages.length) await saveEmailFindings(domain, emails);

  // Step 6: founders and facts, only from the company's own pages of a confirmed site.
  let llm: EnrichResult["llm"] = "not_run";
  let llmReason: string | null = domain ? null : "no confirmed website";
  let facts: CompanyFacts | null = null;
  let droppedFounders: DroppedFounder[] = [];
  if (pages.length) {
    const result = await extractFounders(startup.name, pages, site.jsonLd.founders);
    llm = result.status;
    if (result.status === "ok") {
      facts = result.facts;
      droppedFounders = result.droppedFounders;
    } else {
      llmReason = result.reason;
    }
  }
  if (facts && !facts.city && site.jsonLd.localities[0]) facts.city = site.jsonLd.localities[0];

  // Step 7: India check: MCA register first, then the site's own data, then the rest.
  const country = decideCountry({
    mcaSite: mcaSite?.record ?? null,
    mcaByName: mcaName?.record ?? null,
    site: pages.length ? site : null,
    factCity: facts?.city ?? null,
    factCountry: facts?.country ?? null,
  });
  if (country.notIndia) flags.push("not_india");

  // Step 8: save everything in one transaction, plus a report file with the reasons.
  const reviewCandidates =
    decision === "needs_review" ? candidates.slice(0, 2).map((c) => ({ domain: c.domain, score: c.score })) : [];
  const mca = mcaSite ?? mcaName;
  const labels = [
    ...(method && method !== "existing" ? [`engine: domain via ${method}${chosen ? ` (score ${chosen.score})` : ""}`] : []),
    ...(reviewCandidates.length
      ? [`engine: needs review - ${reviewCandidates.map((c) => `${c.domain} (score ${c.score})`).join(", ")}`]
      : []),
    ...(mca
      ? [`mca: ${mca.via === "name_guess" ? "possible match " : ""}${mca.record.cin} ${mca.record.legalName}, ${mca.record.state}${mca.via === "name_guess" ? " (same name, not linked to the site)" : " (named on the site)"}`]
      : []),
  ];

  const saved = await saveStartup({
    startupId,
    force,
    domain: decision === "kept" ? null : domain,
    website: decision === "kept" ? null : website,
    evidenceUrl: chosen?.website ?? null,
    labels,
    dns,
    facts,
    country: country.country,
    flags,
  });

  const result: EnrichResult = {
    startupId,
    name: startup.name,
    decision,
    domain,
    method,
    score: chosen?.score ?? null,
    reviewCandidates,
    provider: dns?.provider ?? null,
    pagesFetched: pages.length,
    founders: facts?.founders.map((f) => f.name) ?? [],
    droppedFounders,
    emailsOnSite: emails.length,
    mca: mca ? { cin: mca.record.cin, legalName: mca.record.legalName, state: mca.record.state, via: mca.via } : null,
    country: country.country,
    countryBasis: country.basis,
    flags: saved.flags,
    searchesUsed,
    llm,
    llmReason,
    durationMs: Date.now() - startedAt,
  };
  await writeReport(result, candidates, facts, site);
  return result;
}
