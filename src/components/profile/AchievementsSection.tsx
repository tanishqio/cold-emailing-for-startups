"use client";

import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { EditableCard, Field, NotFound } from "@/components/profile/EditableCard";
import { ChoiceSelect, TextArea, TextInput } from "@/components/profile/fields";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { AchievementForm } from "@/lib/profile/form";
import { cn } from "@/lib/utils";

const KIND_OPTIONS = [
  { value: "achievement", label: "Achievement" },
  { value: "leadership", label: "Leadership" },
] as const;

// One line: the short summary; hover shows the original CV line, a click keeps it open.
function Item({ item }: { item: AchievementForm }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <Tooltip>
        <TooltipTrigger asChild>
          <button type="button" onClick={() => setOpen(!open)} className="group flex w-full items-start gap-2 text-left text-sm" aria-expanded={open}>
            <span className="bg-brand mt-2 size-1.5 shrink-0 rounded-full" aria-hidden />
            <span className="flex-1">{item.summary}</span>
            <ChevronDown className={cn("mt-0.5 size-3.5 shrink-0 text-muted-foreground opacity-0 transition group-hover:opacity-100", open && "rotate-180 opacity-100")} />
          </button>
        </TooltipTrigger>
        {!open && <TooltipContent className="max-w-sm">{item.text}</TooltipContent>}
      </Tooltip>
      {open && <p className="mt-1 ml-3.5 text-xs leading-relaxed text-muted-foreground">{item.text}</p>}
    </li>
  );
}

function List({ title, items }: { title: string; items: AchievementForm[] }) {
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">{title}</p>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground/60">None</p>
      ) : (
        <ul className="space-y-2.5">
          {items.map((item, i) => (
            <Item key={i} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

export function AchievementsSection({
  value,
  onSave,
  onEditingChange,
}: {
  value: AchievementForm[];
  onSave: (next: AchievementForm[]) => Promise<boolean>;
  onEditingChange?: (e: boolean) => void;
}) {
  return (
    <EditableCard
      title="Achievements and leadership"
      value={value}
      onEditingChange={onEditingChange}
      onSave={(next) =>
        onSave(
          next
            .map((a) => ({ ...a, text: a.text.trim() || a.summary.trim(), summary: a.summary.trim() || a.text.trim() }))
            .filter((a) => a.text),
        )
      }
      view={(edit) =>
        value.length === 0 ? (
          <NotFound label="Achievements" onAdd={edit} />
        ) : (
          <div className="grid gap-8 sm:grid-cols-2">
            <List title="Achievements" items={value.filter((a) => a.kind === "achievement")} />
            <List title="Leadership" items={value.filter((a) => a.kind === "leadership")} />
          </div>
        )
      }
      edit={(draft, set) => {
        const update = (i: number, patch: Partial<AchievementForm>) => set(draft.map((a, j) => (j === i ? { ...a, ...patch } : a)));
        return (
          <div className="space-y-4">
            {draft.map((a, i) => (
              <div key={i} className="grid gap-3 rounded-xl border border-border bg-background/40 p-4 sm:grid-cols-[160px_1fr]">
                <Field label="Kind">
                  <ChoiceSelect label="Kind" value={a.kind} onChange={(v) => update(i, { kind: v ?? "achievement" })} options={KIND_OPTIONS} />
                </Field>
                <Field label="One-line summary">
                  <TextInput value={a.summary} onChange={(v) => update(i, { summary: v ?? "" })} placeholder="e.g. Winner, Smart India Hackathon 2025 (team lead)" />
                </Field>
                <Field label="Original line" className="sm:col-span-2">
                  <TextArea value={a.text} onChange={(v) => update(i, { text: v ?? "" })} />
                </Field>
                <div className="flex justify-end sm:col-span-2">
                  <Button variant="ghost" size="sm" onClick={() => set(draft.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-red-400">
                    <Trash2 className="size-3.5" /> Remove
                  </Button>
                </div>
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => set([...draft, { kind: "achievement", text: "", summary: "" }])}>
              <Plus /> Add an item
            </Button>
          </div>
        );
      }}
    />
  );
}
