import { appendFile, mkdir } from "node:fs/promises";
import { isNeverFetch } from "@/lib/engine/blocklist";

export const USER_AGENT = "ProofrEngine/0.1 (student project; reads public company pages; respects robots.txt)";
const TIMEOUT_MS = 10_000;
const MIN_GAP_MS = 1_000; // at most 1 request per second to the same host
const MAX_BYTES = 2_000_000;
const MAX_REDIRECTS = 5;
export const OUTPUT_DIR = "engine/output";

export type FetchResult = { url: string; status: number; contentType: string; body: string };

const lastRequestAt = new Map<string, number>();
const robotsCache = new Map<string, RobotsRules>();

// Polite GET: blocklist, robots.txt, rate limit, timeout, and every redirect hop
// is checked again. Returns null when the URL must not be or could not be fetched.
export async function politeFetch(url: string): Promise<FetchResult | null> {
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const target = new URL(current);
    if (isNeverFetch(target.hostname)) return logAndSkip("(blocked site, not requested)", "blocked-host");
    if (!(await robotsAllows(target))) return logAndSkip(current, "robots-disallow");

    const response = await rawGet(current);
    if (!response) return null;

    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      current = new URL(location, current).toString();
      continue;
    }
    return {
      url: current,
      status: response.status,
      contentType: response.headers.get("content-type") ?? "",
      body: await readCapped(response),
    };
  }
  return logAndSkip(url, "too-many-redirects");
}

// One request, after waiting for this host's rate limit. Never follows redirects itself.
async function rawGet(url: string): Promise<Response | null> {
  const host = new URL(url).host;
  const wait = (lastRequestAt.get(host) ?? 0) + MIN_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequestAt.set(host, Date.now());

  try {
    const response = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,text/plain;q=0.9,*/*;q=0.5" },
    });
    await logFetch(`${response.status} ${url}`);
    return response;
  } catch (error) {
    await logFetch(`ERR ${url} ${error instanceof Error ? error.name : "error"}`);
    return null;
  }
}

async function readCapped(response: Response): Promise<string> {
  const text = await response.text();
  return text.length > MAX_BYTES ? text.slice(0, MAX_BYTES) : text;
}

// ---------- robots.txt ----------

type RobotsRules = { allow: string[]; disallow: string[] };

async function robotsAllows(url: URL): Promise<boolean> {
  if (url.pathname === "/robots.txt") return true;
  let rules = robotsCache.get(url.origin);
  if (!rules) {
    rules = await loadRobots(url.origin);
    robotsCache.set(url.origin, rules);
  }
  return isAllowed(url.pathname + url.search, rules);
}

async function loadRobots(origin: string): Promise<RobotsRules> {
  const response = await rawGet(`${origin}/robots.txt`);
  // No robots.txt (or an error page) means everything is allowed.
  if (!response || response.status !== 200) return { allow: [], disallow: [] };
  return parseRobots(await readCapped(response));
}

// Reads the rules for "User-agent: *" and for our own bot name.
export function parseRobots(text: string): RobotsRules {
  const rules: RobotsRules = { allow: [], disallow: [] };
  let groupApplies = false;
  let lastWasAgent = false;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*/, "").trim();
    const [field, ...rest] = line.split(":");
    const key = field?.trim().toLowerCase();
    const value = rest.join(":").trim();
    if (!key) continue;

    if (key === "user-agent") {
      const agent = value.toLowerCase();
      const matchesUs = agent === "*" || agent.includes("proofrengine");
      // Consecutive User-agent lines form one group.
      groupApplies = lastWasAgent ? groupApplies || matchesUs : matchesUs;
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!groupApplies || !value) continue;
    if (key === "disallow") rules.disallow.push(value);
    if (key === "allow") rules.allow.push(value);
  }
  return rules;
}

// The longest matching rule wins; Allow wins a tie.
export function isAllowed(path: string, rules: RobotsRules): boolean {
  const longest = (patterns: string[]) =>
    Math.max(-1, ...patterns.filter((p) => robotsPatternMatches(p, path)).map((p) => p.length));
  return longest(rules.allow) >= longest(rules.disallow);
}

function robotsPatternMatches(pattern: string, path: string): boolean {
  // "*" matches anything; a trailing "$" means "ends here".
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  return new RegExp("^" + body + (anchored ? "$" : "")).test(path);
}

// ---------- logging ----------

export async function logFetch(line: string) {
  await mkdir(OUTPUT_DIR, { recursive: true });
  await appendFile(`${OUTPUT_DIR}/fetch-log.txt`, `${new Date().toISOString()} ${line}\n`);
}

async function logAndSkip(url: string, reason: string): Promise<null> {
  await logFetch(`SKIP ${reason} ${url}`);
  return null;
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
