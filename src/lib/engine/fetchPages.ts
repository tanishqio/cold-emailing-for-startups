import * as cheerio from "cheerio";
import { politeFetch } from "@/lib/engine/http";

export type Page = { url: string; text: string; html: string };
export type PageInfo = { title: string; siteName: string; h1: string; text: string };

const PATHS = [
  "/",
  "/about",
  "/about-us",
  "/team",
  "/our-team",
  "/company",
  "/contact",
  "/contact-us",
  "/careers",
  "/privacy",
  "/privacy-policy",
  "/.well-known/security.txt",
];
const LINK_TEXT_RE = /about|team|company|contact|careers/i;
const MAX_EXTRA_PAGES = 6;

// Fetches the pages that usually name founders and list emails. Pages already
// loaded while checking the domain are reused, not requested again.
export async function fetchPages(website: string, known: Page[] = []): Promise<Page[]> {
  const origin = new URL(website).origin;
  const pages: Page[] = [];
  const requested = new Set<string>();
  const keptUrls = new Set<string>();
  const keptTexts = new Set<string>();
  for (const page of known) {
    requested.add(page.url);
    keptUrls.add(page.url);
    keptTexts.add(page.text);
    pages.push(page);
  }

  const add = async (url: string) => {
    if (requested.has(url)) return;
    requested.add(url);
    const page = await fetchPage(url);
    // Redirects (e.g. /about-us -> /about) and single-page apps that answer every
    // path with the same page would give duplicates; keep each page once.
    if (!page || keptUrls.has(page.url) || keptTexts.has(page.text)) return;
    keptUrls.add(page.url);
    keptTexts.add(page.text);
    pages.push(page);
  };

  // Fetch the homepage first and use its final address (after any redirect to
  // www. or https) for the other paths, so each path costs one request.
  if (!pages.some((p) => new URL(p.url).pathname === "/")) await add(origin + "/");
  const home = pages.find((p) => new URL(p.url).pathname === "/");
  const base = home ? new URL(home.url).origin : origin;
  for (const path of PATHS.slice(1)) await add(base + path);

  if (home) {
    for (const link of interestingLinks(home, base).slice(0, MAX_EXTRA_PAGES)) await add(link);
  }
  return pages;
}

// One page, if it answers 200 with HTML (or plain text for security.txt).
export async function fetchPage(url: string): Promise<Page | null> {
  const result = await politeFetch(url);
  if (!result || result.status !== 200) return null;
  const isHtml = result.contentType.includes("text/html");
  const isText = result.contentType.includes("text/plain") && url.endsWith("security.txt");
  if (!isHtml && !isText) return null;
  const text = isHtml ? visibleText(result.body) : result.body.trim();
  return { url: result.url, text, html: isHtml ? result.body : "" };
}

export function pageInfo(page: Page): PageInfo {
  const $ = cheerio.load(page.html);
  return {
    title: $("title").first().text().trim(),
    siteName: $('meta[property="og:site_name"]').attr("content")?.trim() ?? "",
    h1: $("h1").first().text().trim(),
    text: page.text,
  };
}

// Visible text, with a space between text nodes so words from separate elements
// ("8485081698" and "contact@x.com") are not glued together.
function visibleText(html: string): string {
  const $ = cheerio.load(html);
  $("script, style, noscript, svg, template, iframe").remove();
  const parts: string[] = [];
  $("body")
    .find("*")
    .addBack()
    .contents()
    .each((_, node) => {
      if (node.type === "text") parts.push($(node).text());
    });
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

// Same-site links whose text says about, team, company, contact or careers.
function interestingLinks(home: Page, origin: string): string[] {
  const $ = cheerio.load(home.html);
  const host = new URL(origin).hostname.replace(/^www\./, "");
  const links = new Set<string>();

  $("a[href]").each((_, el) => {
    if (!LINK_TEXT_RE.test($(el).text())) return;
    try {
      const url = new URL($(el).attr("href") ?? "", home.url);
      const linkHost = url.hostname.replace(/^www\./, "");
      if (!/^https?:$/.test(url.protocol) || (linkHost !== host && !linkHost.endsWith("." + host))) return;
      url.hash = "";
      links.add(url.toString());
    } catch {
      // Ignore malformed hrefs.
    }
  });
  return [...links];
}
