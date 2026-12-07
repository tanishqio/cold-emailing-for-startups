"use client";

import { Plus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { SectionLabel } from "@/components/PageHeader";

type Props = {
  title: string;
  icon: string;
  items: string[];
  onAdd: (text: string) => void;
  onRemove: (index: number) => void;
  placeholder: string;
  delayStart: number; // index of the first chip across all groups, so chips appear one after another
};

// One group of CV facts as chips that appear one by one. The user can remove a chip or add one.
export function FactChips({ title, icon, items, onAdd, onRemove, placeholder, delayStart }: Props) {
  const [draft, setDraft] = useState("");

  function add() {
    const value = draft.trim();
    if (value) onAdd(value);
    setDraft("");
  }

  return (
    <div>
      <SectionLabel>{title}</SectionLabel>
      <ul className="flex flex-wrap items-center gap-2">
        <AnimatePresence initial={true}>
          {items.map((item, index) => (
            <motion.li
              key={`${item}-${index}`}
              layout
              initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.25, delay: Math.min((delayStart + index) * 0.05, 2) }}
              className="flex items-center gap-1.5 rounded-full border border-border bg-background py-1 pr-1 pl-3 text-sm"
            >
              <span aria-hidden>{icon}</span>
              {item}
              <button
                type="button"
                onClick={() => onRemove(index)}
                aria-label={`Remove ${item}`}
                className="flex size-5 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
        <li className="flex items-center rounded-full border border-dashed border-border bg-transparent pl-3 text-sm focus-within:border-foreground/40">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
            placeholder={placeholder}
            className="w-36 bg-transparent py-1 text-sm outline-none placeholder:text-muted-foreground"
            aria-label={`Add to ${title}`}
          />
          <button type="button" onClick={add} aria-label={`Add to ${title}`} className="px-2 text-muted-foreground hover:text-foreground">
            <Plus className="size-3.5" />
          </button>
        </li>
      </ul>
    </div>
  );
}
