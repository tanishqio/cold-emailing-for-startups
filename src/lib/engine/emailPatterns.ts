// Email address formats and how to learn which one a company uses.

export const PATTERNS = ["first.last", "first", "firstlast", "flast", "first_last", "firstl", "f.last", "last"] as const;
export type Pattern = (typeof PATTERNS)[number];

export type NameParts = { first: string; last: string | null };

// Inboxes that belong to a team, not a person.
const GENERIC_LOCALS = new Set([
  "info", "contact", "hello", "hi", "support", "help", "sales", "hr", "careers", "jobs", "admin", "team", "privacy",
  "marketing", "business", "grow", "tech", "learn", "care", "press", "media", "partners", "partnership", "billing",
  "legal", "security", "research", "integration", "noreply", "no-reply", "office", "accounts", "enquiry", "enquiries",
  "founder", "founders", "ceo", "mail", "connect", "investors", "feedback", "community", "ops", "operations", "hey",
]);

const HONORIFICS = /^(dr|mr|mrs|ms|miss|prof|shri|smt|er|ca|adv)\.?$/;

// "Dr. Pooja Phogat" -> { first: "pooja", last: "phogat" }; "Saran S." -> { first: "saran", last: "s" }.
// Only letters a-z survive, so "Nand K. Yadav" -> { first: "nand", last: "yadav" }.
export function nameParts(name: string): NameParts | null {
  const words = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^a-z]/g, ""))
    .filter((w, i, all) => w && !(i === 0 && HONORIFICS.test(w)) && !(w.length === 1 && i > 0 && i < all.length - 1));
  if (words.length === 0) return null;
  return { first: words[0], last: words.length > 1 ? words[words.length - 1] : null };
}

export function localPart(pattern: Pattern, p: NameParts): string | null {
  if (!p.last) return pattern === "first" ? p.first : null; // a single-name founder: first@ only
  switch (pattern) {
    case "first.last": return `${p.first}.${p.last}`;
    case "first": return p.first;
    case "firstlast": return `${p.first}${p.last}`;
    case "flast": return `${p.first[0]}${p.last}`;
    case "first_last": return `${p.first}_${p.last}`;
    case "firstl": return `${p.first}${p.last[0]}`;
    case "f.last": return `${p.first[0]}.${p.last}`;
    case "last": return p.last;
  }
}

export function isGeneric(local: string): boolean {
  return GENERIC_LOCALS.has(local.toLowerCase());
}

// The format a real address uses. With the person's name it is exact; without
// it, a guess from the shape ("a.b" -> first.last), and a single word counts as "first".
export function patternOf(local: string, owner: NameParts | null): Pattern | null {
  const l = local.toLowerCase();
  if (owner) {
    for (const pattern of PATTERNS) if (localPart(pattern, owner) === l) return pattern;
    return null;
  }
  if (/^[a-z]{2,}\.[a-z]{2,}$/.test(l)) return "first.last";
  if (/^[a-z]\.[a-z]{2,}$/.test(l)) return "f.last";
  if (/^[a-z]{2,}_[a-z]{2,}$/.test(l)) return "first_last";
  if (/^[a-z]{3,}$/.test(l)) return "first";
  return null;
}

// Picks the most common format among the company's real personal addresses.
export function learnPattern(locals: string[], people: NameParts[]): { pattern: Pattern | null; examples: number; byPerson: number } {
  const counts = new Map<Pattern, { n: number; byPerson: number }>();
  for (const local of locals) {
    if (isGeneric(local)) continue;
    // An address that matches a known founder's name tells the format for sure.
    const owner = people.find((p) => patternOf(local, p) !== null) ?? null;
    const pattern = patternOf(local, owner);
    if (!pattern) continue;
    const c = counts.get(pattern) ?? { n: 0, byPerson: 0 };
    c.n++;
    if (owner) c.byPerson++;
    counts.set(pattern, c);
  }
  const best = [...counts.entries()].sort((a, b) => b[1].byPerson - a[1].byPerson || b[1].n - a[1].n)[0];
  return best ? { pattern: best[0], examples: best[1].n, byPerson: best[1].byPerson } : { pattern: null, examples: 0, byPerson: 0 };
}

// Candidate addresses for one founder: 1-2 when the pattern is known, else the common formats.
export function candidateLocals(p: NameParts, pattern: Pattern | null, howMany: number): { local: string; pattern: Pattern }[] {
  const order: Pattern[] = pattern ? [pattern, ...(pattern === "first" ? [] : ["first" as Pattern])] : [...PATTERNS];
  const out: { local: string; pattern: Pattern }[] = [];
  for (const pat of order) {
    const local = localPart(pat, p);
    if (local && !out.some((o) => o.local === local)) out.push({ local, pattern: pat });
  }
  return out.slice(0, pattern ? 2 : howMany);
}
