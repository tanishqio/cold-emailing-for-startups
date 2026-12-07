// Compares what engine 3A saved with the hand-checked answers in engine/eval/gold3a.json.
//   npm run engine:eval
import { readFile } from "node:fs/promises";
import { db } from "@/lib/db";

type Gold = {
  name: string;
  domain?: string[];
  wrongDomains?: string[];
  founders?: string[];
  wrongFounders?: string[];
  india?: boolean;
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

async function main() {
  const gold = JSON.parse(await readFile("engine/eval/gold3a.json", "utf8")).startups as Gold[];
  const domains = { correct: 0, wrong: 0, review: 0, notFound: 0 };
  const founders = { tp: 0, fp: 0, fn: 0 };
  const india = { right: 0, wrong: 0 };
  let notRun = 0;

  for (const g of gold) {
    const s = await db.startup.findFirst({ where: { name: { equals: g.name, mode: "insensitive" } }, include: { founders: true } });
    if (!s?.enrichedAt) {
      notRun++;
      console.log(`${g.name.padEnd(18)} not enriched yet`);
      continue;
    }
    const flags = s.engineNote?.split(",") ?? [];
    const lines: string[] = [];

    // Domain: right, wrong, or the engine held back (needs review / not found).
    if (g.domain || g.wrongDomains) {
      const isWrong = s.domain && (g.wrongDomains?.includes(s.domain) || (g.domain && !g.domain.includes(s.domain)));
      if (!s.domain) {
        if (flags.includes("needs_review")) domains.review++;
        else domains.notFound++;
        lines.push(flags.includes("needs_review") ? "domain: held for review" : "domain: none");
      } else if (isWrong) {
        domains.wrong++;
        lines.push(`domain: WRONG (${s.domain})`);
      } else if (g.domain) {
        domains.correct++;
        lines.push(`domain: ok (${s.domain})`);
      } else {
        lines.push(`domain: ${s.domain} (not labelled)`);
      }
    }

    // Founders: precision and recall against the site's own list.
    const found = s.founders.map((f) => norm(f.name));
    if (g.founders) {
      const expected = g.founders.map(norm);
      const tp = found.filter((f) => expected.includes(f)).length;
      founders.tp += tp;
      founders.fp += found.length - tp;
      founders.fn += expected.length - tp;
      lines.push(`founders: ${tp}/${expected.length} found, ${found.length - tp} extra`);
    } else if (g.wrongFounders) {
      const bad = found.filter((f) => g.wrongFounders!.map(norm).includes(f)).length;
      founders.fp += bad;
      lines.push(bad ? `founders: ${bad} WRONG` : "founders: no wrong ones");
    }

    if (g.india !== undefined) {
      const saysIndia = s.country === "India" && !flags.includes("not_india");
      if (saysIndia === g.india) india.right++;
      else india.wrong++;
      lines.push(`india: ${saysIndia === g.india ? "ok" : "WRONG"} (${s.country ?? "?"})`);
    }
    console.log(`${g.name.padEnd(18)} ${lines.join(" | ")}`);
  }

  const decided = domains.correct + domains.wrong;
  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "n/a");
  console.log("\n--- Scores ---");
  console.log(`Domains: ${domains.correct} right, ${domains.wrong} wrong, ${domains.review} held for review, ${domains.notFound} not found`);
  console.log(`  precision ${pct(domains.correct, decided)} (of the domains it saved, how many are right)`);
  console.log(`Founders: ${founders.tp} right, ${founders.fp} wrong or extra, ${founders.fn} missed`);
  console.log(`  precision ${pct(founders.tp, founders.tp + founders.fp)}, recall ${pct(founders.tp, founders.tp + founders.fn)}`);
  console.log(`India check: ${india.right} right, ${india.wrong} wrong`);
  if (notRun) console.log(`Not enriched yet: ${notRun}`);
}

main()
  .catch((error) => {
    console.error("Eval failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
