"use client";

import { useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { EnrichButton } from "@/components/startups/EnrichButton";
import { FindEmailsButton } from "@/components/startups/FindEmailsButton";
import { StartupDetailView } from "@/components/startups/StartupDetailView";
import type { StartupDetail } from "@/lib/startups/getStartup";
import { useFetchJson } from "@/lib/useFetchJson";

export function StartupLoader() {
  const { id } = useParams<{ id: string }>();
  // Set by the "Add company" form after a successful save.
  const justAdded = useSearchParams().get("added") === "1";
  // Bumped after "Enrich" so the page reloads the fresh data.
  const [version, setVersion] = useState(0);
  const { data, error, notFound, loading } = useFetchJson<{ startup: StartupDetail }>(
    `/api/startups/${id}?v=${version}`,
  );

  if (loading && !data) return <p className="text-sm text-muted-foreground">Loading...</p>;
  if (notFound) return <p className="text-sm text-muted-foreground">This startup does not exist.</p>;
  if (error || !data) return <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">{error}</p>;

  return (
    <>
      {justAdded && (
        <p className="rounded-xl border border-green-500/20 bg-green-500/10 p-4 text-sm text-green-300">
          {data.startup.name} was added. The engine is enriching it now; click Enrich to run it again.
        </p>
      )}
      <div className="flex flex-wrap gap-4">
        <EnrichButton startupId={data.startup.id} onDone={() => setVersion((v) => v + 1)} />
        <FindEmailsButton startupId={data.startup.id} onDone={() => setVersion((v) => v + 1)} />
      </div>
      <StartupDetailView startup={data.startup} />
    </>
  );
}
