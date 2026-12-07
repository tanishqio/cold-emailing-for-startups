const STYLES: Record<string, string> = {
  high: "border border-green-500/20 bg-green-500/10 text-green-400",
  medium: "border border-amber-500/20 bg-amber-500/10 text-amber-300",
  low: "border border-border bg-muted text-muted-foreground",
};

export function ConfidenceBadge({ confidence }: { confidence: string }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STYLES[confidence] ?? "border border-border bg-muted text-muted-foreground"}`}>
      {confidence} confidence
    </span>
  );
}
