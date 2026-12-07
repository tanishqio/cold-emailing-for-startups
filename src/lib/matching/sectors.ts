import { SECTOR_OPTIONS, type SectorKey } from "@/lib/profile/schema";

// Startup.sector is free text from the engine ("Financial Technology (FinTech)", "E-commerce"),
// so it is mapped to the same sector keys the user picks on the background page.
const SECTOR_WORDS: Record<Exclude<SectorKey, "other">, RegExp> = {
  ai: /\b(ai|artificial intelligence|machine learning|ml|llms?|genai|generative|agents?|agentic)\b/,
  fintech: /\b(fintech|financial|finance|banking|bank|payments?|lending|loans?|credit|insurance|insurtech)\b/,
  saas: /\b(saas|software|b2b|enterprise|platform|information technology|it services|technology consulting|cloud)\b/,
  health: /\b(health|healthcare|healthtech|medical|pharma\w*|hospitals?|patients?|clinical|radiolog\w*|brain)\b/,
  edtech: /\b(edtech|education|learning|students?|courses?|schools?|upskilling)\b/,
  d2c: /\b(d2c|dtc|e-?commerce|retail|consumer|fashion|apparel|food delivery|brands?)\b/,
  climate: /\b(climate|sustainab\w*|energy|solar|ev|electric vehicles?|agri\w*|farms?|water|carbon|recycling)\b/,
  deeptech: /\b(deep ?tech|robotics?|semiconductors?|hardware|space|drones?|quantum|iot)\b/,
};

// Sectors close enough to earn the "related" points.
const RELATED: Partial<Record<SectorKey, SectorKey[]>> = {
  ai: ["deeptech", "saas"],
  deeptech: ["ai"],
  saas: ["ai", "fintech"],
  fintech: ["saas"],
  health: ["deeptech"],
};

function sectorsIn(text: string | null): SectorKey[] {
  if (!text) return [];
  const lower = text.toLowerCase();
  return (Object.keys(SECTOR_WORDS) as Exclude<SectorKey, "other">[]).filter((key) => SECTOR_WORDS[key].test(lower));
}

export function sectorLabel(key: SectorKey): string {
  return SECTOR_OPTIONS.find((o) => o.value === key)?.label ?? key;
}

// The startup's own sectors: from its sector field, or from its description if the field is empty.
export function startupSectors(sector: string | null, description: string | null): SectorKey[] {
  const fromField = sectorsIn(sector);
  return fromField.length > 0 ? fromField : sectorsIn(description);
}

// Exact (15) when a picked sector is one of the startup's sectors, related (8) when a picked sector
// shows up in the description or is a neighbour of the startup's sector.
export function sectorMatch(
  userSectors: SectorKey[],
  startup: { sector: string | null; description: string | null },
): { kind: "exact" | "related"; sector: SectorKey } | null {
  const own = startupSectors(startup.sector, startup.description);
  const exact = userSectors.find((s) => own.includes(s));
  if (exact) return { kind: "exact", sector: exact };

  const inDescription = sectorsIn(startup.description);
  const related = userSectors.find(
    (s) => inDescription.includes(s) || own.some((o) => RELATED[o]?.includes(s)),
  );
  return related ? { kind: "related", sector: related } : null;
}
