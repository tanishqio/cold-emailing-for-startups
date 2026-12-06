"use client";

import { useState } from "react";
import type { CvExtraction } from "@/lib/cv/schema";

export function UploadStep({ onExtracted }: { onExtracted: (result: CvExtraction) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload() {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch("/api/cv", { method: "POST", body: form });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Upload failed.");
        return;
      }
      onExtracted(data as CvExtraction);
    } catch {
      setError("Could not reach the server. Is it running?");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Upload your CV</h1>
      <p className="text-sm text-gray-600">PDF only, up to 5 MB. Your PDF is read once and not stored.</p>
      <input
        type="file"
        accept="application/pdf,.pdf"
        disabled={loading}
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        className="block text-sm"
      />
      <button
        type="button"
        disabled={!file || loading}
        onClick={upload}
        className="rounded bg-black px-4 py-2 text-sm text-white disabled:opacity-40"
      >
        {loading ? "Extracting..." : "Upload and extract"}
      </button>
      {loading && (
        <p className="text-sm text-gray-600">Reading your CV with a local AI model. This may take up to a minute.</p>
      )}
      {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    </div>
  );
}
