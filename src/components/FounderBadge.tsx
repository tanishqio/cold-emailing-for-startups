// Where a founder came from and how sure the engine is. "Likely" means one source only.
const STYLES: Record<string, string> = {
  confirmed: "bg-green-100 text-green-800",
  likely: "bg-amber-100 text-amber-800",
  manual: "bg-blue-100 text-blue-800",
};

export function FounderBadge({ foundVia, confidence }: { foundVia: string | null; confidence: string | null }) {
  if (!confidence) return null;
  const label = confidence === "likely" ? "Likely" : confidence === "manual" ? "Added by hand" : "Confirmed";
  return (
    <span className={`rounded px-1.5 py-0.5 text-xs ${STYLES[confidence] ?? "bg-gray-100 text-gray-700"}`}>
      {label}
      {foundVia && confidence !== "manual" ? ` · ${foundVia}` : ""}
    </span>
  );
}
