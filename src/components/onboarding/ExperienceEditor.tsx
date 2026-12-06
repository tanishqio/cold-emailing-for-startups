import { TextField } from "@/components/TextField";
import type { ProfileInput } from "@/lib/profile/schema";

type Experience = ProfileInput["experience"][number];

const EMPTY: Experience = { company: "", title: null, startDate: null, endDate: null, summary: null };

export function ExperienceEditor({ items, onChange }: { items: Experience[]; onChange: (items: Experience[]) => void }) {
  function update(index: number, patch: Partial<Experience>) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={index} className="grid grid-cols-2 gap-2 rounded bg-gray-50 p-3">
          <TextField label="Company" value={item.company} onChange={(v) => update(index, { company: v })} />
          <TextField label="Title" value={item.title} onChange={(v) => update(index, { title: v })} />
          <TextField label="Start" value={item.startDate} onChange={(v) => update(index, { startDate: v })} />
          <TextField label="End" value={item.endDate} onChange={(v) => update(index, { endDate: v })} />
          <div className="col-span-2">
            <TextField label="Summary (one line)" value={item.summary} onChange={(v) => update(index, { summary: v })} />
          </div>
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
        Add experience
      </button>
    </div>
  );
}
