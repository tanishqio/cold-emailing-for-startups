"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { DraftEditor, type EditorFounder, type TestSendConfig } from "@/components/emails/DraftEditor";
import { EmptyPanel } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { OutreachStatusBadge } from "@/components/tracker/OutreachStatusBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { DraftFounder } from "@/lib/emails/drafts";
import { isDraftKind, type DraftKind } from "@/lib/outreach/status";
import { cn } from "@/lib/utils";

type Data = { founders: DraftFounder[]; testSend: TestSendConfig };

export function EmailsWorkspace() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const founderParam = params.get("founder");
  const kindParam = params.get("kind");
  const kind: DraftKind = isDraftKind(kindParam) ? kindParam : "initial";

  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A founder opened from People who has no draft yet (not in the left list).
  const [newFounder, setNewFounder] = useState<EditorFounder | null>(null);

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

  const selectedId = founderParam ?? data?.founders[0]?.id ?? null;
  const listed = data?.founders.find((f) => f.id === selectedId) ?? null;

  useEffect(() => {
    if (!data || !selectedId || listed || newFounder?.id === selectedId) return;
    fetch(`/api/people/${selectedId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) =>
        setNewFounder({
          id: d.founder.id,
          name: d.founder.name,
          role: d.founder.role,
          startupName: d.founder.startup.name,
          source: d.source,
          email: d.founder.primaryEmail,
        }),
      )
      .catch(() => setError("This founder does not exist."));
  }, [data, selectedId, listed, newFounder?.id]);

  function select(founderId: string, nextKind: DraftKind = "initial") {
    const query = new URLSearchParams({ founder: founderId });
    if (nextKind !== "initial") query.set("kind", nextKind);
    router.replace(`${pathname}?${query}`);
  }

  if (error) return <EmptyPanel title="Something went wrong">{error}</EmptyPanel>;
  if (!data) return <Skeleton className="h-96 w-full rounded-xl" />;

  const founder: EditorFounder | null = listed ?? (newFounder?.id === selectedId ? newFounder : null);

  if (data.founders.length === 0 && !selectedId) {
    return (
      <>
        <PageHeader title="Emails" subtitle="Short, personal drafts built from what you share with each founder." />
        <EmptyPanel
          title="No drafts yet"
          action={
            <Button asChild>
              <Link href="/people">Pick someone on People</Link>
            </Button>
          }
        >
          Open a founder and click Write email. The first draft streams in from the local model.
        </EmptyPanel>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Emails" subtitle="Review and edit each draft, then send a test to yourself. Founders are never emailed." />
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className="space-y-1 self-start rounded-xl border border-border bg-card p-2">
          {founder && !listed && (
            <FounderButton active name={founder.name} startup={founder.startupName} onClick={() => undefined} badge={<span className="text-xs text-primary">new</span>} />
          )}
          {data.founders.map((f) => (
            <FounderButton
              key={f.id}
              active={f.id === selectedId}
              name={f.name}
              startup={f.startupName}
              onClick={() => select(f.id)}
              badge={<OutreachStatusBadge status={f.outreachStatus} />}
            />
          ))}
        </aside>

        <section className="min-w-0">
          {founder ? (
            <DraftEditor
              key={founder.id}
              founder={founder}
              drafts={listed?.drafts ?? []}
              kind={kind}
              onKindChange={(k) => select(founder.id, k)}
              onChanged={load}
              testSend={data.testSend}
              autoGenerate={params.get("write") === "1"}
            />
          ) : (
            <Skeleton className="h-96 w-full rounded-xl" />
          )}
        </section>
      </div>
    </>
  );
}

function FounderButton(props: { active: boolean; name: string; startup: string; onClick: () => void; badge: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left transition-colors",
        props.active ? "bg-white/[0.06] shadow-[0_0_0_1px_var(--border)]" : "hover:bg-white/[0.03]",
      )}
    >
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">{props.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{props.startup}</span>
      </span>
      {props.badge}
    </button>
  );
}
