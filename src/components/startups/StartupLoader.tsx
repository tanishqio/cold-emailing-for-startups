"use client";

import { useParams, useSearchParams } from "next/navigation";
import { StartupDetailView } from "@/components/startups/StartupDetailView";
import type { StartupDetail } from "@/lib/startups/getStartup";
import { useFetchJson } from "@/lib/useFetchJson";

export function StartupLoader() {
  const { id } = useParams<{ id: string }>();
  // Set by the "Add company" form after a successful save.
  const justAdded = useSearchParams().get("added") === "1";
  const { data, error, notFound, loading } = useFetchJson<{ startup: StartupDetail }>(`/api/startups/${id}`);

  if (loading) return <p className="text-sm text-gray-600">Loading...</p>;
  if (notFound) return <p className="text-sm text-gray-600">This startup does not exist.</p>;
  if (error || !data) return <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>;

  return (
    <>
      {justAdded && (
        <p className="rounded bg-green-50 p-3 text-sm text-green-800">
          {data.startup.name} was added. The engine will find its founders later.
        </p>
      )}
      <StartupDetailView startup={data.startup} />
    </>
  );
}
