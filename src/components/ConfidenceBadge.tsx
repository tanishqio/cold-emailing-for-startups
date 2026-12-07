const STYLES: Record<string, string> = {
  high: "border border-green-200 bg-green-50 text-green-700",
  medium: "border border-amber-200 bg-amber-50 text-amber-700",
  low: "border border-border bg-muted text-muted-foreground",
};

export function ConfidenceBadge({ confidence }: { confidence: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[confidence] ?? "border border-border bg-muted text-muted-foreground"}`}>
      {confidence} confidence
    </span>
  );
}
