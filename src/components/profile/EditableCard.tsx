"use client";

import { Loader2, Pencil, Plus } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// A profile section as a card: a header with an Edit button, a read view, and an inline edit view
// with Save and Cancel. The draft is a copy, so Cancel throws the changes away.
export function EditableCard<T>({
  title,
  value,
  onSave,
  view,
  edit,
  onEditingChange,
  action,
}: {
  title: string;
  value: T;
  onSave: (next: T) => Promise<boolean>;
  view: (startEdit: () => void) => ReactNode;
  edit: (draft: T, setDraft: (next: T) => void) => ReactNode;
  onEditingChange?: (editing: boolean) => void;
  action?: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<T>(value);
  const [saving, setSaving] = useState(false);

  function setMode(next: boolean) {
    setEditing(next);
    onEditingChange?.(next);
  }

  function start() {
    setDraft(structuredClone(value));
    setMode(true);
  }

  async function save() {
    setSaving(true);
    const ok = await onSave(draft);
    setSaving(false);
    if (ok) setMode(false);
  }

  return (
    <section className={cn("rounded-2xl border bg-card/80 backdrop-blur transition-colors", editing ? "border-primary/40" : "border-border")}>
      <header className="flex items-center justify-between gap-3 border-b border-border px-6 py-4">
        <h3 className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">{title}</h3>
        {editing ? (
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => setMode(false)} disabled={saving}>
              Cancel
            </Button>
            <Button size="sm" onClick={save} disabled={saving} className="bg-brand text-white">
              {saving && <Loader2 className="animate-spin" />} Save
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-1">
            {action}
            <Button variant="ghost" size="sm" onClick={start} className="text-muted-foreground hover:text-foreground">
              <Pencil className="size-3.5" /> Edit
            </Button>
          </div>
        )}
      </header>
      <div className="px-6 py-5">{editing ? edit(draft, setDraft) : view(start)}</div>
    </section>
  );
}

// Shown where the CV had nothing: a dashed placeholder that opens the editor.
export function NotFound({ label, onAdd, className }: { label: string; onAdd: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onAdd}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-dashed border-zinc-700 px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-zinc-500 hover:text-foreground",
        className,
      )}
    >
      <Plus className="size-3" /> {label} not found — add
    </button>
  );
}

// Small labelled field used inside edit views.
export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block space-y-1.5", className)}>
      <span className="text-[11px] font-medium tracking-[0.06em] text-muted-foreground uppercase">{label}</span>
      {children}
    </label>
  );
}
