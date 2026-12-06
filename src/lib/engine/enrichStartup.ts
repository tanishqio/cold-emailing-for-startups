import { db } from "@/lib/db";
import { dnsCheck, type DnsInfo } from "@/lib/engine/dnsCheck";
import { extractEmails, saveEmailFindings } from "@/lib/engine/extractEmails";
import { extractFounders } from "@/lib/engine/extractFounders";
import { fetchPages, type Page } from "@/lib/engine/fetchPages";
import { findDomain, type DomainMethod } from "@/lib/engine/findDomain";
import { indiaCheck } from "@/lib/engine/indiaCheck";
import type { Snippet } from "@/lib/engine/search";
import { saveStartup } from "@/lib/engine/saveStartup";
import { FORM_SOURCE } from "@/lib/startups/addStartup";

export type EnrichResult = {
  startupId: string;
  name: string;
  domain: string | null;
  method: DomainMethod | "existing" | null;
  provider: string | null;
  pagesFetched: number;
  founders: string[];
  droppedFounders: string[];
  emailsOnSite: number;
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

// Steps 1-7 for one startup. Used by the CLI (engine/run3a.ts) and the Enrich button.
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
  let domain: string | null = null;
  let website: string | null = null;
  let method: EnrichResult["method"] = null;
  let evidence: string | null = null;
  let snippets: Snippet[] = [];
  let searchesUsed = 0;

  if (startup.website && (fromForm || !force)) {
    website = startup.website;
    domain = startup.domain ?? new URL(startup.website).hostname.replace(/^www\./, "");
    method = fromForm ? "form" : "existing";
  } else {
    const found = await findDomain(startup.name);
    ({ domain, website, evidence, snippets, searchesUsed } = found);
    method = found.method;
    flags.push(...found.flags);
  }

  // Step 2: DNS (A and MX records).
  const dns: DnsInfo | null = domain ? await dnsCheck(domain) : null;
  if (dns && !dns.hasA) flags.push("no_dns");

  // Step 3: company pages.
  const pages: Page[] = website && dns?.hasA ? await fetchPages(website) : [];
  const home = pages.find((p) => new URL(p.url).pathname === "/");
  if (website && dns?.hasA && !home) flags.push("site_unreachable");
  if (home && home.text.length < MIN_HOME_TEXT) flags.push("js_only_site");

  // Step 4: emails published on the site, saved for Part 3B.
  const emails = domain ? extractEmails(pages, domain) : [];
  if (domain && pages.length) await saveEmailFindings(domain, emails);

  // Step 5: founders and facts from the local model, with the grounding check.
  let llm: EnrichResult["llm"] = "not_run";
  let llmReason: string | null = null;
  let facts = null;
  let droppedFounders: string[] = [];
  if (pages.length || snippets.length) {
    const result = await extractFounders(startup.name, pages, snippets);
    llm = result.status;
    if (result.status === "ok") {
      facts = result.facts;
      droppedFounders = result.droppedFounders;
    } else {
      llmReason = result.reason;
    }
  }

  // Step 6: India check.
  const india = indiaCheck(facts?.city ?? null, facts?.country ?? null);
  if (india.notIndia) flags.push("not_india");

  // Step 7: save everything in one transaction.
  const saved = await saveStartup({
    startupId,
    force,
    domain,
    website,
    method: method === "existing" ? null : method,
    evidence,
    dns,
    facts,
    country: india.country,
    flags,
  });

  return {
    startupId,
    name: startup.name,
    domain,
    method,
    provider: dns?.provider ?? null,
    pagesFetched: pages.length,
    founders: facts?.founders.map((f) => f.name) ?? [],
    droppedFounders,
    emailsOnSite: emails.length,
    flags: saved.flags,
    searchesUsed,
    llm,
    llmReason,
    durationMs: Date.now() - startedAt,
  };
}
