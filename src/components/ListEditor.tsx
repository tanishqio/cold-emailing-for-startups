"use client";

import { useState } from "react";

type Props = {
  label: string;
  items: string[];
  onChange: (items: string[]) => void;
  placeholder?: string;
};

// A list of short strings (skills, interests) the user can add to and remove from.
export function ListEditor({ label, items, onChange, placeholder }: Props) {
  const [draft, setDraft] = useState("");

  function add() {
    const value = draft.trim();
    if (value && !items.includes(value)) onChange([...items, value]);
    setDraft("");
  }

  return (
    <div className="text-sm">
      <div className="font-medium text-gray-700">{label}</div>
      <ul className="mt-1 flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item} className="flex items-center gap-1 rounded bg-gray-100 px-2 py-1">
            {item}
            <button
              type="button"
              className="text-gray-500 hover:text-red-600"
              aria-label={`Remove ${item}`}
              onClick={() => onChange(items.filter((i) => i !== item))}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex gap-2">
        <input
          className="flex-1 rounded border border-gray-300 px-2 py-1.5"
          value={draft}
          placeholder={placeholder ?? "Add an item"}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="rounded border border-gray-300 px-3" onClick={add}>
          Add
        </button>
      </div>
    </div>
  );
}
