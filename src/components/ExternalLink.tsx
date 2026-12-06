import { isSafeUrl } from "@/lib/safeUrl";

export function ExternalLink({ href, children }: { href: string | null; children?: React.ReactNode }) {
  if (!isSafeUrl(href)) return <span className="text-gray-500">{children ?? href}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="break-all text-blue-700 underline">
      {children ?? href}
    </a>
  );
}
