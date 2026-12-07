// Hosted demo (NEXT_PUBLIC_DEMO_MODE=true): founder emails are masked (see maskEmail.ts)
// and the features that need the local model, search keys or SMTP are switched off.
// Unset locally, so everything works as normal. NEXT_PUBLIC_ makes it readable in the browser too.
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

export const DEMO_NOTE = "AI features run locally — see README";

// For API routes: a 403 with the note, or null when the feature may run.
export function demoBlocked(): Response | null {
  return DEMO_MODE ? Response.json({ error: DEMO_NOTE }, { status: 403 }) : null;
}
