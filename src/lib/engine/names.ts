// Helpers for comparing a startup's name with domains and page titles.

// Words that say little about which company it is, ignored when comparing names.
const FILLER_WORDS = new Set(["labs", "lab", "ai", "technologies", "technology", "tech", "the", "pvt", "ltd", "private", "limited", "inc", "india"]);
// Names that are ordinary words: a page merely containing them proves nothing.
const COMMON_WORDS = new Set(["real time", "gain", "swish", "nudge", "coy", "timbre", "aleph", "kedge", "stan", "elip", "amber", "minimi", "sergent"]);

// "Fast Code AI" -> ["fastcodeai", "fastcode"]; "Guardex.ai" -> ["guardexai", "guardex"]
export function nameVariants(name: string): string[] {
  const words = name.toLowerCase().replace(/\.(ai|io)$/, " $1").split(/[^a-z0-9]+/).filter(Boolean);
  const full = words.join("");
  const core = words.filter((w) => !FILLER_WORDS.has(w)).join("");
  return [...new Set([full, core].filter(Boolean))];
}

// True if the text contains the company name, ignoring case, punctuation and filler words.
// Short names ("IRC") must be a whole word, or they would match inside longer words.
export function nameMatches(name: string, text: string): boolean {
  const lower = text.toLowerCase();
  const squashed = lower.replace(/[^a-z0-9]/g, "");
  const words = ` ${lower.replace(/[^a-z0-9]+/g, " ")} `;
  return nameVariants(name).some((v) => (v.length <= 4 ? words.includes(` ${v} `) : v.length > 0 && squashed.includes(v)));
}

// Very short names ("M", "IRC") and ordinary words ("Swish") need stronger evidence.
export function isAmbiguous(name: string): boolean {
  const full = nameVariants(name)[0] ?? "";
  return full.length <= 3 || COMMON_WORDS.has(name.trim().toLowerCase());
}

// Candidate domains built from the name, most likely first.
export function guessDomains(name: string): string[] {
  const exact = /\.(ai|io)$/i.test(name.trim()) ? [name.trim().toLowerCase()] : [];
  const guesses = nameVariants(name).flatMap((n) => [
    `${n}.com`,
    `${n}.ai`,
    `${n}.in`,
    `${n}.co.in`,
    `${n}.io`,
    `${n}.co`,
    `${n}.tech`,
    ...(n.endsWith("ai") ? [] : [`${n}ai.com`]),
    `get${n}.com`,
    `try${n}.com`,
    ...(n.endsWith("labs") ? [] : [`${n}labs.com`]),
    `${n}hq.com`,
  ]);
  return [...new Set([...exact, ...guesses])];
}

// "INFERGENT LABS PRIVATE LIMITED" -> "Infergent Labs Private Limited", for a search query.
export function titleCase(value: string): string {
  return value.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}
