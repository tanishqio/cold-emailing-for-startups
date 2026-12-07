import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { EMBED_MODEL, embed } from "@/lib/ollama";
import type { FitResult, UserFacts } from "@/lib/matching/types";

// Skills to startup fit, 0-20 points.
// Main mode: Ollama embeddings (nomic-embed-text) of the user's skills + interests vs. the startup's
// description + sector + founder bios, compared with cosine similarity.
// Fallback when Ollama or the model is not available: keyword overlap with a small synonym map.
// In both modes the chips only show skills whose word (or a synonym) is really in the startup's text.

export type StartupForFit = { id: string; name: string; sector: string | null; description: string | null; bios: string[] };

const MAX_POINTS = 20;
const POINTS_PER_KEYWORD = 5;

// Cosine similarity below LOW gives 0 points, above HIGH gives full points. Tuned on nomic-embed-text,
// where a CS student vs. the 23 described startups ranged from 0.47 (apparel) to 0.70 (an AI product studio).
const LOW = 0.55;
const HIGH = 0.7;

// A user skill also counts when one of these words appears in the startup's text.
// Ambiguous words ("infrastructure", "intelligence") are left out: "credit infrastructure" is not DevOps.
const SYNONYMS: Record<string, string[]> = {
  node: ["node", "nodejs", "backend", "api", "apis", "server"],
  express: ["backend", "api"],
  react: ["react", "frontend", "web app", "dashboard", "ui"],
  next: ["next.js", "frontend", "web app"],
  vue: ["frontend", "web app"],
  angular: ["frontend", "web app"],
  javascript: ["javascript", "web"],
  typescript: ["typescript", "web"],
  python: ["python", "data", "automation"],
  ml: ["ml", "ai", "machine learning", "models"],
  "machine learning": ["ml", "ai", "machine learning", "models"],
  "deep learning": ["deep learning", "ai", "models", "neural"],
  ai: ["ai", "artificial intelligence"],
  llm: ["llm", "llms", "ai", "agents", "agent", "genai", "language model"],
  "llm apis": ["llm", "llms", "ai", "agents", "genai"],
  "prompt engineering": ["llm", "ai", "agents", "genai"],
  nlp: ["nlp", "language", "text", "conversational", "chat"],
  "computer vision": ["vision", "image", "imaging", "scan", "video"],
  sql: ["sql", "database", "data"],
  postgresql: ["postgres", "postgresql", "database", "data"],
  mysql: ["mysql", "database"],
  mongodb: ["mongodb", "database"],
  "data pipelines": ["data", "pipelines", "analytics"],
  data: ["data", "analytics", "insights"],
  aws: ["aws", "cloud"],
  gcp: ["gcp", "cloud"],
  azure: ["azure", "cloud"],
  docker: ["docker", "containers", "devops"],
  kubernetes: ["kubernetes", "containers", "devops"],
  java: ["java", "backend", "enterprise"],
  go: ["golang", "backend"],
  fastapi: ["api", "apis", "backend"],
  django: ["django", "backend"],
  "rest apis": ["api", "apis", "integrations"],
  flutter: ["flutter", "mobile", "app"],
  android: ["android", "mobile", "app"],
  ios: ["ios", "mobile", "app"],
  figma: ["design", "ux", "ui"],
};

// "Node.js" -> "node", "Next.js" -> "next", "React" -> "react".
function skillKey(skill: string): string {
  return skill.toLowerCase().trim().replace(/\.?js$/, "").trim();
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Whole-word search that also works for terms like "c++" or "next.js".
function containsTerm(text: string, term: string): boolean {
  return new RegExp(`(?<![a-z0-9])${escapeRegex(term.toLowerCase())}(?![a-z0-9])`).test(text);
}

export function startupText(s: StartupForFit): string {
  return [s.name, s.sector, s.description, ...s.bios].filter(Boolean).join(". ");
}

// User skills (and interests) found in the startup's text, directly or through a synonym.
export function matchSkills(user: Pick<UserFacts, "skills" | "interests">, text: string): FitResult["matchedSkills"] {
  const lower = text.toLowerCase();
  const found: FitResult["matchedSkills"] = [];
  const seenTerms = new Set<string>();
  for (const skill of [...user.skills, ...user.interests]) {
    const terms = [skill.toLowerCase(), ...(SYNONYMS[skillKey(skill)] ?? [])];
    const term = terms.find((t) => t.length > 1 && containsTerm(lower, t));
    // One startup word ("ai") should not count five times for five related skills.
    if (term && !seenTerms.has(term)) {
      seenTerms.add(term);
      found.push({ skill, term });
    }
  }
  // Skills named in the text itself first ("React"), synonym hits ("backend" for Node.js) after.
  return found.sort((a, b) => Number(b.term === b.skill.toLowerCase()) - Number(a.term === a.skill.toLowerCase()));
}

export function keywordPoints(matched: FitResult["matchedSkills"]): number {
  return Math.min(MAX_POINTS, matched.length * POINTS_PER_KEYWORD);
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

export function similarityPoints(similarity: number): number {
  const scaled = (similarity - LOW) / (HIGH - LOW);
  return Math.round(Math.max(0, Math.min(1, scaled)) * MAX_POINTS);
}

// ---------- embedding cache (memory + .cache/embeddings.json) ----------

type CacheEntry = { hash: string; model: string; vector: number[] };
const CACHE_FILE = path.join(process.cwd(), ".cache", "embeddings.json");
let memoryCache: Record<string, CacheEntry> | null = null;

function hashText(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

async function loadCache(): Promise<Record<string, CacheEntry>> {
  if (memoryCache) return memoryCache;
  try {
    memoryCache = JSON.parse(await readFile(CACHE_FILE, "utf8"));
  } catch {
    memoryCache = {};
  }
  return memoryCache!;
}

async function saveCache(cache: Record<string, CacheEntry>) {
  try {
    await mkdir(path.dirname(CACHE_FILE), { recursive: true });
    await writeFile(CACHE_FILE, JSON.stringify(cache));
  } catch (error) {
    // A read-only disk (some hosts) only loses the file cache; the memory cache still works.
    console.warn("[matching] could not write the embedding cache:", (error as Error).message);
  }
}

// Vectors for every startup with text, reusing cached ones whose text has not changed.
async function startupVectors(startups: { id: string; text: string }[]): Promise<Map<string, number[]>> {
  const cache = await loadCache();
  const missing = startups.filter((s) => {
    const entry = cache[s.id];
    return !entry || entry.hash !== hashText(s.text) || entry.model !== EMBED_MODEL;
  });

  // Batches of 32 keep each request small and quick.
  for (let i = 0; i < missing.length; i += 32) {
    const batch = missing.slice(i, i + 32);
    const vectors = await embed(batch.map((s) => `search_document: ${s.text}`));
    batch.forEach((s, j) => (cache[s.id] = { hash: hashText(s.text), model: EMBED_MODEL, vector: vectors[j] }));
  }
  if (missing.length > 0) await saveCache(cache);

  return new Map(startups.map((s) => [s.id, cache[s.id].vector]));
}

// ---------- main entry ----------

export async function computeFits(
  user: UserFacts,
  startups: StartupForFit[],
): Promise<{ fits: Map<string, FitResult>; mode: "embeddings" | "keywords" }> {
  const withText = startups.map((s) => ({ ...s, text: startupText(s) }));
  // A startup with nothing but its name has nothing to compare against.
  const hasText = (s: StartupForFit) => !!(s.description || s.sector || s.bios.length);

  const userText = [...user.skills, ...user.interests].join(", ");
  let vectors: Map<string, number[]> | null = null;
  let userVector: number[] | null = null;

  if (userText && process.env.MATCH_FIT_MODE !== "keywords") {
    try {
      [userVector] = await embed([`search_query: skills and interests: ${userText}`], 15000);
      vectors = await startupVectors(withText.filter(hasText).map((s) => ({ id: s.id, text: s.text })));
    } catch (error) {
      console.warn(`[matching] embeddings unavailable (${(error as Error).message}), using keyword overlap`);
      vectors = null;
    }
  }

  const mode = vectors && userVector ? "embeddings" : "keywords";
  console.log(`[matching] skills fit mode: ${mode}${mode === "embeddings" ? ` (${EMBED_MODEL})` : ""}`);

  const fits = new Map<string, FitResult>();
  for (const s of withText) {
    if (!hasText(s)) {
      fits.set(s.id, { points: 0, mode: "no_text", matchedSkills: [] });
      continue;
    }
    const matchedSkills = matchSkills(user, s.text);
    const vector = vectors?.get(s.id);
    const points = vector && userVector ? similarityPoints(cosine(userVector, vector)) : keywordPoints(matchedSkills);
    fits.set(s.id, { points, mode, matchedSkills });
  }
  return { fits, mode };
}
