import * as cheerio from "cheerio";
import type { Page } from "@/lib/engine/fetchPages";
import { indiaHintsIn } from "@/lib/engine/indiaCheck";

// Facts a site states about itself without any model: its company registration
// number (CIN), legal name, schema.org structured data, language and India hints.
export type SiteSignals = {
  cins: string[];
  legalNames: string[]; // uppercase, as MCA writes them: "INFERGENT LABS PRIVATE LIMITED"
  indiaHints: string[];
  foreignHints: string[];
  jsonLd: { names: string[]; countries: string[]; localities: string[]; founders: StructuredFounder[] };
};

export type StructuredFounder = { name: string; url: string; jobTitle: string | null };

// L/U, 5-digit industry code, 2-letter state, year, 3-letter type, 6-digit number.
const CIN_RE = /\b[LU]\d{5}[A-Z]{2}\d{4}(?:PTC|PLC|OPC|NPL|FTC|GOI|SGC|GAP|GAT|ULL|ULT)\d{6}\b/g;
const LEGAL_SUFFIX_RE = /\b(private\s+limited|pvt\.?\s*ltd\.?|limited)\b/gi;
// Indian languages and English: any other <html lang> is a sign of a foreign site.
const OK_LANGS = /^(en|hi|mr|ta|te|kn|ml|bn|gu|pa|or|as|ur)\b/i;

export function siteSignals(pages: Page[], companyName: string): SiteSignals {
  const signals: SiteSignals = {
    cins: [],
    legalNames: [],
    indiaHints: [],
    foreignHints: [],
    jsonLd: { names: [], countries: [], localities: [], founders: [] },
  };

  for (const page of pages) {
    signals.cins.push(...(page.text.match(CIN_RE) ?? []));
    signals.legalNames.push(...legalNamesIn(page.text, companyName));
    signals.indiaHints.push(...indiaHintsIn(page.text));
    if (page.html) readHtml(page, signals);
  }

  signals.cins = unique(signals.cins);
  signals.legalNames = unique(signals.legalNames);
  signals.indiaHints = unique(signals.indiaHints);
  signals.foreignHints = unique(signals.foreignHints);
  signals.jsonLd.names = unique(signals.jsonLd.names);
  signals.jsonLd.countries = unique(signals.jsonLd.countries);
  signals.jsonLd.localities = unique(signals.jsonLd.localities);
  return signals;
}

// "© 2026 Infergent Labs Private Limited" -> "INFERGENT LABS PRIVATE LIMITED".
// Only names that contain the company's own name are kept.
function legalNamesIn(text: string, companyName: string): string[] {
  const core = squash(companyName).slice(0, 5);
  const names: string[] = [];
  for (const match of text.matchAll(LEGAL_SUFFIX_RE)) {
    // Up to 5 words before the suffix, stopping at punctuation that ends a phrase.
    const before = text.slice(Math.max(0, (match.index ?? 0) - 80), match.index).split(/[.,;:|©()\n]/).pop() ?? "";
    const words = before.trim().split(/\s+/).filter(Boolean).slice(-5);
    const start = words.findIndex((w) => squash(w).startsWith(core.slice(0, 4)));
    if (start < 0) continue;
    const name = words.slice(start).join(" ");
    if (!squash(name).includes(core)) continue;
    const suffix = /limited$/i.test(match[1]) && !/private/i.test(match[1]) ? "LIMITED" : "PRIVATE LIMITED";
    names.push(`${name.toUpperCase()} ${suffix}`);
  }
  return names;
}

function readHtml(page: Page, signals: SiteSignals) {
  const $ = cheerio.load(page.html);
  const lang = $("html").attr("lang")?.trim();
  if (lang && !OK_LANGS.test(lang)) signals.foreignHints.push(`page language "${lang}"`);

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      walkJsonLd(JSON.parse($(el).text()), page.url, signals);
    } catch {
      // Broken JSON-LD is common; skip it.
    }
  });
}

// Collects organization names, address country and city, and founders from
// schema.org data, which can be a single object, an array or an "@graph".
function walkJsonLd(node: unknown, url: string, signals: SiteSignals) {
  if (Array.isArray(node)) return node.forEach((n) => walkJsonLd(n, url, signals));
  if (!node || typeof node !== "object") return;
  const obj = node as Record<string, unknown>;
  if (obj["@graph"]) walkJsonLd(obj["@graph"], url, signals);

  const types = [obj["@type"]].flat().map(String).join(" ");
  if (/Organization|Corporation|Business|Service|Company/i.test(types)) {
    if (typeof obj.name === "string") signals.jsonLd.names.push(obj.name);
    for (const founder of [obj.founder].flat()) {
      const person = typeof founder === "object" && founder ? (founder as { name?: unknown; jobTitle?: unknown }) : null;
      const name = typeof founder === "string" ? founder : person?.name;
      const jobTitle = typeof person?.jobTitle === "string" ? person.jobTitle.trim() : null;
      const known = signals.jsonLd.founders.some((f) => f.name === name);
      if (typeof name === "string" && name.trim() && !known) signals.jsonLd.founders.push({ name: name.trim(), url, jobTitle });
    }
  }
  for (const address of [obj.address].flat()) {
    if (!address || typeof address !== "object") continue;
    const a = address as Record<string, unknown>;
    const country = typeof a.addressCountry === "string" ? a.addressCountry : (a.addressCountry as { name?: string })?.name;
    if (country) signals.jsonLd.countries.push(country.trim());
    if (typeof a.addressLocality === "string") signals.jsonLd.localities.push(a.addressLocality.trim());
  }
}

function squash(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}
