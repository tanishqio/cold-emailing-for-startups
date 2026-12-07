import type { ReactNode } from "react";

// A white card with a small grey uppercase title.
export function Section({ title, tag, children }: { title: string; tag?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-6">
      <div className="mb-4 flex items-center gap-3">
        <h2 className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">{title}</h2>
        {tag}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
