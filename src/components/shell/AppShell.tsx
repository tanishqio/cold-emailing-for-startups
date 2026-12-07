"use client";

import { Menu } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Logo, Sidebar, SidebarNav, SuspendedPageTitle } from "@/components/shell/Sidebar";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";

// Layout for every page except the landing page: the same black-and-white theme as the landing,
// a sidebar (a sheet on mobile) and a top bar with the page title and the user's name.
export function AppShell({ userName, children }: { userName: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur md:px-8">
          <Button variant="ghost" size="icon-sm" className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu />
          </Button>
          <h1 className="text-sm font-medium tracking-tight">
            <SuspendedPageTitle />
          </h1>
          <div className="ml-auto text-sm text-muted-foreground">{userName}</div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 md:px-8">{children}</main>
      </div>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-64 gap-8 p-6">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <Logo />
          <SidebarNav onNavigate={() => setOpen(false)} pillId="nav-pill-mobile" />
        </SheetContent>
      </Sheet>
    </div>
  );
}
