import type { ReactNode } from "react";
import { BlurFade } from "@/components/ui/blur-fade";

// Big, tight page heading with a grey subline and actions on the right. Blurs in on load.
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <BlurFade className="mb-10 flex flex-wrap items-end justify-between gap-4">
      <div className="space-y-2">
        <h2 className="font-heading text-4xl font-semibold tracking-[-0.04em] md:text-5xl">{title}</h2>
        {subtitle && <p className="max-w-2xl text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </BlurFade>
  );
}

// Small grey uppercase label above a section.
export function SectionLabel({ children }: { children: ReactNode }) {
  return <h3 className="mb-3 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">{children}</h3>;
}
