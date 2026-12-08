"use client";

import { CalendarClock, MessageSquareReply, PenLine } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { FounderSourceBadge } from "@/components/badges";
import { EmptyPanel } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { OutreachStatusBadge } from "@/components/tracker/OutreachStatusBadge";
import { Button } from "@/components/ui/button";
import { NumberTicker } from "@/components/ui/number-ticker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import type { OutreachItem } from "@/lib/outreach/outreach";
import { ANSWERED, OUTREACH_LABELS, OUTREACH_STATUSES, type OutreachStatus } from "@/lib/outreach/status";
import { cn } from "@/lib/utils";

type Stats = { contacted: number; replied: number; replyRate: number; dueToday: number };
type Data = { items: OutreachItem[]; stats: Stats };

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

const EVENT_LABELS: Record<string, string> = {
  drafted: "Draft written",
  test_sent: "Test sent",
  sent: "Marked sent",
  follow_up: "Follow-up sent",
  follow_up_due: "Follow-up due",
  replied: "Replied",
  meeting: "Meeting",
  closed: "Closed",
  scheduled: "Send planned",
  not_contacted: "Moved back",
  note: "Note",
};

export function TrackerBoard() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/outreach")
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "Could not load the tracker.");
        setData(body);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function changeStatus(item: OutreachItem, status: OutreachStatus) {
    const response = await fetch(`/api/outreach/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!response.ok) {
      toast.error("Could not update the status.");
      return;
    }
    toast.success(`${item.founder.name}: ${OUTREACH_LABELS[status]}`);
    load();
  }

  if (error) return <EmptyPanel title="Something went wrong">{error}</EmptyPanel>;
  if (!data) return <Skeleton className="h-96 w-full rounded-xl" />;

  const open = data.items.find((i) => i.id === openId) ?? null;

  return (
    <>
      <PageHeader title="Tracker" subtitle="Who you contacted and what happened next. The follow-up is due 3 days after the first email." />

      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Contacted" value={data.stats.contacted} />
        <StatCard label="Replied" value={data.stats.replied} />
        <StatCard label="Reply rate" value={data.stats.replyRate} suffix="%" />
        <StatCard label="Follow-ups due today" value={data.stats.dueToday} warn={data.stats.dueToday > 0} />
      </div>

      {data.items.length === 0 ? (
        <EmptyPanel
          title="Nothing tracked yet"
          action={
            <Button asChild>
              <Link href="/people">Find someone to write to</Link>
            </Button>
          }
        >
          A founder appears here as soon as you write them a draft.
        </EmptyPanel>
      ) : (
        // Two rows that fit the page, no sideways scrolling: the four "waiting" stages on top, then
        // Replied, Meeting and Closed below.
        <div className="space-y-6">
          {[OUTREACH_STATUSES.slice(0, 4), OUTREACH_STATUSES.slice(4)].map((row, r) => (
            <div key={r} className={cn("grid gap-4 sm:grid-cols-2", r === 0 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
              {row.map((status) => {
                const cards = data.items.filter((i) => i.status === status);
                return (
                  <div key={status} className="min-w-0">
                    <div className="mb-3 flex items-center justify-between px-1">
                      <span className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">{OUTREACH_LABELS[status]}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">{cards.length}</span>
                    </div>
                    <div className="flex min-h-24 flex-col gap-3 rounded-xl bg-zinc-50 p-2 ring-1 ring-zinc-200">
                      {cards.map((item) => (
                        <OutreachCard key={item.id} item={item} onOpen={() => setOpenId(item.id)} onStatus={(s) => changeStatus(item, s)} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      <Sheet open={!!open} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent className="w-full gap-0 sm:max-w-md">
          {open && (
            <>
              <SheetHeader className="border-b border-border p-6">
                <SheetTitle className="text-xl font-semibold tracking-tight">{open.founder.name}</SheetTitle>
                <SheetDescription>
                  {open.founder.role} · {open.founder.startupName}
                </SheetDescription>
                <div className="flex gap-2 pt-2">
                  <OutreachStatusBadge status={open.status} />
                  <FounderSourceBadge source={open.founder.source} />
                </div>
              </SheetHeader>
              <div className="overflow-y-auto p-6">
                <h4 className="mb-4 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">Timeline</h4>
                <ol className="relative space-y-5 border-l border-border pl-5">
                  {open.events.map((e) => (
                    <li key={e.id} className="relative">
                      <span className="absolute top-1.5 -left-[24.5px] size-2 rounded-full bg-foreground" aria-hidden />
                      <p className="text-sm font-medium">{EVENT_LABELS[e.type] ?? e.type}</p>
                      {e.note && <p className="text-sm text-muted-foreground">{e.note}</p>}
                      <p className="text-xs text-muted-foreground">{new Date(e.at).toLocaleString()}</p>
                    </li>
                  ))}
                </ol>
                <div className="mt-8 flex gap-2">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/people/${open.founder.id}`}>Profile</Link>
                  </Button>
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/emails?founder=${open.founder.id}`}>Emails</Link>
                  </Button>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}

// A stat card in the style of ReUI's dashboard stats, with a Magic UI number ticker.
function StatCard({ label, value, suffix, warn }: { label: string; value: number; suffix?: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <p className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">{label}</p>
      <p className={cn("mt-2 text-3xl font-semibold tracking-tight tabular-nums", warn && "text-amber-700")}>
        <NumberTicker value={value} className={cn("tracking-tight", warn ? "text-amber-700" : "text-foreground")} />
        {suffix}
      </p>
    </div>
  );
}

function OutreachCard({ item, onOpen, onStatus }: { item: OutreachItem; onOpen: () => void; onStatus: (s: OutreachStatus) => void }) {
  const answered = (ANSWERED as string[]).includes(item.status) || item.status === "closed";
  const lastEvent = item.events.find((e) => e.type !== "scheduled");
  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-3 transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-16px_rgba(0,0,0,0.18)] hover:border-zinc-300">
      <button type="button" onClick={onOpen} className="block w-full text-left">
        <span className="block text-sm font-medium hover:underline">{item.founder.name}</span>
        <span className="block text-xs text-muted-foreground">{item.founder.startupName}</span>
      </button>

      <div className="space-y-1 text-xs text-muted-foreground">
        {lastEvent && (
          <p>
            {EVENT_LABELS[lastEvent.type] ?? lastEvent.type} · {shortDate(lastEvent.at)}
          </p>
        )}
        {item.plannedAt && (
          <p className="flex items-center gap-1 font-medium text-foreground">
            <CalendarClock className="size-3" /> Send planned{" "}
            {new Date(item.plannedAt).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
          </p>
        )}
        {item.nextFollowUpAt && !answered && (
          <p className={cn("flex items-center gap-1", item.followUpDue && "font-medium text-red-700")}>
            <CalendarClock className="size-3" /> Follow-up {item.followUpDue ? "due" : "on"} {shortDate(item.nextFollowUpAt)}
          </p>
        )}
      </div>

      <Select value={item.status} onValueChange={(v) => onStatus(v as OutreachStatus)}>
        <SelectTrigger size="sm" className="w-full bg-background text-xs" aria-label="Status">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {OUTREACH_STATUSES.map((s) => (
            <SelectItem key={s} value={s}>
              {OUTREACH_LABELS[s]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {item.status !== "not_contacted" && !answered && (
        <div className="flex flex-wrap gap-1.5">
          <Button size="xs" variant="outline" onClick={() => onStatus("replied")}>
            <MessageSquareReply /> Mark replied
          </Button>
          {item.nextFollowUpKind && (
            <Button asChild size="xs" variant="outline">
              <Link href={`/emails?founder=${item.founder.id}&kind=${item.nextFollowUpKind}&write=1`}>
                <PenLine /> Write follow-up
              </Link>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
