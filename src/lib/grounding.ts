// Grounding check for text written by the local model (match reasons and emails).
// The model may reword, but every name, college, company, skill and number it writes must
// already be in the facts it was given. Anything else counts as invented and the text is rejected.

// Capitalised words that are not facts: greetings, pronouns, sentence glue, role words.
const COMMON = new Set(
  `i i'm i've i'd i'll hi hey hello dear thanks thank best regards cheers warm warmly sincerely kind
  you your yours we our us they their them both the a an as at and but so or if would could can may might will
  it its it's this that these those there here since also my me quick just looking happy hope glad recently
  currently today open any no yes ps p.s subject re regarding following follow up following-up
  cto ceo coo cpo founder founders co-founder cofounder co founder engineer engineering intern interns internship
  internships team chat call coffee minutes min mins email mail student students
  monday tuesday wednesday thursday friday saturday sunday week weekend
  what when where which who why how is are was were do does did have has had be been being am
  in on of to for from with by about into over after before like love loved saw noticed read reading
  great good nice really very much many more most some all every each one two`.split(/\s+/),
);

// Well-known companies and colleges a small model likes to drop in. Mentioned anywhere, they must be grounded.
const KNOWN_ORGS = [
  "google", "microsoft", "amazon", "meta", "facebook", "apple", "netflix", "uber", "flipkart", "razorpay",
  "zomato", "swiggy", "paytm", "phonepe", "cred", "zerodha", "ola", "byju's", "byjus", "unacademy", "infosys",
  "tcs", "wipro", "accenture", "deloitte", "mckinsey", "goldman sachs", "jp morgan", "y combinator", "sequoia",
  "stanford", "mit", "harvard", "oxford", "cambridge", "iit", "iiit", "nit", "iim", "bits",
];

const INSTITUTION_PATTERN =
  /\b(?:IIT|IIIT|NIT|IIM|BITS)(?:\s+[A-Z][a-z]+)?|\b(?:[A-Z][\w.&-]*\s+){1,4}(?:University|Institute|College)\b/g;

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function contains(haystack: string, needle: string): boolean {
  return new RegExp(`(?<![a-z0-9])${escapeRegex(needle.toLowerCase())}(?![a-z0-9])`).test(haystack);
}

function clean(token: string): string {
  return token.replace(/['’]s$/i, "").replace(/[.,;:!?)"']+$/, "").replace(/^[("']+/, "");
}

// Returns the words in `output` that are not supported by `allowedText`. Empty list = grounded.
// knownTerms: facts the model must not mention unless they are in allowedText (e.g. all the user's
// skills, when only the shared ones are allowed).
// checkCapitalised: false for subject lines, which are often written in Title Case.
export function ungroundedTerms(
  output: string,
  allowedText: string,
  knownTerms: string[] = [],
  checkCapitalised = true,
): string[] {
  const allowed = allowedText.toLowerCase();
  const lowerOut = output.toLowerCase();
  const problems = new Set<string>();

  // 1. Every number must appear in the inputs ("15-min" and "15 minutes" are fine: 15 is the ask).
  for (const number of output.match(/\d[\d,.]*/g) ?? []) {
    const n = number.replace(/[.,]+$/, "");
    if (n !== "15" && !allowed.includes(n)) problems.add(n);
  }

  // 2. Well-known organisations and 3. college-like phrases.
  for (const org of KNOWN_ORGS) {
    if (contains(lowerOut, org) && !contains(allowed, org)) problems.add(org);
  }
  for (const phrase of output.match(INSTITUTION_PATTERN) ?? []) {
    if (!contains(allowed, phrase.trim())) problems.add(phrase.trim());
  }

  // 4. Known facts (skills, companies, colleges) only when they are allowed.
  for (const term of knownTerms) {
    if (term.length > 1 && contains(lowerOut, term) && !contains(allowed, term)) problems.add(term);
  }

  // 5. Capitalised words in the middle of a sentence, and all-caps words anywhere (IIT, NIT).
  if (!checkCapitalised) return [...problems];
  const sentences = output.split(/(?<=[.!?])\s+|\n+/);
  for (const sentence of sentences) {
    const tokens = sentence.split(/[\s/–—-]+/).map(clean).filter(Boolean);
    tokens.forEach((token, index) => {
      if (!/^[A-Z]/.test(token)) return;
      const lower = token.toLowerCase();
      if (COMMON.has(lower)) return;
      const allCaps = token.length > 1 && token === token.toUpperCase() && /[A-Z]{2}/.test(token);
      // The first word of a sentence is capitalised anyway, so only all-caps words are checked there.
      if (index === 0 && !allCaps) return;
      if (!contains(allowed, lower)) problems.add(token);
    });
  }

  return [...problems];
}
