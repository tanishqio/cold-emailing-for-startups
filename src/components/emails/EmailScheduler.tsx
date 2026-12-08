"use client";

import { ArrowLeft, CalendarCheck, ChevronLeft, ChevronRight, Info, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type ScheduleFounder = { id: string; name: string };

type DayPlan = { on: boolean; start: number; end: number }; // minutes after midnight

const TRACK_START = 6 * 60;
const TRACK_END = 22 * 60;
const TIMES = Array.from({ length: (TRACK_END - TRACK_START) / 30 + 1 }, (_, i) => TRACK_START + i * 30);
const GAPS = [5, 10, 15, 30, 60];

function timeLabel(minutes: number) {
  const d = new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function startOfWeek(offset: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay() + offset * 7); // Sunday
  return d;
}

function sameDay(a: Date, b: Date) {
  return a.toDateString() === b.toDateString();
}

// The planned send times: each enabled day's window, one email every `gap` minutes, in order,
// skipping times that have already passed.
function plan(founders: ScheduleFounder[], days: { date: Date; plan: DayPlan }[], gap: number) {
  const out: { founder: ScheduleFounder; at: Date }[] = [];
  const now = Date.now();
  let i = 0;
  for (const { date, plan: p } of days) {
    if (!p.on) continue;
    for (let m = p.start; m < p.end && i < founders.length; m += gap) {
      const at = new Date(date);
      at.setHours(Math.floor(m / 60), m % 60, 0, 0);
      if (at.getTime() <= now) continue;
      out.push({ founder: founders[i++], at });
    }
  }
  return out;
}

// After reviewing the emails: pick the days and the hours to send them, and the gap between two
// emails. Saves a planned time per email (shown on the Tracker). Proofr never emails founders,
// so at each time you send that email from your own mailbox.
export function EmailScheduler({ founders, onBack }: { founders: ScheduleFounder[]; onBack: () => void }) {
  const router = useRouter();
  const [week, setWeek] = useState(0);
  const [gap, setGap] = useState(15);
  const [saving, setSaving] = useState(false);
  // Plans by weekday (0 = Sunday): weekdays 10 AM to 2 PM by default.
  const [byWeekday, setByWeekday] = useState<DayPlan[]>(() =>
    Array.from({ length: 7 }, (_, d) => ({ on: d >= 1 && d <= 5, start: 10 * 60, end: 14 * 60 })),
  );
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const weekStart = startOfWeek(week);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, d) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + d);
    return { date, plan: byWeekday[d], passed: date < today };
  });

  const schedule = plan(founders, days.filter((d) => !d.passed), gap);
  const usedDays = [...new Set(schedule.map((s) => s.at.toDateString()))].map((d) => new Date(d));
  const short = founders.length - schedule.length;

  function update(weekday: number, change: Partial<DayPlan>) {
    setByWeekday((all) => all.map((p, i) => (i === weekday ? { ...p, ...change } : p)));
  }

  async function save() {
    setSaving(true);
    try {
      const response = await fetch("/api/outreach/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plans: schedule.map((s) => ({ founderId: s.founder.id, at: s.at.toISOString() })) }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Could not save the schedule.");
      toast.success(`Planned ${data.planned} ${data.planned === 1 ? "email" : "emails"}`, { description: "The times are on the Tracker. Send each one from your own mail at its time." });
      router.push("/tracker");
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const range = `${weekStart.toLocaleDateString(undefined, { month: "short", day: "numeric" })} to ${days[6].date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <Button variant="outline" size="icon-sm" onClick={onBack} aria-label="Back to the emails">
          <ArrowLeft />
        </Button>
        <p className="min-w-0 truncate text-sm">
          <span className="font-medium">{founders.length} emails</span> <span className="text-muted-foreground">{founders.map((f) => f.name).join(", ")}</span>
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <p className="flex items-center gap-1.5 font-medium">
            When should these emails go out?
            <span title="Proofr never emails founders. It plans a time for each email; at that time, send it from your own mail.">
              <Info className="size-4 text-muted-foreground" />
            </span>
          </p>
          <div className="flex items-center gap-2 text-sm">
            <Button variant="outline" size="icon-sm" onClick={() => setWeek((w) => Math.max(0, w - 1))} disabled={week === 0} aria-label="Previous week">
              <ChevronLeft />
            </Button>
            <span>
              <span className="font-medium">{week === 0 ? "This week" : week === 1 ? "Next week" : `In ${week} weeks`}</span> <span className="text-muted-foreground">{range}</span>
            </span>
            <Button variant="outline" size="icon-sm" onClick={() => setWeek((w) => Math.min(3, w + 1))} disabled={week === 3} aria-label="Next week">
              <ChevronRight />
            </Button>
          </div>
        </div>

        <div className="hidden grid-cols-[150px_1fr_260px] gap-4 px-5 pt-3 text-xs text-muted-foreground md:grid">
          <span>Day</span>
          <span className="relative h-4">
            {[6, 9, 12, 15, 18, 21].map((h) => (
              <span key={h} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${((h * 60 - TRACK_START) / (TRACK_END - TRACK_START)) * 100}%` }}>
                {timeLabel(h * 60)}
              </span>
            ))}
          </span>
          <span className="text-right">{timezone}</span>
        </div>

        <ul className="divide-y divide-border">
          {days.map(({ date, plan: p, passed }, weekday) => {
            const isToday = sameDay(date, new Date());
            return (
              <li key={weekday} className={cn("grid items-center gap-3 px-5 py-3 md:grid-cols-[150px_1fr_260px] md:gap-4", passed && "opacity-50")}>
                <label className="flex items-center gap-3 text-sm">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={p.on && !passed}
                    disabled={passed}
                    onClick={() => update(weekday, { on: !p.on })}
                    className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", p.on && !passed ? "bg-foreground" : "bg-zinc-300")}
                  >
                    <span className={cn("absolute top-0.5 size-4 rounded-full bg-white transition-[left]", p.on && !passed ? "left-[18px]" : "left-0.5")} />
                  </button>
                  <span>
                    <span className="font-medium">{date.toLocaleDateString(undefined, { weekday: "short" })}</span>{" "}
                    <span className="text-muted-foreground">{isToday ? "Today" : date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                  </span>
                </label>

                <div className="relative h-6 rounded-md bg-zinc-100" aria-hidden>
                  {passed ? (
                    <div className="absolute inset-0 rounded-md bg-[repeating-linear-gradient(135deg,transparent,transparent_6px,rgba(0,0,0,0.06)_6px,rgba(0,0,0,0.06)_12px)]" />
                  ) : (
                    p.on && (
                      <div
                        className="absolute inset-y-1 rounded bg-foreground"
                        style={{
                          left: `${((p.start - TRACK_START) / (TRACK_END - TRACK_START)) * 100}%`,
                          width: `${((p.end - p.start) / (TRACK_END - TRACK_START)) * 100}%`,
                        }}
                      />
                    )
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 text-sm">
                  {passed ? (
                    <span className="text-muted-foreground">Passed</span>
                  ) : !p.on ? (
                    <span className="text-muted-foreground">Off</span>
                  ) : (
                    <>
                      <TimeSelect value={p.start} onChange={(v) => update(weekday, { start: v, end: Math.max(v + 30, p.end) })} options={TIMES.slice(0, -1)} label="From" />
                      <span className="text-muted-foreground">to</span>
                      <TimeSelect value={p.end} onChange={(v) => update(weekday, { end: v, start: Math.min(p.start, v - 30) })} options={TIMES.slice(1)} label="Until" />
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">One email every</span>
            <Select value={String(gap)} onValueChange={(v) => setGap(Number(v))}>
              <SelectTrigger size="sm" className="w-28 bg-background" aria-label="Gap between emails">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {GAPS.map((g) => (
                  <SelectItem key={g} value={String(g)}>
                    {g < 60 ? `${g} min` : "1 hour"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-muted-foreground">
              {schedule.length === 0 ? (
                "No time left in the chosen days. Turn on more days or widen the hours."
              ) : (
                <>
                  {schedule.length} {schedule.length === 1 ? "email" : "emails"} across{" "}
                  <span className="text-foreground">{usedDays.map((d) => d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })).join(", ")}</span>
                  {short > 0 && <span className="text-amber-700"> ({short} do not fit this week)</span>}
                </>
              )}
            </p>
            <Button onClick={save} disabled={saving || schedule.length === 0}>
              {saving ? <Loader2 className="animate-spin" /> : <CalendarCheck />} Schedule {schedule.length} {schedule.length === 1 ? "email" : "emails"}
            </Button>
          </div>
        </div>
      </div>

      {schedule.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5 text-sm">
          <p className="mb-3 text-xs font-medium tracking-[0.08em] text-muted-foreground uppercase">Send order</p>
          <ol className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
            {schedule.map((s) => (
              <li key={s.founder.id} className="flex justify-between gap-3">
                <span className="truncate">{s.founder.name}</span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {s.at.toLocaleDateString(undefined, { weekday: "short" })} {timeLabel(s.at.getHours() * 60 + s.at.getMinutes())}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}

function TimeSelect({ value, onChange, options, label }: { value: number; onChange: (v: number) => void; options: number[]; label: string }) {
  return (
    <Select value={String(value)} onValueChange={(v) => onChange(Number(v))}>
      <SelectTrigger size="sm" className="w-[104px] bg-background" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((m) => (
          <SelectItem key={m} value={String(m)}>
            {timeLabel(m)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
