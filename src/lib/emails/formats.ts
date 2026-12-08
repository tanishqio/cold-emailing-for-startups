// The ways a first email can be written. Each format changes only fixed lines that code adds (the
// subject and the closing ask), so every format still goes through the same fact checks.
// No imports: the email page uses these labels in the browser too.

export const EMAIL_FORMATS = ["internship", "call", "referral"] as const;
export type EmailFormat = (typeof EMAIL_FORMATS)[number];

export const DEFAULT_FORMAT: EmailFormat = "internship";

export type FormatInfo = {
  label: string;
  ask: string; // the closing question, copied word for word into the email
  when: string; // when this format works best (shown on the email page)
  recommended?: boolean;
};

export const FORMATS: Record<EmailFormat, FormatInfo> = {
  internship: {
    label: "Internship ask",
    ask: "Can you help me with this?",
    when: "Direct and short. Works best for most founders, because it says exactly what you want.",
    recommended: true,
  },
  call: {
    label: "15-minute call",
    ask: "Would you be open to a 15-minute call in the next two weeks?",
    when: "Softer. Good when you share a college or company with the founder and want to talk first.",
  },
  referral: {
    label: "Right person",
    ask: "If you are not the right person for this, could you point me to whoever handles internships?",
    when: "Good for founders of bigger teams, who may not hire interns themselves.",
  },
};

export function isEmailFormat(value: unknown): value is EmailFormat {
  return typeof value === "string" && (EMAIL_FORMATS as readonly string[]).includes(value);
}

// Which format a saved email uses, read from its closing ask (null if the user rewrote it).
export function formatOf(body: string): EmailFormat | null {
  return EMAIL_FORMATS.find((f) => body.includes(FORMATS[f].ask)) ?? null;
}

export function subjectFor(format: EmailFormat, startupName: string, userName: string): string {
  if (format === "call") return `Quick question about ${startupName} - ${userName}`;
  return `Internship at ${startupName} - ${userName}`;
}
