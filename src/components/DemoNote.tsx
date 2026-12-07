import { DEMO_MODE, DEMO_NOTE, HOSTED_AI } from "@/lib/demoMode";

// Shown next to a feature that is switched off on the hosted demo. `ai`: the feature only needs the
// chat model, so it is on (and the note hidden) when the demo has a hosted model.
export function DemoNote({ className = "", ai = false }: { className?: string; ai?: boolean }) {
  if (!DEMO_MODE || (ai && HOSTED_AI)) return null;
  return <p className={`text-xs text-muted-foreground ${className}`}>{DEMO_NOTE}</p>;
}
