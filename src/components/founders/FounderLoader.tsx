"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FounderProfile } from "@/components/founders/FounderProfile";
import type { FounderDetail } from "@/lib/startups/getFounder";
import { useFetchJson } from "@/lib/useFetchJson";

export function FounderLoader() {
  const { id } = useParams<{ id: string }>();
  const { data, error, notFound, loading } = useFetchJson<{ founder: FounderDetail }>(`/api/founders/${id}`);

  if (loading) return <p className="text-sm text-gray-600">Loading...</p>;
  if (notFound) return <p className="text-sm text-gray-600">This founder does not exist.</p>;
  if (error || !data) return <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>;

  return (
    <>
      <Link href={`/startups/${data.founder.startup.id}`} className="text-sm text-gray-600 underline">
        ← {data.founder.startup.name}
      </Link>
      <FounderProfile founder={data.founder} />
    </>
  );
}
