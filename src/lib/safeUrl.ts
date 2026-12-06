// Links shown in the UI come from scraped or imported data. Only http(s) links
// are rendered, so a stored "javascript:" URL can never become a clickable link.
export function isSafeUrl(url: string | null | undefined): url is string {
  return !!url && /^https?:\/\//i.test(url);
}
