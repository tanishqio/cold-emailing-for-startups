import { Suspense } from "react";
import { FounderView } from "@/components/people/FounderView";
import { Skeleton } from "@/components/ui/skeleton";

// The id comes from the URL at request time, so the client part sits inside Suspense.
export default function FounderPage() {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full rounded-xl" />}>
      <FounderView />
    </Suspense>
  );
}
