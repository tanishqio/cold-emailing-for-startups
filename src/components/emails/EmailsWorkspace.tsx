"use client";

import { ArrowLeft, ArrowRight, CalendarClock } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { DraftEditor, type EditorFounder, type TestSendConfig } from "@/components/emails/DraftEditor";
import { EmailScheduler } from "@/components/emails/EmailScheduler";
import { FounderPanel } from "@/components/emails/FounderPanel";
import { EmptyPanel } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { DraftFounder } from "@/lib/emails/drafts";
import { isDraftKind, type DraftKind } from "@/lib/outreach/status";

type Data = { founders: DraftFounder[]; testSend: TestSendConfig };

// /emails: one email at a time. The queue is ?queue=id,id,... (from Generate emails on People),
// or every founder with a draft. ?founder= picks the one shown, &kind= the email, &write=1 writes
// it straight away, &view=schedule opens the schedule step for the whole queue.
export function EmailsWorkspace() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const queueParam = params.get("queue");
  const founderParam = params.get("founder");
  const kindParam = params.get("kind");
  const kind: DraftKind = isDraftKind(kindParam) ? kindParam : "initial";
  const scheduling = params.get("view") === "schedule";

  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A founder opened from People or a profile who has no draft yet.
  const [newFounder, setNewFounder] = useState<EditorFounder | null>(null);
  const saveCurrent = useRef<(() => Promise<boolean>) | null>(null);

  const load = useCallback(() => {
    fetch("/api/emails")
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "Could not load drafts.");
        setData(body);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  let queue = queueParam ? queueParam.split(",").filter(Boolean) : (data?.founders.map((f) => f.id) ?? []);
  if (founderParam && !queue.includes(founderParam)) queue = [founderParam, ...queue];
  const index = Math.max(0, founderParam ? queue.indexOf(founderParam) : 0);
  const currentId = queue[index] ?? null;
  const listed = data?.founders.find((f) => f.id === currentId) ?? null;

  useEffect(() => {
    if (!data || !currentId || listed || newFounder?.id === currentId) return;
    fetch(`/api/people/${currentId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) =>
        setNewFounder({
          id: d.founder.id,
          name: d.founder.name,
          role: d.founder.role,
          startupName: d.founder.startup.name,
          source: d.source,
          email: d.email,
        }),
      )
      .catch(() => setError("This founder does not exist."));
  }, [data, currentId, listed, newFounder?.id]);

  function open(change: { founder?: string | null; kind?: DraftKind; view?: "schedule" | null }) {
    const query = new URLSearchParams();
    if (queueParam) query.set("queue", queueParam);
    const founder = change.founder === undefined ? currentId : change.founder;
    if (founder) query.set("founder", founder);
    const nextKind = change.kind ?? (change.founder === undefined ? kind : "initial");
    if (nextKind !== "initial") query.set("kind", nextKind);
    if (change.view) query.set("view", change.view);
    router.replace(`${pathname}?${query}`);
  }

  async function go(step: number) {
    const target = queue[index + step];
    if (!target) return;
    if (saveCurrent.current && !(await saveCurrent.current())) return;
    open({ founder: target });
  }

  async function toSchedule() {
    if (saveCurrent.current && !(await saveCurrent.current())) return;
    open({ view: "schedule" });
  }

  if (error) return <EmptyPanel title="Something went wrong">{error}</EmptyPanel>;
  if (!data) return <Skeleton className="h-96 w-full rounded-xl" />;

  if (queue.length === 0) {
    return (
      <EmptyPanel
        title="No emails yet"
        action={
          <Button asChild>
            <Link href="/people">Pick people on People</Link>
          </Button>
        }
      >
        Tick the founders you want to write to on People and press Generate emails. They open here, one at a time.
      </EmptyPanel>
    );
  }

  // The schedule covers every email in the queue that has a first email written.
  const ready = queue
    .map((id) => data.founders.find((f) => f.id === id))
    .filter((f): f is DraftFounder => !!f && f.drafts.some((d) => d.kind === "initial"))
    .map((f) => ({ id: f.id, name: f.name }));

  if (scheduling) return <EmailScheduler founders={ready} onBack={() => open({ view: null })} />;

  const founder: EditorFounder | null = listed ?? (newFounder?.id === currentId ? newFounder : null);
  const last = index === queue.length - 1;

  return (
    <div className="space-y-4 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold tracking-tight">Emails</h2>
        <span className="text-sm text-muted-foreground tabular-nums">
          {index + 1} of {queue.length}
        </span>
      </div>

      {founder && currentId ? (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="min-w-0">
            <DraftEditor
              key={founder.id}
              founder={founder}
              drafts={listed?.drafts ?? []}
              kind={kind}
              onKindChange={(k) => open({ kind: k })}
              onChanged={load}
              testSend={data.testSend}
              autoGenerate={params.get("write") === "1"}
              registerSave={(save) => {
                saveCurrent.current = save;
              }}
            />
          </section>
          <FounderPanel founderId={currentId} />
        </div>
      ) : (
        <Skeleton className="h-96 w-full rounded-xl" />
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/90 backdrop-blur md:pl-56">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 py-3 md:px-8">
          <span className="min-w-0 truncate text-sm">
            {founder ? (
              <>
                <span className="font-medium">{founder.name}</span> <span className="text-muted-foreground">· {founder.startupName}</span>
              </>
            ) : null}
          </span>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => go(-1)} disabled={index === 0}>
              <ArrowLeft /> Previous
            </Button>
            {!last && (
              <Button onClick={() => go(1)}>
                Next <ArrowRight />
              </Button>
            )}
            <Button variant={last ? "default" : "outline"} onClick={toSchedule} disabled={ready.length === 0}>
              <CalendarClock /> Schedule {ready.length} {ready.length === 1 ? "email" : "emails"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
