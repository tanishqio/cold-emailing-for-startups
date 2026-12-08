import type { EmailContext } from "@/lib/emails/context";
import { DEFAULT_FORMAT, FORMATS, subjectFor, type EmailFormat } from "@/lib/emails/formats";
import { displayTerm } from "@/lib/matching/display";
import type { SharedFact } from "@/lib/matching/types";
import { followUpNumber, type DraftKind } from "@/lib/outreach/status";

// The cold email format, built only from the facts. The model may reword the opening, the
// pointers and the fit line (see generate.ts); every other line comes from here, and when the
// model's draft fails the checks this file writes the whole email on its own.
//
//   Subject: Internship at <Startup> - <Full name>
//
//   Hi <First name>,
//
//   <Opening line>
//   <We're both from <college>.>          only for a shared college or past company
//
//   A bit of what I've done:
//   - <pointer>
//   - <pointer>
//   - <optional third pointer>
//
//   <Fit line>                            only when the startup's product or stack is known
//
//   I'm a <year> <degree> grad and can join immediately.
//
//   Can you help me with this?
//
//   Attaching my resume.
//
//   Thanks,
//   <Full name>
//   LinkedIn: <url>                       only if the profile has it
//   GitHub: <url>

export type EmailText = { subject: string; body: string };

export type ColdParts = { opening: string; pointers: string[]; fit: string | null };

export const POINTERS_HEADER = "A bit of what I've done:";
export const ASK_LINE = FORMATS.internship.ask;
export const RESUME_LINE = "Attaching my resume.";
export const BODY_WORD_LIMIT = 110;

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

// Lower-cases the first letter of a phrase, but never an acronym ("AI-powered", "D2C").
export function lowerFirst(text: string): string {
  return /^[A-Z][a-z]/.test(text) ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

function firstSentence(text: string): string {
  return text.split(/(?<=[.!?])\s/)[0].trim().replace(/[.!?]+$/, "");
}

// At most `max` words, cut at a comma so the phrase still reads as one piece.
function clip(text: string, max: number): string {
  if (words(text) <= max) return text;
  const parts = text.split(/,\s+/);
  let out = parts[0];
  for (const part of parts.slice(1)) {
    if (words(`${out}, ${part}`) > max) break;
    out = `${out}, ${part}`;
  }
  return words(out) <= max + 4 ? out : out.split(/\s+/).slice(0, max).join(" ");
}

// Only a shared college or past company goes into the email. City, sector and skill overlaps
// stay in the match score and the "why this match" table.
export function strongFact(ctx: EmailContext): SharedFact | null {
  return ctx.sharedFacts.find((f) => f.kind === "college") ?? ctx.sharedFacts.find((f) => f.kind === "company") ?? null;
}

export function sharedLine(ctx: EmailContext): string | null {
  const fact = strongFact(ctx);
  if (!fact) return null;
  return fact.kind === "college" ? `We're both from ${fact.label}.` : `We've both worked at ${fact.label}.`;
}

// What the startup does, in its own words: "an AI-powered debt collection platform for businesses".
export function startupPhrase(ctx: EmailContext): string | null {
  const { name, description } = ctx.startup;
  if (!description) return null;
  let d = clip(firstSentence(description), 12);
  // "CityGreens is..." also counts as the startup's own name for "City Greens".
  const own = new RegExp(`^${name.split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s*")}\\s+`, "i");
  if (own.test(d)) {
    d = d.replace(own, "");
    // "CityGreens is an agri-tech startup..." -> "an agri-tech startup..."; "DataTroops provides..." -> "which provides..."
    return /^(is|are)\s/i.test(d) ? d.replace(/^(is|are)\s+/i, "") : `which ${d}`;
  }
  if (/^(a|an|the)\s/i.test(d)) return d.replace(/^(a|an|the)\b/i, (article) => article.toLowerCase());
  const article = /^[aeiou]/i.test(d) ? "an" : "a";
  return `${article} ${lowerFirst(d)}`;
}

export function openingLine(ctx: EmailContext): string {
  const u = ctx.user;
  const who = [u.gradYear, u.field].filter(Boolean).join(" ");
  const me = u.college ? `I'm a ${who ? `${who} ` : ""}student at ${u.college}` : `I'm a ${who ? `${who} ` : ""}student`;
  const phrase = startupPhrase(ctx);
  return `${me}, and I'd love to intern with the team at ${ctx.startup.name}${phrase ? `, ${phrase}` : ""}.`;
}

// ---- Pointers: the 2-3 strongest real results from the CV -------------------------------------

type Candidate = { text: string; source: string; kind: "work" | "achievement" | "leadership"; score: number };

const WIN = /\b(winner|won|ranked|rank|first|top|finalist|champion|led|lead|best)\b/i;
const VERB_AFTER_AND = /\s+and\s+(?=(?:cut|built|led|ran|wrote|won|made|grew|cut|reduced|raised|added|shipped|launched|improved|lowered|increased|saved)\b)/i;

// Words that tie a pointer to a sector, so a fintech founder sees the payments work first.
const SECTOR_WORDS: [RegExp, string[]][] = [
  [/fin|bank|pay|lend|credit|collection|insur/i, ["payment", "payments", "payouts", "settlement", "merchant", "reconciliation", "banking", "loan", "credit", "kyc", "fraud"]],
  [/\bai\b|ml|machine|intelligen|data|analytics/i, ["model", "bert", "rag", "llm", "pytorch", "classification", "pipeline", "data", "ml"]],
  [/health|med|pharma|clinic/i, ["health", "patient", "medical", "clinical"]],
  [/commerce|retail|d2c|brand|fashion/i, ["checkout", "conversion", "orders", "catalog", "merchant"]],
  [/recruit|hr|hiring|talent/i, ["hiring", "recruit", "candidates"]],
  [/food|delivery|logistic/i, ["delivery", "orders", "logistics", "routing"]],
];

// Results with real scale: 99.9%, 2M+, 40K, 3x, "from 420 ms to 140 ms", 18,000. Years and team sizes do not count.
function impactIn(text: string): number {
  const scaled = text.match(/\d[\d,.]*\s?(?:%|x\b|[kKmM]\b\+?|[kKmM]\+|\+)/g) ?? [];
  const fromTo = text.match(/\bfrom\s+\d[\d,.]*[^,]*?\bto\s+\d/gi) ?? [];
  const large = (text.match(/\b\d{1,3}(?:,\d{3})+\b/g) ?? []).filter((n) => !scaled.some((s) => s.startsWith(n)));
  return scaled.length + fromTo.length + large.length;
}

function relevance(text: string, ctx: EmailContext): number {
  const startup = [ctx.startup.name, ctx.startup.sector, ctx.startup.description, ctx.founder.bio].filter(Boolean).join(" ").toLowerCase();
  const tokens = new Set((text.toLowerCase().match(/[a-z][a-z+.#-]{3,}/g) ?? []).filter((t) => !["with", "from", "that", "this", "built", "team"].includes(t)));
  let score = 0;
  for (const t of tokens) if (startup.includes(t)) score += 1;
  for (const [sector, list] of SECTOR_WORDS) {
    if (sector.test(startup) && list.some((w) => tokens.has(w))) score += 2;
  }
  return Math.min(score, 5);
}

// Plain short words: one clause of the bullet (with its number), at most about 18 words.
export function shortPointer(text: string, at?: string): string {
  let t = text.trim().replace(/[.;]+$/, "");
  const clauses = t.split(VERB_AFTER_AND);
  t = clauses[0];
  t = clip(t, 18);
  if (at && !t.toLowerCase().includes(at.toLowerCase())) t = `${t} at ${at}`;
  return t;
}

// "Indian Institute of Science (IISc)" -> "IISc".
function shortCompany(company: string): string {
  const inBrackets = company.match(/\(([^)]+)\)/);
  return inBrackets ? inBrackets[1] : company;
}

function candidates(ctx: EmailContext): Candidate[] {
  const list: Candidate[] = [];
  for (const job of ctx.user.experience) {
    for (const bullet of job.bullets) {
      const text = shortPointer(bullet, shortCompany(job.company));
      list.push({ text, source: job.company, kind: "work", score: 0 });
    }
  }
  for (const a of ctx.user.achievements) {
    const kind = a.kind === "leadership" ? "leadership" : "achievement";
    list.push({ text: shortPointer(a.text || a.summary), source: `${kind}:${a.summary}`, kind, score: 0 });
  }
  for (const c of list) {
    c.score = Math.min(impactIn(c.text), 2) * 3 + (WIN.test(c.text) ? 2 : 0) + relevance(c.text, ctx) + (c.kind === "work" ? 1 : 0);
  }
  return list.sort((a, b) => b.score - a.score);
}

export function pickPointers(ctx: EmailContext): string[] {
  const ranked = candidates(ctx).filter((c) => c.kind !== "leadership");
  const picked: Candidate[] = [];
  const first = ranked[0];
  if (first) picked.push(first);
  // The second from another job or an achievement when it is nearly as strong, so the list is not one job twice.
  const other = ranked.find((c) => c !== first && c.source !== first?.source);
  const next = ranked.find((c) => c !== first);
  const second = other && next && other.score >= next.score - 2 ? other : next;
  if (second) picked.push(second);
  // Optional third: a hackathon or leadership one-liner.
  const third = candidates(ctx).find((c) => !picked.some((p) => p.text === c.text) && (c.kind === "leadership" || /hackathon/i.test(c.text)));
  if (third) picked.push(third);
  return picked.map((c) => c.text);
}

// "Your team's work on data is the kind of work I've done with Python." Only from stored facts.
export function fitLine(ctx: EmailContext): string | null {
  const skill = ctx.sharedFacts.find((f) => f.kind === "skill" && f.detail);
  if (skill) return `Your team's work on ${displayTerm(skill.detail!)} is the kind of work I've done with ${skill.label}.`;
  return null;
}

export function gradLine(ctx: EmailContext): string {
  const { gradYear, degree } = ctx.user;
  if (!gradYear) return "I can join immediately.";
  return `I'm a ${gradYear}${degree ? ` ${degree}` : ""} grad and can join immediately.`;
}

export function signature(ctx: EmailContext): string[] {
  const { links } = ctx.user;
  return [
    "Thanks,",
    ctx.user.name,
    ...(links.linkedin ? [`LinkedIn: ${links.linkedin}`] : []),
    ...(links.github ? [`GitHub: ${links.github}`] : []),
    ...(links.portfolio ? [`Portfolio: ${links.portfolio}`] : []),
  ];
}

export function coldSubject(ctx: EmailContext): string {
  return `Internship at ${ctx.startup.name} - ${ctx.user.name}`;
}

// The body above "Thanks," (what the word limit counts).
export function mainBody(body: string): string {
  const i = body.lastIndexOf("\nThanks,");
  return i >= 0 ? body.slice(0, i) : body;
}

export function assembleFirst(ctx: EmailContext, parts: ColdParts, format: EmailFormat = DEFAULT_FORMAT): EmailText {
  const shared = sharedLine(ctx);
  const build = (pointers: string[], fit: string | null) =>
    [
      `Hi ${ctx.founder.firstName},`,
      "",
      parts.opening,
      ...(shared ? [shared] : []),
      "",
      ...(pointers.length ? [POINTERS_HEADER, ...pointers.map((p) => `- ${p.replace(/^[-*•]\s*/, "").replace(/[.;]+$/, "")}`), ""] : []),
      ...(fit ? [fit, ""] : []),
      gradLine(ctx),
      "",
      FORMATS[format].ask,
      "",
      RESUME_LINE,
      "",
      ...signature(ctx),
    ].join("\n");

  // Keep the body under the word limit: drop the optional third pointer first, then the fit line.
  let pointers = parts.pointers.slice(0, 3);
  let fit = parts.fit;
  let body = build(pointers, fit);
  if (words(mainBody(body)) > BODY_WORD_LIMIT && pointers.length > 2) body = build((pointers = pointers.slice(0, 2)), fit);
  if (words(mainBody(body)) > BODY_WORD_LIMIT && fit) body = build(pointers, (fit = null));
  return { subject: subjectFor(format, ctx.startup.name, ctx.user.name), body };
}

// Follow-ups (days 3, 7, 14): 2 to 4 short lines, the same signature.
export function followUpLines(ctx: EmailContext, n: number): string[] {
  const s = ctx.startup.name;
  if (n === 1) return [`Just following up on my note below about interning at ${s}.`, "Attaching my resume again."];
  if (n === 2) return [`Following up once more on my note about interning at ${s}.`, "Attaching my resume again in case it helps."];
  return [`One last note from me about interning at ${s}.`, "Attaching my resume again. If now is not the right time, no worries."];
}

export function assembleFollowUp(ctx: EmailContext, lines: string[]): EmailText {
  const body = [`Hi ${ctx.founder.firstName},`, "", ...lines, "", ...signature(ctx)].join("\n");
  return { subject: `Re: ${coldSubject(ctx)}`, body };
}

export function templateEmail(ctx: EmailContext, kind: DraftKind, format: EmailFormat = DEFAULT_FORMAT): EmailText {
  const n = followUpNumber(kind);
  if (n > 0) return assembleFollowUp(ctx, followUpLines(ctx, n));
  return assembleFirst(ctx, { opening: openingLine(ctx), pointers: pickPointers(ctx), fit: fitLine(ctx) }, format);
}
