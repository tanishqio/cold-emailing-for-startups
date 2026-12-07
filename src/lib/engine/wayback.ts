import { fetchPage, type Page } from "@/lib/engine/fetchPages";
import { logFetch, USER_AGENT } from "@/lib/engine/http";

// F4: older copies of the company's own about and team pages from the Wayback
// Machine (free CDX API). The CDX API is slow (about 20 s), so one lookup per
// path with a timeout; on timeout the step is skipped.
const CDX = "https://web.archive.org/cdx/search/cdx";
const TIMEOUT_MS = 30_000;

export async function fetchWayback(domain: string): Promise<Page[]> {
  const snapshots: { timestamp: string; original: string }[] = [];
  for (const path of ["about*", "team*"]) {
    const url = `${CDX}?url=${domain}/${path}&output=json&limit=-2&filter=statuscode:200&fl=timestamp,original`;
    try {
      const response = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      await logFetch(`${response.status} ${url}`);
      if (!response.ok) continue;
      const rows = (await response.json()) as string[][];
      for (const [timestamp, original] of rows.slice(1)) snapshots.push({ timestamp, original });
    } catch (error) {
      await logFetch(`ERR ${url} ${error instanceof Error ? error.name : "error"}`);
      break; // the archive is slow or down: skip this step
    }
  }

  // The 2 most recent snapshots; "id_" asks for the original page without the archive toolbar.
  const latest = snapshots.sort((a, b) => b.timestamp.localeCompare(a.timestamp)).slice(0, 2);
  const pages: Page[] = [];
  for (const s of latest) {
    const page = await fetchPage(`https://web.archive.org/web/${s.timestamp}id_/${s.original}`);
    if (page) pages.push(page);
  }
  return pages;
}
