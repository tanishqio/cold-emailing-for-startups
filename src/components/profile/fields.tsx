"use client";

import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

// Inputs for the profile editors (Origin UI style: quiet, full width, dark surface).
// Empty text is stored as null.

const INPUT = "bg-background/60";

export function TextInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  className?: string;
}) {
  return <Input value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} placeholder={placeholder} className={cn(INPUT, className)} />;
}

export function TextArea({
  value,
  onChange,
  placeholder,
  rows = 2,
}: {
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <Textarea
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value || null)}
      placeholder={placeholder}
      rows={rows}
      className={cn(INPUT, "min-h-0 resize-y leading-relaxed")}
    />
  );
}

const NONE = "none";
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 40 }, (_, i) => THIS_YEAR + 6 - i);

export function YearSelect({ value, onChange, label }: { value: number | null; onChange: (value: number | null) => void; label: string }) {
  return (
    <Select value={value ? String(value) : NONE} onValueChange={(v) => onChange(v === NONE ? null : Number(v))}>
      <SelectTrigger className={cn(INPUT, "w-full")} aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-64">
        <SelectItem value={NONE}>{label === "End year" ? "Present / not set" : "Not set"}</SelectItem>
        {YEARS.map((y) => (
          <SelectItem key={y} value={String(y)}>
            {y}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function ChoiceSelect<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T | null;
  onChange: (value: T | null) => void;
  options: readonly { value: T; label: string }[];
  label: string;
}) {
  return (
    <Select value={value ?? NONE} onValueChange={(v) => onChange(v === NONE ? null : (v as T))}>
      <SelectTrigger className={cn(INPUT, "w-full")} aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>Not set</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
