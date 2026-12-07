import { mkdir, writeFile } from "node:fs/promises";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { dnsCheck } from "@/lib/engine/dnsCheck";
import { discoverFounders, MAX_FOUNDERS, type DiscoveryReport } from "@/lib/engine/discoverFounders";
import { emailLadder, type LadderResult } from "@/lib/engine/emailLadder";
import { OUTPUT_DIR } from "@/lib/engine/http";
import { isGoogleRedirect, searchesUsed } from "@/lib/engine/serper";

// Engine 3B for one startup: Stage 0 (find founders when the site named none),
// then Stage 1 (the email ladder). Used by the CLI and the "Find emails" button.

export type FindEmailsResult = {
  startupId: string;
  name: string;
  domain: string | null;
  founders: { name: string; foundVia: string | null; confidence: string | null; new: boolean }[];
  ignoredFounders: string[]; // founders with no source or confidence (e.g. demo data): not touched
  pattern: string | null;
  patternExamples: number;
  isCatchAll: boolean | null;
  port25Ok: boolean;
  smtpUnknown: number;
  best: { founder: string; address: string; confidence: string } | null; // address masked
  emailsByConfidence: { high: number; medium: number; low: number; none: number };
  companyEmail: string | null; // masked
  searchesUsed: number;
  durationMs: number;
  skipped: string | null;
};

const running = new Set<string>();

export async function findEmails(startupId: string, options: { skipSmtp?: boolean; force?: boolean } = {}): Promise<FindEmailsResult> {
  if (running.has(startupId)) throw new Error("Already finding emails for this startup.");
  running.add(startupId);
  try {
    return await run(startupId, options.skipSmtp ?? false, options.force ?? false);
  } finally {
    running.delete(startupId);
  }
}

async function run(startupId: string, skipSmtp: boolean, force: boolean): Promise<FindEmailsResult> {
  const startedAt = Date.now();
  const startup = await db.startup.findUniqueOrThrow({ where: { id: startupId }, include: { founders: true } });
  const searchesBefore = searchesUsed(); // every Serper request this startup makes, as billed
  const base: FindEmailsResult = {
    startupId, name: startup.name, domain: startup.domain, founders: [], ignoredFounders: [], pattern: null, patternExamples: 0,
    isCatchAll: null, port25Ok: false, smtpUnknown: 0, best: null, emailsByConfidence: { high: 0, medium: 0, low: 0, none: 0 },
    companyEmail: null, searchesUsed: 0, durationMs: 0, skipped: null,
  };
  if (!startup.domain || !startup.website) return { ...base, skipped: "no confirmed domain (run 3A first)", durationMs: Date.now() - startedAt };

  // Stage 0: when no confirmed (or hand-added) founder exists yet, or fewer than 2
  // founders are known (to find co-founders). Demo rows with no confidence don't count.
  let discovery: DiscoveryReport | null = null;
  const known = startup.founders.filter((f) => f.confidence);
  const trusted = known.filter((f) => f.confidence === "confirmed" || f.confidence === "manual");
  if (trusted.length === 0 || known.length < 2) {
    discovery = await discoverFounders({
      name: startup.name, domain: startup.domain, website: startup.website, city: startup.city,
      description: startup.description, sector: startup.sector, sourceUrls: startup.sourceUrls,
    });
    await saveFounders(startupId, discovery);
  }

  // Stage 1: the email ladder for confirmed, likely and hand-added founders.
  // Founders with no recorded confidence were not added by the engine or tagged as
  // hand-added (for example demo data); they are left alone and reported.
  const allFounders = await db.founder.findMany({ where: { startupId }, orderBy: { name: "asc" } });
  const founders = allFounders.filter((f) => f.confidence === "confirmed" || f.confidence === "likely" || f.confidence === "manual");
  const ignored = allFounders.filter((f) => !founders.includes(f)).map((f) => f.name);
  const dns = await dnsCheck(startup.domain);
  const ladder = await emailLadder({
    domain: startup.domain,
    mxHosts: dns.mxHosts,
    provider: dns.provider,
    founders: founders.map((f) => ({ id: f.id, name: f.name, confidence: f.confidence ?? "confirmed" })),
    skipSmtp,
  });
  await saveLadder(startupId, startup.domain, dns, ladder, force);

  const primary = ladder.candidates.filter((c) => c.isPrimary);
  const rank = { high: 3, medium: 2, low: 1 } as const;
  const best = [...primary].sort((a, b) => rank[b.confidence] - rank[a.confidence])[0];
  const counts = { high: 0, medium: 0, low: 0, none: 0 };
  for (const f of founders) {
    const p = primary.find((c) => c.founderId === f.id);
    counts[p ? p.confidence : "none"]++;
  }

  const result: FindEmailsResult = {
    ...base,
    founders: founders.map((f) => ({
      name: f.name,
      foundVia: f.foundVia,
      confidence: f.confidence,
      new: !!discovery?.founders.some((d) => d.name === f.name),
    })),
    ignoredFounders: ignored,
    pattern: ladder.pattern,
    patternExamples: ladder.patternExamples,
    isCatchAll: ladder.isCatchAll,
    port25Ok: ladder.port25Ok,
    smtpUnknown: ladder.smtp ? ladder.smtp.results.filter((r) => r.verdict === "unknown").length : 0,
    best: best ? { founder: founders.find((f) => f.id === best.founderId)?.name ?? "", address: masked(best.address), confidence: best.confidence } : null,
    emailsByConfidence: counts,
    companyEmail: ladder.companyEmail ? masked(ladder.companyEmail.address) : null,
    searchesUsed: searchesUsed() - searchesBefore,
    durationMs: Date.now() - startedAt,
  };
  await writeReport(startup.name, { result, discovery, ladder: { ...ladder, smtp: ladder.smtp } });
  return result;
}

// New founders from Stage 0, up to MAX_FOUNDERS in total. Hand-added and confirmed
// founders are never changed or deleted; a "likely" founder can be upgraded to
// confirmed and gain sources.
async function saveFounders(startupId: string, discovery: DiscoveryReport) {
  const existing = await db.founder.findMany({ where: { startupId } });
  let room = MAX_FOUNDERS - existing.filter((e) => e.confidence).length;
  for (const f of discovery.founders) {
    const same = existing.find((e) => samePerson(e.name, f.name));
    if (same) {
      if (same.confidence === "likely") {
        // Google redirect links are replaced by the real result URLs found this time.
        const kept = same.sourceUrls.filter((u) => !isGoogleRedirect(u));
        await db.founder.update({
          where: { id: same.id },
          data: { confidence: f.confidence, sourceUrls: [...new Set([...kept, ...f.sourceUrls])] },
        });
      }
      continue;
    }
    if (room <= 0) continue;
    room--;
    const [firstName, ...rest] = f.name.split(/\s+/);
    existing.push(await db.founder.create({
      data: {
        startupId, name: f.name, firstName, lastName: rest.join(" ") || null, role: f.role,
        foundVia: f.foundVia, confidence: f.confidence, sourceUrls: f.sourceUrls,
      },
    }));
  }
}

// "N Sudeep" and "Sudeep Nadukkandy" are the same person: every full word of the
// shorter name is in the longer one, and each initial matches another word there.
export function samePerson(a: string, b: string): boolean {
  const words = (s: string) => s.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter(Boolean);
  const [short, long] = [words(a), words(b)].sort((x, y) => x.length - y.length);
  if (!short.length) return false;
  const rest = [...long];
  for (const w of short.filter((w) => w.length > 1)) {
    const i = rest.indexOf(w);
    if (i < 0) return false;
    rest.splice(i, 1);
  }
  return short.filter((w) => w.length === 1).every((initial) => {
    const i = rest.findIndex((w) => w.startsWith(initial));
    if (i >= 0) rest.splice(i, 1);
    return i >= 0;
  });
}

// Candidates, evidence, the domain's pattern and catch-all result, and the company inbox.
async function saveLadder(startupId: string, domain: string, dns: { mxHosts: string[]; provider: string | null }, ladder: LadderResult, force: boolean) {
  await db.$transaction(async (tx) => {
    for (const c of ladder.candidates) {
      const saved = await tx.emailCandidate.upsert({
        where: { founderId_address: { founderId: c.founderId, address: c.address } },
        create: { founderId: c.founderId, address: c.address, pattern: c.pattern, status: c.status, confidence: c.confidence, isPrimary: c.isPrimary },
        update: { pattern: c.pattern, status: c.status, confidence: c.confidence, isPrimary: c.isPrimary },
      });
      // Evidence is the engine's own output: replaced on every run.
      await tx.emailEvidence.deleteMany({ where: { candidateId: saved.id } });
      if (c.evidence.length) {
        await tx.emailEvidence.createMany({
          data: c.evidence.map((e) => ({ candidateId: saved.id, type: e.type, url: e.url, snippet: e.snippet, rawResult: (e.rawResult ?? undefined) as Prisma.InputJsonValue | undefined })),
        });
      }
    }
    // Only one primary per founder: older candidates from a previous run lose the flag.
    for (const founderId of new Set(ladder.candidates.map((c) => c.founderId))) {
      const primary = ladder.candidates.find((c) => c.founderId === founderId && c.isPrimary);
      await tx.emailCandidate.updateMany({ where: { founderId, NOT: primary ? { address: primary.address } : undefined }, data: { isPrimary: false } });
    }

    const check = await tx.domainCheck.findFirst({ where: { startupId, domain }, orderBy: { checkedAt: "desc" } });
    const data = { isCatchAll: ladder.isCatchAll, port25Ok: ladder.port25Ok, pattern: ladder.pattern, patternExamples: ladder.patternExamples };
    if (check) await tx.domainCheck.update({ where: { id: check.id }, data });
    else await tx.domainCheck.create({ data: { startupId, domain, mxHosts: dns.mxHosts, provider: dns.provider, ...data } });

    if (ladder.companyEmail) {
      const startup = await tx.startup.findUniqueOrThrow({ where: { id: startupId } });
      if (!startup.companyEmail || force) {
        await tx.startup.update({ where: { id: startupId }, data: { companyEmail: ladder.companyEmail.address, companyEmailSource: ladder.companyEmail.source } });
      }
    }
  });
}

// engine/output/reports/<startup>.3b.json (git-ignored): every source, candidate, SMTP reply and reason.
async function writeReport(name: string, report: unknown) {
  const dir = `${OUTPUT_DIR}/reports`;
  await mkdir(dir, { recursive: true });
  const file = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  await writeFile(`${dir}/${file}.3b.json`, JSON.stringify(report, null, 2));
}

// Logs and results never show a full address: "jane.doe@x.com" -> "ja***@x.com".
export function masked(address: string): string {
  const [local, domain] = address.split("@");
  return `${local.slice(0, 2)}***@${domain}`;
}