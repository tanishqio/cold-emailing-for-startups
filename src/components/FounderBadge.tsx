// Where a founder came from and how sure the engine is. "Likely" means one source only.
const STYLES: Record<string, string> = {
  confirmed: "border-green-500/20 bg-green-500/10 text-green-400",
  likely: "border-amber-500/20 bg-amber-500/10 text-amber-300",
  manual: "border-border bg-muted text-muted-foreground",
};

export function FounderBadge({ foundVia, confidence }: { foundVia: string | null; confidence: string | null }) {
  if (!confidence) return null;
  const label = confidence === "likely" ? "Likely" : confidence === "manual" ? "Added by hand" : "Confirmed";
  return (
    <span className={`rounded-full border px-2 py-0.5 text-xs ${STYLES[confidence] ?? "border-border bg-muted text-muted-foreground"}`}>
      {label}
      {foundVia && confidence !== "manual" ? ` · ${foundVia}` : ""}
    </span>
  );
}
