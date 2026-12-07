import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { founderSource } from "@/lib/founderSource";
import type { GeneratedEmail, PreviousEmail } from "@/lib/emails/generate";
import type { SharedFact } from "@/lib/matching/types";
import { ensureOutreach } from "@/lib/outreach/outreach";
import { DRAFT_KINDS, type DraftKind, type OutreachStatus } from "@/lib/outreach/status";
import { shownEmail } from "@/lib/emailLabel";

// One draft per founder and kind (initial, followup_1..3). Regenerating replaces it.

export type DraftView = {
  id: string;
  kind: DraftKind;
  subject: string;
  body: string;
  factsUsed: SharedFact[];
  model: string | null;
  status: string; // generated | edited | test_sent
  updatedAt: string;
};

function toView(d: {
  id: string;
  kind: string;
  subject: string;
  body: string;
  factsUsed: Prisma.JsonValue;
  model: string | null;
  status: string;
  updatedAt: Date;
}): DraftView {
  return {
    id: d.id,
    kind: d.kind as DraftKind,
    subject: d.subject,
    body: d.body,
    factsUsed: (d.factsUsed as unknown as SharedFact[]) ?? [],
    model: d.model,
    status: d.status,
    updatedAt: d.updatedAt.toISOString(),
  };
}

export async function saveGeneratedDraft(userId: string, founderId: string, kind: DraftKind, email: GeneratedEmail) {
  const data = {
    subject: email.subject,
    body: email.body,
    factsUsed: email.factsUsed as unknown as Prisma.InputJsonValue,
    model: email.model,
    status: "generated",
  };
  const existing = await db.emailDraft.findFirst({ where: { userId, founderId, kind }, select: { id: true } });
  const draft = existing
    ? await db.emailDraft.update({ where: { id: existing.id }, data })
    : await db.emailDraft.create({ data: { userId, founderId, kind, ...data } });
  await ensureOutreach(userId, founderId);
  return toView(draft);
}

// The email before this one (the first email for follow-up 1, and so on).
export async function previousEmail(userId: string, founderId: string, kind: DraftKind): Promise<PreviousEmail | null> {
  const index = DRAFT_KINDS.indexOf(kind);
  if (index === 0) return null;
  const earlier = await db.emailDraft.findMany({
    where: { userId, founderId, kind: { in: DRAFT_KINDS.slice(0, index) as unknown as string[] } },
  });
  if (earlier.length === 0) return null;
  const latest = earlier.sort((a, b) => DRAFT_KINDS.indexOf(b.kind as DraftKind) - DRAFT_KINDS.indexOf(a.kind as DraftKind))[0];
  return {
    subject: latest.subject,
    body: latest.body,
    // Every fact any earlier email used, so the follow-up picks a new one.
    factsUsed: earlier.flatMap((d) => (d.factsUsed as unknown as SharedFact[]) ?? []),
  };
}

export async function updateDraft(userId: string, draftId: string, input: { subject: string; body: string }) {
  const draft = await db.emailDraft.findFirst({ where: { id: draftId, userId } });
  if (!draft) return null;
  const updated = await db.emailDraft.update({
    where: { id: draft.id },
    data: { subject: input.subject, body: input.body, status: "edited" },
  });
  return toView(updated);
}

export async function getDraft(userId: string, draftId: string) {
  return db.emailDraft.findFirst({
    where: { id: draftId, userId },
    include: { founder: { select: { id: true, name: true } } },
  });
}

export async function markDraftTestSent(draftId: string) {
  return toView(await db.emailDraft.update({ where: { id: draftId }, data: { status: "test_sent" } }));
}

export type DraftFounder = Awaited<ReturnType<typeof listDraftFounders>>[number];

// The left list on /emails: every founder with at least one draft, newest first.
export async function listDraftFounders(userId: string) {
  const drafts = await db.emailDraft.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: {
      founder: {
        select: {
          id: true,
          name: true,
          role: true,
          sourceUrls: true,
          foundVia: true,
          confidence: true,
          startup: { select: { name: true, domain: true, companyEmail: true } },
          emails: { where: { isPrimary: true }, select: { address: true, confidence: true }, take: 1 },
          outreach: { where: { userId }, select: { status: true } },
        },
      },
    },
  });

  const byFounder = new Map<string, { founder: (typeof drafts)[number]["founder"]; drafts: DraftView[] }>();
  for (const d of drafts) {
    const entry = byFounder.get(d.founderId) ?? { founder: d.founder, drafts: [] };
    entry.drafts.push(toView(d));
    byFounder.set(d.founderId, entry);
  }

  return [...byFounder.values()].map(({ founder, drafts }) => ({
    id: founder.id,
    name: founder.name,
    role: founder.role,
    startupName: founder.startup.name,
    source: founderSource(founder, founder.startup.domain),
    // Shown for reference only. Emails are only ever sent to TEST_RECIPIENT.
    // A founder with no email shows the company inbox, labelled as such.
    email: shownEmail(founder.emails[0], founder.startup.companyEmail),
    outreachStatus: (founder.outreach[0]?.status ?? "not_contacted") as OutreachStatus,
    drafts: drafts.sort((a, b) => DRAFT_KINDS.indexOf(a.kind) - DRAFT_KINDS.indexOf(b.kind)),
  }));
}
