"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ProfileSummary, type SavedProfile } from "@/components/ProfileSummary";

export default function ProfilePage() {
  const [profile, setProfile] = useState<SavedProfile | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "empty" | "error">("loading");

  useEffect(() => {
    fetch("/api/profile")
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data: { profile: SavedProfile | null }) => {
        setProfile(data.profile);
        setStatus(data.profile ? "ready" : "empty");
      })
      .catch(() => setStatus("error"));
  }, []);

  return (
    <main className="mx-auto w-full max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Your profile</h1>
      {status === "loading" && <p className="text-sm text-gray-600">Loading...</p>}
      {status === "error" && <p className="rounded bg-red-50 p-3 text-sm text-red-700">Could not load your profile.</p>}
      {status === "empty" && (
        <p className="text-sm text-gray-600">
          No profile saved yet. <Link href="/onboarding" className="underline">Upload your CV</Link>.
        </p>
      )}
      {profile && <ProfileSummary profile={profile} />}
      <Link href="/onboarding" className="inline-block text-sm underline">
        Upload a different CV
      </Link>
    </main>
  );
}
