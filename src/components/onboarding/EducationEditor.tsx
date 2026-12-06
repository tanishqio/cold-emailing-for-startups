import { TextField } from "@/components/TextField";
import { YearField } from "@/components/YearField";
import type { ProfileInput } from "@/lib/profile/schema";

type Education = ProfileInput["education"][number];

const EMPTY: Education = { institution: "", degree: null, field: null, startYear: null, endYear: null };

export function EducationEditor({ items, onChange }: { items: Education[]; onChange: (items: Education[]) => void }) {
  function update(index: number, patch: Partial<Education>) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={index} className="grid grid-cols-2 gap-2 rounded bg-gray-50 p-3">
          <div className="col-span-2">
            <TextField label="Institution" value={item.institution} onChange={(v) => update(index, { institution: v })} />
          </div>
          <TextField label="Degree" value={item.degree} onChange={(v) => update(index, { degree: v })} />
          <TextField label="Field" value={item.field} onChange={(v) => update(index, { field: v })} />
          <YearField label="Start year" value={item.startYear} onChange={(v) => update(index, { startYear: v })} />
          <YearField label="End year" value={item.endYear} onChange={(v) => update(index, { endYear: v })} />
          <button
            type="button"
            className="col-span-2 justify-self-start text-sm text-red-600"
            onClick={() => onChange(items.filter((_, i) => i !== index))}
          >
            Remove
          </button>
        </div>
      ))}
      <button type="button" className="rounded border border-gray-300 px-3 py-1 text-sm" onClick={() => onChange([...items, EMPTY])}>
        Add education
      </button>
    </div>
  );
}
