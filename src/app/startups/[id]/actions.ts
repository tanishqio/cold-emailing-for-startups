"use server";

import { z } from "zod";
import { enrichStartup, type EnrichResult } from "@/lib/engine/enrichStartup";

export type EnrichActionResult = { ok: true; result: EnrichResult } | { ok: false; error: string };

// Server Action behind the "Enrich" button: runs the engine for one startup.
export async function enrichStartupAction(startupId: unknown): Promise<EnrichActionResult> {
  const id = z.string().min(1).max(50).safeParse(startupId);
  if (!id.success) return { ok: false, error: "Invalid startup id." };
  try {
    return { ok: true, result: await enrichStartup(id.data) };
  } catch (error) {
    console.error("Enrich failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "Enrich failed." };
  }
}
