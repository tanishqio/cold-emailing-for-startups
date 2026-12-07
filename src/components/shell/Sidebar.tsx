"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { NAV_ITEMS, activeNavHref, pageTitle } from "@/components/shell/nav";
import { cn } from "@/lib/utils";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 text-base font-semibold tracking-tight">
      <span className="inline-block size-2.5 rounded-full bg-primary" aria-hidden />
      Proofr
    </Link>
  );
}

// Reads the URL, so it sits in its own Suspense boundary (the rest of the nav prerenders).
// When active it renders the accent dot with data-active, and the link styles itself with has-data-active.
function ActiveDot({ href }: { href: string }) {
  const active = activeNavHref(usePathname()) === href;
  return active ? <span data-active className="size-1.5 rounded-full bg-primary" aria-label="current page" /> : null;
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

// Thin left nav. The active item is black with an accent dot; the rest are grey.
export function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {NAV_ITEMS.map(({ href, label, icon: Icon, sub }) => (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
          className={cn(
            "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground",
            "has-data-active:bg-white has-data-active:font-medium has-data-active:text-foreground has-data-active:shadow-[0_0_0_1px_var(--border)]",
            sub && "ml-4 py-1.5 text-[13px]",
          )}
        >
          <Icon className="size-4 shrink-0" strokeWidth={1.75} />
          <span className="flex-1">{label}</span>
          <Suspense fallback={null}>
            <ActiveDot href={href} />
          </Suspense>
        </Link>
      ))}
    </nav>
  );
}

export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col gap-8 border-r border-border px-3 py-6 md:flex">
      <div className="px-3">
        <Logo />
      </div>
      <SidebarNav />
      <p className="mt-auto px-3 text-xs text-muted-foreground">Test sends only. Founders are never emailed.</p>
    </aside>
  );
}
