"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { CityChoice, RoleChoice, SectorChoice, StageChoice, roleFromCv } from "@/components/profile/preferences";
import { Button } from "@/components/ui/button";
import { skillGroup } from "@/lib/cv/extract/skills";
import { cityKey, cityLabel } from "@/lib/matching/places";
import type { ProfileForm } from "@/lib/profile/form";

export type Answers = Pick<ProfileForm, "targetRole" | "sectors" | "locationPref" | "stagePref">;
type QuestionId = keyof Answers;

const QUESTIONS: { id: QuestionId; title: string; help: string }[] = [
  { id: "targetRole", title: "What role are you looking for?", help: "Technical roles are matched to CTOs, product roles to CEOs." },
  { id: "sectors", title: "Which sectors do you like?", help: "Pick any. Founders in these sectors rank higher." },
  { id: "locationPref", title: "Where would you like to work?", help: "A city, remote, or both." },
  { id: "stagePref", title: "What stage of startup?", help: "Early teams are small; growth-stage teams have more structure." },
];

function isAnswered(answers: Answers, id: QuestionId): boolean {
  const value = answers[id];
  return Array.isArray(value) ? value.length > 0 : !!value;
}

// Guesses from the CV for the questions that are not answered yet.
function preselect(profile: ProfileForm): Answers {
  const role = profile.targetRole ?? roleFromCv(profile.headline, profile.experience.map((e) => e.title));
  const aiSkills = profile.skills.filter((s) => skillGroup(s) === "AI / ML").length;
  const city = cityKey(profile.location);
  return {
    targetRole: role,
    sectors: profile.sectors.length ? profile.sectors : aiSkills >= 3 ? ["ai"] : [],
    locationPref: profile.locationPref ?? (city ? cityLabel(city) : null),
    stagePref: profile.stagePref,
  };
}

// Only the questions whose answers are missing, one card at a time, sliding in.
export function QuestionFlow({
  profile,
  onBack,
  onFinish,
  finalCard,
}: {
  profile: ProfileForm;
  onBack: () => void;
  onFinish: (answers: Answers) => void;
  finalCard?: (answers: Answers, back: () => void) => ReactNode;
}) {
  const [questions] = useState(() => QUESTIONS.filter((q) => !isAnswered(profile, q.id)));
  const [answers, setAnswers] = useState<Answers>(() => preselect(profile));
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  const total = questions.length;
  const atEnd = index >= total;
  const question = questions[index];

  function go(next: number) {
    setDirection(next > index ? 1 : -1);
    if (next < 0) return onBack();
    if (next >= total && !finalCard) return onFinish(answers);
    setIndex(next);
  }

  function skip() {
    if (question) setAnswers((a) => ({ ...a, [question.id]: Array.isArray(a[question.id]) ? [] : null }));
    go(index + 1);
  }

  const control =
    question?.id === "targetRole" ? (
      <RoleChoice value={answers.targetRole} onChange={(v) => setAnswers({ ...answers, targetRole: v })} />
    ) : question?.id === "sectors" ? (
      <SectorChoice value={answers.sectors} onChange={(v) => setAnswers({ ...answers, sectors: v })} />
    ) : question?.id === "locationPref" ? (
      <CityChoice value={answers.locationPref} onChange={(v) => setAnswers({ ...answers, locationPref: v })} />
    ) : question?.id === "stagePref" ? (
      <StageChoice value={answers.stagePref} onChange={(v) => setAnswers({ ...answers, stagePref: v })} />
    ) : null;

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-[620px] flex-col justify-center gap-6">
      {total > 0 && (
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>{atEnd ? "All set" : `Question ${index + 1} of ${total}`}</span>
            <span>Quick questions</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-zinc-200">
            <motion.div
              className="bg-brand h-full rounded-full"
              animate={{ width: `${(Math.min(index + (atEnd ? 0 : 1), total) / total) * 100}%` }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            />
          </div>
        </div>
      )}

      <div className="relative">
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={atEnd ? "final" : question?.id}
            custom={direction}
            initial={{ opacity: 0, x: direction * 32 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -32 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
          >
            {atEnd && finalCard ? (
              finalCard(answers, () => go(index - 1))
            ) : (
              <section className="space-y-6 rounded-2xl border border-border bg-card/80 p-7 backdrop-blur">
                <div className="space-y-1.5">
                  <h2 className="text-2xl font-semibold tracking-tight">{question?.title}</h2>
                  <p className="text-sm text-muted-foreground">{question?.help}</p>
                </div>
                {control}
                <div className="flex items-center justify-between border-t border-border pt-5">
                  <Button variant="ghost" onClick={() => go(index - 1)}>
                    <ArrowLeft /> Back
                  </Button>
                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={skip} className="text-muted-foreground">
                      Skip
                    </Button>
                    <Button onClick={() => go(index + 1)} className="bg-brand px-4 text-white">
                      Next <ArrowRight />
                    </Button>
                  </div>
                </div>
              </section>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
