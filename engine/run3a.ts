// Engine 3A: find each startup's official domain and its founders.
//   npm run engine:3a -- [--limit 60] [--random 10] [--name "Krystelis"] [--force]
import { db } from "@/lib/db";
import { enrichStartup, type EnrichResult } from "@/lib/engine/enrichStartup";
import { mcaRequestCount } from "@/lib/engine/mca";

type Args = { limit: number; random: number | null; names: string[]; force: boolean };

function parseArgs(argv: string[]): Args {
  const value = (flag: string) => {
    const i = argv.indexOf(flag);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  return {
    limit: Number(value("--limit")) || 60,
    random: value("--random") ? Number(value("--random")) : null,
    // --name can be given more than once.
    names: argv.flatMap((arg, i) => (arg === "--name" && argv[i + 1] ? [argv[i + 1]] : [])),
    force: argv.includes("--force"),
  };
}

async function pickStartups(args: Args) {
  // Without --force, only startups the engine has not enriched yet.
  const notEnriched = args.force ? {} : { enrichedAt: null };
  if (args.names.length) {
    return db.startup.findMany({
      where: {
        ...notEnriched,
        OR: args.names.map((name) => ({ name: { equals: name, mode: "insensitive" as const } })),
      },
    });
  }
  const pool = await db.startup.findMany({
    where: notEnriched,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  if (args.random) {
    const shuffled = shuffle(pool).slice(0, args.random);
    console.log(`Random pick: ${shuffled.map((s) => s.name).join(", ")}`);
    return shuffled;
  }
  return pool.slice(0, args.limit);
}

// Fisher-Yates shuffle, so every startup is equally likely to be picked.
function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function logLine(i: number, total: number, r: EnrichResult) {
  const domain =
    r.decision === "needs_review"
      ? `needs review (${r.reviewCandidates.map((c) => `${c.domain} ${c.score}`).join(", ")})`
      : r.domain
        ? `${r.domain} (${r.method}${r.score !== null ? `, score ${r.score}` : ""})`
        : "no domain";
  const llm = r.llm === "ok" ? `${r.founders.length} founders` : `founders ${r.llm}${r.llmReason ? `: ${r.llmReason}` : ""}`;
  const mca = r.mca ? `MCA ${r.mca.via === "name_guess" ? "name match" : "verified"} (${r.mca.state})` : "no MCA match";
  const parts = [domain, `${r.pagesFetched} pages`, llm, `${r.emailsOnSite} email on site`, r.provider ?? "no MX", mca, `country ${r.country ?? "?"}`, ...(r.flags.length ? [r.flags.join(",")] : [])];
  console.log(`[${i}/${total}] ${r.name} -> ${parts.join(" | ")}`);
}

function countFlags(results: EnrichResult[]) {
  const counts: Record<string, number> = {};
  for (const flag of results.flatMap((r) => r.flags)) counts[flag] = (counts[flag] ?? 0) + 1;
  return counts;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const startups = await pickStartups(args);
  if (startups.length === 0) {
    console.log("Nothing to do: the selected startups are already enriched. Use --force to run them again.");
    return;
  }

  const startedAt = Date.now();
  const run = await db.engineRun.create({ data: {} });
  const results: EnrichResult[] = [];

  for (const [i, startup] of startups.entries()) {
    try {
      const result = await enrichStartup(startup.id, { force: args.force });
      results.push(result);
      logLine(i + 1, startups.length, result);
    } catch (error) {
      // One failure never stops the run.
      console.log(`[${i + 1}/${startups.length}] ${startup.name} -> FAILED: ${error instanceof Error ? error.message : error}`);
    }
  }

  const flags = countFlags(results);
  const withDomain = results.filter((r) => r.domain);
  const byMethod: Record<string, number> = {};
  for (const r of withDomain) byMethod[r.method ?? "?"] = (byMethod[r.method ?? "?"] ?? 0) + 1;
  const founders = results.reduce((sum, r) => sum + r.founders.length, 0);
  const searches = results.reduce((sum, r) => sum + r.searchesUsed, 0);
  const seconds = Math.round((Date.now() - startedAt) / 1000);

  await db.engineRun.update({
    where: { id: run.id },
    data: {
      finishedAt: new Date(),
      companies: withDomain.length,
      foundersFound: founders,
      searchesUsed: searches,
      notes: `processed=${results.length}/${startups.length}; ` + Object.entries(flags).map(([k, v]) => `${k}=${v}`).join("; "),
    },
  });

  console.log("\n--- Summary ---");
  console.log(`Processed:          ${results.length}/${startups.length} (${startups.length - results.length} failed)`);
  console.log(`Domains found:      ${withDomain.length} ${JSON.stringify(byMethod)}`);
  console.log(`No website:         ${flags.no_website ?? 0}`);
  console.log(`Ambiguous name:     ${flags.ambiguous_name ?? 0}`);
  console.log(`Not India:          ${flags.not_india ?? 0}`);
  console.log(`JS-only site:       ${flags.js_only_site ?? 0}`);
  console.log(`Needs review:       ${flags.needs_review ?? 0}`);
  console.log(`MCA verified:       ${results.filter((r) => r.mca && r.mca.via !== "name_guess").length} (name-only matches: ${results.filter((r) => r.mca?.via === "name_guess").length}, register lookups: ${mcaRequestCount()})`);
  console.log(`Founders found:     ${founders}`);
  console.log(`Startups, 0 founders: ${results.filter((r) => r.founders.length === 0).length}`);
  console.log(`Searches used:      ${searches}`);
  console.log(`Time taken:         ${seconds}s`);
}

main()
  .catch((error) => {
    console.error("Engine failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
