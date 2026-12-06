type Props = {
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
};

export function TextField({ label, value, onChange, placeholder, multiline }: Props) {
  const className = "mt-1 w-full rounded border border-gray-300 px-2 py-1.5 text-sm";
  return (
    <label className="block text-sm font-medium text-gray-700">
      {label}
      {multiline ? (
        <textarea
          className={className}
          rows={2}
          value={value ?? ""}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className={className}
          value={value ?? ""}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}
