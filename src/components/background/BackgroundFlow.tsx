"use client";

import { ArrowRight, Loader2, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CvDropzone } from "@/components/background/CvDropzone";
import { FactChips } from "@/components/background/FactChips";
import { Questions } from "@/components/background/Questions";
import { PageHeader, SectionLabel } from "@/components/PageHeader";
import { BorderBeam } from "@/components/ui/border-beam";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { TextEffect } from "@/components/ui/text-effect";
import type { CvExtraction } from "@/lib/cv/schema";
import { draftProfile } from "@/lib/profile/draftProfile";
import { profileToInput } from "@/lib/profile/profileToInput";
import type { ProfileInput } from "@/lib/profile/schema";

type Stage = "loading" | "upload" | "facts";

function yearsText(start: number | null | undefined, end: number | null | undefined) {
  return start || end ? ` · ${start ?? "?"}–${end ?? "?"}` : "";
}

// "IIT Delhi 2021-2025" → institution + years
function parseEducation(text: string): ProfileInput["education"][number] {
  const years = text.match(/(\d{4})\s*[-–to ]+\s*(\d{4})/);
  return {
    institution: (years ? text.replace(years[0], "") : text).replace(/[·,\s]+$/, "").trim(),
    degree: null,
    field: null,
    startYear: years ? Number(years[1]) : null,
    endYear: years ? Number(years[2]) : null,
  };
}

function summary(form: ProfileInput): string {
  const parts = [
    `${form.education.length} ${form.education.length === 1 ? "college" : "colleges"}`,
    `${form.experience.length} ${form.experience.length === 1 ? "company" : "companies"}`,
    `${form.skills.length} skills`,
  ];
  return `Found ${parts.join(", ")} and ${form.interests.length} interests. Check them, then answer three questions.`;
}

export function BackgroundFlow() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("loading");
  const [form, setForm] = useState<ProfileInput | null>(null);
  const [uploading, setUploading] = useState(false);
  const [aiFailed, setAiFailed] = useState(false);
  const [busy, setBusy] = useState<"saving" | "matching" | null>(null);

  // Coming back: start from the saved profile.
  useEffect(() => {
    fetch("/api/profile")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data) => {
        if (data.profile) {
          setForm(profileToInput(data.profile));
          setStage("facts");
        } else setStage("upload");
      })
      .catch(() => setStage("upload"));
  }, []);

  function set<K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }

  async function upload(file: File) {
    setUploading(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const response = await fetch("/api/cv", { method: "POST", body });
      const data = await response.json();
      if (!response.ok) {
        toast.error(data.error ?? "Upload failed.");
        return;
      }
      const extraction = data as CvExtraction;
      setAiFailed(extraction.llmStatus === "failed");
      setForm(draftProfile(extraction.regexFacts, extraction.llmFacts));
      setStage("facts");
    } catch {
      toast.error("Could not reach the server. Is it running?");
    } finally {
      setUploading(false);
    }
  }

  async function findMyPeople() {
    if (!form) return;
    setBusy("saving");
    try {
      const saved = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const savedData = await saved.json();
      if (!saved.ok) {
        toast.error(savedData.error ?? "Could not save.", { description: savedData.issues?.join("\n") });
        return;
      }
      setBusy("matching");
      const ranked = await fetch("/api/matches", { method: "POST" });
      const rankedData = await ranked.json();
      if (!ranked.ok) {
        toast.error(rankedData.error ?? "Could not rank founders.");
        return;
      }
      toast.success(`Ranked ${rankedData.count} founders`);
      router.push("/people");
    } catch {
      toast.error("Could not reach the server. Is it running?");
    } finally {
      setBusy(null);
    }
  }

  if (stage === "loading") {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-56 w-full rounded-xl" />
      </div>
    );
  }

  if (stage === "upload" || !form) {
    return (
      <div className="max-w-2xl">
        <PageHeader
          title="Add your background"
          subtitle="Upload your CV. A local model pulls out your colleges, companies, skills and interests; you check them before anything is used."
        />
        <CvDropzone loading={uploading} onUpload={upload} />
      </div>
    );
  }

  // Global chip index, so chips appear one after another across the groups.
  const offsets = [0, form.education.length, form.education.length + form.experience.length];
  const interestsStart = offsets[2] + form.skills.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Your background"
        subtitle={<TextEffect per="word" preset="fade" as="span" speedReveal={1.5}>{summary(form)}</TextEffect>}
        actions={
          <Button variant="outline" onClick={() => router.push("/upload")}>
            <RotateCcw /> Upload a different CV
          </Button>
        }
      />

      {aiFailed && (
        <p className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-300">
          The local model was not available, so only your contact details were read. Add your facts as chips below.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <section className="space-y-6 rounded-xl border border-border bg-card p-6">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">Name</span>
              <Input value={form.fullName ?? ""} onChange={(e) => set("fullName", e.target.value)} className="bg-background" />
            </label>
            <label className="space-y-1.5">
              <span className="text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">Headline</span>
              <Input value={form.headline ?? ""} onChange={(e) => set("headline", e.target.value)} className="bg-background" />
            </label>
          </div>

          <FactChips
            title="Education"
            icon="🎓"
            items={form.education.map((e) => `${e.institution}${yearsText(e.startYear, e.endYear)}`)}
            onAdd={(text) => set("education", [...form.education, parseEducation(text)])}
            onRemove={(i) => set("education", form.education.filter((_, j) => j !== i))}
            placeholder="IIT Delhi 2021-2025"
            delayStart={offsets[0]}
          />
          <FactChips
            title="Companies"
            icon="💼"
            items={form.experience.map((e) => e.company)}
            onAdd={(company) =>
              set("experience", [...form.experience, { company, title: null, startDate: null, endDate: null, summary: null }])
            }
            onRemove={(i) => set("experience", form.experience.filter((_, j) => j !== i))}
            placeholder="Add a company"
            delayStart={offsets[1]}
          />
          <FactChips
            title="Skills"
            icon="🧠"
            items={form.skills}
            onAdd={(skill) => !form.skills.includes(skill) && set("skills", [...form.skills, skill])}
            onRemove={(i) => set("skills", form.skills.filter((_, j) => j !== i))}
            placeholder="Add a skill"
            delayStart={offsets[2]}
          />
          <FactChips
            title="Interests"
            icon="✨"
            items={form.interests}
            onAdd={(item) => !form.interests.includes(item) && set("interests", [...form.interests, item])}
            onRemove={(i) => set("interests", form.interests.filter((_, j) => j !== i))}
            placeholder="Add an interest"
            delayStart={interestsStart}
          />
        </section>

        <aside className="space-y-6 self-start rounded-xl border border-border bg-card p-6">
          <div>
            <SectionLabel>Three quick questions</SectionLabel>
            <p className="text-sm text-muted-foreground">They help rank founders when you share no college or company.</p>
          </div>
          <Questions form={form} set={set} />
          <div className="relative overflow-hidden rounded-lg">
            <Button size="lg" className="h-11 w-full text-sm" disabled={busy !== null} onClick={findMyPeople}>
              {busy ? <Loader2 className="animate-spin" /> : null}
              {busy === "saving" ? "Saving your facts" : busy === "matching" ? "Ranking founders" : "Find my people"}
              {!busy && <ArrowRight />}
            </Button>
            {!busy && <BorderBeam size={60} duration={5} colorFrom="#ffffff" colorTo="#93c5fd" borderWidth={2} />}
          </div>
        </aside>
      </div>
    </div>
  );
}
