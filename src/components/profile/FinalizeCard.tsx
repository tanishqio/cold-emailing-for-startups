"use client";

import { ArrowLeft, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { roleLabel, sectorLabels, stageLabel } from "@/components/profile/preferences";
import type { Answers } from "@/components/profile/QuestionFlow";
import { Button } from "@/components/ui/button";
import type { ProfileForm } from "@/lib/profile/form";

// The profile in three lines, before it is finalized.
export function summaryLines(profile: ProfileForm, answers: Answers): string[] {
  const edu = profile.education[0];
  const study = edu
    ? `${[edu.degree, edu.field].filter(Boolean).join(" in ") || "Studying"} at ${edu.institution}${edu.grade ? ` (${edu.grade})` : ""}`
    : "No education added";
  const roles = profile.experience.length
    ? `${profile.experience.length} ${profile.experience.length === 1 ? "role" : "roles"} (${profile.experience.map((e) => e.company).join(", ")})`
    : "no experience added";
  const looking = [
    answers.targetRole ? `${roleLabel(answers.targetRole)} roles` : "Any role",
    answers.sectors.length ? `in ${sectorLabels(answers.sectors)}` : null,
    answers.locationPref ? `· ${answers.locationPref}` : null,
    answers.stagePref ? `· ${stageLabel(answers.stagePref)}` : null,
  ]
    .filter(Boolean)
    .join(" ");
  return [
    `${profile.fullName ?? "You"}: ${study}`,
    `${roles}, ${profile.skills.length} skills${profile.skills.length ? ` such as ${profile.skills.slice(0, 4).join(", ")}` : ""}`,
    `Looking for: ${looking}`,
  ];
}

export function FinalizeCard({
  profile,
  answers,
  onBack,
  onFinalize,
  busy,
}: {
  profile: ProfileForm;
  answers: Answers;
  onBack: () => void;
  onFinalize: () => void;
  busy: boolean;
}) {
  return (
    <section className="space-y-6 rounded-2xl border border-border bg-card/80 p-7 backdrop-blur">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-semibold tracking-tight">Ready to find your people</h2>
        <p className="text-sm text-muted-foreground">Founders are ranked from this profile. You can edit it any time on Profile.</p>
      </div>
      <ul className="space-y-2.5 text-sm">
        {summaryLines(profile, answers).map((line) => (
          <li key={line} className="flex gap-3">
            <span className="bg-brand mt-2 size-1.5 shrink-0 rounded-full" aria-hidden />
            <span className="text-foreground/90">{line}</span>
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between border-t border-border pt-5">
        <Button variant="ghost" onClick={onBack} disabled={busy}>
          <ArrowLeft /> Back
        </Button>
        <Button onClick={onFinalize} disabled={busy} className="bg-brand h-10 px-5 text-white">
          {busy && <Loader2 className="animate-spin" />}
          Finalize profile and find my people
        </Button>
      </div>
    </section>
  );
}

// After Magic UI's animated checkmark: a circle and a tick that draw themselves once.
export function SuccessCheck({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col items-center gap-5 py-10 text-center">
      <svg viewBox="0 0 52 52" className="size-20" aria-hidden>
        <defs>
          <linearGradient id="check-gradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#7c3aed" />
          </linearGradient>
        </defs>
        <motion.circle
          cx="26"
          cy="26"
          r="24"
          fill="none"
          stroke="url(#check-gradient)"
          strokeWidth="2.5"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        />
        <motion.path
          d="M15 27 l7 7 l15 -16"
          fill="none"
          stroke="#f4f4f5"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.3, delay: 0.35, ease: "easeOut" }}
        />
      </svg>
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.25 }} className="space-y-1">
        <p className="text-xl font-semibold tracking-tight">{title}</p>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </motion.div>
    </div>
  );
}
