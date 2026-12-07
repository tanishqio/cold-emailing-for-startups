"use client";

import { Footer } from "@/components/landing-v2/Footer";
import { Hero } from "@/components/landing-v2/Hero";
import { Numbers } from "@/components/landing-v2/Numbers";
import { Reveal } from "@/components/landing-v2/Reveal";
import { SmoothScroll } from "@/components/landing-v2/SmoothScroll";

// The main landing page (/): hero with the globe, the curtain and photo reveal, the sticky numbers section,
// and the footer marquee.
export function LandingV2() {
  return (
    <main className="overflow-x-clip">
      <SmoothScroll />
      <Hero />
      <Reveal />
      <Numbers />
      <Footer />
    </main>
  );
}
