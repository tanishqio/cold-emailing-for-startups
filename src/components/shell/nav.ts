import { Building2, FileUp, KanbanSquare, Mail, Plus, UserRound, Users, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; sub?: boolean };

export const NAV_ITEMS: NavItem[] = [
  { href: "/upload", label: "Upload CV", icon: FileUp },
  { href: "/profile", label: "Profile", icon: UserRound },
  { href: "/people", label: "People", icon: Users },
  { href: "/emails", label: "Emails", icon: Mail },
  { href: "/tracker", label: "Tracker", icon: KanbanSquare },
  { href: "/startups", label: "Startups", icon: Building2 },
  { href: "/startups/new", label: "Add company", icon: Plus, sub: true },
];

// The nav item a path belongs to: the longest matching href wins, so /startups/new is not "Startups".
export function activeNavHref(pathname: string): string | null {
  const matches = NAV_ITEMS.filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
  return matches.sort((a, b) => b.href.length - a.href.length)[0]?.href ?? null;
}

export function pageTitle(pathname: string): string {
  if (pathname === "/startups/new") return "Add a company";
  if (pathname === "/upload/processing") return "Reading your CV";
  if (/^\/people\/.+/.test(pathname)) return "Founder profile";
  if (/^\/startups\/.+/.test(pathname)) return "Startup";
  const item = NAV_ITEMS.find((i) => i.href === activeNavHref(pathname));
  return item?.label ?? "Proofr";
}
