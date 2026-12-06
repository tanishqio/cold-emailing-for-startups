"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ListEditor } from "@/components/ListEditor";
import { Section } from "@/components/Section";
import { SourceTag } from "@/components/SourceTag";
import { TextField } from "@/components/TextField";
import { EducationEditor } from "@/components/onboarding/EducationEditor";
import { ExperienceEditor } from "@/components/onboarding/ExperienceEditor";
import { IntakeQuestions } from "@/components/onboarding/IntakeQuestions";
import type { CvExtraction } from "@/lib/cv/schema";
import { draftProfile } from "@/lib/profile/draftProfile";
import type { ProfileInput } from "@/lib/profile/schema";

export function ConfirmStep({ extraction }: { extraction: CvExtraction }) {
  const router = useRouter();
  const { regexFacts, llmFacts, llmStatus } = extraction;
  const [form, setForm] = useState<ProfileInput>(() => draftProfile(regexFacts, llmFacts));
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  function set<K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save() {
    setSaving(true);
    setErrors([]);
    try {
      const response = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrors([data.error ?? "Save failed.", ...(data.issues ?? [])]);
        return;
      }
      router.push("/profile");
    } catch {
      setErrors(["Could not reach the server. Is it running?"]);
    } finally {
      setSaving(false);
    }
  }

  const llmTag = <SourceTag source="llm" />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Check your details</h1>

      {llmStatus === "failed" && (
        <p className="rounded bg-amber-50 p-3 text-sm text-amber-800">
          The AI step was unavailable, so only the contact details below were read automatically. Please fill in the
          rest by hand.
        </p>
      )}

      <Section title="Contact and links" tag={<SourceTag source="regex" />}>
        <ReadOnlyList label="Emails" items={regexFacts.emails} />
        <ReadOnlyList label="Phones" items={regexFacts.phones} />
        <TextField label="LinkedIn URL" value={form.linkedinUrl} onChange={(v) => set("linkedinUrl", v)} />
        <TextField label="GitHub URL" value={form.githubUrl} onChange={(v) => set("githubUrl", v)} />
        <TextField label="Portfolio URL" value={form.portfolioUrl} onChange={(v) => set("portfolioUrl", v)} />
        <ReadOnlyList label="All links found" items={regexFacts.urls.map((u) => `${u.type}: ${u.url}`)} />
      </Section>

      <Section title="About you" tag={llmTag}>
        <TextField label="Full name" value={form.fullName} onChange={(v) => set("fullName", v)} />
        <TextField label="Headline" value={form.headline} onChange={(v) => set("headline", v)} />
        <TextField label="Location" value={form.location} onChange={(v) => set("location", v)} />
      </Section>

      <Section title="Education" tag={llmTag}>
        <EducationEditor items={form.education} onChange={(items) => set("education", items)} />
      </Section>

      <Section title="Experience" tag={llmTag}>
        <ExperienceEditor items={form.experience} onChange={(items) => set("experience", items)} />
      </Section>

      <Section title="Skills" tag={llmTag}>
        <ListEditor label="Skills" items={form.skills} onChange={(items) => set("skills", items)} placeholder="Add a skill" />
      </Section>

      {llmFacts && (llmFacts.projects.length > 0 || llmFacts.achievements.length > 0) && (
        <Section title="Also found in your CV" tag={llmTag}>
          <p className="text-xs text-gray-500">Kept with your CV upload for later steps. Not part of the saved profile.</p>
          <ReadOnlyList label="Projects" items={llmFacts.projects.map((p) => (p.oneLine ? `${p.name}: ${p.oneLine}` : p.name))} />
          <ReadOnlyList label="Achievements" items={llmFacts.achievements} />
        </Section>
      )}

      <Section title="A few questions" tag={<SourceTag source="you" />}>
        <IntakeQuestions form={form} set={set} />
      </Section>

      {errors.length > 0 && (
        <ul className="rounded bg-red-50 p-3 text-sm text-red-700">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}

      <button
        type="button"
        disabled={saving}
        onClick={save}
        className="rounded bg-black px-4 py-2 text-sm text-white disabled:opacity-40"
      >
        {saving ? "Saving..." : "Save profile"}
      </button>
    </div>
  );
}

function ReadOnlyList({ label, items }: { label: string; items: string[] }) {
  return (
    <div className="text-sm">
      <div className="font-medium text-gray-700">{label}</div>
      {items.length === 0 ? (
        <p className="text-gray-400">None found</p>
      ) : (
        <ul className="list-inside list-disc text-gray-800">
          {items.map((item) => (
            <li key={item} className="break-all">
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
