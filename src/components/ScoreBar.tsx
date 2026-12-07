"use client";

import { motion } from "motion/react";
import { NumberTicker } from "@/components/ui/number-ticker";
import { cn } from "@/lib/utils";

// The score as a bar that fills from 0 to the score, with the number ticking up beside it.
export function ScoreBar({ score, className, delay = 0 }: { score: number; className?: string; delay?: number }) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" role="meter" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label="Match score">
        <motion.div
          className="h-full rounded-full bg-primary"
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      <span className="w-8 text-right font-mono text-sm font-semibold text-primary tabular-nums">
        <NumberTicker value={score} delay={delay} className="tracking-normal text-primary" />
      </span>
    </div>
  );
}
