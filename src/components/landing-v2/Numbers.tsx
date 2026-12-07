"use client";

import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { ROUTES } from "@/components/landing-v2/data";
import { PaperPlaneSequence } from "@/components/landing-v2/PaperPlane";

const STATS = [
  { value: "220", label: "Indian startups in the list" },
  { value: "25", label: "Verified founders found" },
  { value: "100%", label: "Founder precision on a hand-checked set" },
];

// Section 3: white. Laid out like the reference: the plane and the headline stick on the left, white
// space in the middle, and a narrow column of big numbers on the right that scrolls past them.
export function Numbers() {
  const reduced = useReducedMotion() ?? false;
  const fadeUp = (delay = 0) =>
    reduced
      ? {}
      : {
          initial: { opacity: 0, y: 32 },
          whileInView: { opacity: 1, y: 0 },
          viewport: { once: true, amount: 0.4 },
          transition: { duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  return (
    <section className="bg-white px-6 text-[#0A0A0A] md:px-[2.2vw]">
      <div className="grid gap-20 py-[14vh] md:grid-cols-[minmax(0,1fr)_35%] md:gap-[6vw]">
        <div className="flex flex-col gap-16 md:sticky md:top-[10vh] md:h-[80vh] md:self-start md:justify-between md:gap-0">
          <PaperPlaneSequence />
          <h2 className="lv2-display text-[clamp(2.5rem,4.4vw,5.4rem)] leading-[0.95] font-bold uppercase">
            <span className="block text-[#A0A0A0]">We find the</span>
            <span className="block text-[#A0A0A0]">founders.</span>
            <span className="block">You get the</span>
            <span className="block">replies.</span>
          </h2>
        </div>

        <div className="md:pt-[6vh] md:pb-[6vh]">
          <motion.div {...fadeUp()} className="mb-[10vh]">
            <p className="max-w-md text-[15px] leading-[1.7] text-[#0A0A0A]">
              We start from startups you would actually want to work at, confirm their website, find the real founders, and verify their
              email without sending anything. Then we match them to your CV and draft a short email with a real reason to talk.
            </p>
            <Link
              href={ROUTES.startups}
              className="lv2-mono mt-8 inline-flex items-center rounded-full border border-[#0A0A0A] px-7 py-3.5 text-[13px] font-bold tracking-[0.02em] text-[#0A0A0A] uppercase transition-colors duration-200 hover:bg-[#0A0A0A] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
            >
              Browse startups
            </Link>
          </motion.div>

          <p className="border-b border-[#CFCFCF] pb-3 text-[15px] font-medium text-[#0A0A0A]">From one list of startups, the real founders</p>
          {STATS.map((s) => (
            <motion.div key={s.value} {...fadeUp()} className="border-b border-[#CFCFCF] pt-[11vh] pb-[9vh]">
              <p className="lv2-display text-[clamp(4.2rem,9.6vw,12rem)] leading-[0.8] font-bold tracking-[-0.02em]">{s.value}</p>
              <p className="mt-[3vh] text-[clamp(1rem,1.4vw,1.65rem)] font-medium text-[#555555]">{s.label}</p>
            </motion.div>
          ))}

          <motion.div {...fadeUp()} className="mt-[10vh]">
            <Link
              href={ROUTES.upload}
              className="lv2-mono inline-flex rounded-full border border-[#0A0A0A] bg-[#0A0A0A] px-7 py-3.5 text-[13px] font-bold tracking-[0.02em] text-white uppercase transition-colors duration-200 hover:bg-white hover:text-[#0A0A0A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]"
            >
              Upload your CV
            </Link>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
