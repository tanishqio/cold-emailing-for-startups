import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { StartupLoader } from "@/components/startups/StartupLoader";

// The id comes from the URL at request time, so the client part sits inside Suspense.
export default function StartupPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/startups" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" /> All startups
      </Link>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Loading...</p>}>
        <StartupLoader />
      </Suspense>
    </div>
  );
}
