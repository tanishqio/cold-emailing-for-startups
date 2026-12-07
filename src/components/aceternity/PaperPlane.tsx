"use client";

import { Send } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

// Paper plane and globe, after Aceternity UI's "paper plane globe" interaction. That one is a paid
// Pro component built on three.js, so this is a small SVG + motion version with no extra packages.

const SIZE = 440;
const C = SIZE / 2;
const R = 150;
// The orbit: a flat ellipse around the globe. offsetPath moves the plane along it, nose first.
const ORBIT = `M ${C - 205} ${C} A 205 70 0 1 1 ${C + 205} ${C} A 205 70 0 1 1 ${C - 205} ${C}`;

export function PaperPlaneGlobe({ className }: { className?: string }) {
  return (
    <div className={className} aria-hidden>
      <div className="relative" style={{ width: SIZE, height: SIZE, maxWidth: "100%" }}>
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 size-full">
          <defs>
            <radialGradient id="globe-fill" cx="35%" cy="30%" r="75%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#f0f0f0" />
            </radialGradient>
          </defs>
          <circle cx={C} cy={C} r={R} fill="url(#globe-fill)" stroke="#e5e5e5" />
          {/* Latitudes */}
          {[-90, -45, 0, 45, 90].map((y) => (
            <ellipse key={y} cx={C} cy={C + y} rx={Math.sqrt(R * R - y * y)} ry={10} fill="none" stroke="#e5e5e5" />
          ))}
          {/* Meridians: their width animates, which reads as a slowly turning globe. */}
          {[0, 1, 2, 3].map((i) => (
            <motion.ellipse
              key={i}
              cx={C}
              cy={C}
              ry={R}
              fill="none"
              stroke="#d4d4d4"
              initial={{ rx: R }}
              animate={{ rx: [R, 0, R] }}
              transition={{ duration: 12, repeat: Infinity, ease: "linear", delay: -i * 3 }}
            />
          ))}
          {/* A few pins (Indian startup cities) in the accent colour. */}
          {[
            [C - 30, C - 20],
            [C + 10, C + 35],
            [C - 5, C + 70],
            [C + 40, C - 45],
          ].map(([x, y], i) => (
            <motion.circle
              key={i}
              cx={x}
              cy={y}
              r={3.5}
              fill="#2563eb"
              initial={{ opacity: 0.3 }}
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 2.4, repeat: Infinity, delay: i * 0.6 }}
            />
          ))}
          <g transform={`rotate(-14 ${C} ${C})`}>
            <path d={ORBIT} fill="none" stroke="#a3a3a3" strokeDasharray="3 7" />
          </g>
        </svg>

        <div className="absolute inset-0" style={{ transform: "rotate(-14deg)" }}>
          <motion.div
            className="absolute top-0 left-0 flex size-9 items-center justify-center rounded-full border border-border bg-white shadow-sm"
            style={{ offsetPath: `path("${ORBIT}")`, offsetRotate: "auto 45deg" }}
            initial={{ offsetDistance: "0%" }}
            animate={{ offsetDistance: "100%" }}
            transition={{ duration: 9, repeat: Infinity, ease: "linear" }}
          >
            <Send className="size-4 text-foreground" strokeWidth={1.75} />
          </motion.div>
        </div>
      </div>
    </div>
  );
}

// The "test sent" moment: a paper plane flies off up and to the right. Change `flightKey` to launch one.
export function PaperPlaneFly({ flightKey }: { flightKey: number }) {
  return (
    <AnimatePresence>
      {flightKey > 0 && (
        <motion.span
          key={flightKey}
          className="pointer-events-none absolute -top-2 left-1/2 z-20 text-foreground"
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 1 }}
          animate={{ x: 180, y: -140, opacity: 0, rotate: -12, scale: 0.7 }}
          transition={{ duration: 1.1, ease: [0.3, 0.7, 0.4, 1] }}
          aria-hidden
        >
          <Send className="size-5" />
        </motion.span>
      )}
    </AnimatePresence>
  );
}
