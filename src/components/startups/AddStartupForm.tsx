"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { TextField } from "@/components/TextField";

type ErrorState = { message: string; existing?: { id: string; name: string } };

export function AddStartupForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ErrorState | null>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/startups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, website }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError({ message: data.error ?? "Could not add the company.", existing: data.existing });
        return;
      }
      router.push(`/startups/${data.startup.id}?added=1`);
    } catch {
      setError({ message: "Could not reach the server. Is it running?" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <TextField label="Company name (required)" value={name} onChange={setName} placeholder="e.g. Krystelis" />
      <TextField
        label="Website (optional, but recommended)"
        value={website}
        onChange={setWebsite}
        placeholder="e.g. https://krystelis.com"
      />
      {error && (
        <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
          {error.message}{" "}
          {error.existing && (
            <Link href={`/startups/${error.existing.id}`} className="underline">
              View {error.existing.name}
            </Link>
          )}
        </p>
      )}
      <button
        type="submit"
        disabled={saving || !name.trim()}
        className="inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-40"
      >
        {saving ? "Adding..." : "Add company"}
      </button>
    </form>
  );
}
