"use client";

import { EditableCard, Field, NotFound } from "@/components/profile/EditableCard";
import { TextInput } from "@/components/profile/fields";
import { ExternalLink } from "@/components/ExternalLink";
import type { ProfileForm } from "@/lib/profile/form";

type Header = Pick<ProfileForm, "fullName" | "headline" | "location" | "email" | "phone" | "linkedinUrl" | "githubUrl" | "portfolioUrl">;

// "https://www.linkedin.com/in/riya" -> "linkedin.com/in/riya"
function shortUrl(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
}

export function HeaderSection({ value, onSave, onEditingChange }: { value: Header; onSave: (h: Header) => Promise<boolean>; onEditingChange?: (e: boolean) => void }) {
  const links = [
    { label: "LinkedIn", url: value.linkedinUrl },
    { label: "GitHub", url: value.githubUrl },
    { label: "Portfolio", url: value.portfolioUrl },
  ];
  return (
    <EditableCard
      title="About you"
      value={value}
      onSave={onSave}
      onEditingChange={onEditingChange}
      view={(edit) => (
        <div className="space-y-3">
          {value.fullName ? (
            <p className="font-heading text-3xl font-semibold tracking-[-0.04em]">{value.fullName}</p>
          ) : (
            <NotFound label="Name" onAdd={edit} />
          )}
          <div className="space-y-1 text-sm text-muted-foreground">
            {value.headline ? <p className="text-foreground/90">{value.headline}</p> : <NotFound label="Headline" onAdd={edit} />}
            {value.location ? <p>{value.location}</p> : <NotFound label="Location" onAdd={edit} className="ml-0" />}
          </div>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div className="flex gap-2">
              <dt className="text-muted-foreground">Email</dt>
              <dd>{value.email ? <a href={`mailto:${value.email}`} className="underline decoration-border underline-offset-4 hover:decoration-foreground">{value.email}</a> : <span className="text-muted-foreground/60">not given</span>}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-muted-foreground">Phone</dt>
              <dd>{value.phone ?? <span className="text-muted-foreground/60">not given</span>}</dd>
            </div>
          </dl>
          <dl className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-sm">
            {links.map((l) => (
              <div key={l.label} className="flex gap-2">
                <dt className="text-muted-foreground">{l.label}</dt>
                <dd>{l.url ? <ExternalLink href={l.url}>{shortUrl(l.url)}</ExternalLink> : <span className="text-muted-foreground/60">not given</span>}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      edit={(draft, set) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name">
            <TextInput value={draft.fullName} onChange={(v) => set({ ...draft, fullName: v })} />
          </Field>
          <Field label="Location">
            <TextInput value={draft.location} onChange={(v) => set({ ...draft, location: v })} placeholder="e.g. New Delhi, India" />
          </Field>
          <Field label="Headline" className="sm:col-span-2">
            <TextInput value={draft.headline} onChange={(v) => set({ ...draft, headline: v })} placeholder="e.g. Backend engineer intern, B.Tech CSE 2027" />
          </Field>
          <Field label="Email">
            <TextInput value={draft.email} onChange={(v) => set({ ...draft, email: v })} placeholder="you@example.com" />
          </Field>
          <Field label="Phone">
            <TextInput value={draft.phone} onChange={(v) => set({ ...draft, phone: v })} placeholder="+91 98765 43210" />
          </Field>
          <Field label="LinkedIn URL">
            <TextInput value={draft.linkedinUrl} onChange={(v) => set({ ...draft, linkedinUrl: v })} placeholder="https://linkedin.com/in/..." />
          </Field>
          <Field label="GitHub URL">
            <TextInput value={draft.githubUrl} onChange={(v) => set({ ...draft, githubUrl: v })} placeholder="https://github.com/..." />
          </Field>
          <Field label="Portfolio URL" className="sm:col-span-2">
            <TextInput value={draft.portfolioUrl} onChange={(v) => set({ ...draft, portfolioUrl: v })} placeholder="https://..." />
          </Field>
        </div>
      )}
    />
  );
}
