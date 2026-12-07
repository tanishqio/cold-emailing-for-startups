// Engine 3B: find founders (Stage 0) and their emails (Stage 1, E1-E9).
//   npm run engine:3b -- [--limit N] [--random N] [--name "Krystelis"] [--skip-smtp] [--force]
import { db } from "@/lib/db";
import { findEmails, type FindEmailsResult } from "@/lib/engine/findEmails";

// Serper's smallest paid pack: $50 for 50,000 queries = $1.00 per 1,000 (larger
// packs go down to $0.30). Used for the cost estimate; the free tier covers this sample.
const SERPER_USD_PER_SEARCH = 1.0 / 1000;

type Args = { limit: number; random: number | null; names: string[]; skipSmtp: boolean; force: boolean };

function parseArgs(argv: string[]): Args {
  const value = (flag: string) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  return {
    limit: Number(value("--limit")) || 1000,
    random: value("--random") ? Number(value("--random")) : null,
    names: argv.flatMap((arg, i) => (arg === "--name" && argv[i + 1] ? [argv[i + 1]] : [])),
    skipSmtp: argv.includes("--skip-smtp"),
    force: argv.includes("--force"),
  };
}

// Startups with a confirmed domain. Without --force, those 3B has already done
// (a saved email candidate or company inbox) are skipped.
async function pickStartups(args: Args) {
  const done = args.force
    ? {}
    : { companyEmail: null, founders: { none: { emails: { some: {} } } } };
  const where = {
    domain: { not: null },
    ...done,
    ...(args.names.length ? { OR: args.names.map((name) => ({ name: { equals: name, mode: "insensitive" as const } })) } : {}),
  };
  const pool = await db.startup.findMany({ where, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  if (args.random) {
    const shuffled = [...pool];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const picked = shuffled.slice(0, args.random);
    console.log(`Random pick: ${picked.map((s) => s.name).join(", ")}`);
    return picked;
  }
  return pool.slice(0, args.limit);
}

function logLine(i: number, total: number, r: FindEmailsResult) {
  if (r.skipped) return console.log(`[${i}/${total}] ${r.name} | skipped: ${r.skipped}`);
  const confirmed = r.founders.filter((f) => f.confidence === "confirmed" || f.confidence === "manual").length;
  const likely = r.founders.filter((f) => f.confidence === "likely").length;
  const parts = [
    `founders ${r.founders.length} (${confirmed} confirmed, ${likely} likely)`,
    r.pattern ? `pattern ${r.pattern} (${r.patternExamples} ex)` : "pattern unknown",
    `catch-all ${r.isCatchAll === null ? "?" : r.isCatchAll ? "yes" : "no"}`,
    r.best ? `best ${r.best.address} ${r.best.confidence}` : r.companyEmail ? `company inbox ${r.companyEmail}` : "no email",
    `${Math.round(r.durationMs / 1000)}s`,
  ];
  console.log(`[${i}/${total}] ${r.name} | ${parts.join(" | ")}`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const startups = await pickStartups(args);
  if (startups.length === 0) return console.log("Nothing to do. Use --force to run again.");

  const startedAt = Date.now();
  const run = await db.engineRun.create({ data: { notes: "engine 3B" } });
  const results: FindEmailsResult[] = [];
  for (const [i, s] of startups.entries()) {
    try {
      const r = await findEmails(s.id, { skipSmtp: args.skipSmtp, force: args.force });
      results.push(r);
      logLine(i + 1, startups.length, r);
    } catch (error) {
      console.log(`[${i + 1}/${startups.length}] ${s.name} | FAILED: ${error instanceof Error ? error.message : error}`);
    }
  }

  const done = results.filter((r) => !r.skipped);
  const founders = done.flatMap((r) => r.founders);
  const count = <T extends string>(items: T[]) => items.reduce<Record<string, number>>((m, k) => ((m[k] = (m[k] ?? 0) + 1), m), {});
  const byVia = count(founders.map((f) => f.foundVia ?? "?"));
  const byConfidence = count(founders.map((f) => f.confidence ?? "?"));
  const emails = done.reduce((m, r) => ({ high: m.high + r.emailsByConfidence.high, medium: m.medium + r.emailsByConfidence.medium, low: m.low + r.emailsByConfidence.low, none: m.none + r.emailsByConfidence.none }), { high: 0, medium: 0, low: 0, none: 0 });
  const searches = done.reduce((n, r) => n + r.searchesUsed, 0);
  const catchAll = done.filter((r) => r.isCatchAll).length;
  const smtpUnknown = done.reduce((n, r) => n + r.smtpUnknown, 0);
  const notFound = done.filter((r) => !r.best && !r.companyEmail).length;
  const seconds = (Date.now() - startedAt) / 1000;
  const cost = searches * SERPER_USD_PER_SEARCH;
  const perFounder = founders.length ? { searches: searches / founders.length, seconds: seconds / founders.length } : null;

  await db.engineRun.update({
    where: { id: run.id },
    data: {
      finishedAt: new Date(),
      companies: done.length,
      foundersFound: founders.length,
      verified: emails.high,
      catchAll,
      notFound,
      searchesUsed: searches,
      estCostUsd: cost,
      notes: `engine 3B; foundVia ${JSON.stringify(byVia)}; founder confidence ${JSON.stringify(byConfidence)}; emails ${JSON.stringify(emails)}; smtpUnknown=${smtpUnknown}`,
    },
  });

  console.log("\n--- Summary ---");
  console.log(`Startups:            ${done.length} (${results.length - done.length} skipped, ${startups.length - results.length} failed)`);
  console.log(`With >= 1 founder:   ${done.filter((r) => r.founders.length).length} (new from Stage 0: ${founders.filter((f) => f.new).length} founders)`);
  console.log(`Founders by source:  ${JSON.stringify(byVia)}`);
  console.log(`Founder confidence:  ${JSON.stringify(byConfidence)}`);
  console.log(`Founder emails:      high ${emails.high}, medium ${emails.medium}, low ${emails.low}, none ${emails.none}`);
  console.log(`Company inbox only:  ${done.filter((r) => !r.best && r.companyEmail).length}`);
  console.log(`Catch-all domains:   ${catchAll}; port 25 reachable on ${done.filter((r) => r.port25Ok).length}; SMTP unknown answers: ${smtpUnknown}`);
  console.log(`Searches used:       ${searches} (est. $${cost.toFixed(3)} at $1 per 1,000)`);
  console.log(`Time:                ${Math.round(seconds)}s (${done.length ? Math.round(seconds / done.length) : 0}s per startup)`);
  if (perFounder) {
    console.log(`Per 1,000 founders:  ~${Math.round(perFounder.searches * 1000)} searches = $${(perFounder.searches * 1000 * SERPER_USD_PER_SEARCH).toFixed(2)} at $1/1k ($${(perFounder.searches * 1000 * 0.0003).toFixed(2)} at $0.30/1k), ~${((perFounder.seconds * 1000) / 3600).toFixed(1)} h one at a time; SMTP, DNS, Gravatar, Wayback, MCA and Ollama are free`);
  }
}

main()
  .catch((error) => {
    console.error("Engine 3B failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
