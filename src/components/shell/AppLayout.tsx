import { Suspense, type ReactNode } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { UserName } from "@/components/shell/UserName";

// The sidebar + top bar layout, used by app/(app)/layout.tsx and app/startups/layout.tsx.
// (The startup pages stay in their Part 2 folder, so they get this layout through their own file.)
export function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell
      userName={
        <Suspense fallback={null}>
          <UserName />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
