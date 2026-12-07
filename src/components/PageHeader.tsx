import type { ReactNode } from "react";

// Big, tight page heading with a grey subline and actions on the right.
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2">
        <h2 className="text-3xl font-semibold tracking-tight md:text-4xl">{title}</h2>
        {subtitle && <p className="max-w-2xl text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// Small grey uppercase label above a section.
export function SectionLabel({ children }: { children: ReactNode }) {
  return <h3 className="mb-3 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">{children}</h3>;
}
