"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import Image from "next/image";
import { useRef } from "react";
import { C } from "@/components/landing-v2/data";

const EASE = [0.22, 1, 0.36, 1] as const;

// Fades every edge of the photo block into the white page.
const EDGE_MASK = "linear-gradient(to right, transparent 0%, #000 14%, #000 86%, transparent 100%), linear-gradient(to bottom, transparent 0%, #000 10%, #000 84%, transparent 100%)";
// Keeps the person sharp in the middle; the blurred copy shows around them.
const PERSON_MASK = "radial-gradient(ellipse 46% 62% at 50% 46%, #000 58%, transparent 100%)";

// Section 2: the curtain. A tall black to deep blue to white gradient, then the photo and the
// frosted quote card on white.
export function Reveal() {
  const photoRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion() ?? false;
  const { scrollYProgress } = useScroll({ target: photoRef, offset: ["start end", "end start"] });
  const scale = useTransform(scrollYProgress, [0, 1], reduced ? [1, 1] : [1.08, 1]);

  return (
    <section className="relative">
      <div
        className="h-[105vh]"
        style={{ background: `linear-gradient(to bottom, ${C.black} 0%, ${C.deepBlue} 28%, ${C.blue} 58%, #9fb3ff 80%, ${C.white} 98%)` }}
        aria-hidden
      />

      <div className="bg-white px-6 pb-[16vh] md:px-12 lg:px-16">
        <div className="mx-auto grid max-w-7xl items-center md:grid-cols-[55%_45%]">
          <motion.div
            ref={photoRef}
            initial={reduced ? false : { opacity: 0, y: 40 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.9, ease: EASE }}
            className="relative h-[70vh] w-full md:h-[80vh]"
            style={{ WebkitMaskImage: EDGE_MASK, maskImage: EDGE_MASK, WebkitMaskComposite: "source-in", maskComposite: "intersect" }}
          >
            {/* Blurred, faded copy: the surroundings. */}
            <motion.div style={{ scale }} className="absolute inset-0 opacity-55">
              <Image
                src="/landing-v2/feature.jpg"
                alt=""
                fill
                sizes="(min-width: 768px) 55vw, 100vw"
                className="object-cover"
                style={{ filter: "grayscale(100%) contrast(1.1) blur(22px)" }}
              />
            </motion.div>
            {/* Sharp copy, cut to the person. */}
            <motion.div style={{ scale }} className="absolute inset-y-0 left-1/2 aspect-[460/840] h-full max-h-[80vh] -translate-x-1/2">
              <div className="relative h-full w-full" style={{ WebkitMaskImage: PERSON_MASK, maskImage: PERSON_MASK }}>
                <Image
                  src="/landing-v2/feature.jpg"
                  alt="Harvey Specter"
                  fill
                  priority={false}
                  sizes="(min-width: 768px) 30vw, 60vw"
                  className="object-cover"
                  style={{ filter: "grayscale(100%) contrast(1.1)" }}
                />
              </div>
            </motion.div>
          </motion.div>

          <motion.div
            initial={reduced ? false : { opacity: 0, x: 90 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.9, delay: 0.15, ease: EASE }}
            className="relative z-10 -mt-16 md:mt-0 md:-ml-[60px]"
          >
            <div
              className="group p-8 transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_22px_48px_-24px_rgba(10,10,10,0.35)] md:p-10"
              style={{
                background: "rgba(255,255,255,0.55)",
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                border: `1px solid ${C.line}`,
                borderRadius: 4,
              }}
            >
              <blockquote className="lv2-display text-[clamp(1.35rem,2.4vw,2.3rem)] leading-[1.08] font-bold text-[#0A0A0A] uppercase">
                <span className="relative inline">
                  &ldquo;I don&apos;t play the odds, I play the man.&rdquo;
                  <span
                    className="absolute -bottom-2 left-0 h-[2px] w-full origin-left scale-x-0 bg-[#0A0A0A] transition-transform duration-500 ease-out group-hover:scale-x-100"
                    aria-hidden
                  />
                </span>
              </blockquote>
              <p className="mt-5 text-[13px] text-[#8A8A8A]">Harvey Specter, Suits</p>
              <div className="my-8 h-px w-full bg-[#D9D9D9]" />
              <p className="lv2-display text-[clamp(0.95rem,1.25vw,1.15rem)] leading-snug font-bold text-[#0A0A0A] uppercase">
                Don&apos;t send templates. Send reasons.
              </p>
              <p className="mt-3 text-[13px] text-[#8A8A8A]">Every email is built on a real shared fact.</p>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
