import { ListEditor } from "@/components/ListEditor";
import { TextField } from "@/components/TextField";
import { SECTOR_OPTIONS, STAGE_OPTIONS, type ProfileInput } from "@/lib/profile/schema";

type Props = {
  form: ProfileInput;
  set: <K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) => void;
};

export function IntakeQuestions({ form, set }: Props) {
  function toggleSector(value: string) {
    const next = form.sectors.includes(value) ? form.sectors.filter((s) => s !== value) : [...form.sectors, value];
    set("sectors", next);
  }

  return (
    <div className="space-y-4">
      <TextField
        label="What role are you looking for?"
        placeholder="e.g. SDE intern, full-stack, AI/ML, product"
        value={form.targetRole}
        onChange={(v) => set("targetRole", v)}
      />

      <fieldset className="text-sm">
        <legend className="font-medium text-gray-700">Which sectors interest you?</legend>
        <div className="mt-1 flex flex-wrap gap-3">
          {SECTOR_OPTIONS.map((option) => (
            <label key={option.value} className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={form.sectors.includes(option.value)}
                onChange={() => toggleSector(option.value)}
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block text-sm font-medium text-gray-700">
        Preferred startup stage?
        <select
          className="mt-1 block rounded border border-gray-300 px-2 py-1.5"
          value={form.stagePref ?? ""}
          onChange={(e) => set("stagePref", e.target.value || null)}
        >
          <option value="">Choose one</option>
          {STAGE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <TextField
        label="Location preference?"
        placeholder="A city, or remote"
        value={form.locationPref}
        onChange={(v) => set("locationPref", v)}
      />

      <div className="grid grid-cols-2 gap-2">
        <TextField label="Where did you grow up?" value={form.hometown} onChange={(v) => set("hometown", v)} />
        <TextField label="Which school or college are you from?" value={form.school} onChange={(v) => set("school", v)} />
      </div>

      <ListEditor
        label="What do you spend real time on outside work or studies? (prefilled from your CV's interests)"
        items={form.interests}
        onChange={(items) => set("interests", items)}
        placeholder="e.g. chess, running, open source"
      />

      <TextField
        label="In one line, why are you reaching out to founders?"
        value={form.whyOutreach}
        onChange={(v) => set("whyOutreach", v)}
        multiline
      />
    </div>
  );
}
