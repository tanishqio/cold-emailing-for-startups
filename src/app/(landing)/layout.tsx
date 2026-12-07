import type { Metadata } from "next";
import { Outfit, Space_Mono } from "next/font/google";
import type { ReactNode } from "react";
import "./landing-v2.css";

// Fonts for this route only, after unitedcarriers.com: a round geometric display face for headings
// and numbers, Helvetica Neue for body text, and a bold mono for buttons and globe chips.
// The reference uses BT Steinhart (a paid font). Outfit is the closest free match; with a licence,
// load BT Steinhart here as --font-display instead and nothing else needs to change.
const display = Outfit({
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-display",
  fallback: ["Arial", "sans-serif"],
  display: "swap",
});

const mono = Space_Mono({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-lv2-mono",
  fallback: ["ui-monospace", "monospace"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Proofr - Cold emails founders actually answer",
  description: "Find real founders at Indian startups and send them cold emails they answer.",
};

export default function LandingV2Layout({ children }: { children: ReactNode }) {
  return <div className={`${display.variable} ${mono.variable} lv2`}>{children}</div>;
}
