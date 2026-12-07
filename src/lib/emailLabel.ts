import { maskEmail } from "@/lib/startups/maskEmail";

// One label for every email shown in the app, from the engine's confidence:
//   high -> Verified, medium -> Probable, low -> Guess.
// A founder with no email of their own falls back to the startup's company inbox
// (Startup.companyEmail, e.g. hello@), labelled "Company inbox" so it is never mistaken
// for the founder's personal address.
export type EmailBadge = "verified" | "probable" | "guess" | "company" | "none";

export const EMAIL_BADGE_LABELS: Record<EmailBadge, string> = {
  verified: "Verified",
  probable: "Probable",
  guess: "Guess",
  company: "Company inbox",
  none: "No email yet",
};

export type ShownEmail = { address: string | null; badge: EmailBadge };

export function emailBadge(confidence: string | null | undefined, companyEmail?: string | null): EmailBadge {
  if (confidence === "high") return "verified";
  if (confidence === "medium") return "probable";
  if (confidence === "low") return "guess";
  return companyEmail ? "company" : "none";
}

// Server side: the address to show (masked in demo mode) and its label.
export function shownEmail(founderEmail: { address: string; confidence: string } | null | undefined, companyEmail: string | null): ShownEmail {
  if (founderEmail) return { address: maskEmail(founderEmail.address), badge: emailBadge(founderEmail.confidence) };
  if (companyEmail) return { address: maskEmail(companyEmail), badge: "company" };
  return { address: null, badge: "none" };
}
