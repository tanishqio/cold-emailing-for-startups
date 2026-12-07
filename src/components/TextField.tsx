type Props = {
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
};

export function TextField({ label, value, onChange, placeholder, multiline }: Props) {
  const className = "mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm tracking-normal text-foreground normal-case outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
  return (
    <label className="block text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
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
