import { cityKey } from "@/lib/matching/places";
import { tidy, titleCaseIfShouting } from "@/lib/cv/extract/text";

// Name, headline and location from the lines above the first section. Code only.

const CONTACT = /@|\+?\d[\d\s-]{8,}\d|https?:|www\.|\.com\b|\.in\b|^(linkedin|github|leetcode|portfolio|website|codeforces|codechef|kaggle|medium|twitter|x)$/i;

export function parseHeader(lines: string[]): { fullName: string | null; headline: string | null; location: string | null } {
  const [first, ...rest] = lines;
  const fullName = first && /^[A-Za-z][A-Za-z .'-]{1,60}$/.test(first) && first.split(/\s+/).length <= 5 ? titleCaseIfShouting(tidy(first)) : null;

  let headline: string | null = null;
  let location: string | null = null;
  for (const line of fullName ? rest : lines) {
    const parts = line.split(/\s*[|\u2022\u00B7]\s*/).map((p) => p.trim()).filter(Boolean);
    const plain: string[] = [];
    for (const part of parts) {
      if (CONTACT.test(part)) continue;
      if (!location && cityKey(part) && part.split(/\s+/).length <= 4) {
        location = part;
        continue;
      }
      plain.push(part);
    }
    if (!headline && plain.length > 0 && plain.join(" ").length >= 8) headline = plain.join(" | ");
  }
  return { fullName, headline, location };
}
