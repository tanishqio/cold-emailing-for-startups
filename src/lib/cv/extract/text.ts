// Small text helpers for the grounding rule: every extracted value must appear in the CV text.

// Lowercase, letters and digits only, single spaces. "Holisol Logistics Pvt. Ltd." -> "holisol logistics pvt ltd"
export function squash(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9+#']+/g, " ")
    .trim();
}

// True when `value` is written in `source` (ignoring case, punctuation and line breaks).
export function appearsIn(value: string | null | undefined, source: string): boolean {
  if (!value) return false;
  const v = squash(value);
  return v.length > 0 && ` ${squash(source)} `.includes(` ${v} `);
}

export function tidy(text: string): string {
  return text.replace(/\s+/g, " ").replace(/\s+([,.;:])/g, "$1").trim();
}

// "ANKIT CHAUHAN" -> "Ankit Chauhan"; mixed case is left alone.
export function titleCaseIfShouting(text: string): string {
  if (text !== text.toUpperCase()) return text;
  return text.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}
