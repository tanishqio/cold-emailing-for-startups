import type { ReactNode } from "react";

export function Section({ title, tag, children }: { title: string; tag?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded border border-gray-200 p-4">
      <div className="mb-3 flex items-center gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {tag}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
