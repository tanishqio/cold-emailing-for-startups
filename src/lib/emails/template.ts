import type { EmailContext } from "@/lib/emails/context";
import { displayTerm } from "@/lib/matching/display";
import type { SharedFact } from "@/lib/matching/types";
import { followUpNumber, type DraftKind } from "@/lib/outreach/status";

// The fallback email, built only from the facts, used when the model is down or its draft
// fails the grounding check twice. Always true, a bit plainer.

export type EmailText = { subject: string; body: string };

function firstSentence(text: string): string {
  const sentence = text.split(/(?<=[.!?])\s/)[0].trim().replace(/[.!?]$/, "");
  return sentence.length > 180 ? `${sentence.slice(0, 177).trimEnd()}...` : sentence;
}

function joinAnd(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

// "I read that GoKwik is a full-stack growth platform for D2C brands."
export function startupLine(ctx: EmailContext): string | null {
  const { name, description } = ctx.startup;
  if (!description) return null;
  const d = firstSentence(description);
  if (d.toLowerCase().startsWith(name.toLowerCase())) return `I read that ${d}.`;
  if (/^(a|an|the)\s/i.test(d)) return `I read that ${name} is ${lowerFirst(d)}.`;
  if (/^[a-z]/.test(d)) return `I read that ${name} is ${d}.`;
  return `I read about ${name}: ${lowerFirst(d)}.`;
}

function sharedLine(fact: SharedFact | undefined, ctx: EmailContext, isSecond = false): string | null {
  if (!fact) return null;
  switch (fact.kind) {
    case "college":
      return `I saw that you also studied at ${fact.label}${fact.detail === "same years" ? ", around the same time as me" : ""}.`;
    case "company":
      return isSecond ? `We have both worked at ${fact.label} too.` : `I saw that you worked at ${fact.label}, like me.`;
    case "skill":
      return fact.detail
        ? `I work with ${fact.label}, which seems close to your team's work on ${displayTerm(fact.detail)}.`
        : `I work with ${fact.label}, which your team uses too.`;
    case "sector":
      return fact.detail === "exact"
        ? `${fact.label} is the space I most want to work in, which is why ${ctx.startup.name} stood out.`
        : `${ctx.startup.name}'s work is close to ${fact.label}, a space I want to work in.`;
    case "location":
      return `I'm looking for work in ${fact.label}, where you're based.`;
    default:
      return null;
  }
}

// Strongest first: college, company, skill, sector, location.
function byStrength(facts: SharedFact[]): SharedFact[] {
  const order = ["college", "company", "skill", "sector", "location"];
  return [...facts].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}

function subjectFor(ctx: EmailContext, fact: SharedFact | undefined): string {
  if (fact?.kind === "college") return `${fact.label} student, quick internship question`;
  if (fact?.kind === "company") return `Fellow ex-${fact.label}, quick question`;
  return `Internship question for ${ctx.startup.name}`;
}

export function templateEmail(ctx: EmailContext, kind: DraftKind, previousFacts: SharedFact[] = []): EmailText {
  const n = followUpNumber(kind);
  const me = ctx.user.name;
  const hi = `Hi ${ctx.founder.firstName},`;

  if (n === 0) {
    const ordered = byStrength(ctx.sharedFacts);
    const fact = ordered[0];
    // A second fact of another kind (college + company, or skill + sector), never two of the same.
    const second = ordered.find((f) => f.kind !== fact?.kind && f.kind !== "location");
    const intro = ctx.user.colleges[0] ? `I'm ${me}, a student at ${ctx.user.colleges[0]}.` : `I'm ${me}, a student.`;
    const skills = ctx.user.skills.slice(0, 3);
    const skillLine =
      fact?.kind !== "skill" && second?.kind !== "skill" && skills.length > 0 ? `I mostly build with ${joinAnd(skills)}.` : null;
    const lines = [
      hi,
      "",
      [intro, sharedLine(fact, ctx), sharedLine(second, ctx, true)].filter(Boolean).join(" "),
      "",
      [startupLine(ctx), skillLine].filter(Boolean).join(" "),
      "",
      `Would you be open to a 15-minute chat, or are you hiring interns at ${ctx.startup.name} this year?`,
      "",
      "Thanks,",
      me,
    ];
    return { subject: subjectFor(ctx, fact), body: lines.join("\n").replace(/\n{3,}/g, "\n\n") };
  }

  // Follow-ups: shorter, polite, with one detail the earlier emails did not use.
  const used = new Set(previousFacts.map((f) => `${f.kind}:${f.label}`));
  const fresh = ctx.sharedFacts.find((f) => !used.has(`${f.kind}:${f.label}`));
  const newDetail = fresh ? sharedLine(fresh, ctx) : (ctx.user.skills[0] ? `I mostly build with ${joinAnd(ctx.user.skills.slice(0, 2))}.` : null);
  const opener =
    n === 1
      ? `Just following up on my note about internships at ${ctx.startup.name}.`
      : n === 2
        ? `Following up once more on my internship note.`
        : `One last follow-up from me, and then I'll stop filling your inbox.`;
  const ask = n === 3 ? "If there's ever an opening, I'd love to hear from you." : "Would a 15-minute chat work sometime soon?";
  const closer = n === 3 ? "Thanks for reading either way." : "No worries if now isn't a good time.";
  const lines = [hi, "", [opener, newDetail, ask, closer].filter(Boolean).join(" "), "", "Thanks,", me];
  return { subject: `Re: internship at ${ctx.startup.name}`, body: lines.join("\n") };
}
