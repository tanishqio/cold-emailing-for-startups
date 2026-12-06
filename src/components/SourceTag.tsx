// Marks where a group of fields came from, so the user knows what to double-check.
const STYLES = {
  regex: "bg-green-100 text-green-800",
  llm: "bg-amber-100 text-amber-800",
  you: "bg-blue-100 text-blue-800",
};

const LABELS = {
  regex: "Found in PDF (exact)",
  llm: "AI extracted, please check",
  you: "Your answers",
};

export function SourceTag({ source }: { source: keyof typeof STYLES }) {
  return <span className={`rounded px-2 py-0.5 text-xs font-medium ${STYLES[source]}`}>{LABELS[source]}</span>;
}
