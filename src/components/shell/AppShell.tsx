"use client";

import { Menu } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Logo, Sidebar, SidebarNav, SuspendedPageTitle } from "@/components/shell/Sidebar";
import { Button } from "@/components/ui/button";
import { DotPattern } from "@/components/ui/dot-pattern";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Spotlight } from "@/components/ui/spotlight-new";

// Layout for every page except the landing page: dark theme, sidebar (a sheet on mobile),
// a top bar with the page title and the user's name, and a faint dot grid with one spotlight.
export function AppShell({ userName, children }: { userName: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  // .dark on <html> too, so menus, dialogs and toasts (rendered at the end of <body>) are dark as well.
  // Removed again when leaving for the (light) landing page.
  useEffect(() => {
    document.documentElement.classList.add("dark");
    return () => document.documentElement.classList.remove("dark");
  }, []);

  return (
    <div className="dark relative isolate flex min-h-dvh bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden>
        <DotPattern
          width={22}
          height={22}
          className="fill-zinc-500/25 [mask-image:radial-gradient(ellipse_70%_55%_at_50%_0%,black,transparent)]"
        />
        <div className="absolute inset-x-0 top-0 h-[520px] opacity-80">
          <Spotlight duration={9} xOffset={60} />
        </div>
      </div>

      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/70 px-4 backdrop-blur md:px-8">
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
