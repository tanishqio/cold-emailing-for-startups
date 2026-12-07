import { randomBytes } from "node:crypto";
import { isNeverFetch } from "@/lib/engine/blocklist";
import { siteEmails } from "@/lib/engine/discoverFounders";
import { candidateLocals, learnPattern, nameParts, patternOf, type Pattern } from "@/lib/engine/emailPatterns";
import { fetchPage } from "@/lib/engine/fetchPages";
import { gravatarExists } from "@/lib/engine/gravatar";
import { searchHits, usableForEmails } from "@/lib/engine/serper";
import { smtpCheck, type RcptResult, type SmtpSession } from "@/lib/engine/smtpCheck";

// Stage 1: the email ladder E1-E9 from Part3_Engine_Plan.md, for one domain.

export type LadderFounder = { id: string; name: string; confidence: string };
export type Evidence = { type: string; url: string | null; snippet: string | null; rawResult: unknown };
export type ScoredCandidate = {
  founderId: string;
  address: string;
  pattern: string | null;
  status: "published" | "smtp_valid" | "smtp_invalid" | "catch_all" | "unknown";
  confidence: "high" | "medium" | "low";
  reasons: string[];
  evidence: Evidence[];
  isPrimary: boolean;
};
export type LadderResult = {
  provider: string | null;
  mxHost: string | null;
  realAddresses: string[];
  pattern: Pattern | null;
  patternExamples: number;
  isCatchAll: boolean | null;
  port25Ok: boolean;
  smtp: SmtpSession | null;
  candidates: ScoredCandidate[];
  companyEmail: { address: string; source: string } | null;
  searchesUsed: number;
  quotedSearches: number;
  notes: string[];
};

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const GENERIC_PREFERENCE = ["founders", "founder", "hello", "contact", "business", "info"];
const CONFIRMED_FORMATS = 8; // unknown pattern: try all common formats for a confirmed founder
const LIKELY_FORMATS = 3; // ... and only the top 3 for a likely one
const MAX_QUOTED_SEARCHES_PER_RUN = 20;
let quotedSearchesThisRun = 0;

type Input = {
  domain: string;
  mxHosts: string[];
  provider: string | null;
  founders: LadderFounder[];
  skipSmtp: boolean;
};

export async function emailLadder(input: Input): Promise<LadderResult> {
  const { domain, founders } = input;
  const notes: string[] = [];
  let searches = 0;

  // E1: emails published on the company's own site (saved by 3A).
  const published = (await siteEmails(domain)).filter((e) => atDomain(e.email, domain));

  // E2: one search per domain; regex the snippets (and trusted pages) for addresses at the domain.
  // Serper's free tier rejects quoted domains ("@domain" gives HTTP 400), so the query is unquoted.
  const found: { email: string; url: string; snippet: string }[] = [];
  const hits = (await searchHits(`${domain} email contact`))?.filter(usableForEmails) ?? null;
  if (hits) {
    searches++;
    for (const h of hits) {
      for (const email of `${h.title} ${h.snippet}`.match(EMAIL_RE) ?? []) {
        if (atDomain(email, domain)) found.push({ email: email.toLowerCase(), url: h.link, snippet: h.snippet });
      }
    }
    for (const h of hits.filter((x) => /yourstory|inc42|entrackr|economictimes|techcrunch|vccircle|businessline/.test(x.host) && !isNeverFetch(x.host)).slice(0, 2)) {
      const page = await fetchPage(h.link);
      for (const email of page?.text.match(EMAIL_RE) ?? []) {
        if (atDomain(email, domain)) found.push({ email: email.toLowerCase(), url: h.link, snippet: "" });
      }
    }
  }
  const realAddresses = [...new Set([...published.map((e) => e.email), ...found.map((e) => e.email)])];

  // E3: learn the format from every real personal address at the domain.
  const people = founders.map((f) => nameParts(f.name)).filter((p) => p !== null);
  const learned = learnPattern(realAddresses.map((a) => a.split("@")[0]), people);
  if (learned.pattern) notes.push(`pattern ${learned.pattern} from ${learned.examples} real address(es)`);

  // E4: candidates per founder.
  const candidates: ScoredCandidate[] = [];
  const sourceOf = (address: string) =>
    published.find((e) => e.email === address)?.url ?? found.find((e) => e.email === address)?.url ?? null;
  const genericPublished = realAddresses.filter((a) => ["founder", "founders", "ceo"].includes(a.split("@")[0]));

  for (const f of founders) {
    const parts = nameParts(f.name);
    if (!parts) continue;
    const add = (address: string, pattern: string | null) => {
      if (!candidates.some((c) => c.founderId === f.id && c.address === address)) {
        candidates.push({ founderId: f.id, address, pattern, status: "unknown", confidence: "low", reasons: [], evidence: [], isPrimary: false });
      }
    };
    // Published addresses that match this founder's name.
    for (const address of realAddresses) {
      const pat = patternOf(address.split("@")[0], parts);
      if (pat) add(address, pat);
    }
    // founder@ / ceo@ on the site belongs to the founder when there is only one.
    if (founders.length === 1) for (const address of genericPublished) add(address, null);
    const howMany = f.confidence === "likely" ? LIKELY_FORMATS : CONFIRMED_FORMATS;
    for (const c of candidateLocals(parts, learned.pattern, howMany)) add(`${c.local}@${domain}`, c.pattern);
  }

  // E7 + E6: one SMTP session: a random address first (the catch-all test), then
  // the candidates that are not already published. No email is ever sent.
  const mxHost = input.mxHosts[0] ?? null;
  let smtp: SmtpSession | null = null;
  let isCatchAll: boolean | null = null;
  const toCheck = candidates.filter((c) => !sourceOf(c.address)).map((c) => c.address);
  const genericChecks = founders.length === 0 ? ["founders", "founder", "hello"].map((l) => `${l}@${domain}`).filter((a) => !realAddresses.includes(a)) : [];
  if (!input.skipSmtp && mxHost) {
    const probe = `${randomBytes(5).toString("hex")}-check@${domain}`;
    smtp = await smtpCheck(mxHost, [probe, ...new Set([...toCheck, ...genericChecks])], { stopIfFirstAccepted: true });
    const first = smtp.results[0];
    isCatchAll = first?.verdict === "exists" ? true : first?.verdict === "missing" ? false : null;
    // Greylisting (4xx on everything): retry once a bit later.
    if (smtp.port25Ok && isCatchAll === null && smtp.results.every((r) => r.code !== null && r.code >= 400 && r.code < 500)) {
      await new Promise((r) => setTimeout(r, 15_000));
      smtp = await smtpCheck(mxHost, [probe, ...new Set([...toCheck, ...genericChecks])], { stopIfFirstAccepted: true });
      const again = smtp.results[0];
      isCatchAll = again?.verdict === "exists" ? true : again?.verdict === "missing" ? false : null;
      notes.push("SMTP retried once after a 4xx reply");
    }
    if (isCatchAll) notes.push("catch-all: the server accepts any address, so SMTP proves nothing here");
    if (smtp.blocked) notes.push("SMTP refused by the server (it blocks this IP), so every answer is unknown: " + smtp.blocked.slice(0, 120));
  } else {
    notes.push(input.skipSmtp ? "SMTP skipped (--skip-smtp)" : "no MX host");
  }
  const rcpt = (address: string): RcptResult | undefined => (isCatchAll ? undefined : smtp?.results.find((r) => r.address === address));

  // E5: one quoted search for the top guess of a confirmed founder whose pattern is unknown.
  let quoted = 0;
  if (!learned.pattern) {
    for (const f of founders.filter((x) => x.confidence !== "likely")) {
      if (quotedSearchesThisRun >= MAX_QUOTED_SEARCHES_PER_RUN) break;
      const mine = candidates.filter((c) => c.founderId === f.id && !sourceOf(c.address));
      const top = mine.find((c) => rcpt(c.address)?.verdict === "exists") ?? mine[0];
      if (!top) continue;
      // Unquoted for the same free-tier reason; the hit must still contain the exact address.
      const result = (await searchHits(top.address))?.filter(usableForEmails) ?? null;
      if (!result) continue;
      quotedSearchesThisRun++;
      quoted++;
      searches++;
      const hit = result.find((h) => `${h.title} ${h.snippet}`.toLowerCase().includes(top.address));
      if (hit) found.push({ email: top.address, url: hit.link, snippet: hit.snippet });
    }
  }

  // E8 + scoring. Gravatar for at most 3 guesses per founder (1 request per second).
  const gravatarChecks = new Map<string, number>();
  for (const c of candidates) {
    const source = sourceOf(c.address);
    const r = rcpt(c.address);
    const founder = founders.find((f) => f.id === c.founderId)!;
    if (c.pattern && learned.pattern === c.pattern) c.evidence.push({ type: "pattern_match", url: null, snippet: `${learned.examples} real address(es) use ${learned.pattern}`, rawResult: null });
    if (source) {
      const snippet = found.find((e) => e.email === c.address)?.snippet ?? null;
      c.evidence.push({ type: published.some((e) => e.email === c.address) ? "published_page" : "search_hit", url: source, snippet, rawResult: null });
    }
    if (r) {
      c.evidence.push({ type: r.verdict === "exists" ? "smtp_250" : r.verdict === "missing" ? "smtp_550" : "smtp_unknown", url: null, snippet: r.reply.slice(0, 200), rawResult: { mxHost, code: r.code, reply: r.reply } });
    }
    let gravatar: boolean | null = null;
    if (!source && r?.verdict !== "missing" && (gravatarChecks.get(c.founderId) ?? 0) < 3) {
      gravatarChecks.set(c.founderId, (gravatarChecks.get(c.founderId) ?? 0) + 1);
      const g = await gravatarExists(c.address);
      gravatar = g.hit;
      if (g.hit) c.evidence.push({ type: "gravatar", url: g.url, snippet: "Gravatar account exists", rawResult: null });
    }
    score(c, { source, rcpt: r, isCatchAll, learned, gravatar, likely: founder.confidence === "likely" });
  }

  // One primary per founder: the best non-invalid candidate.
  const rank = { high: 3, medium: 2, low: 1 } as const;
  for (const f of founders) {
    const mine = candidates.filter((c) => c.founderId === f.id && c.status !== "smtp_invalid");
    mine.sort((a, b) => rank[b.confidence] - rank[a.confidence] || b.evidence.length - a.evidence.length);
    if (mine[0]) mine[0].isPrimary = true;
  }

  // No founder email: the best generic inbox, if published or SMTP-valid on a non-catch-all domain.
  let companyEmail: LadderResult["companyEmail"] = null;
  if (!candidates.some((c) => c.isPrimary)) {
    for (const local of GENERIC_PREFERENCE) {
      const address = `${local}@${domain}`;
      const src = sourceOf(address);
      if (src) { companyEmail = { address, source: `published on ${src}` }; break; }
      if (isCatchAll === false && rcpt(address)?.verdict === "exists") { companyEmail = { address, source: `SMTP 250 from ${mxHost} (not a catch-all domain)` }; break; }
    }
  }

  return {
    provider: input.provider,
    mxHost,
    realAddresses,
    pattern: learned.pattern,
    patternExamples: learned.examples,
    isCatchAll,
    port25Ok: smtp?.port25Ok ?? false,
    smtp,
    candidates,
    companyEmail,
    searchesUsed: searches,
    quotedSearches: quoted,
    notes,
  };
}

// The plan's scoring, then the cap: a "likely" founder's email is at most medium.
function score(
  c: ScoredCandidate,
  e: { source: string | null; rcpt: RcptResult | undefined; isCatchAll: boolean | null; learned: { pattern: Pattern | null; examples: number }; gravatar: boolean | null; likely: boolean },
) {
  const patternConfirmed = !!c.pattern && e.learned.pattern === c.pattern && e.learned.examples >= 1;
  if (e.source) {
    c.status = "published";
    c.confidence = "high";
    c.reasons.push("published with a source");
  } else if (e.rcpt?.verdict === "exists") {
    c.status = "smtp_valid";
    c.confidence = patternConfirmed ? "high" : "medium";
    c.reasons.push(patternConfirmed ? "SMTP 250 on a non-catch-all domain, pattern confirmed by a real address" : "SMTP 250, pattern not confirmed");
  } else if (e.rcpt?.verdict === "missing") {
    c.status = "smtp_invalid";
    c.confidence = "low";
    c.reasons.push("SMTP 550: mailbox does not exist");
  } else {
    c.status = e.isCatchAll ? "catch_all" : "unknown";
    // A Gravatar account for this exact address means someone really uses it, which
    // a catch-all or blocked server cannot tell us. That alone is enough for medium.
    const strong = e.gravatar === true;
    c.confidence = strong ? "medium" : "low";
    c.reasons.push(strong ? `Gravatar account exists for this address${patternConfirmed ? ", and it fits the domain's pattern" : ""}` : e.isCatchAll ? "best guess on a catch-all domain" : "best guess, SMTP could not tell");
  }
  if (e.likely && c.confidence === "high") {
    c.confidence = "medium";
    c.reasons.push("capped at medium: the founder is only likely");
  }
}

function atDomain(email: string, domain: string): boolean {
  const host = email.toLowerCase().split("@")[1] ?? "";
  return host === domain || host.endsWith("." + domain);
}

