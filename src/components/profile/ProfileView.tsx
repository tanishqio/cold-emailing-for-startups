"use client";

import { ArrowRight, Loader2, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/PageHeader";
import { AchievementsSection } from "@/components/profile/AchievementsSection";
import { EducationSection } from "@/components/profile/EducationSection";
import { FinalizeCard, SuccessCheck } from "@/components/profile/FinalizeCard";
import { ExperienceSection } from "@/components/profile/ExperienceSection";
import { HeaderSection } from "@/components/profile/HeaderSection";
import { PreferencesSection } from "@/components/profile/PreferencesSection";
import { QuestionFlow, type Answers } from "@/components/profile/QuestionFlow";
import { SkillsSection } from "@/components/profile/SkillsSection";
import { BlurFade } from "@/components/ui/blur-fade";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TooltipProvider } from "@/components/ui/tooltip";
import { emptyProfile, toForm, type ProfileForm, type ProfileResponse } from "@/lib/profile/form";

// /profile: the profile as a clean, resume-like page. Every section is a card with its own Edit.
// /profile?verify=1 (right after an upload) adds a sticky bar to confirm everything.

export async function postProfile(profile: ProfileForm, finalize = false): Promise<ProfileResponse | null> {
  try {
    const response = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...profile, finalize }),
    });
    const data = await response.json();
    if (!response.ok) {
      toast.error(data.error ?? "Could not save.", { description: data.issues?.slice(0, 3).join("\n") });
      return null;
    }
    return data.profile as ProfileResponse;
  } catch {
    toast.error("Could not reach the server. Is it running?");
    return null;
  }
}

export function ProfileView() {
  const router = useRouter();
  const verify = useSearchParams().get("verify") === "1";
  const [profile, setProfile] = useState<ProfileForm | null>(null);
  const [verifiedAt, setVerifiedAt] = useState<string | null>(null);
  const [editing, setEditing] = useState(0); // cards in edit mode
  const [confirming, setConfirming] = useState(false);
  // After "Everything looks right": the quick questions, then the finalize card, then success.
  const [stage, setStage] = useState<"review" | "questions" | "success">("review");

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: { profile: ProfileResponse | null }) => {
        if (data.profile) {
          setProfile(toForm(data.profile));
          setVerifiedAt(data.profile.verifiedAt);
        } else if (verify) {
          setProfile(emptyProfile()); // "Fill manually": start from an empty profile
        } else {
          router.replace("/upload");
        }
      })
      .catch(() => toast.error("Could not load your profile."));
  }, [router, verify]);

  async function save(patch: Partial<ProfileForm>): Promise<boolean> {
    if (!profile) return false;
    const saved = await postProfile({ ...profile, ...patch });
    if (!saved) return false;
    setProfile(toForm(saved));
    setVerifiedAt(saved.verifiedAt);
    router.refresh(); // the name in the top bar
    toast.success("Saved");
    return true;
  }

  const onEditingChange = (on: boolean) => setEditing((n) => Math.max(0, n + (on ? 1 : -1)));

  function startQuestions() {
    setStage("questions");
    window.scrollTo({ top: 0 });
  }

  // Saves everything with verifiedAt set (one transaction), ranks founders from the verified
  // profile, shows the check once, then opens People.
  async function finalize(answers: Answers) {
    if (!profile) return;
    setConfirming(true);
    const saved = await postProfile({ ...profile, ...answers }, true);
    if (!saved) {
      setConfirming(false);
      return;
    }
    setProfile(toForm(saved));
    setStage("success");
    // Rank while the check draws (at least 1.3 s, so the moment is seen once).
    const [ranked] = await Promise.all([
      fetch("/api/matches", { method: "POST" }).then((r) => r.json()).catch(() => null),
      new Promise((resolve) => setTimeout(resolve, 1300)),
    ]);
    if (ranked?.count !== undefined) toast.success(`Ranked ${ranked.count} founders for you`);
    router.push("/people");
    router.refresh();
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-[880px] space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    );
  }

  if (stage === "success") {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-[620px] items-center justify-center">
        <SuccessCheck title="Profile finalized" subtitle="Ranking founders who share something with you..." />
      </div>
    );
  }

  if (stage === "questions") {
    return (
      <QuestionFlow
        profile={profile}
        onBack={() => setStage("review")}
        onFinish={finalize}
        finalCard={(answers, back) => (
          <FinalizeCard profile={profile} answers={answers} onBack={back} onFinalize={() => finalize(answers)} busy={confirming} />
        )}
      />
    );
  }

  const sections = [
    <HeaderSection key="header" value={profile} onSave={(h) => save(h)} onEditingChange={onEditingChange} />,
    <EducationSection key="education" value={profile.education} onSave={(education) => save({ education })} onEditingChange={onEditingChange} />,
    <ExperienceSection key="experience" value={profile.experience} onSave={(experience) => save({ experience })} onEditingChange={onEditingChange} />,
    <SkillsSection key="skills" value={profile.skills} onSave={(skills) => save({ skills })} onEditingChange={onEditingChange} />,
    <AchievementsSection key="achievements" value={profile.achievements} onSave={(achievements) => save({ achievements })} onEditingChange={onEditingChange} />,
  ];
  if (!verify) {
    sections.push(<PreferencesSection key="prefs" value={profile} onSave={(p) => save(p)} onEditingChange={onEditingChange} />);
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="mx-auto max-w-[880px] pb-28">
        <PageHeader
          title={verify ? "Check your profile" : "Your profile"}
          subtitle={
            verify
              ? "This is what we read from your CV. Fix anything that is wrong with Edit; nothing is used until you confirm."
              : verifiedAt
                ? `Verified on ${new Date(verifiedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}. Founders are ranked from this profile.`
                : "Not finalized yet. Matching uses your profile once you finalize it."
          }
          actions={
            !verify && (
              <Button asChild variant="outline">
                <Link href="/upload">
                  <Upload /> Upload a different CV
                </Link>
              </Button>
            )
          }
        />

        <div className="space-y-6">
          {sections.map((section, i) => (
            <BlurFade key={section.key} delay={0.04 * i}>
              {section}
            </BlurFade>
          ))}
        </div>

        {verify && (
          <div className="sticky bottom-6 z-20 mt-10">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card/90 p-3 pl-5 shadow-2xl shadow-black/50 backdrop-blur">
              <p className="text-sm text-muted-foreground">{editing > 0 ? "Save or cancel the card you are editing first." : "Looks right? Confirm to continue."}</p>
              <div className="flex gap-2">
                <Button asChild variant="ghost">
                  <Link href="/upload">Upload a different CV</Link>
                </Button>
                <Button onClick={startQuestions} disabled={editing > 0 || confirming} className="bg-brand h-9 px-4 text-white">
                  {confirming ? <Loader2 className="animate-spin" /> : null}
                  Everything looks right <ArrowRight />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}
