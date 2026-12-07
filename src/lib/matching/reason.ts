import { ungroundedTerms } from "@/lib/grounding";
import { chat } from "@/lib/ollama";
import { displayTerm } from "@/lib/matching/display";
import { founderRoleKind } from "@/lib/matching/roles";
import type { SharedFact, UserFacts } from "@/lib/matching/types";

// The one-line "why this person" reason. Built from a template using only the shared facts,
// so it is always true. The local model may smooth the wording, but its sentence is only kept
// when every college, company and skill in it is one of the shared facts.

type ReasonInput = { founderName: string; founderRole: string; startupName: string; sharedFacts: SharedFact[] };

function joinAnd(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// One clause per kind of fact, strongest first: college, company, skills, sector, location.
function clauses(facts: SharedFact[]): string[] {
  const list: string[] = [];
  const college = facts.find((f) => f.kind === "college");
  if (college) {
    list.push(
      college.detail === "same years"
        ? `you both studied at ${college.label} around the same time`
        : `you both studied at ${college.label}`,
    );
  }
  const company = facts.find((f) => f.kind === "company");
  if (company) list.push(`you both worked at ${company.label}`);

  const skills = facts.filter((f) => f.kind === "skill");
  const direct = skills.filter((f) => !f.detail).slice(0, 2);
  if (direct.length > 0) {
    list.push(`their team works with ${joinAnd(direct.map((f) => f.label))}, which you know`);
  } else if (skills[0]) {
    list.push(`their work on ${displayTerm(skills[0].detail!)} fits your ${skills[0].label}`);
  }

  const sector = facts.find((f) => f.kind === "sector");
  if (sector) {
    list.push(sector.detail === "exact" ? `they build in ${sector.label}, a sector you picked` : `their work is close to ${sector.label}, a sector you picked`);
  }
  const location = facts.find((f) => f.kind === "location");
  if (location) list.push(list.length === 0 ? `they are based in ${location.label}, where you want to work` : `they are based in ${location.label}`);
  return list;
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// "You both studied at IIT Delhi, and their team works with React and Node.js, which you know."
export function templateReason({ founderRole, sharedFacts }: ReasonInput): string {
  const parts = clauses(sharedFacts).slice(0, 2);
  if (parts.length === 0) {
    return founderRoleKind(founderRole) === "tech"
      ? "No shared background found yet. Ranked on role: as a technical founder, they lead the team you want to join."
      : "No shared background found yet. Ranked on role and how reachable they are.";
  }
  return `${capitalise(parts.join(", and "))}.`;
}

// Asks the local model to reword the template. Returns the template if the model is down
// or writes anything that is not in the shared facts.
export async function smoothReason(input: ReasonInput, user: UserFacts): Promise<{ reason: string; smoothed: boolean }> {
  const template = templateReason(input);
  if (input.sharedFacts.length === 0) return { reason: template, smoothed: false };

  const facts = input.sharedFacts.map((f) => `- ${f.kind}: ${f.label}${f.detail ? ` (${f.detail})` : ""}`).join("\n");
  let output: string;
  try {
    output = await chat(
      [
        {
          role: "system",
          content:
            "You rewrite one sentence so it reads naturally. Speak to the reader as 'you' and refer to the founder as 'they'. " +
            "Use only the facts given. Do not add any name, college, company, skill, sector or number that is not in the facts. " +
            "Reply with the sentence only, at most 30 words.",
        },
        { role: "user", content: `Facts:\n${facts}\n\nSentence: ${template}` },
      ],
      { temperature: 0.3, timeoutMs: 20000 },
    );
  } catch {
    return { reason: template, smoothed: false };
  }

  const sentence = output.trim().replace(/^["']|["']$/g, "");
  const allowed = [template, ...input.sharedFacts.flatMap((f) => [f.label, f.detail ?? ""]), input.startupName].join(" ");
  // Every skill, college and company the user has: only the shared ones may appear.
  const knownTerms = [...user.skills, ...user.interests, ...user.colleges.map((c) => c.name), ...user.companies.map((c) => c.name)];

  const tooLong = sentence.length < 20 || sentence.length > 220 || sentence.includes("\n");
  if (tooLong || ungroundedTerms(sentence, allowed, knownTerms).length > 0) {
    return { reason: template, smoothed: false };
  }
  return { reason: sentence, smoothed: true };
}
