import type { RegexFacts, UrlType } from "@/lib/cv/schema";

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

// Indian mobile: optional +91 or 0, then 10 digits starting with 6-9,
// optionally split 5+5 by a space or dash. E.g. "+91 98765 43210", "9876543210".
// The (?<!\d) and (?!\d) stop it matching inside a longer number.
const INDIAN_PHONE_RE = /(?<!\d)(?:\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g;

// International: a "+" country code followed by digit groups. E.g. "+1 (415) 555-0123".
const INTL_PHONE_RE = /\+\d{1,3}[\s-]?\(?\d{1,4}\)?(?:[\s-]?\d{2,5}){1,4}(?!\d)/g;

// Full URLs, "www." URLs, and bare linkedin/github paths that CVs often print.
const URL_RE =
  /\bhttps?:\/\/[^\s<>()"']+|\bwww\.[^\s<>()"']+|\b(?:[a-z]{2,3}\.)?(?:linkedin\.com|github\.com)\/[^\s<>()"']+/gi;

// Hosts that are known platforms, so they are not someone's portfolio.
const OTHER_HOSTS = [
  "leetcode.com",
  "codeforces.com",
  "codechef.com",
  "hackerrank.com",
  "kaggle.com",
  "x.com",
  "twitter.com",
  "medium.com",
  "youtube.com",
  "instagram.com",
  "google.com",
  "apple.com",
  "credly.com",
  "coursera.org",
  "udemy.com",
];

export function findEmails(text: string, links: string[]): string[] {
  const fromText = text.match(EMAIL_RE) ?? [];
  const fromMailto = links
    .filter((link) => link.toLowerCase().startsWith("mailto:"))
    .map((link) => decodeURIComponent(link.slice(7).split("?")[0]));
  return uniqueBy([...fromText, ...fromMailto].map((e) => e.trim()), (e) => e.toLowerCase());
}

export function findPhones(text: string, links: string[]): string[] {
  const fromTel = links
    .filter((link) => link.toLowerCase().startsWith("tel:"))
    .map((link) => decodeURIComponent(link.slice(4)));
  const candidates = [
    ...fromTel,
    ...(text.match(INTL_PHONE_RE) ?? []),
    ...(text.match(INDIAN_PHONE_RE) ?? []),
  ].map((p) => p.trim());

  const valid = candidates.filter((p) => {
    const digits = p.replace(/\D/g, "").length;
    return digits >= 10 && digits <= 15;
  });
  // "+91 98765 43210" and "9876543210" are the same number: compare the last 10 digits.
  return uniqueBy(valid, (p) => p.replace(/\D/g, "").slice(-10));
}

export function findUrls(text: string, annotationLinks: string[]): string[] {
  const fromText = (text.match(URL_RE) ?? []).map(cleanUrl);
  const fromAnnotations = annotationLinks.filter((link) => /^(https?:\/\/|www\.)/i.test(link)).map(cleanUrl);
  return uniqueBy([...fromAnnotations, ...fromText], urlKey);
}

export function classifyUrl(url: string): UrlType {
  const host = hostOf(url);
  if (host === "linkedin.com" || host.endsWith(".linkedin.com")) return "linkedin";
  if (host === "github.com") return "github";
  if (OTHER_HOSTS.some((h) => host === h || host.endsWith("." + h))) return "other";
  return "portfolio";
}

export function extractRegexFacts(text: string, annotationLinks: string[]): RegexFacts {
  const urls = findUrls(text, annotationLinks).map((url) => ({ url, type: classifyUrl(url) }));
  const ofType = (type: UrlType) => urls.filter((u) => u.type === type).map((u) => u.url);

  const linkedin = ofType("linkedin");
  const github = ofType("github");
  return {
    emails: findEmails(text, annotationLinks),
    phones: findPhones(text, annotationLinks),
    urls,
    // Prefer the profile page over a post or a repo link.
    linkedinUrl: linkedin.find((u) => u.includes("/in/")) ?? linkedin[0] ?? null,
    githubUrl: github.find((u) => pathParts(u).length === 1) ?? github[0] ?? null,
    portfolioUrl: ofType("portfolio")[0] ?? null,
  };
}

// Add a scheme if missing and strip punctuation that ends a sentence.
function cleanUrl(url: string): string {
  const trimmed = url.trim().replace(/[.,;:!?)\]]+$/, "");
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

// Same page regardless of scheme, "www.", case or a trailing slash.
function urlKey(url: string): string {
  return url
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\/+$/, "");
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

function pathParts(url: string): string[] {
  try {
    return new URL(url).pathname.split("/").filter(Boolean);
  } catch {
    return [];
  }
}

function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const k = key(item);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
