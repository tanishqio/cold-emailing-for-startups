"use client";

import type { DraftView } from "@/lib/emails/drafts";
import type { EmailFormat } from "@/lib/emails/formats";
import type { DraftKind } from "@/lib/outreach/status";

export type GenerateResult = { draft: DraftView; problems: string[] };

// Calls POST /api/emails/generate and reads its stream of JSON lines: tokens while the model
// writes (onToken), then the checked, saved draft. Throws with the server's message on failure.
export async function generateDraft(input: {
  founderId: string;
  kind: DraftKind;
  format?: EmailFormat;
  signal?: AbortSignal;
  onToken?: (raw: string) => void;
}): Promise<GenerateResult> {
  const response = await fetch("/api/emails/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ founderId: input.founderId, kind: input.kind, format: input.kind === "initial" ? input.format : undefined }),
    signal: input.signal,
  });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error ?? "Could not write the email.");
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let raw = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (event.type === "token") {
        raw += event.text;
        input.onToken?.(raw);
      } else if (event.type === "done") {
        return { draft: event.draft as DraftView, problems: event.problems ?? [] };
      } else if (event.type === "error") {
        throw new Error(event.error);
      }
    }
  }
  throw new Error("The connection closed before the email was written.");
}
