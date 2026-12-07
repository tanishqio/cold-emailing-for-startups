import { Suspense } from "react";
import { EmailsWorkspace } from "@/components/emails/EmailsWorkspace";
import { Skeleton } from "@/components/ui/skeleton";

// ?founder=<id>&kind=followup_1 picks the founder and the email; &write=1 writes it straight away.
export default function EmailsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <EmailsWorkspace />
    </Suspense>
  );
}
