// The engine's flags (engineNote), e.g. "no_website", shown as small warning badges.
const LABELS: Record<string, string> = {
  no_website: "no website",
  ambiguous_name: "ambiguous name",
  not_india: "not India",
  js_only_site: "JS-only site",
  no_dns: "no DNS",
  site_unreachable: "site unreachable",
  domain_taken: "domain taken",
  needs_review: "needs review",
};

export function FlagBadges({ flags }: { flags: string[] }) {
  if (flags.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap gap-1">
      {flags.map((flag) => (
        <span key={flag} className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-xs text-amber-300">
          {LABELS[flag] ?? flag}
        </span>
      ))}
    </span>
  );
}
