"use client";

import { ChevronRight, Plus, Trash2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Fragment, useState } from "react";
import { EditableCard, Field, NotFound } from "@/components/profile/EditableCard";
import { ChoiceSelect, TextArea, TextInput } from "@/components/profile/fields";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { dateSpan, type ExperienceForm } from "@/lib/profile/form";
import { EMPLOYMENT_TYPES } from "@/lib/profile/schema";
import { cn } from "@/lib/utils";

const TYPE_OPTIONS = EMPLOYMENT_TYPES.map((t) => ({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1) }));

const EMPTY: ExperienceForm = {
  company: "",
  title: null,
  location: null,
  startDate: null,
  endDate: null,
  employmentType: null,
  summary: null,
  bullets: [],
  bulletSummaries: [],
};

function Muted({ children }: { children: React.ReactNode }) {
  return <span className="text-muted-foreground/60">{children}</span>;
}

// Experience as a table: Company | Role | Timeline | Type | Summary. A row opens to show every
// bullet exactly as in the CV, with its one-line summary beneath in muted text.
function ExperienceTable({ value, onAdd }: { value: ExperienceForm[]; onAdd: () => void }) {
  const [open, setOpen] = useState<number[]>([]);
  const toggle = (i: number) => setOpen((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]));

  if (value.length === 0) return <NotFound label="Experience" onAdd={onAdd} />;

  return (
    <div className="-mx-6 overflow-x-auto">
      <Table className="min-w-[680px]">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="pl-6">Company</TableHead>
            <TableHead>Role</TableHead>
            <TableHead>Timeline</TableHead>
            <TableHead>Type</TableHead>
            <TableHead className="pr-6">Summary</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {value.map((e, i) => {
            const expanded = open.includes(i);
            return (
              <Fragment key={i}>
                <TableRow
                  onClick={() => toggle(i)}
                  className={cn("cursor-pointer align-top hover:bg-white/[0.03]", expanded && "border-b-0 bg-white/[0.02]")}
                  aria-expanded={expanded}
                >
                  <TableCell className="pl-6 font-medium whitespace-normal">
                    <span className="flex items-start gap-2">
                      <ChevronRight className={cn("mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform duration-200", expanded && "rotate-90")} />
                      <span>
                        {e.company}
                        {e.location && <span className="block text-xs font-normal text-muted-foreground">{e.location}</span>}
                      </span>
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-normal">{e.title ?? <Muted>not found</Muted>}</TableCell>
                  <TableCell className="text-muted-foreground">{dateSpan(e.startDate, e.endDate) ?? <Muted>not found</Muted>}</TableCell>
                  <TableCell className="text-muted-foreground capitalize">{e.employmentType ?? <Muted>-</Muted>}</TableCell>
                  <TableCell className="max-w-[260px] pr-6 whitespace-normal text-muted-foreground">
                    {e.summary ?? <Muted>not found</Muted>}
                    <span className="mt-1 block text-xs text-muted-foreground/70">{e.bullets.length} bullets</span>
                  </TableCell>
                </TableRow>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={5} className="bg-white/[0.02] px-6 pt-0 pb-5 whitespace-normal">
                        <motion.ol
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ duration: 0.18 }}
                          className="ml-6 space-y-3 border-l border-border pl-5"
                        >
                          {e.bullets.length === 0 && <li className="text-sm text-muted-foreground">No bullets in the CV for this role.</li>}
                          {e.bullets.map((b, j) => (
                            <li key={j} className="text-sm leading-relaxed">
                              <p className="text-foreground/90">{b}</p>
                              {e.bulletSummaries[j] && <p className="mt-0.5 text-xs text-muted-foreground">{e.bulletSummaries[j]}</p>}
                            </li>
                          ))}
                        </motion.ol>
                      </TableCell>
                    </TableRow>
                  )}
                </AnimatePresence>
              </Fragment>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function RoleEditor({ role, onChange, onRemove }: { role: ExperienceForm; onChange: (r: ExperienceForm) => void; onRemove: () => void }) {
  const summaries = role.bullets.map((_, k) => role.bulletSummaries[k] ?? "");
  const setBullet = (j: number, text: string | null) =>
    onChange({ ...role, bullets: role.bullets.map((b, k) => (k === j ? (text ?? "") : b)), bulletSummaries: summaries });
  const setSummary = (j: number, summary: string | null) =>
    onChange({ ...role, bulletSummaries: summaries.map((s, k) => (k === j ? (summary ?? "") : s)) });
  const removeBullet = (j: number) =>
    onChange({ ...role, bullets: role.bullets.filter((_, k) => k !== j), bulletSummaries: role.bulletSummaries.filter((_, k) => k !== j) });

  return (
    <div className="space-y-4 rounded-xl border border-border bg-background/40 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Company">
          <TextInput value={role.company} onChange={(v) => onChange({ ...role, company: v ?? "" })} />
        </Field>
        <Field label="Role">
          <TextInput value={role.title} onChange={(v) => onChange({ ...role, title: v })} />
        </Field>
        <Field label="Start">
          <TextInput value={role.startDate} onChange={(v) => onChange({ ...role, startDate: v })} placeholder="e.g. Jun 2025" />
        </Field>
        <Field label="End">
          <TextInput value={role.endDate} onChange={(v) => onChange({ ...role, endDate: v })} placeholder="e.g. Aug 2025 or Present" />
        </Field>
        <Field label="Location">
          <TextInput value={role.location} onChange={(v) => onChange({ ...role, location: v })} placeholder="e.g. Bengaluru or Remote" />
        </Field>
        <Field label="Type">
          <ChoiceSelect label="Type" value={role.employmentType} onChange={(v) => onChange({ ...role, employmentType: v })} options={TYPE_OPTIONS} />
        </Field>
        <Field label="Summary of the role" className="sm:col-span-2">
          <TextArea value={role.summary} onChange={(v) => onChange({ ...role, summary: v })} />
        </Field>
      </div>

      <div className="space-y-3">
        <p className="text-[11px] font-medium tracking-[0.06em] text-muted-foreground uppercase">Bullets</p>
        {role.bullets.map((b, j) => (
          <div key={j} className="flex gap-2">
            <div className="flex-1 space-y-1.5">
              <TextArea value={b} onChange={(v) => setBullet(j, v)} rows={2} />
              <TextInput value={role.bulletSummaries[j] ?? null} onChange={(v) => setSummary(j, v)} placeholder="One-line summary" className="h-8 text-xs" />
            </div>
            <Button variant="ghost" size="icon-sm" onClick={() => removeBullet(j)} aria-label="Remove bullet" className="text-muted-foreground hover:text-red-400">
              <X />
            </Button>
          </div>
        ))}
        <div className="flex justify-between">
          <Button variant="outline" size="sm" onClick={() => onChange({ ...role, bullets: [...role.bullets, ""], bulletSummaries: [...role.bulletSummaries, ""] })}>
            <Plus /> Add bullet
          </Button>
          <Button variant="ghost" size="sm" onClick={onRemove} className="text-muted-foreground hover:text-red-400">
            <Trash2 className="size-3.5" /> Remove role
          </Button>
        </div>
      </div>
    </div>
  );
}

export function ExperienceSection({
  value,
  onSave,
  onEditingChange,
}: {
  value: ExperienceForm[];
  onSave: (next: ExperienceForm[]) => Promise<boolean>;
  onEditingChange?: (e: boolean) => void;
}) {
  return (
    <EditableCard
      title="Experience"
      value={value}
      onEditingChange={onEditingChange}
      onSave={(next) =>
        onSave(
          next
            .filter((r) => r.company.trim())
            .map((r) => {
              // Drop empty bullets, keeping each summary next to its bullet.
              const keep = r.bullets.map((b, j) => [b.trim(), (r.bulletSummaries[j] ?? "").trim()] as const).filter(([b]) => b);
              return { ...r, bullets: keep.map(([b]) => b), bulletSummaries: keep.map(([, s]) => s) };
            }),
        )
      }
      view={(edit) => <ExperienceTable value={value} onAdd={edit} />}
      edit={(draft, set) => (
        <div className="space-y-5">
          {draft.map((role, i) => (
            <RoleEditor
              key={i}
              role={role}
              onChange={(r) => set(draft.map((x, j) => (j === i ? r : x)))}
              onRemove={() => set(draft.filter((_, j) => j !== i))}
            />
          ))}
          <Button variant="outline" size="sm" onClick={() => set([...draft, structuredClone(EMPTY)])}>
            <Plus /> Add role
          </Button>
        </div>
      )}
    />
  );
}
