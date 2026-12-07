// Founder precision and recall by source (foundVia), against hand-checked
// founders in engine/eval/gold3b.json. No email addresses are stored there.
//   npm run engine:eval3b
import { readFile } from "node:fs/promises";
import { db } from "@/lib/db";

type Gold = { name: string; founders: string[]; wrongFounders?: string[]; unsure?: string[]; note?: string };
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

async function main() {
  const gold = JSON.parse(await readFile("engine/eval/gold3b.json", "utf8")).startups as Gold[];
  const byVia: Record<string, { right: number; wrong: number }> = {};
  let missed = 0;
  let expectedTotal = 0;

  for (const g of gold) {
    const s = await db.startup.findFirst({ where: { name: { equals: g.name, mode: "insensitive" } }, include: { founders: true } });
    if (!s) continue;
    const expected = g.founders.map(norm);
    expectedTotal += expected.length;
    const unsure = (g.unsure ?? []).map(norm);
    const lines: string[] = [];
    // Founders without a confidence were not made by the engine (e.g. demo rows), so they are not scored.
    const scored = s.founders.filter((f) => f.confidence);
    for (const f of scored) {
      if (unsure.includes(norm(f.name))) {
        lines.push(`${f.name} [${f.foundVia}/${f.confidence}] unsure (not scored)`);
        continue;
      }
      const via = f.foundVia ?? "?";
      byVia[via] ??= { right: 0, wrong: 0 };
      const ok = expected.includes(norm(f.name));
      byVia[via][ok ? "right" : "wrong"]++;
      lines.push(`${f.name} [${via}/${f.confidence}] ${ok ? "ok" : "WRONG"}`);
    }
    const foundNames = scored.map((f) => norm(f.name));
    const miss = expected.filter((e) => !foundNames.includes(e));
    missed += miss.length;
    console.log(`${g.name.padEnd(20)} ${lines.join("; ") || "no founders"}${miss.length ? ` | missed: ${miss.join(", ")}` : ""}`);
  }

  console.log("\n--- Founder precision by source ---");
  let right = 0;
  let wrong = 0;
  for (const [via, c] of Object.entries(byVia)) {
    right += c.right;
    wrong += c.wrong;
    console.log(`${via.padEnd(10)} ${c.right} right, ${c.wrong} wrong (precision ${Math.round((100 * c.right) / (c.right + c.wrong || 1))}%)`);
  }
  console.log(`All:       precision ${Math.round((100 * right) / (right + wrong || 1))}%, recall ${Math.round((100 * right) / (expectedTotal || 1))}% (${missed} missed)`);
}

main()
  .catch((error) => {
    console.error("Eval failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
