"use server";

import { z } from "zod";
import { DEMO_MODE, DEMO_NOTE } from "@/lib/demoMode";
import { enrichStartup, type EnrichResult } from "@/lib/engine/enrichStartup";
import { findEmails, type FindEmailsResult } from "@/lib/engine/findEmails";

export type EnrichActionResult = { ok: true; result: EnrichResult } | { ok: false; error: string };

// Server Action behind the "Enrich" button: runs the engine for one startup.
export async function enrichStartupAction(startupId: unknown): Promise<EnrichActionResult> {
  if (DEMO_MODE) return { ok: false, error: DEMO_NOTE };
  const id = z.string().min(1).max(50).safeParse(startupId);
  if (!id.success) return { ok: false, error: "Invalid startup id." };
  try {
    return { ok: true, result: await enrichStartup(id.data) };
  } catch (error) {
    console.error("Enrich failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "Enrich failed." };
  }
}

export type FindEmailsActionResult = { ok: true; result: FindEmailsResult } | { ok: false; error: string };

// Server Action behind the "Find emails" button: engine 3B for one startup.
// No email is ever sent; the SMTP check stops before DATA.
export async function findEmailsAction(startupId: unknown): Promise<FindEmailsActionResult> {
  if (DEMO_MODE) return { ok: false, error: DEMO_NOTE };
  const id = z.string().min(1).max(50).safeParse(startupId);
  if (!id.success) return { ok: false, error: "Invalid startup id." };
  try {
    return { ok: true, result: await findEmails(id.data, { force: true }) };
  } catch (error) {
    console.error("Find emails failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "Find emails failed." };
  }
}