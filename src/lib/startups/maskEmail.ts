// With DEMO_MASK_EMAILS=true, API responses show "p***@krystelis.com" instead of
// the full address, so a public demo never exposes a real founder's email.
export function maskEmail(address: string): string {
  if (process.env.DEMO_MASK_EMAILS !== "true") return address;
  const [local, domain] = address.split("@");
  if (!domain) return "***";
  return `${local.slice(0, 1)}***@${domain}`;
}

export type PrimaryEmail = { address: string; confidence: string; status: string } | null;

// Prisma "include" for a founder's emails: only the one marked primary.
export const PRIMARY_EMAIL_QUERY = {
  where: { isPrimary: true },
  select: { address: true, confidence: true, status: true },
  take: 1,
} as const;

// Founders load at most one email: the one marked isPrimary.
export function primaryEmailOf(emails: { address: string; confidence: string; status: string }[]): PrimaryEmail {
  const email = emails[0];
  if (!email) return null;
  return { address: maskEmail(email.address), confidence: email.confidence, status: email.status };
}
