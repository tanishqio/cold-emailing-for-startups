"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

// Tag input in the style of Origin UI's: tags with a remove button and a text box that adds one
// tag per Enter or comma. Pasting "Python, Go, SQL" adds three.
export function TagInput({
  tags,
  onChange,
  placeholder = "Add a keyword",
  normalize = (t: string) => t,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
  normalize?: (tag: string) => string;
}) {
  const [text, setText] = useState("");

  function add(raw: string) {
    const next = [...tags];
    for (const piece of raw.split(/[,;\n]/)) {
      const tag = normalize(piece.trim());
      if (tag && !next.some((t) => t.toLowerCase() === tag.toLowerCase())) next.push(tag);
    }
    onChange(next);
    setText("");
  }

  return (
    <div
      className={cn(
        "flex min-h-11 flex-wrap items-center gap-1.5 rounded-lg border border-input bg-background/60 p-2 transition-colors",
        "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30",
      )}
    >
      {tags.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-md border border-border bg-card py-0.5 pr-1 pl-2 text-xs">
          {tag}
          <button
            type="button"
            onClick={() => onChange(tags.filter((t) => t !== tag))}
            aria-label={`Remove ${tag}`}
            className="rounded p-0.5 text-muted-foreground hover:bg-zinc-100 hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        </span>
      ))}
      <input
        value={text}
        onChange={(e) => {
          // A comma anywhere (typed, autocompleted or from a mobile keyboard) adds the tag at once.
          if (/[,;]/.test(e.target.value)) add(e.target.value);
          else setText(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            if (text.trim()) add(text);
          } else if (e.key === "Backspace" && !text && tags.length) {
            onChange(tags.slice(0, -1));
          }
        }}
        onBlur={() => text.trim() && add(text)}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData("text");
          if (/[,;\n]/.test(pasted)) {
            e.preventDefault();
            add(pasted);
          }
        }}
        placeholder={tags.length ? "" : placeholder}
        className="min-w-32 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
        aria-label={placeholder}
      />
    </div>
  );
}
