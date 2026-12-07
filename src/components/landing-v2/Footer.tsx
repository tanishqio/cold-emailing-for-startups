"use client";

import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "framer-motion";
import { HoverCard } from "radix-ui";
import { Fragment, useRef, useState } from "react";
import { LINKS } from "@/components/landing-v2/data";
import { PlaneArt } from "@/components/landing-v2/PlaneArt";

// Section 4: the last screen. A paper plane flies across the line between GET HIRED FASTER and the
// black footer as you scroll (both ways), then an endless MADE BY TANISHQ BHAKAR marquee with the
// name underlined. Hovering the marquee pauses it; hovering the name opens a LinkedIn, GitHub and X card.
export function Footer() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion() ?? false;
  // The name card renders here (inside the page's font wrapper, outside the clipped marquee).
  const [cardRoot, setCardRoot] = useState<HTMLDivElement | null>(null);

  // Scroll-linked flight: 0 when the footer's top enters the screen, 1 at the very bottom of the page.
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end end"] });
  const progress = useSpring(scrollYProgress, { stiffness: 110, damping: 22, mass: 0.6 });
  const x = useTransform(progress, [0, 0.7, 1], reduced ? ["0vw", "0vw", "0vw"] : ["-80vw", "0vw", "8vw"]);
  const y = useTransform(progress, [0, 0.7, 1], reduced ? ["0%", "0%", "0%"] : ["-60%", "0%", "-6%"]);
  const rotate = useTransform(progress, [0, 0.7, 1], reduced ? [0, 0, 0] : [-14, 0, 3]);

  return (
    <footer ref={ref} className="relative overflow-x-clip">
      <div ref={setCardRoot} />
      <div className="relative z-10 flex min-h-[70vh] items-center justify-center bg-white">
        <p
          className="lv2-display pointer-events-none -translate-y-[6vh] text-center text-[clamp(2rem,6.6vw,7.5rem)] leading-[0.95] font-bold whitespace-nowrap text-[#EDEDED] uppercase select-none"
          aria-hidden
        >
          Get hired faster
        </p>
        {/* The plane sits on the line between the white strip and the black footer, below the words. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-1/2 justify-center">
          <motion.div style={{ x, y, rotate }}>
            <PlaneArt halo className="h-auto w-[min(46vw,440px)]" />
          </motion.div>
        </div>
        <span className="sr-only">Get hired faster</span>
      </div>

      <div className="bg-[#0A0A0A] pt-[max(16vh,calc(min(46vw,440px)*0.25_+_7vh))] pb-[10vh] text-white">
        {/* The underline under each name draws in once, when the marquee first comes into view. */}
        <motion.div
          className="lv2-marquee overflow-hidden pb-[max(16px,1.6vw)]"
          initial={reduced ? false : "hidden"}
          whileInView="shown"
          viewport={{ once: true, amount: 0.3 }}
        >
          <div className="lv2-track flex w-max">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1 ? true : undefined}>
                {[0, 1, 2].map((i) => (
                  <Fragment key={i}>
                    <span className="lv2-display px-[3vw] text-[clamp(2.6rem,8vw,8.5rem)] leading-none font-bold whitespace-nowrap uppercase">
                      Made by <Name tabbable={copy === 0 && i === 0} container={cardRoot} />
                    </span>
                    <span className="size-3 shrink-0 bg-white md:size-4" aria-hidden />
                  </Fragment>
                ))}
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </footer>
  );
}

function Name({ tabbable, container }: { tabbable: boolean; container: HTMLElement | null }) {
  return (
    <HoverCard.Root openDelay={60} closeDelay={150}>
      <HoverCard.Trigger asChild>
        <a
          href={LINKS.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={tabbable ? 0 : -1}
          className="relative inline-block focus-visible:outline-none"
        >
          Tanishq Bhakar
          {/* Always shown once drawn, so the name reads as a link. */}
          <motion.span
            className="absolute inset-x-0 -bottom-[0.1em] h-[0.07em] origin-left bg-white"
            variants={{ hidden: { scaleX: 0 }, shown: { scaleX: 1 } }}
            transition={{ duration: 1.1, ease: [0.65, 0, 0.35, 1], delay: 0.2 }}
            aria-hidden
          />
        </a>
      </HoverCard.Trigger>
      <HoverCard.Portal container={container}>
        <HoverCard.Content
          side="top"
          sideOffset={14}
          className="z-50 w-60 rounded-[4px] border border-[#D9D9D9] bg-white p-1.5 shadow-[0_12px_32px_-16px_rgba(0,0,0,0.5)] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0"
        >
          <ul className="space-y-0.5">
            {[
              { label: "LinkedIn", href: LINKS.linkedin, Icon: LinkedinIcon },
              { label: "GitHub", href: LINKS.github, Icon: GithubIcon },
              { label: "X", href: LINKS.x, Icon: XIcon },
            ].map(({ label, href, Icon }) => (
              <li key={label}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 px-3 py-2.5 text-[13px] tracking-[0.04em] text-[#0A0A0A] transition-colors hover:bg-[#0A0A0A] hover:text-white focus-visible:bg-[#0A0A0A] focus-visible:text-white focus-visible:outline-none"
                >
                  <Icon className="size-4 shrink-0" />
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}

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
