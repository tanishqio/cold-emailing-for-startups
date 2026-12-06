import { mkdir, writeFile } from "node:fs/promises";
import * as cheerio from "cheerio";
import type { Page } from "@/lib/engine/fetchPages";
import { OUTPUT_DIR } from "@/lib/engine/http";

export type EmailFinding = { email: string; url: string };

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;

// Emails published on the company's own pages, at its domain or a subdomain.
export function extractEmails(pages: Page[], domain: string): EmailFinding[] {
  const found = new Map<string, EmailFinding>();

  for (const page of pages) {
    const candidates = [...(page.text.match(EMAIL_RE) ?? []), ...mailtoAndProtected(page.html)];
    for (const raw of candidates) {
      const email = raw.toLowerCase().replace(/^mailto:/, "").split("?")[0];
      const emailDomain = email.split("@")[1] ?? "";
      const atDomain = emailDomain === domain || emailDomain.endsWith("." + domain);
      if (atDomain && !found.has(email)) found.set(email, { email, url: page.url });
    }
  }
  return [...found.values()];
}

// mailto: links, plus Cloudflare's "email protection" which hides addresses in a
// hex string (data-cfemail) that is XOR-ed with its first byte.
function mailtoAndProtected(html: string): string[] {
  if (!html) return [];
  const $ = cheerio.load(html);
  const emails: string[] = [];
  $('a[href^="mailto:"]').each((_, el) => {
    emails.push(decodeURIComponent(($(el).attr("href") ?? "").slice(7)));
  });
  $("[data-cfemail]").each((_, el) => {
    const hex = $(el).attr("data-cfemail") ?? "";
    const key = parseInt(hex.slice(0, 2), 16);
    let email = "";
    for (let i = 2; i < hex.length; i += 2) email += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
    emails.push(email);
  });
  return emails;
}

// Raw findings for Part 3B, kept out of git (engine/output/ is ignored).
export async function saveEmailFindings(domain: string, findings: EmailFinding[]) {
  await mkdir(OUTPUT_DIR, { recursive: true });
  const file = `${OUTPUT_DIR}/${domain}.emails.json`;
  await writeFile(file, JSON.stringify({ domain, foundAt: new Date().toISOString(), emails: findings }, null, 2));
}
