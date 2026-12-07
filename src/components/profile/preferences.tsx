"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { roleFromText } from "@/lib/matching/roles";
import { SECTOR_OPTIONS, STAGE_OPTIONS, TARGET_ROLE_OPTIONS } from "@/lib/profile/schema";
import { cn } from "@/lib/utils";

// The four quick-question controls, used by the question cards and the Preferences card.

export function Pill({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/40",
        selected ? "bg-brand border-transparent text-white" : "border-border bg-background/60 text-foreground/90 hover:border-zinc-500",
      )}
    >
      {selected && <Check className="size-3.5" />}
      {children}
    </button>
  );
}

const ROLE_VALUES = TARGET_ROLE_OPTIONS.map((o) => o.value) as string[];

// Stored as "sde" / "ai_ml" / ... or, for Other, the text the user typed.
export function RoleChoice({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const known = value && ROLE_VALUES.includes(value) ? value : null;
  const isOther = !!value && !known;
  const selected = known ?? (isOther ? "other" : null);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {TARGET_ROLE_OPTIONS.map((o) => (
          <Pill key={o.value} selected={selected === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </Pill>
        ))}
      </div>
      {selected === "other" && (
        <Input
          autoFocus
          value={value === "other" ? "" : (value ?? "")}
          onChange={(e) => onChange(e.target.value || "other")}
          placeholder="What role? e.g. DevOps, Design, Growth"
          className="max-w-sm bg-background/60"
        />
      )}
    </div>
  );
}

export function roleLabel(value: string | null): string | null {
  if (!value) return null;
  return TARGET_ROLE_OPTIONS.find((o) => o.value === value)?.label ?? value;
}

export function SectorChoice({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {SECTOR_OPTIONS.map((o) => (
        <Pill
          key={o.value}
          selected={value.includes(o.value)}
          onClick={() => onChange(value.includes(o.value) ? value.filter((s) => s !== o.value) : [...value, o.value])}
        >
          {o.label}
        </Pill>
      ))}
    </div>
  );
}

const CITY_SUGGESTIONS = ["Bengaluru", "Delhi NCR", "Mumbai", "Pune", "Hyderabad", "Chennai"];

// "Delhi NCR or remote" <-> { city: "Delhi NCR", remote: true }
export function splitLocation(pref: string | null) {
  const text = pref ?? "";
  const remote = /\bremote\b/i.test(text);
  const city = text.replace(/\s*(,|\bor\b|\/)?\s*\bremote\b(\s+is\s+fine)?\s*/i, "").trim();
  return { city, remote };
}

export function joinLocation(city: string, remote: boolean): string | null {
  return [city.trim(), remote ? "remote" : ""].filter(Boolean).join(" or ") || null;
}

export function CityChoice({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const { remote } = splitLocation(value);
  // The text box keeps what is typed (with spaces); the saved answer is "Pune or remote".
  const [city, setCity] = useState(() => splitLocation(value).city);
  const pick = (next: string, nextRemote = remote) => {
    setCity(next);
    onChange(joinLocation(next, nextRemote));
  };
  return (
    <div className="space-y-4">
      <Input
        value={city}
        onChange={(e) => pick(e.target.value)}
        placeholder="Type a city"
        className="max-w-sm bg-background/60"
        aria-label="Preferred city"
      />
      <div className="flex flex-wrap gap-2">
        {CITY_SUGGESTIONS.map((c) => (
          <Pill key={c} selected={city.trim().toLowerCase() === c.toLowerCase()} onClick={() => pick(c)}>
            {c}
          </Pill>
        ))}
      </div>
      <label className="flex w-fit cursor-pointer items-center gap-3 text-sm">
        <button
          type="button"
          role="switch"
          aria-checked={remote}
          onClick={() => pick(city, !remote)}
          className={cn("relative h-5 w-9 rounded-full transition-colors", remote ? "bg-brand" : "bg-zinc-700")}
        >
          <span className={cn("absolute top-0.5 left-0.5 size-4 rounded-full bg-white transition-transform", remote && "translate-x-4")} />
        </button>
        Remote is fine
      </label>
    </div>
  );
}

export function StageChoice({ value, onChange }: { value: string | null; onChange: (v: "seed" | "series_a_b" | "any") => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {STAGE_OPTIONS.map((o) => (
        <Pill key={o.value} selected={value === o.value || (o.value === "series_a_b" && value === "growth")} onClick={() => onChange(o.value)}>
          {o.label}
        </Pill>
      ))}
    </div>
  );
}

export function stageLabel(value: string | null): string | null {
  if (value === "growth") return "Growth";
  return STAGE_OPTIONS.find((o) => o.value === value)?.label ?? null;
}

export function sectorLabels(values: string[]): string {
  return values.map((v) => SECTOR_OPTIONS.find((o) => o.value === v)?.label ?? v).join(", ");
}

// The role the CV suggests ("Backend Engineer Intern" -> SDE), for pre-selecting the question.
export function roleFromCv(headline: string | null, titles: (string | null)[]): string | null {
  for (const text of [headline, ...titles]) {
    const role = roleFromText(text);
    if (role && role !== "other") return role;
  }
  return null;
}
