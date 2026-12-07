import { DEMO_MODE, DEMO_NOTE } from "@/lib/demoMode";

// Shown next to a feature that is switched off on the hosted demo.
export function DemoNote({ className = "" }: { className?: string }) {
  if (!DEMO_MODE) return null;
  return <p className={`text-xs text-muted-foreground ${className}`}>{DEMO_NOTE}</p>;
}
