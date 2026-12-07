"use client";

import { useRef, useState } from "react";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";

const LINKS = [
  { label: "LinkedIn", href: "https://www.linkedin.com/in/tanishqbhakar/", handle: "in/tanishqbhakar", Icon: LinkedinIcon },
  { label: "GitHub", href: "https://github.com/tanishqio", handle: "tanishqio", Icon: GithubIcon },
  { label: "X", href: "https://x.com/tanzeeeero", handle: "@tanzeeeero", Icon: XIcon },
];

// "Made by Tanishq Bhakar": hovering or focusing the name opens a small card with LinkedIn and
// GitHub. Touch screens have no hover, so a tap on the name toggles the card instead.
export function MadeBy() {
  const [open, setOpen] = useState(false);
  const touch = useRef(false);

  return (
    <p className="pt-6 text-sm text-muted-foreground">
      Made by{" "}
      <HoverCard open={open} onOpenChange={setOpen} openDelay={80} closeDelay={120}>
        <HoverCardTrigger asChild>
          <button
            type="button"
            className="font-medium text-foreground underline decoration-zinc-400 decoration-1 underline-offset-4 transition-colors hover:decoration-foreground focus-visible:decoration-foreground focus-visible:outline-none"
            aria-expanded={open}
            onPointerDown={(e) => {
              touch.current = e.pointerType !== "mouse";
            }}
            onClick={() => {
              if (touch.current) setOpen((o) => !o);
            }}
          >
            Tanishq Bhakar
          </button>
        </HoverCardTrigger>
        <HoverCardContent side="top" className="w-60">
          <ul className="space-y-0.5">
            {LINKS.map(({ label, href, handle, Icon }) => (
              <li key={label}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-zinc-950 transition-colors hover:bg-zinc-100 focus-visible:bg-zinc-100 focus-visible:outline-none"
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="font-medium">{label}</span>
                  <span className="ml-auto truncate text-xs text-zinc-500">{handle}</span>
                </a>
              </li>
            ))}
          </ul>
        </HoverCardContent>
      </HoverCard>
    </p>
  );
}

// lucide-react 1.x no longer ships brand icons, so these are inline SVGs (Simple Icons, CC0).
function XIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
    </svg>
  );
}

function LinkedinIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
}

function GithubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.385-1.335-1.755-1.335-1.755-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23a11.5 11.5 0 0 1 3-.405c1.02.005 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}
