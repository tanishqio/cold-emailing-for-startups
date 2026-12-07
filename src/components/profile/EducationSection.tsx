"use client";

import { Plus, Trash2 } from "lucide-react";
import { EditableCard, Field, NotFound } from "@/components/profile/EditableCard";
import { TextInput, YearSelect } from "@/components/profile/fields";
import { Button } from "@/components/ui/button";
import { yearSpan, type EducationForm } from "@/lib/profile/form";

const EMPTY: EducationForm = { institution: "", degree: null, field: null, startYear: null, endYear: null, grade: null };

// Education as a vertical text timeline:
// B.Tech, Computer Science and Engineering
// Vivekananda Institute of Professional Studies · 2023–2027 · CGPA: 8.9/10
export function EducationSection({
  value,
  onSave,
  onEditingChange,
}: {
  value: EducationForm[];
  onSave: (next: EducationForm[]) => Promise<boolean>;
  onEditingChange?: (e: boolean) => void;
}) {
  return (
    <EditableCard
      title="Education"
      value={value}
      onSave={(next) => onSave(next.filter((e) => e.institution.trim()))}
      onEditingChange={onEditingChange}
      view={(edit) =>
        value.length === 0 ? (
          <NotFound label="Education" onAdd={edit} />
        ) : (
          <ol className="relative space-y-6 border-l border-border pl-6">
            {value.map((e, i) => (
              <li key={i} className="relative">
                <span className="bg-brand absolute top-1.5 -left-[29px] size-2.5 rounded-full ring-4 ring-card" aria-hidden />
                <p className="font-medium">
                  {[e.degree, e.field].filter(Boolean).join(", ") || <NotFound label="Degree" onAdd={edit} />}
                </p>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                  <span className="text-foreground/80">{e.institution}</span>
                  {yearSpan(e.startYear, e.endYear) && <span>· {yearSpan(e.startYear, e.endYear)}</span>}
                  {e.grade ? <span>· {e.grade}</span> : <NotFound label="Grade" onAdd={edit} />}
                </p>
              </li>
            ))}
          </ol>
        )
      }
      edit={(draft, set) => {
        const update = (i: number, patch: Partial<EducationForm>) => set(draft.map((e, j) => (j === i ? { ...e, ...patch } : e)));
        return (
          <div className="space-y-5">
            {draft.map((e, i) => (
              <div key={i} className="grid gap-3 rounded-xl border border-border bg-background/40 p-4 sm:grid-cols-2">
                <Field label="Institution" className="sm:col-span-2">
                  <TextInput value={e.institution} onChange={(v) => update(i, { institution: v ?? "" })} />
                </Field>
                <Field label="Degree">
                  <TextInput value={e.degree} onChange={(v) => update(i, { degree: v })} placeholder="e.g. B.Tech" />
                </Field>
                <Field label="Field">
                  <TextInput value={e.field} onChange={(v) => update(i, { field: v })} placeholder="e.g. Computer Science" />
                </Field>
                <Field label="Start year">
                  <YearSelect label="Start year" value={e.startYear} onChange={(v) => update(i, { startYear: v })} />
                </Field>
                <Field label="End year">
                  <YearSelect label="End year" value={e.endYear} onChange={(v) => update(i, { endYear: v })} />
                </Field>
                <Field label="Grade (as written)">
                  <TextInput value={e.grade} onChange={(v) => update(i, { grade: v })} placeholder="e.g. CGPA 8.7/10 or 87%" />
                </Field>
                <div className="flex items-end justify-end">
                  <Button variant="ghost" size="sm" onClick={() => set(draft.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-red-600">
                    <Trash2 className="size-3.5" /> Remove
                  </Button>
                </div>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set([...draft, { ...EMPTY }])}>
              <Plus /> Add education
            </Button>
          </div>
        );
      }}
    />
  );
}
