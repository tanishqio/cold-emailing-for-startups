import Link from "next/link";
import { Suspense } from "react";
import { StartupLoader } from "@/components/startups/StartupLoader";

// The id comes from the URL at request time, so the client part sits inside Suspense.
export default function StartupPage() {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-4 p-6">
      <Link href="/startups" className="text-sm text-gray-600 underline">
        ← All startups
      </Link>
      <Suspense fallback={<p className="text-sm text-gray-600">Loading...</p>}>
        <StartupLoader />
      </Suspense>
    </main>
  );
}
