"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { NAV_ITEMS, activeNavHref, pageTitle } from "@/components/shell/nav";
import { cn } from "@/lib/utils";

// Also used by the landing page: keep it unchanged.
export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 text-base font-semibold tracking-tight">
      <span className="inline-block size-2.5 rounded-full bg-primary" aria-hidden />
      Proofr
    </Link>
  );
}

// The pill behind the active nav item. It reads the URL, so it sits in its own Suspense boundary
// (the rest of the nav prerenders). layoutId makes the one pill slide between items.
// It sets data-active, and the link styles its text with has-data-active.
function ActivePill({ href, layoutId }: { href: string; layoutId: string }) {
  const active = activeNavHref(usePathname()) === href;
  if (!active) return null;
  return (
    <motion.span
      data-active
      layoutId={layoutId}
      transition={{ type: "spring", stiffness: 500, damping: 40 }}
      className="absolute inset-0 -z-10 rounded-lg bg-white/[0.06] ring-1 ring-white/10"
      aria-hidden
    >
      <span className="bg-brand absolute top-1/2 left-0 h-4 w-0.5 -translate-y-1/2 rounded-full" />
    </motion.span>
  );
}

export function PageTitle() {
  return <>{pageTitle(usePathname())}</>;
}

export function SuspendedPageTitle() {
  return (
    <Suspense fallback={null}>
      <PageTitle />
    </Suspense>
  );
}

export function SidebarNav({ onNavigate, pillId = "nav-pill" }: { onNavigate?: () => void; pillId?: string }) {
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {NAV_ITEMS.map(({ href, label, icon: Icon, sub }) => (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
          className={cn(
            "relative isolate flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground",
            "has-data-active:font-medium has-data-active:text-foreground",
            sub && "ml-4 py-1.5 text-[13px]",
          )}
        >
          <Suspense fallback={null}>
            <ActivePill href={href} layoutId={pillId} />
          </Suspense>
          <Icon className="size-4 shrink-0" strokeWidth={1.75} />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col gap-8 border-r border-border bg-background/60 px-3 py-6 backdrop-blur md:flex">
      <div className="px-3">
        <Logo />
      </div>
      <SidebarNav />
      <p className="mt-auto px-3 text-xs text-muted-foreground">Test sends only. Founders are never emailed.</p>
    </aside>
  );
}
