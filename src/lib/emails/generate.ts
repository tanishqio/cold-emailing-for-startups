import { z } from "zod";
import { contextText, type EmailContext } from "@/lib/emails/context";
import { templateEmail, type EmailText } from "@/lib/emails/template";
import { ungroundedTerms } from "@/lib/grounding";
import type { SharedFact } from "@/lib/matching/types";
import { CHAT_MODEL, chat, chatStream, type ChatMessage } from "@/lib/ollama";
import { followUpNumber, type DraftKind } from "@/lib/outreach/status";

// Writes one email with the local model:
// prompt → JSON {subject, body} (zod) → grounding check → one retry → template fallback.

const emailSchema = z.object({
  subject: z.string().trim().min(3).max(90),
  body: z.string().trim().min(40).max(1500),
});
const EMAIL_JSON_SCHEMA = z.toJSONSchema(emailSchema);

export type PreviousEmail = { subject: string; body: string; factsUsed: SharedFact[] };

export type GeneratedEmail = EmailText & {
  factsUsed: SharedFact[];
  model: string; // the Ollama model, or "template"
  problems: string[]; // why the model's drafts were rejected (empty when the first one passed)
};

const FLATTERY = /\b(amazing|inspiring|visionary|incredible|awesome|revolutionary|game.?chang\w*|huge fan|admire|impressed|impressive)\b/i;

function factLine(f: SharedFact): string {
  return `- ${f.kind}: ${f.label}${f.detail ? ` (${f.detail})` : ""}`;
}

function inputBlock(ctx: EmailContext): string {
  const u = ctx.user;
  return [
    "STUDENT (the sender)",
    `name: ${u.name}`,
    u.headline && `headline: ${u.headline}`,
    u.colleges.length > 0 && `colleges: ${u.colleges.join("; ")}`,
    u.companies.length > 0 && `past companies: ${u.companies.join("; ")}`,
    u.skills.length > 0 && `skills: ${u.skills.slice(0, 10).join(", ")}`,
    u.whyOutreach && `why reaching out: ${u.whyOutreach}`,
    "",
    "FOUNDER (the reader)",
    `name: ${ctx.founder.name} (greet as ${ctx.founder.firstName})`,
    `role: ${ctx.founder.role} at ${ctx.startup.name}`,
    ctx.founder.bio && `bio: ${ctx.founder.bio}`,
    "",
    "STARTUP",
    `name: ${ctx.startup.name}`,
    ctx.startup.sector && `sector: ${ctx.startup.sector}`,
    ctx.startup.city && `city: ${ctx.startup.city}`,
    `description: ${ctx.startup.description ?? "(none)"}`,
    "",
    "SHARED FACTS (what the student and the founder have in common)",
    ctx.sharedFacts.length ? ctx.sharedFacts.map(factLine).join("\n") : "(none found)",
  ]
    .filter((line) => line !== false && line !== null)
    .join("\n");
}

const RULES = `Rules:
- Reply with JSON: {"subject": "...", "body": "..."}. The body is plain text with line breaks, greeting the founder by first name and signed with the student's name.
- Do not invent anything. Use only names, colleges, companies, skills and numbers written in the input.
- No flattery (no "amazing", "impressed", "inspiring", "visionary", "huge fan").
- No placeholders like [Name].`;

export function buildMessages(ctx: EmailContext, kind: DraftKind, previous: PreviousEmail | null, avoid: string[]): ChatMessage[] {
  const n = followUpNumber(kind);
  const retryNote = avoid.length ? `\n\nYour last draft was rejected because: ${avoid.join("; ")}. Fix that.` : "";

  if (n === 0) {
    return [
      {
        role: "system",
        content: `You write short, honest cold emails from a student to a startup founder, asking about internships.
- Subject under 8 words.
- Body 80 to 120 words.
- Mention at least one of the SHARED FACTS in a natural way.${ctx.sharedFacts.length === 0 ? " (There are none, so focus on the startup.)" : ""}
- Say one specific thing about the startup, taken from its description.
- Make one clear small ask: a 15-minute chat, or whether they are hiring interns.
${RULES}`,
      },
      { role: "user", content: inputBlock(ctx) + retryNote },
    ];
  }

  const usedFacts = previous?.factsUsed.map((f) => f.label) ?? [];
  return [
    {
      role: "system",
      content: `You write polite follow-up emails from a student to a startup founder who has not replied yet.
- This is follow-up number ${n}. Subject: "Re: " plus the earlier subject.
- Body 40 to 60 words, shorter than the first email. No guilt, no pressure.
- Add exactly one new detail that the earlier email did not use: another SHARED FACT, a skill of the student, or something from the startup's description.
- Repeat the same small ask (a 15-minute chat, or whether they are hiring interns).
${RULES}`,
    },
    {
      role: "user",
      content: `${inputBlock(ctx)}

EARLIER EMAIL
subject: ${previous?.subject ?? "(none)"}
${previous?.body ?? ""}
${usedFacts.length ? `It already used: ${usedFacts.join(", ")}` : ""}${retryNote}`,
    },
  ];
}

function words(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

// Every check the draft must pass. Returns the problems found (empty = OK).
export function checkEmail(email: EmailText, ctx: EmailContext, kind: DraftKind, previous: PreviousEmail | null): string[] {
  const problems: string[] = [];
  const n = followUpNumber(kind);
  const allowed = contextText(ctx, previous ? [previous.subject, previous.body] : []);

  const invented = [...new Set([...ungroundedTerms(email.subject, allowed, [], false), ...ungroundedTerms(email.body, allowed)])];
  if (invented.length) problems.push(`it names things not in the input: ${invented.join(", ")}`);

  const count = words(email.body);
  // A little slack around the asked-for length; a 3B model rarely lands exactly.
  if (n === 0 && (count < 55 || count > 160)) problems.push(`the body has ${count} words, it must be 80 to 120`);
  if (n > 0 && (count < 25 || count > 90)) problems.push(`the body has ${count} words, it must be 40 to 60`);
  if (n === 0 && words(email.subject) > 9) problems.push("the subject is longer than 8 words");

  if (/\[[^\]]*\]|\{[^}]*\}/.test(email.body)) problems.push("it has a placeholder in brackets");
  if (FLATTERY.test(email.body)) problems.push("it uses flattery");
  if (n === 0 && ctx.sharedFacts.length > 0 && factsUsedIn(email.body, ctx.sharedFacts).length === 0) {
    problems.push("it does not mention any shared fact");
  }
  return problems;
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
    return parsed.success ? { subject: parsed.data.subject, body: dropFlattery(parsed.data.body) } : null;
  } catch {
    return null;
  }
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
): Promise<GeneratedEmail> {
  const problems: string[] = [];

  for (let attempt = 1; attempt <= 2; attempt++) {
    const messages = buildMessages(ctx, kind, previous, problems);
    let raw = "";
    try {
      if (attempt === 1 && onToken) {
        for await (const piece of chatStream(messages, { format: EMAIL_JSON_SCHEMA, temperature: 0.5 })) {
          raw += piece;
          onToken(piece);
        }
      } else {
        raw = await chat(messages, { format: EMAIL_JSON_SCHEMA, temperature: 0.3 });
      }
    } catch (error) {
      console.warn(`[emails] Ollama unavailable (${(error as Error).message}), using the template`);
      problems.push("the local model is not available");
      break;
    }

    const email = parseEmail(raw);
    if (!email) {
      problems.push("the reply was not valid JSON with a subject and a body");
      continue;
    }
    const found = checkEmail(email, ctx, kind, previous);
    if (found.length === 0) return finish(email, ctx, CHAT_MODEL, problems);
    console.warn(`[emails] draft ${attempt} rejected: ${found.join("; ")}`);
    problems.push(...found);
  }

  return finish(templateEmail(ctx, kind, previous?.factsUsed ?? []), ctx, "template", problems);
}
