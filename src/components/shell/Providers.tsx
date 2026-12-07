"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";

// reducedMotion="user": every motion animation respects the system "reduce motion" setting.
export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      {children}
      <Toaster position="bottom-right" theme="light" />
    </MotionConfig>
  );
}
