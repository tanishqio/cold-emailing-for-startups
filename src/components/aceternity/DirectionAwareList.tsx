"use client";

import { motion } from "motion/react";
import { createContext, useContext, useId, useState, type ReactNode, type MouseEvent } from "react";
import { cn } from "@/lib/utils";

// Direction-aware selection hover, after Aceternity UI's "direction aware selection" interaction
// (that one is a paid Pro component, so this is a small re-implementation with motion).
// One highlight card follows the pointer: it slides between rows, and when the pointer enters the
// list from outside, it slides in from the edge the pointer came through.

type Direction = "top" | "bottom" | "left" | "right";

type HoverState = { id: string | null; from: Direction | null };

const HoverContext = createContext<{
  layoutId: string;
  hover: HoverState;
  enter: (id: string, from: Direction) => void;
} | null>(null);

const OFFSET: Record<Direction, { x?: number; y?: number }> = {
  top: { y: -16 },
  bottom: { y: 16 },
  left: { x: -24 },
  right: { x: 24 },
};

// The edge of the element nearest to where the pointer entered.
function entryEdge(event: MouseEvent<HTMLElement>): Direction {
  const rect = event.currentTarget.getBoundingClientRect();
  const distances: [Direction, number][] = [
    ["top", event.clientY - rect.top],
    ["bottom", rect.bottom - event.clientY],
    ["left", event.clientX - rect.left],
    ["right", rect.right - event.clientX],
  ];
  return distances.sort((a, b) => a[1] - b[1])[0][0];
}

export function DirectionAwareList({ children, className }: { children: ReactNode; className?: string }) {
  const layoutId = useId();
  const [hover, setHover] = useState<HoverState>({ id: null, from: null });

  return (
    <HoverContext.Provider
      value={{
        layoutId,
        hover,
        // Only entering from outside the list gets a direction; moving between rows just slides.
        enter: (id, from) => setHover((current) => ({ id, from: current.id ? null : from })),
      }}
    >
      <ul className={cn("flex flex-col gap-2", className)} onMouseLeave={() => setHover({ id: null, from: null })}>
        {children}
      </ul>
    </HoverContext.Provider>
  );
}

export function DirectionAwareItem({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  const context = useContext(HoverContext);
  if (!context) throw new Error("DirectionAwareItem must be inside DirectionAwareList");
  const { layoutId, hover, enter } = context;
  const active = hover.id === id;

  return (
    <li className={cn("relative", className)} onMouseEnter={(e) => enter(id, entryEdge(e))}>
      {active && (
        <motion.div
          layoutId={layoutId}
          className="pointer-events-none absolute inset-0 rounded-xl border border-white/10 bg-white/[0.04] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.6)]"
          initial={hover.from ? { opacity: 0, ...OFFSET[hover.from] } : false}
          animate={{ opacity: 1, x: 0, y: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 40, mass: 0.6 }}
        />
      )}
      <div className="relative">{children}</div>
    </li>
  );
}
