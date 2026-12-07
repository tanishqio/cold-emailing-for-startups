import { logFetch, sleep } from "@/lib/engine/http";

// The Ministry of Corporate Affairs company master data (about 3.7 million
// Indian companies), published on data.gov.in. Free with an API key.
// Filters are exact matches on the uppercase legal name or the CIN, so the
// engine looks up names it read on the site or builds from the startup's name.
const RESOURCE_URL = "https://api.data.gov.in/resource/4dbe5667-7b6b-41d7-82af-211562424d9a";
const GAP_MS = 300;
const MAX_NAME_GUESSES = 14;

export type McaRecord = {
  cin: string;
  legalName: string;
  state: string;
  status: string;
  registeredOn: string;
  industry: string;
  address: string;
};

export type McaMatch = { record: McaRecord; via: "cin_on_site" | "legal_name_on_site" | "name_guess"; query: string };

type ApiRecord = Record<string, string | undefined>;

const cache = new Map<string, McaRecord | null>();
let unavailable = false; // set when data.gov.in rate-limits us; no more calls this run
let requests = 0;

export function mcaEnabled(): boolean {
  return !!process.env.DATA_GOV_IN_API_KEY && !unavailable;
}

export function mcaRequestCount(): number {
  return requests;
}

// The CIN or legal name the company's own website shows, checked in the register.
export async function mcaFromSite(cins: string[], legalNames: string[]): Promise<McaMatch | null> {
  for (const cin of cins.slice(0, 2)) {
    const record = await lookUp("CIN", cin);
    if (record) return { record, via: "cin_on_site", query: cin };
  }
  for (const name of legalNames.slice(0, 3)) {
    const record = await lookUp("CompanyName", name);
    if (record) return { record, via: "legal_name_on_site", query: name };
  }
  return null;
}

// Likely legal names built from the startup's name ("Infergent Labs" ->
// "INFERGENT LABS PRIVATE LIMITED"). A hit only proves that an Indian company
// with that name exists; it may be a different company.
export async function mcaByName(name: string): Promise<McaMatch | null> {
  for (const guess of legalNameGuesses(name).slice(0, MAX_NAME_GUESSES)) {
    const record = await lookUp("CompanyName", guess);
    if (record) return { record, via: "name_guess", query: guess };
    if (!mcaEnabled()) break;
  }
  return null;
}

export function legalNameGuesses(name: string): string[] {
  const spaced = name.toUpperCase().replace(/\.(AI|IO)$/, " $1").replace(/[^A-Z0-9& ]+/g, " ").replace(/\s+/g, " ").trim();
  const squashed = spaced.replace(/ /g, "");
  const bases = [...new Set([spaced, squashed])];
  const suffixes = [
    "PRIVATE LIMITED",
    "TECHNOLOGIES PRIVATE LIMITED",
    "TECHNOLOGY PRIVATE LIMITED",
    "LABS PRIVATE LIMITED",
    "SOLUTIONS PRIVATE LIMITED",
    "AI PRIVATE LIMITED",
    "INDIA PRIVATE LIMITED",
    "INNOVATIONS PRIVATE LIMITED",
  ];
  const guesses: string[] = [];
  for (const suffix of suffixes) {
    for (const base of bases) {
      // "INFERGENT LABS" + "LABS PRIVATE LIMITED" would repeat the word.
      const firstSuffixWord = suffix.split(" ")[0];
      if (base.endsWith(` ${firstSuffixWord}`) && suffix !== "PRIVATE LIMITED") continue;
      guesses.push(`${base} ${suffix}`);
    }
  }
  return [...new Set(guesses)];
}

async function lookUp(field: "CIN" | "CompanyName", value: string): Promise<McaRecord | null> {
  const key = process.env.DATA_GOV_IN_API_KEY;
  if (!key || unavailable) return null;
  const cacheKey = `${field}:${value}`;
  if (cache.has(cacheKey)) return cache.get(cacheKey) ?? null;

  await sleep(GAP_MS);
  requests++;
  const url = `${RESOURCE_URL}?api-key=${encodeURIComponent(key)}&format=json&limit=1&filters%5B${field}%5D=${encodeURIComponent(value)}`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    const body = (await response.json()) as { error?: string; records?: ApiRecord[] };
    // The key is never written to the log.
    await logFetch(`MCA ${response.status} ${field}="${value}" -> ${body.records?.length ?? 0} record(s)${body.error ? ` (${body.error})` : ""}`);
    if (response.status === 429 || /rate limit/i.test(body.error ?? "")) {
      unavailable = true;
      return null;
    }
    const record = body.records?.[0] ? toRecord(body.records[0]) : null;
    cache.set(cacheKey, record);
    return record;
  } catch (error) {
    await logFetch(`MCA ERR ${field}="${value}" ${error instanceof Error ? error.name : "error"}`);
    return null;
  }
}

function toRecord(r: ApiRecord): McaRecord {
  return {
    cin: r.CIN ?? "",
    legalName: r.CompanyName ?? "",
    state: r.CompanyStateCode ?? "",
    status: r.CompanyStatus ?? "",
    registeredOn: r.CompanyRegistrationdate_date ?? "",
    industry: r.CompanyIndustrialClassification ?? "",
    address: r.Registered_Office_Address ?? "",
  };
}
