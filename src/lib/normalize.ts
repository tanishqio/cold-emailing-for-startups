// Turn institution and company names into stable keys, so "IIT Delhi" on a user
// profile matches "Indian Institute of Technology, Delhi" on a founder profile.

const FILLER_WORDS = new Set([
  "the",
  "pvt",
  "private",
  "ltd",
  "limited",
  "inc",
  "llp",
  "llc",
  "corp",
  "corporation",
]);

// Long official names shortened to the form people actually write.
const INSTITUTION_PREFIXES: [string, string][] = [
  ["indian institute of information technology", "iiit"],
  ["indian institute of technology", "iit"],
  ["indian institute of management", "iim"],
  ["national institute of technology", "nit"],
];

// Exact aliases, applied after cleaning. Grow this list as new names show up.
const INSTITUTION_ALIASES: Record<string, string> = {
  iitd: "iit delhi",
  iitb: "iit bombay",
  iitk: "iit kanpur",
  iitm: "iit madras",
  iitr: "iit roorkee",
  "iit mumbai": "iit bombay",
  "iit chennai": "iit madras",
  "birla institute of technology and science pilani": "bits pilani",
  "bits pilani": "bits pilani",
  dtu: "delhi technological university",
  "delhi college of engineering": "delhi technological university",
  nsut: "netaji subhas university of technology",
  ggsipu: "ggsipu",
  ipu: "ggsipu",
  "guru gobind singh indraprastha university": "ggsipu",
  "guru gobind singh indraprastha university delhi": "ggsipu",
  "guru gobind singh indraprastha university new delhi": "ggsipu",
};

const COMPANY_ALIASES: Record<string, string> = {
  "google india": "google",
  "microsoft india": "microsoft",
  "amazon india": "amazon",
};

// Lowercase, replace punctuation with spaces, drop filler words, collapse spaces.
function cleanName(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word && !FILLER_WORDS.has(word))
    .join(" ");
}

export function institutionKey(name: string): string {
  let key = cleanName(name);
  for (const [longForm, shortForm] of INSTITUTION_PREFIXES) {
    if (key.startsWith(longForm)) {
      key = shortForm + key.slice(longForm.length);
      break;
    }
  }
  return INSTITUTION_ALIASES[key] ?? key;
}

export function companyKey(name: string): string {
  const key = cleanName(name);
  return COMPANY_ALIASES[key] ?? key;
}
