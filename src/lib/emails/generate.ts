import { z } from "zod";
import { contextText, type EmailContext } from "@/lib/emails/context";
import { DEFAULT_FORMAT, FORMATS, type EmailFormat } from "@/lib/emails/formats";
import {
  BODY_WORD_LIMIT,
  POINTERS_HEADER,
  RESUME_LINE,
  assembleFirst,
  assembleFollowUp,
  mainBody,
  strongFact,
  templateEmail,
  type EmailText,
} from "@/lib/emails/template";
import { ungroundedTerms } from "@/lib/grounding";
import type { SharedFact } from "@/lib/matching/types";
import { CHAT_MODEL, chat, chatStream, type ChatMessage } from "@/lib/llm";
import { followUpNumber, type DraftKind } from "@/lib/outreach/status";

// Writes one email with the chat model (Ollama locally, Groq when hosted; see lib/llm.ts):
// draft from the facts (template.ts) -> the model rewords the opening, pointers and fit line ->
// JSON {subject, body} (zod) -> the fixed lines are put back from code -> checks -> one retry ->
// the template email if it still fails.

const emailSchema = z.object({
  subject: z.string().trim().min(3).max(120),
  body: z.string().trim().min(20).max(2000),
});
const EMAIL_JSON_SCHEMA = z.toJSONSchema(emailSchema);

export type PreviousEmail = { subject: string; body: string; factsUsed: SharedFact[] };

export type GeneratedEmail = EmailText & {
  factsUsed: SharedFact[];
  model: string; // the chat model, or "template"
  problems: string[]; // why the model's drafts were rejected (empty when the first one passed)
};

const FLATTERY = /\b(amazing|inspiring|visionary|incredible|awesome|revolutionary|game.?chang\w*|huge fan|admire|impressed|impressive)\b/i;
const BANNED = [
  /\bhope (this|you|the email)\b[^.]*\b(well|finds)\b/i,
  /\bcame across\b/i,
  /\breaching out\b/i,
  /\b(passionate|synergy|synergies|leverage|leveraging|cutting.edge|innovative|thrilled|excited to|disrupt\w*|world.class|rockstar|ninja|go.getter|value.add)\b/i,
];
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F000}-\u{1F2FF}]/u;
// "We both live in Bengaluru", "we share an interest in Python": weak overlaps never go in the email.
const SHARED_WORDS = /\b(we('re| are)? both|we both|both of us|we share|we have in common|in common|like you|like me|same (city|sector|space|interest|stack|skills?))\b/i;

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

function inputBlock(ctx: EmailContext): string {
  const u = ctx.user;
  const fact = strongFact(ctx);
  return [
    "STUDENT (the sender)",
    `name: ${u.name}`,
    u.college && `college: ${u.college}`,
    u.gradYear && `graduation year: ${u.gradYear}`,
    u.degree && `degree: ${u.degree}${u.field ? ` ${u.field}` : ""}`,
    "CV results (the only facts the pointers may use):",
    ...u.experience.flatMap((e) => e.bullets.map((b) => `- at ${e.company}: ${b}`)),
    ...u.achievements.map((a) => `- ${a.kind}: ${a.text || a.summary}`),
    "",
    "FOUNDER (the reader)",
    `name: ${ctx.founder.name} (greet as ${ctx.founder.firstName})`,
    `role: ${ctx.founder.role} at ${ctx.startup.name}`,
    ctx.founder.bio && `bio: ${ctx.founder.bio}`,
    "",
    "STARTUP",
    `name: ${ctx.startup.name}`,
    ctx.startup.sector && `sector: ${ctx.startup.sector}`,
    `description: ${ctx.startup.description ?? "(none)"}`,
    "",
    `STRONG SHARED FACT: ${fact ? `${fact.kind} ${fact.label}` : "(none: do not write any line about having something in common)"}`,
  ]
    .filter((line): line is string => typeof line === "string")
    .join("\n");
}

const RULES = `Rules:
- Reply with JSON: {"subject": "...", "body": "..."}. The body is plain text with \\n line breaks and blank lines, exactly like the draft.
- Keep the format of the draft line by line. Never write paragraphs.
- Do not invent anything. Every name, college, company and number must be in the input. Never change or round a number.
- Do not write about the same city, sector, skills or interests as something you "share". Only the STRONG SHARED FACT may be mentioned.
- No em dashes. No "I hope this finds you well", no "I came across your profile", no flattery, no buzzwords, no emojis, no placeholders like [Name].`;

export function buildMessages(ctx: EmailContext, kind: DraftKind, previous: PreviousEmail | null, avoid: string[], format: EmailFormat = DEFAULT_FORMAT): ChatMessage[] {
  const n = followUpNumber(kind);
  const retryNote = avoid.length ? `\n\nYour last draft was rejected because: ${avoid.join("; ")}. Fix that.` : "";
  const draft = templateEmail(ctx, kind, format);

  if (n === 0) {
    return [
      {
        role: "system",
        content: `You polish a short cold email from a student to a startup founder, asking for an internship.
You get the facts and a DRAFT that is already in the right format. Change only:
- the opening line (after "Hi ..."): who the student is and what the startup does, in plain words, one sentence;
- the lines starting with "- ": 2 or 3 of the student's strongest real results, each under 16 plain words, keeping its real numbers; prefer ones that fit the startup;
- the one line just before "I'm a ... grad" (if there is one): why this startup, using only its description.
Copy every other line exactly: the greeting, "${POINTERS_HEADER}", the graduation line, "${FORMATS[format].ask}", "${RESUME_LINE}" and the signature.
The body must stay under ${BODY_WORD_LIMIT} words above "Thanks,".
${RULES}`,
      },
      { role: "user", content: `${inputBlock(ctx)}\n\nDRAFT\nsubject: ${draft.subject}\n${draft.body}${retryNote}` },
    ];
  }

  return [
    {
      role: "system",
      content: `You write a very short follow-up from a student to a startup founder who has not replied yet.
Same tone as the draft: 2 to 4 short lines between "Hi ..." and "Thanks,", no pressure, no guilt, no new claims.
Mention the startup by name and that the resume is attached again. Keep the greeting and the signature exactly.
${RULES}`,
    },
    {
      role: "user",
      content: `STARTUP: ${ctx.startup.name}\nFOUNDER: greet as ${ctx.founder.firstName}\n\nEARLIER EMAIL\nsubject: ${previous?.subject ?? "(none)"}\n${previous?.body ?? ""}\n\nDRAFT\nsubject: ${draft.subject}\n${draft.body}${retryNote}`,
    },
  ];
}

// Takes the model's reworded lines and puts them back into the fixed format.
export function rebuildFromModel(email: EmailText, ctx: EmailContext, kind: DraftKind, format: EmailFormat = DEFAULT_FORMAT): { email: EmailText | null; problem: string | null } {
  const lines = email.body.split("\n").map((l) => l.trim());
  const n = followUpNumber(kind);

  if (n > 0) {
    const thanks = lines.findIndex((l) => /^thanks,?$/i.test(l));
    const middle = lines.slice(1, thanks >= 0 ? thanks : undefined).filter((l) => l && !/^hi\b/i.test(l));
    if (middle.length < 1 || middle.length > 4) return { email: null, problem: "the follow-up must be 2 to 4 short lines" };
    return { email: assembleFollowUp(ctx, middle), problem: null };
  }

  const pointers = lines.filter((l) => /^[-*•]\s+\S/.test(l)).map((l) => l.replace(/^[-*•]\s+/, ""));
  const opening = lines.find((l) => /^I('m| am)\b/i.test(l) && !/\bgrad\b|join immediately/i.test(l));
  const gradIndex = lines.findIndex((l) => /\bgrad\b|join immediately/i.test(l));
  const lastPointer = lines.reduce((last, l, i) => (/^[-*•]\s+\S/.test(l) ? i : last), -1);
  const fit = lastPointer >= 0 && gradIndex > lastPointer ? lines.slice(lastPointer + 1, gradIndex).find((l) => l) ?? null : null;

  if (!opening) return { email: null, problem: "the opening line is missing" };
  if (pointers.length < 2 || pointers.length > 3) return { email: null, problem: `it has ${pointers.length} pointers, it must have 2 or 3` };
  return { email: assembleFirst(ctx, { opening, pointers, fit }, format), problem: null };
}

// Every check the draft must pass. Returns the problems found (empty = OK).
export function checkEmail(email: EmailText, ctx: EmailContext, kind: DraftKind, previous: PreviousEmail | null): string[] {
  const problems: string[] = [];
  const n = followUpNumber(kind);
  const allowed = contextText(ctx, previous ? [previous.subject, previous.body] : []);
  const text = mainBody(email.body);

  const invented = [...new Set([...ungroundedTerms(email.subject, allowed, [], false), ...ungroundedTerms(text, allowed)])];
  if (invented.length) problems.push(`it names things not in the input: ${invented.join(", ")}`);

  // Every number in a pointer must be in the student's own CV, not just somewhere in the input.
  const cv = [ctx.user.cvText, ...ctx.user.experience.flatMap((e) => e.bullets), ...ctx.user.achievements.map((a) => a.text)].join("\n");
  for (const line of text.split("\n").filter((l) => l.startsWith("- "))) {
    for (const number of line.match(/\d[\d,.]*/g) ?? []) {
      const value = number.replace(/[.,]+$/, "");
      if (!cv.includes(value)) problems.push(`the number ${value} is not in the CV`);
    }
  }

  const strong = strongFact(ctx);
  for (const sentence of text.split(/(?<=[.!?])\s+|\n+/)) {
    if (SHARED_WORDS.test(sentence) && !(strong && sentence.toLowerCase().includes(strong.label.toLowerCase()))) {
      problems.push(`it mentions a weak shared fact (city, sector or skill): "${sentence.trim()}"`);
    }
  }

  const count = words(text);
  if (n === 0 && count > BODY_WORD_LIMIT + 10) problems.push(`the body has ${count} words, it must be under ${BODY_WORD_LIMIT}`);
  if (n > 0 && count > 55) problems.push(`the follow-up has ${count} words, keep it to a few short lines`);

  if (/\[[^\]]*\]|\{[^}]*\}/.test(email.body)) problems.push("it has a placeholder in brackets");
  if (FLATTERY.test(text)) problems.push("it uses flattery");
  if (/—/.test(email.body)) problems.push("it uses an em dash");
  if (EMOJI.test(email.body)) problems.push("it uses an emoji");
  for (const re of BANNED) if (re.test(text)) problems.push(`it uses a stock phrase or buzzword (${text.match(re)?.[0]})`);
  return [...new Set(problems)];
}

// The shared facts the email actually relies on (their label appears as a whole word in the text).
export function factsUsedIn(text: string, facts: SharedFact[]): SharedFact[] {
  const lower = text.toLowerCase();
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return facts.filter((f) => new RegExp(`(?<![a-z0-9])${escape(f.label.toLowerCase())}(?![a-z0-9])`).test(lower));
}

// A 3B model adds "I'm impressed by..." to almost every draft. Rather than throw the whole draft
// away, sentences with flattery are dropped; the rest still goes through every check.
export function dropFlattery(body: string): string {
  return body
    .split("\n")
    .map((line) =>
      line
        .split(/(?<=[.!?])\s+/)
        .filter((sentence) => !FLATTERY.test(sentence))
        .join(" "),
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

function parseEmail(raw: string): EmailText | null {
  try {
    const parsed = emailSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    return { subject: plainHyphens(parsed.data.subject), body: dropFlattery(plainHyphens(parsed.data.body)) };
  } catch {
    return null;
  }
}

// Some models write "AI‑powered" with a Unicode hyphen (U+2010/U+2011); the input uses "-".
function plainHyphens(text: string): string {
  return text.replace(/[\u2010\u2011]/g, "-");
}

function finish(email: EmailText, ctx: EmailContext, model: string, problems: string[]): GeneratedEmail {
  return { ...email, factsUsed: factsUsedIn(`${email.subject}\n${email.body}`, ctx.sharedFacts), model, problems };
}

// onToken: called with each piece of the first attempt as the model writes it (for streaming to the page).
export async function generateEmail(
  ctx: EmailContext,
  kind: DraftKind,
  previous: PreviousEmail | null,
  onToken?: (text: string) => void,
  format: EmailFormat = DEFAULT_FORMAT,
): Promise<GeneratedEmail> {
  const problems: string[] = [];

  for (let attempt = 1; attempt <= 2; attempt++) {
    const messages = buildMessages(ctx, kind, previous, problems, format);
    let raw = "";
    try {
      if (attempt === 1 && onToken) {
        for await (const piece of chatStream(messages, { format: EMAIL_JSON_SCHEMA, temperature: 0.4 })) {
          raw += piece;
          onToken(piece);
        }
      } else {
        raw = await chat(messages, { format: EMAIL_JSON_SCHEMA, temperature: 0.2 });
      }
    } catch (error) {
      console.warn(`[emails] model unavailable (${(error as Error).message}), using the template`);
      problems.push("the model is not available");
      break;
    }

    const parsed = parseEmail(raw);
    if (!parsed) {
      problems.push("the reply was not valid JSON with a subject and a body");
      continue;
    }
    const rebuilt = rebuildFromModel(parsed, ctx, kind, format);
    if (!rebuilt.email) {
      problems.push(rebuilt.problem!);
      continue;
    }
    const found = checkEmail(rebuilt.email, ctx, kind, previous);
    if (found.length === 0) return finish(rebuilt.email, ctx, CHAT_MODEL, problems);
    console.warn(`[emails] draft ${attempt} rejected: ${found.join("; ")}`);
    problems.push(...found);
  }

  return finish(templateEmail(ctx, kind, format), ctx, "template", problems);
}
