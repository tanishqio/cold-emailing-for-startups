"use client";

import { ArrowRight, Mail, Send, Users } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import type { ReactNode } from "react";
import { PaperPlaneGlobe } from "@/components/aceternity/PaperPlane";
import { MadeBy } from "@/components/landing/MadeBy";
import { Logo } from "@/components/shell/Sidebar";
import { Button } from "@/components/ui/button";

const STEPS = [
  { n: "01", title: "Upload", text: "Your CV is read by a local model. You check every fact it found.", icon: Mail },
  { n: "02", title: "Match", text: "Founders ranked by what you share: college, company, skills, sector.", icon: Users },
  { n: "03", title: "Send", text: "A short email built only from true shared facts. Test it on yourself.", icon: Send },
];

export function Landing({ startupCount }: { startupCount: ReactNode }) {
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6 md:px-10">
        <Logo />
        <nav className="flex items-center gap-6 text-sm text-muted-foreground">
          <Link href="/people" className="hover:text-foreground">People</Link>
          <Link href="/startups" className="hover:text-foreground">Startups</Link>
          <Link href="/tracker" className="hidden hover:text-foreground sm:inline">Tracker</Link>
        </nav>
      </header>

      {/* The only gradient in the app: a very faint wash behind the hero. */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_70%_40%,rgba(37,99,235,0.06),transparent_70%)]" aria-hidden />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-6 pt-10 pb-24 md:px-10 lg:grid-cols-[1.25fr_1fr] lg:pt-20">
          <div className="space-y-8">
            {/* CSS entrance (tw-animate-css), so the headline shows even before JavaScript loads. */}
            <h1 className="animate-in fade-in slide-in-from-bottom-4 text-[clamp(3rem,8vw,7.5rem)] leading-[0.92] font-semibold tracking-[-0.045em] duration-500">
              Cold emails founders actually answer.
            </h1>
            <p className="animate-in fade-in slide-in-from-bottom-3 max-w-xl text-lg text-muted-foreground delay-100 duration-500 fill-mode-both">
              Upload your CV. Proofr finds Indian startup founders you share something real with, and drafts a short
              email that says so. Nothing invented, nothing sent without you.
            </p>
            <div className="animate-in fade-in slide-in-from-bottom-3 flex flex-wrap items-center gap-4 delay-200 duration-500 fill-mode-both">
              <Button asChild size="lg" className="h-12 rounded-full bg-foreground px-6 text-base hover:bg-foreground/85">
                <Link href="/upload">
                  Upload your CV <ArrowRight />
                </Link>
              </Button>
              <p className="text-sm text-muted-foreground">
                Built on a self-sourced database of <span className="font-semibold text-foreground">{startupCount}</span> Indian startups.
              </p>
            </div>
          </div>
          <PaperPlaneGlobe className="mx-auto hidden origin-center scale-90 sm:block xl:scale-100" />
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="mx-auto grid max-w-7xl gap-px px-6 md:grid-cols-3 md:px-10">
          {STEPS.map((step, i) => (
            <motion.div
              key={step.n}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.45, delay: i * 0.12, ease: "easeOut" }}
              className="space-y-4 py-12 md:px-8 md:first:pl-0 md:[&:not(:first-child)]:border-l md:[&:not(:first-child)]:border-border"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground tabular-nums">{step.n}</span>
                <step.icon className="size-4 text-muted-foreground" strokeWidth={1.75} />
              </div>
              <h2 className="text-4xl font-semibold tracking-tight">{step.title}</h2>
              <p className="max-w-xs text-sm text-muted-foreground">{step.text}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <footer className="mx-auto max-w-7xl px-6 pt-24 pb-10 md:px-10">
        <div className="flex flex-wrap items-end justify-between gap-6 border-b border-border pb-10">
          <p className="max-w-md text-sm text-muted-foreground">
            Open-source models running locally. No API keys. Test sends only: founders are never emailed by this tool.
          </p>
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/upload">Start with your CV</Link>
          </Button>
        </div>
        <p className="pt-6 text-[clamp(2.75rem,11.5vw,11rem)] leading-[0.85] font-semibold tracking-[-0.06em] whitespace-nowrap select-none">Tanishq Bhakar</p>
        <MadeBy />
      </footer>
    </div>
  );
}
