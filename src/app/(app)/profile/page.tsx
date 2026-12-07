import { Suspense } from "react";
import { ProfileView } from "@/components/profile/ProfileView";
import { Skeleton } from "@/components/ui/skeleton";

// ?verify=1 is read at request time, so the client part sits inside Suspense.
export default function ProfilePage() {
  return (
    <Suspense fallback={<Skeleton className="mx-auto h-96 w-full max-w-[880px] rounded-2xl" />}>
      <ProfileView />
    </Suspense>
  );
}
