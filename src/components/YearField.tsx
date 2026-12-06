type Props = {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
};

export function YearField({ label, value, onChange }: Props) {
  return (
    <label className="block text-sm font-medium text-gray-700">
      {label}
      <input
        type="number"
        className="mt-1 w-full rounded border border-gray-300 px-2 py-1.5 text-sm"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      />
    </label>
  );
}
