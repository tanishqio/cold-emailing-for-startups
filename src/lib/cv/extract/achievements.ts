import { z } from "zod";
import { llmJson } from "@/lib/cv/extract/llm";
import { groundedLine } from "@/lib/cv/extract/experience";
import { firstWords, toItems, words } from "@/lib/cv/extract/lines";

// Achievements and leadership: every bullet becomes one row with the original line and a one-line
// summary ("Winner, SIH 2025 (team lead)"). One model call writes all the summaries; each one is
// kept only if its names and numbers are in its own original line.

export type AchievementEntry = { kind: "achievement" | "leadership"; text: string; summary: string };

const WIN = /\b(win(ner|ning)?|won|rank(ed)?|top\s*\d+|finalist|semi-?finalist|selected|award(ed)?|medal|prize|podium|placed|1st|2nd|3rd|scholar(ship)?|certified|qualified|cleared|AIR)\b/i;
const LEAD = /\b(lead(er|ing)?|led|head|captain|president|vice[- ]president|representative|coordinator|organi[sz](er|ed)|secretary|founder|mentor(ed)?|volunteer(ed)?|core team|chair|ambassador|convenor|managed)\b/i;

function kindOf(line: string, sectionKind: "achievements" | "leadership"): AchievementEntry["kind"] {
  if (sectionKind === "leadership") return "leadership";
  if (WIN.test(line)) return "achievement";
  return LEAD.test(line) ? "leadership" : "achievement";
}

const schema = z.object({ summaries: z.array(z.string()) });

const SYSTEM = `You shorten achievement and leadership lines from a CV.
Write one summary per numbered line, in the same order, at most 12 words each, like "Winner, Smart India Hackathon 2025 (team lead)".
Use only words, names and numbers from that line. Reply with JSON only: {"summaries": [...]}`;

export async function extractAchievements(
  groups: { kind: "achievements" | "leadership"; lines: string[] }[],
): Promise<AchievementEntry[]> {
  const rows = groups.flatMap((g) =>
    toItems(g.lines, true)
      .map((item) => item.text)
      .filter((text) => words(text) >= 2)
      .map((text) => ({ kind: kindOf(text, g.kind), text })),
  );
  if (rows.length === 0) return [];

  const answer = await llmJson(schema, SYSTEM, rows.map((r, i) => `${i + 1}. ${r.text}`).join("\n"));
  return rows.map((row, i) => {
    const line = answer?.summaries.length === rows.length ? answer.summaries[i]?.trim().replace(/\.$/, "") : null;
    // A summary ending in a stray number ("... (team lead) 6") is the model losing track: use the fallback.
    const ok = !!line && groundedLine(line, row.text, 14) && !/\s\d+$/.test(line);
    return { ...row, summary: ok ? line : firstWords(row.text.split(/[:;]\s/)[0], 12) };
  });
}
