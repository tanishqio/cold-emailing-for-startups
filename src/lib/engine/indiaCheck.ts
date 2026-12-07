import type { McaRecord } from "@/lib/engine/mca";
import type { SiteSignals } from "@/lib/engine/siteSignals";

// Used to tell whether a startup is in India from the city or country its pages give.
const INDIAN_CITIES = [
  "bengaluru", "bangalore", "mumbai", "new delhi", "delhi", "gurugram", "gurgaon", "noida", "hyderabad",
  "pune", "chennai", "kolkata", "ahmedabad", "jaipur", "kochi", "chandigarh", "indore", "coimbatore",
  "thiruvananthapuram", "trivandrum", "bhubaneswar", "lucknow", "nagpur", "surat", "vadodara", "mysuru",
  "mysore", "goa", "mohali", "visakhapatnam", "bhopal", "dehradun", "ghaziabad", "faridabad", "thane",
  "navi mumbai", "kanpur", "patna", "ranchi", "guwahati", "madurai", "mangaluru", "mangalore", "hubli",
];

const INDIAN_STATES = [
  "karnataka", "maharashtra", "tamil nadu", "telangana", "andhra pradesh", "kerala", "gujarat", "rajasthan",
  "uttar pradesh", "haryana", "punjab", "west bengal", "madhya pradesh", "odisha", "bihar", "assam", "uttarakhand",
];

// A few well-known cities abroad, so "London" alone is enough to flag a startup.
const FOREIGN_CITIES: Record<string, string> = {
  "san francisco": "United States", "new york": "United States", "palo alto": "United States",
  "seattle": "United States", "boston": "United States", "austin": "United States", "los angeles": "United States",
  "london": "United Kingdom", "singapore": "Singapore", "dubai": "United Arab Emirates", "abu dhabi": "United Arab Emirates",
  "toronto": "Canada", "berlin": "Germany", "paris": "France", "amsterdam": "Netherlands", "sydney": "Australia",
  "tel aviv": "Israel",
};

const PLACE_RE = new RegExp(`\\b(${[...INDIAN_CITIES, ...INDIAN_STATES, "india"].join("|")})\\b`, "gi");

// "Bengaluru, Karnataka" counts as Bengaluru.
export function isIndianCity(city: string | null): boolean {
  const key = city?.toLowerCase() ?? "";
  return INDIAN_CITIES.some((name) => key.includes(name));
}

// Signs in page text that a company is in India: a +91 phone number, rupee
// prices, a GSTIN, or an Indian city, state or "India". Returns what it saw.
export function indiaHintsIn(text: string): string[] {
  const hints = new Set<string>();
  if (/\+91[\s-]?\d{2}/.test(text)) hints.add("+91 phone");
  if (/₹|\bINR\b|\bRs\.?\s?\d/.test(text)) hints.add("rupee prices");
  if (/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/.test(text)) hints.add("GSTIN");
  for (const match of text.matchAll(PLACE_RE)) hints.add(match[1].toLowerCase());
  return [...hints];
}

function foreignCountry(city: string | null): string | null {
  const key = city?.toLowerCase() ?? "";
  const match = Object.keys(FOREIGN_CITIES).find((name) => key.includes(name));
  return match ? FOREIGN_CITIES[match] : null;
}

const INDIAN_STATE_RE = new RegExp(`${[...INDIAN_STATES, "goa", "delhi"].join("|")}`, "i");

export type CountryDecision = { country: string | null; notIndia: boolean; basis: string };

type CountryInput = {
  mcaSite: McaRecord | null; // the company's own site names a CIN or legal name found in MCA
  mcaByName: McaRecord | null; // an Indian company with this name exists (may be another company)
  site: SiteSignals | null;
  factCity: string | null;
  factCountry: string | null;
};

// Decides the country from the strongest evidence available, in this order:
// MCA register (tied to the site) > the site's structured data > foreign site
// signals > the model's city and country > India mentions on the site > MCA name match.
export function decideCountry(input: CountryInput): CountryDecision {
  const { mcaSite, mcaByName, site } = input;
  if (mcaSite) return { country: "India", notIndia: false, basis: `MCA register (${mcaSite.cin}) named on the site` };

  const declared = site?.jsonLd.countries[0];
  if (declared) {
    const inIndia = /^(in|ind|india|bharat)$/i.test(declared.trim());
    return { country: inIndia ? "India" : declared, notIndia: !inIndia, basis: "site's structured data (addressCountry)" };
  }

  if (site && site.foreignHints.length && site.indiaHints.length === 0) {
    return { country: null, notIndia: true, basis: `foreign site signals: ${site.foreignHints.join(", ")}` };
  }

  const fromFacts = factCountry(input.factCity, input.factCountry);
  if (fromFacts) return fromFacts;

  if (site && site.indiaHints.length) return { country: "India", notIndia: false, basis: `site mentions ${site.indiaHints.slice(0, 3).join(", ")}` };
  if (mcaByName) return { country: "India", notIndia: false, basis: `MCA has an Indian company of this name (${mcaByName.legalName}), not tied to the site` };
  return { country: null, notIndia: false, basis: "no evidence" };
}

// The model's city and country, already grounded in the page text.
function factCountry(city: string | null, country: string | null): CountryDecision | null {
  // Models sometimes give a state ("Karnataka") as the country.
  if (isIndianCity(city) || INDIAN_STATE_RE.test(country ?? "")) return { country: "India", notIndia: false, basis: "city or state on the site" };
  if (country) {
    const inIndia = /india|bharat/i.test(country);
    return { country: inIndia ? "India" : country, notIndia: !inIndia, basis: "country on the site" };
  }
  const abroad = foreignCountry(city);
  if (abroad) return { country: abroad, notIndia: true, basis: "city on the site is abroad" };
  return null;
}
