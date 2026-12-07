import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Landing } from "@/components/landing/Landing";
import { NumberTicker } from "@/components/ui/number-ticker";
import { db } from "@/lib/db";

// The live number of startups in the database, counted at request time.
async function StartupCount() {
  await connection();
  const count = await db.startup.count().catch(() => 220);
  return <NumberTicker value={count} className="tracking-normal text-foreground" />;
}

export const metadata: Metadata = { title: "Proofr outreach (previous landing page)", robots: { index: false } };

// Backup of the previous landing page. The main landing page is now src/app/(landing)/page.tsx at /.
export default function LandingV1Page() {
  return (
    <Landing
      startupCount={
        <Suspense fallback="220">
          <StartupCount />
        </Suspense>
      }
    />
  );
}
