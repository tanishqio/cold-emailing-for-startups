"use client";

import { EditableCard, NotFound } from "@/components/profile/EditableCard";
import { CityChoice, RoleChoice, SectorChoice, StageChoice, roleLabel, sectorLabels, stageLabel } from "@/components/profile/preferences";
import type { ProfileForm } from "@/lib/profile/form";

type Prefs = Pick<ProfileForm, "targetRole" | "sectors" | "locationPref" | "stagePref">;

// The quick-question answers, editable after the profile is finalized.
export function PreferencesSection({ value, onSave, onEditingChange }: { value: Prefs; onSave: (p: Prefs) => Promise<boolean>; onEditingChange?: (e: boolean) => void }) {
  const rows: [string, string | null][] = [
    ["Target role", roleLabel(value.targetRole)],
    ["Sectors", value.sectors.length ? sectorLabels(value.sectors) : null],
    ["City", value.locationPref],
    ["Startup stage", stageLabel(value.stagePref)],
  ];
  return (
    <EditableCard
      title="What you are looking for"
      value={value}
      onSave={onSave}
      onEditingChange={onEditingChange}
      view={(edit) => (
        <dl className="grid gap-3 text-sm sm:grid-cols-[140px_1fr]">
          {rows.map(([label, text]) => (
            <div key={label} className="contents">
              <dt className="text-muted-foreground">{label}</dt>
              <dd>{text ?? <NotFound label={label} onAdd={edit} />}</dd>
            </div>
          ))}
        </dl>
      )}
      edit={(draft, set) => (
        <div className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Target role</p>
            <RoleChoice value={draft.targetRole} onChange={(v) => set({ ...draft, targetRole: v })} />
          </div>
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Sectors you like</p>
            <SectorChoice value={draft.sectors} onChange={(v) => set({ ...draft, sectors: v })} />
          </div>
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Preferred city</p>
            <CityChoice value={draft.locationPref} onChange={(v) => set({ ...draft, locationPref: v })} />
          </div>
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Startup stage</p>
            <StageChoice value={draft.stagePref} onChange={(v) => set({ ...draft, stagePref: v })} />
          </div>
        </div>
      )}
    />
  );
}
