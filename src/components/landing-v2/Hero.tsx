"use client";

import { motion, useInView, useReducedMotion, useScroll, useTransform } from "framer-motion";
import Link from "next/link";
import { useRef } from "react";
import { GlobeLazy } from "@/components/landing-v2/GlobeLazy";
import { NAV, ROUTES } from "@/components/landing-v2/data";
import { useMedia } from "@/components/landing-v2/useMedia";

// Section 1: plain black, full screen. Headline on the left, the globe on its own on the right (cut
// off by the edge). On scroll the headline lifts and fades while the hero slides up into the
// gradient below.
export function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion() ?? false;
  const desktop = useMedia("(min-width: 768px)");
  const onScreen = useInView(ref, { amount: 0 });

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0vh", reduced ? "0vh" : "-22vh"]);
  const opacity = useTransform(scrollYProgress, [0, 0.75], [1, reduced ? 1 : 0]);
  const globeY = useTransform(scrollYProgress, [0, 1], ["0vh", reduced ? "0vh" : "-10vh"]);

  return (
    <section ref={ref} className="relative z-20 flex min-h-[100svh] flex-col overflow-hidden bg-[#0A0A0A] text-white md:block md:h-screen">
      {/* Header: the wordmark, links into the app, and the main call to action. */}
      <header className="absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-6 px-6 py-6 md:px-12 lg:px-16">
        <Link href="/" className="lv2-display text-[20px] font-bold tracking-[0.02em] uppercase md:text-[24px]">
          Proofr
        </Link>
        <nav aria-label="Main" className="lv2-mono hidden items-center gap-7 text-[12px] font-bold uppercase lg:flex">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="text-white/80 transition-colors hover:text-white focus-visible:text-white focus-visible:outline-none">
              {item.label}
            </Link>
          ))}
        </nav>
        <Link
          href={ROUTES.upload}
          className="lv2-mono rounded-full bg-white px-5 py-2.5 text-[12px] font-bold text-[#0A0A0A] uppercase transition-colors hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white md:px-6 md:py-3"
        >
          Upload your CV
        </Link>
      </header>
      {/* Globe: right and cut off on laptops, smaller and below the headline on phones. */}
      <motion.div
        style={{ y: globeY }}
        className="relative order-2 mx-auto -mt-[6vh] -mr-[18vw] h-[62vh] w-[118vw] [mask-image:linear-gradient(to_bottom,transparent_0%,#000_14%)] md:absolute md:top-[-10vh] md:right-[-30vw] md:mt-0 md:mr-0 md:h-[120vh] md:w-[80vw] md:[mask-image:linear-gradient(to_right,transparent_0%,#000_10%)]"
      >
        <GlobeLazy active={onScreen} reduced={reduced} interactive={desktop} />
      </motion.div>

      <motion.div
        style={{ y, opacity }}
        className="pointer-events-none relative z-10 order-1 flex flex-col justify-center px-6 pt-28 md:absolute md:inset-y-0 md:left-0 md:w-[50vw] md:px-12 md:pt-0 lg:px-16"
      >
        <h1 className="lv2-display text-[clamp(2.6rem,5.6vw,7rem)] leading-[0.92] font-bold uppercase">
          <span className="block">Cold emails</span>
          <span className="block">founders</span>
          <span className="block">actually</span>
          <span className="block text-[#FF4A2B]">answer</span>
        </h1>
      </motion.div>
    </section>
  );
}
