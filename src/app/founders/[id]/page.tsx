import { Suspense } from "react";
import { FounderLoader } from "@/components/founders/FounderLoader";

// The id comes from the URL at request time, so the client part sits inside Suspense.
export default function FounderPage() {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-6">
      <Suspense fallback={<p className="text-sm text-gray-600">Loading...</p>}>
        <FounderLoader />
      </Suspense>
    </main>
  );
}
