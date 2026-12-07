"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { SectionLabel } from "@/components/PageHeader";
import { Input } from "@/components/ui/input";
import { roleFromText } from "@/lib/matching/roles";
import { SECTOR_OPTIONS, TARGET_ROLE_OPTIONS, type ProfileInput } from "@/lib/profile/schema";
import { cn } from "@/lib/utils";

type Props = {
  form: ProfileInput;
  set: <K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) => void;
};

// A toggle chip, in the style of Origin UI's multi-select chips.
function OptionChip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        selected ? "border-transparent bg-brand text-white" : "border-border bg-background text-foreground hover:border-foreground/40",
      )}
    >
      {selected && <Check className="size-3.5" />}
      {children}
    </button>
  );
}

// "Delhi or remote" ⇄ { city: "Delhi", remote: true }
function splitLocation(pref: string | null) {
  const text = pref ?? "";
  const remote = /\bremote\b/i.test(text);
  const city = text.replace(/\s*(,|\bor\b|\/)?\s*\bremote\b\s*/i, "").trim();
  return { city, remote };
}

function joinLocation(city: string, remote: boolean): string | null {
  return [city.trim(), remote ? "remote" : ""].filter(Boolean).join(" or ") || null;
}

// The 3 short questions saved to UserProfile: target role, sectors, city or remote.
export function Questions({ form, set }: Props) {
  const role = roleFromText(form.targetRole);
  const { remote } = splitLocation(form.locationPref);
  // The city text is kept as typed (with spaces); the saved answer is "Delhi or remote".
  const [city, setCity] = useState(() => splitLocation(form.locationPref).city);

  function toggleSector(value: string) {
    set("sectors", form.sectors.includes(value) ? form.sectors.filter((s) => s !== value) : [...form.sectors, value]);
  }

  return (
    <div className="space-y-8">
      <div>
        <SectionLabel>1. Target role</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {TARGET_ROLE_OPTIONS.map((o) => (
            <OptionChip key={o.value} selected={role === o.value} onClick={() => set("targetRole", o.value)}>
              {o.label}
            </OptionChip>
          ))}
        </div>
      </div>

      <div>
        <SectionLabel>2. Sectors you like</SectionLabel>
        <div className="flex flex-wrap gap-2">
          {SECTOR_OPTIONS.map((o) => (
            <OptionChip key={o.value} selected={form.sectors.includes(o.value)} onClick={() => toggleSector(o.value)}>
              {o.label}
            </OptionChip>
          ))}
        </div>
      </div>

      <div>
        <SectionLabel>3. Preferred city</SectionLabel>
        <div className="flex flex-wrap items-center gap-3">
          <Input
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              set("locationPref", joinLocation(e.target.value, remote));
            }}
            placeholder="e.g. Bengaluru"
            className="h-9 max-w-60 bg-background"
            aria-label="Preferred city"
          />
          <OptionChip selected={remote} onClick={() => set("locationPref", joinLocation(city, !remote))}>
            Remote is fine
          </OptionChip>
        </div>
      </div>
    </div>
  );
}
