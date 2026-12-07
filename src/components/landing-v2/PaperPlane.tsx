"use client";

import { motion, useInView, useReducedMotion, type Transition } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { PlaneArt } from "@/components/landing-v2/PlaneArt";

// An email card that folds into a paper plane, flies a loop around the column with a dashed
// trail, lands and grows into the full plane, floating. Built from scratch: framer-motion + one SVG
// path that morphs. Replays every time it scrolls back into view. Reduced motion: only the full plane.

type Phase = "idle" | "card" | "fold" | "plane" | "fly" | "settled";

const W = 280;
const H = 180;
const poly = (pts: [number, number][]) => `M${pts.map(([x, y]) => `${x} ${y}`).join(" L")} Z`;

// The same six points in each shape (top-left, top-centre, top-right, bottom-right, bottom-centre,
// bottom-left), so the path can morph from one to the next.
const SHAPES = {
  card: poly([[0, 0], [140, 0], [280, 0], [280, 180], [140, 180], [0, 180]]),
  fold: poly([[0, 118], [140, 0], [280, 118], [280, 180], [140, 180], [0, 180]]),
  plane: poly([[34, 172], [140, 0], [246, 172], [152, 146], [140, 178], [128, 146]]),
};

// The flight, relative to where the plane rests (its centre), in px.
const FLIGHT: [number, number][] = [
  [0, 0],
  [150, -90],
  [300, -30],
  [270, 110],
  [90, 160],
  [-70, 90],
  [-40, -10],
  [0, 0],
];

// Heading (degrees, 0 = nose right) along the flight, unwrapped so it never spins the long way.
const HEADINGS = (() => {
  const out: number[] = [];
  let last = 0;
  FLIGHT.forEach((p, i) => {
    const a = FLIGHT[Math.max(0, i - 1)];
    const b = FLIGHT[Math.min(FLIGHT.length - 1, i + 1)];
    let deg = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
    while (deg - last > 180) deg -= 360;
    while (deg - last < -180) deg += 360;
    out.push(i === FLIGHT.length - 1 ? -10 : deg);
    last = deg;
  });
  return out;
})();

// Smooth curve through the flight points (Catmull-Rom as cubic Beziers), for the dashed trail.
function trailPath(cx: number, cy: number): string {
  const p = FLIGHT.map(([x, y]) => [x + cx, y + cy]);
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[Math.max(0, i - 1)];
    const p1 = p[i];
    const p2 = p[i + 1];
    const p3 = p[Math.min(p.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

const CX = W / 2;
const CY = H / 2;
const TRAIL = trailPath(CX, CY);
const FLY_MS = 1700;
const TIMELINE: [Phase, number][] = [
  ["card", 0],
  ["fold", 950],
  ["plane", 1500],
  ["fly", 2150],
  ["settled", 2150 + FLY_MS + 80],
];

const ease = [0.65, 0, 0.35, 1] as const;

export function PaperPlaneSequence() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion() ?? false;
  const inView = useInView(ref, { amount: 0.6 });
  const [phase, setPhase] = useState<Phase>("idle");

  useEffect(() => {
    if (reduced || !inView) return;
    const timers = TIMELINE.map(([p, at]) => setTimeout(() => setPhase(p), at));
    return () => {
      timers.forEach(clearTimeout);
      setTimeout(() => setPhase("idle"), 0);
    };
  }, [inView, reduced]);

  const shown: Phase = reduced ? "settled" : phase;
  const folded = shown === "plane" || shown === "fly" || shown === "settled";
  const shape = shown === "fold" ? SHAPES.fold : folded ? SHAPES.plane : SHAPES.card;
  const morph: Transition = { duration: 0.5, ease };

  return (
    <div ref={ref} className="relative h-[300px] w-full max-w-[460px]" aria-label="An email folding into a paper plane" role="img">
      {/* Dashed trail, drawn during the flight and faded out after. */}
      <svg className="pointer-events-none absolute top-0 left-0 overflow-visible" width={W} height={H} aria-hidden>
        <motion.path
          d={TRAIL}
          fill="none"
          stroke="#8A8A8A"
          strokeWidth={1}
          strokeDasharray="4 6"
          initial={false}
          animate={
            shown === "fly"
              ? { pathLength: 1, opacity: 0.55, transition: { pathLength: { duration: FLY_MS / 1000, ease: "easeInOut" }, opacity: { duration: 0.2 } } }
              : shown === "settled" && !reduced
                ? { pathLength: 1, opacity: 0, transition: { duration: 1.1 } }
                : { pathLength: 0, opacity: 0, transition: { duration: 0 } }
          }
        />
      </svg>

      {/* Flight: position and banking. */}
      <motion.div
        className="absolute top-0 left-0"
        style={{ width: W, height: H, perspective: 800 }}
        initial={false}
        animate={
          shown === "fly"
            ? {
                x: FLIGHT.map((p) => p[0]),
                y: FLIGHT.map((p) => p[1]),
                rotate: HEADINGS,
                transition: { duration: FLY_MS / 1000, ease: "easeInOut" },
              }
            : shown === "settled"
              ? { x: 0, y: 0, rotate: -10, transition: reduced ? { duration: 0 } : { duration: 0.6 } }
              : { x: 0, y: 0, rotate: 0, transition: { duration: 0 } }
        }
      >
        {/* Fold: the card tilts back, then shrinks and turns nose-right as it becomes a plane. */}
        <motion.div
          className="relative h-full w-full"
          style={{ transformStyle: "preserve-3d", transformOrigin: "50% 50%" }}
          initial={false}
          animate={
            shown === "idle"
              ? { opacity: 0, scale: 0.94, rotateX: 0, rotate: 0, transition: { duration: 0 } }
              : shown === "card"
                ? { opacity: 1, scale: 1, rotateX: 0, rotateY: 0, rotate: 0, transition: { duration: 0.55, ease } }
                : shown === "fold"
                  ? { opacity: 1, scale: 0.96, rotateX: 24, rotateY: -8, rotate: 0, transition: morph }
                  : shown === "settled"
                    ? { opacity: 0, scale: 0.36, rotateX: 0, rotateY: 0, rotate: 90, transition: reduced ? { duration: 0 } : { duration: 0.3 } }
                    : { opacity: 1, scale: 0.36, rotateX: 0, rotateY: 0, rotate: 90, transition: reduced ? { duration: 0 } : { duration: 0.55, ease } }
          }
        >
          <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="absolute inset-0 overflow-visible" aria-hidden>
            <motion.path
              d={shape}
              initial={false}
              animate={{ d: shape }}
              transition={reduced ? { duration: 0 } : morph}
              fill="#FFFFFF"
              stroke="#0A0A0A"
              strokeWidth={folded ? 3.2 : 1}
              strokeLinejoin="round"
            />
            {/* The fold lines appear as the card folds. */}
            <motion.path
              d={folded ? "M140 0 L140 178" : "M140 0 L140 180"}
              stroke="#0A0A0A"
              strokeWidth={folded ? 3 : 1}
              initial={false}
              animate={{ opacity: shown === "card" || shown === "idle" ? 0 : 1 }}
              transition={morph}
            />
            <motion.path
              d={folded ? "M140 0 L128 146 M140 0 L152 146" : "M0 118 L140 0 L280 118"}
              fill="none"
              stroke="#0A0A0A"
              strokeWidth={folded ? 2.4 : 1}
              initial={false}
              animate={{ opacity: shown === "fold" || folded ? 1 : 0 }}
              transition={morph}
            />
          </svg>

          {/* The email itself, visible only before it folds. */}
          <motion.div
            className="absolute inset-0 flex flex-col gap-2 p-5 text-left"
            initial={false}
            animate={{ opacity: shown === "card" ? 1 : 0 }}
            transition={{ duration: shown === "card" ? 0.4 : 0.2 }}
          >
            <p className="text-[12px] text-[#0A0A0A]">To: founder@startup.in</p>
            <p className="text-[12px] text-[#0A0A0A]">Same college, quick idea</p>
            <div className="mt-2 space-y-2" aria-hidden>
              <span className="block h-[5px] w-[85%] rounded-full bg-[#D9D9D9]" />
              <span className="block h-[5px] w-[70%] rounded-full bg-[#D9D9D9]" />
              <span className="block h-[5px] w-[55%] rounded-full bg-[#D9D9D9]" />
            </div>
          </motion.div>
        </motion.div>
      </motion.div>

      {/* Landed: the small folded plane grows into the full plane, which then floats gently. */}
      <motion.div
        className="pointer-events-none absolute top-[40px] left-0 w-[min(420px,100%)]"
        style={{ transformOrigin: `${CX}px ${CY - 40}px` }}
        initial={false}
        animate={
          shown === "settled"
            ? { opacity: 1, scale: 1, rotate: -3, transition: reduced ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 14, mass: 0.9 } }
            : { opacity: 0, scale: 0.3, rotate: -10, transition: { duration: 0 } }
        }
      >
        <motion.div
          initial={false}
          animate={shown === "settled" && !reduced ? { y: [0, -9, 0] } : { y: 0 }}
          transition={shown === "settled" && !reduced ? { duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.6 } : { duration: 0 }}
        >
          <PlaneArt className="h-auto w-full" />
        </motion.div>
      </motion.div>
    </div>
  );
}
