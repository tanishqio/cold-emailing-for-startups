import { mkdir, writeFile } from "node:fs/promises";
import type { EnrichResult } from "@/lib/engine/enrichStartup";
import type { CompanyFacts } from "@/lib/engine/extractFounders";
import { OUTPUT_DIR } from "@/lib/engine/http";
import type { Candidate } from "@/lib/engine/scoreCandidate";
import type { SiteSignals } from "@/lib/engine/siteSignals";

// One JSON file per startup with every score and reason, so each decision can be
// checked by hand: engine/output/reports/<startup>.json (git-ignored).
export async function writeReport(result: EnrichResult, candidates: Candidate[], facts: CompanyFacts | null, site: SiteSignals) {
  const dir = `${OUTPUT_DIR}/reports`;
  await mkdir(dir, { recursive: true });
  const report = {
    ...result,
    candidates: candidates.map((c) => ({ domain: c.domain, source: c.source, title: c.title, score: c.score, signals: c.signals })),
    siteSignals: { cins: site.cins, legalNames: site.legalNames, indiaHints: site.indiaHints, foreignHints: site.foreignHints, structuredData: site.jsonLd },
    founders: facts?.founders ?? [],
    generatedAt: new Date().toISOString(),
  };
  const file = result.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || result.startupId;
  await writeFile(`${dir}/${file}.json`, JSON.stringify(report, null, 2));
}
