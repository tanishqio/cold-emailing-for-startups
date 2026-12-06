const STYLES: Record<string, string> = {
  high: "bg-green-100 text-green-800",
  medium: "bg-amber-100 text-amber-800",
  low: "bg-red-100 text-red-800",
};

export function ConfidenceBadge({ confidence }: { confidence: string }) {
  return (
    <span className={`rounded px-2 py-0.5 text-xs font-medium ${STYLES[confidence] ?? "bg-gray-100 text-gray-700"}`}>
      {confidence} confidence
    </span>
  );
}
