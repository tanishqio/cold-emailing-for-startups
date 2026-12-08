"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

// The data-table look shared by People and Startups: a light header row, thin column lines,
// quiet rows that highlight on hover or when selected, a checkbox column and a score made of
// five segments.

export function TableFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-xl border border-border bg-card", className)}>
      <div className="max-h-[68vh] overflow-auto">
        <table className="w-full border-collapse text-left text-sm">{children}</table>
      </div>
    </div>
  );
}

export function Th({ children, className, ...props }: ComponentProps<"th">) {
  return (
    <th
      className={cn(
        "sticky top-0 z-10 border-r border-b border-border bg-zinc-50 px-3 py-2.5 text-[13px] font-normal whitespace-nowrap text-muted-foreground last:border-r-0",
        className,
      )}
      {...props}
    >
      {children}
    </th>
  );
}

export function Td({ children, className, ...props }: ComponentProps<"td">) {
  return (
    <td className={cn("border-r border-b border-border px-3 py-2.5 align-middle last:border-r-0", className)} {...props}>
      {children}
    </td>
  );
}

export function Tr({ selected, className, children, ...props }: ComponentProps<"tr"> & { selected?: boolean }) {
  return (
    <tr className={cn("transition-colors hover:bg-zinc-50", selected && "bg-zinc-50", className)} {...props}>
      {children}
    </tr>
  );
}

// A square checkbox: black with a white tick when checked (native input, so keyboard and screen
// readers work as usual). `indeterminate` shows a dash, for "some rows selected".
export function Checkbox({
  checked,
  indeterminate = false,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      ref={(el) => {
        if (el) el.indeterminate = indeterminate && !checked;
      }}
      onChange={(e) => onChange(e.target.checked)}
      onClick={(e) => e.stopPropagation()}
      className="size-4 cursor-pointer rounded border-zinc-300 accent-zinc-900"
    />
  );
}

// The company's favicon, or its first letter when there is no domain or the icon fails to load.
export function CompanyLogo({ name, domain, className }: { name: string; domain: string | null; className?: string }) {
  const [failed, setFailed] = useState(false);
  const box = cn("flex size-5 shrink-0 items-center justify-center overflow-hidden rounded-[5px] border border-border bg-white", className);
  if (!domain || failed) {
    return <span className={cn(box, "text-[10px] font-semibold text-muted-foreground uppercase")}>{name.slice(0, 1)}</span>;
  }
  return (
    <span className={box}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a 16 px favicon from another site */}
      <img src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`} alt="" className="size-4" onError={() => setFailed(true)} loading="lazy" />
    </span>
  );
}

// 0-100 as five segments and the number: green for 70+, amber for 40-69, grey below.
export function SegmentScore({ score, label = "Match score" }: { score: number; label?: string }) {
  const filled = Math.max(score > 0 ? 1 : 0, Math.round(score / 20));
  const color = score >= 70 ? "bg-green-500" : score >= 40 ? "bg-amber-400" : "bg-zinc-400";
  return (
    <span className="flex items-center gap-2.5" role="meter" aria-label={label} aria-valuenow={score} aria-valuemin={0} aria-valuemax={100}>
      <span className="flex gap-[3px]">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={cn("h-[5px] w-3.5 rounded-full", i < filled ? color : "bg-zinc-200")} />
        ))}
      </span>
      <span className="w-6 text-right text-sm tabular-nums">{score}</span>
    </span>
  );
}

// Steps done out of a total, as segments (the engine's progress on a startup).
export function SegmentSteps({ done, total, label }: { done: number; total: number; label: string }) {
  const color = done >= total ? "bg-green-500" : done > 0 ? "bg-amber-400" : "bg-zinc-200";
  return (
    <span className="flex items-center gap-2.5" aria-label={label}>
      <span className="flex gap-[3px]">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={cn("h-[5px] w-3.5 rounded-full", i < done ? color : "bg-zinc-200")} />
        ))}
      </span>
    </span>
  );
}
