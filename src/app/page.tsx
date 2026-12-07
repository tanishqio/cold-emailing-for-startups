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

export default function Home() {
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
