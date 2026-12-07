// Turns the lines of a section into bullets and plain lines, gluing wrapped lines back together.
// PDF text breaks a long bullet over several lines; a line belongs to the bullet above it when it
// starts in lowercase, or when the bullet above has not ended its sentence yet.

// \u2022 bullet, \u25CF black circle, \u25AA small square, \u25E6 white bullet, \u2023 triangle,
// \u2219 bullet operator, \u00B7 middle dot, \u27A2 arrowhead, \u25BA pointer, \uF0B7 / \uF0A7 Wingdings bullets.
const BULLET = /^[\u2022\u25CF\u25AA\u25E6\u2023\u2219\u00B7\u27A2\u25BA\uF0B7\uF0A7*\-\u2013]\s+/;

const MONTH =
  "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
// "Jul 2025", "June 13, 2025", "June 24", "07/2025", "2025"
const POINT = `(?:${MONTH}\\s*(?:\\d{1,2},?\\s*)?(?:'?\\d{2,4})?|\\d{1,2}\\/\\d{4}|(?:19|20)\\d{2})`;
const RANGE = new RegExp(
  `(${POINT})\\s*(?:[-\\u2013\\u2014]+|to|till)\\s*(present|current|now|ongoing|till date|today|${POINT})`,
  "i",
);
const SINGLE = new RegExp(`\\b(${MONTH}\\s*(?:\\d{1,2},?\\s*)?(?:19|20)\\d{2}|(?:19|20)\\d{2})\\b`, "i");

export type DateRange = { start: string | null; end: string | null; text: string };

export function findDateRange(text: string): DateRange | null {
  const range = RANGE.exec(text);
  if (range && /\d/.test(range[0])) {
    return { start: range[1].trim(), end: tidyEnd(range[2]), text: range[0] };
  }
  const single = SINGLE.exec(text);
  return single ? { start: null, end: single[1].trim(), text: single[0] } : null;
}

function tidyEnd(end: string): string {
  return /^(present|current|now|ongoing|till date|today)$/i.test(end.trim()) ? "Present" : end.trim();
}

export function hasDate(text: string): boolean {
  return findDateRange(text) !== null;
}

export type Item = { type: "bullet" | "line"; text: string };

function isContinuation(line: string, previous: string): boolean {
  if (hasDate(line) || line.includes(" | ")) return false;
  if (/^[a-z0-9(\[%&,;.]/.test(line)) return true;
  return !/[.!?]$/.test(previous.trim());
}

function join(previous: string, next: string): string {
  // "end-to-" + "end system" -> "end-to-end system"
  return /[-\u2013]$/.test(previous) ? previous + next : `${previous} ${next}`;
}

// joinUnfinished: for plain lists of sentences (achievements), a line that has not ended its
// sentence continues on the next line even without a bullet character.
export function toItems(lines: string[], joinUnfinished = false): Item[] {
  const items: Item[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const last = items[items.length - 1];
    if (BULLET.test(line)) {
      items.push({ type: "bullet", text: line.replace(BULLET, "").trim() });
    } else if (last?.type === "bullet" && isContinuation(line, last.text)) {
      last.text = join(last.text, line);
    } else if (last?.type === "line" && !hasDate(line) && (/^[a-z]/.test(line) || (joinUnfinished && !/[.!?]$/.test(last.text)))) {
      // A wrapped plain line (no bullets in this CV section).
      last.text = join(last.text, line);
    } else {
      items.push({ type: "line", text: line });
    }
  }
  return items;
}

// A role or project: its header lines (name, title, dates) and its bullets.
export type Block = { header: string[]; bullets: string[] };

export function toBlocks(items: Item[]): Block[] {
  const blocks: Block[] = [];
  let current: Block = { header: [], bullets: [] };
  for (const item of items) {
    if (item.type === "bullet") {
      current.bullets.push(item.text);
      continue;
    }
    const headerHasDate = current.header.some((h) => RANGE.test(h));
    // A new header line after bullets, or a second dated line, starts the next block.
    if (current.bullets.length > 0 || (headerHasDate && RANGE.test(item.text))) {
      blocks.push(current);
      current = { header: [], bullets: [] };
    }
    current.header.push(item.text);
  }
  if (current.header.length || current.bullets.length) blocks.push(current);
  return blocks;
}

export function stripBullet(text: string): string {
  return text.replace(BULLET, "").trim();
}

export function words(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

// The first `max` words of a sentence, without a dangling "and" / "with" at the end.
export function firstWords(text: string, max: number): string {
  const list = text.replace(/\s+/g, " ").trim().split(" ");
  if (list.length <= max) return text.trim().replace(/[.;,]$/, "");
  const cut = list.slice(0, max);
  while (cut.length > 3 && /^(and|or|with|to|for|of|the|a|an|in|on|by|using|across|via|achieving|including)$/i.test(cut[cut.length - 1])) cut.pop();
  return cut.join(" ").replace(/[,;:]$/, "");
}

// A short line from a long one, cut at the first clause break when that leaves at least 4 words.
// "Identified class imbalance and data leakage, validated features, ..." -> "Identified class imbalance and data leakage"
export function shortLine(text: string, max = 12): string {
  const clause = text.split(/[;:]\s|,\s|\s[\u2013\u2014]\s|\s\(/)[0].trim();
  return words(clause) >= 4 ? firstWords(clause, max) : firstWords(text, max);
}
