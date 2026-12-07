// Hosted demo (NEXT_PUBLIC_DEMO_MODE=true): founder emails are masked (see maskEmail.ts), each
// browser gets its own private profile (see demoUser.ts and proxy.ts), and the features that need
// the search keys or SMTP are switched off. Unset locally, so everything works as normal.
// NEXT_PUBLIC_ makes these readable in the browser too (they are fixed at build time).
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

// Hosted demo with a hosted model (GROQ_API_KEY set on the server): CV extraction and email
// drafts are switched back on. Without it they stay off on the demo, as before.
export const HOSTED_AI = DEMO_MODE && process.env.NEXT_PUBLIC_HOSTED_AI === "true";

// True when the model-backed features (CV extraction, email drafts) are off.
export const AI_OFF = DEMO_MODE && !HOSTED_AI;

export const DEMO_NOTE = "AI features run locally — see README";

// For API routes that need the search keys or SMTP: a 403 with the note on the demo, or null.
export function demoBlocked(): Response | null {
  return DEMO_MODE ? Response.json({ error: DEMO_NOTE }, { status: 403 }) : null;
}

// For API routes that need the chat model: a 403 when it is off on the demo, or null.
export function aiBlocked(): Response | null {
  return AI_OFF ? Response.json({ error: DEMO_NOTE }, { status: 403 }) : null;
}
