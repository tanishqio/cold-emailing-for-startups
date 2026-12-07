import { isSafeUrl } from "@/lib/safeUrl";

export function ExternalLink({ href, children }: { href: string | null; children?: React.ReactNode }) {
  if (!isSafeUrl(href)) return <span className="text-muted-foreground">{children ?? href}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="break-all text-foreground underline decoration-border underline-offset-4 hover:decoration-foreground">
      {children ?? href}
    </a>
  );
}
