import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { founderSource } from "@/lib/founderSource";
import {
  ANSWERED,
  AWAITING_REPLY,
  FOLLOW_UP_DAYS,
  OUTREACH_LABELS,
  followUpNumber,
  type DraftKind,
  type OutreachStatus,
} from "@/lib/outreach/status";

// The outreach tracker: one Outreach row per founder the user wrote to, and an OutreachEvent
// for every change, so the timeline shows exactly what happened and when.

const DAY_MS = 24 * 60 * 60 * 1000;

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

// Creating a draft creates the Outreach row (not_contacted) if there is none yet.
export async function ensureOutreach(userId: string, founderId: string) {
  const where = { userId_founderId: { userId, founderId } };
  const existing = await db.outreach.findUnique({ where });
  if (existing) return existing;
  try {
    return await db.outreach.create({
      data: {
        userId,
        founderId,
        status: "not_contacted",
        events: { create: { type: "drafted", note: "First draft written" } },
      },
    });
  } catch (error) {
    // Two requests at once: the unique index caught the second one.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return db.outreach.findUniqueOrThrow({ where });
    }
    throw error;
  }
}

// After an email (first or follow-up) went out, as a test to the user or marked as sent by hand.
// Follow-ups are due 3, 7 and 14 days after the first email.
export async function recordSend(
  userId: string,
  founderId: string,
  kind: DraftKind,
  how: "test_sent" | "sent",
  note: string,
) {
  const outreach = await ensureOutreach(userId, founderId);
  const now = new Date();
  const first = await db.outreachEvent.findFirst({
    where: { outreachId: outreach.id, type: { in: ["test_sent", "sent"] } },
    orderBy: { at: "asc" },
  });
  const firstSentAt = first?.at ?? now;
  const n = followUpNumber(kind);
  const nextDays = FOLLOW_UP_DAYS[n] as number | undefined;
  const answered = (ANSWERED as string[]).includes(outreach.status) || outreach.status === "closed";

  return db.outreach.update({
    where: { id: outreach.id },
    data: {
      // A late follow-up after a reply is logged, but does not move the card back.
      status: answered ? outreach.status : how,
      lastActionAt: now,
      nextFollowUpAt: answered ? null : nextDays ? addDays(firstSentAt, nextDays) : null,
      events: { create: { type: n === 0 ? how : "follow_up", note, at: now } },
    },
  });
}

// A status picked by hand on the tracker (dropdown or "Mark replied").
export async function setStatus(userId: string, outreachId: string, status: OutreachStatus, note?: string) {
  const outreach = await db.outreach.findFirst({ where: { id: outreachId, userId } });
  if (!outreach) return null;
  const now = new Date();

  let nextFollowUpAt = outreach.nextFollowUpAt;
  if (status === "sent" || status === "test_sent") nextFollowUpAt ??= addDays(now, FOLLOW_UP_DAYS[0]);
  if (!(AWAITING_REPLY as string[]).includes(status)) nextFollowUpAt = null;

  return db.outreach.update({
    where: { id: outreach.id },
    data: {
      status,
      lastActionAt: now,
      nextFollowUpAt,
      events: { create: { type: status, note: note || `Marked as ${OUTREACH_LABELS[status].toLowerCase()}`, at: now } },
    },
  });
}

// follow_up_due is automatic: the follow-up date has passed and there is no reply yet.
export async function refreshDueFollowUps(userId: string) {
  const due = await db.outreach.findMany({
    where: { userId, status: { in: ["test_sent", "sent"] }, nextFollowUpAt: { lte: new Date() } },
    select: { id: true },
  });
  for (const { id } of due) {
    await db.outreach.update({
      where: { id },
      data: {
        status: "follow_up_due",
        events: { create: { type: "follow_up_due", note: "No reply by the follow-up date" } },
      },
    });
  }
}

export type OutreachItem = Awaited<ReturnType<typeof listOutreach>>["items"][number];

export async function listOutreach(userId: string) {
  await refreshDueFollowUps(userId);
  const rows = await db.outreach.findMany({
    where: { userId },
    orderBy: [{ lastActionAt: { sort: "desc", nulls: "last" } }],
    include: {
      founder: {
        select: {
          id: true,
          name: true,
          role: true,
          sourceUrls: true,
          foundVia: true,
          confidence: true,
          startup: { select: { name: true, domain: true } },
        },
      },
      events: { orderBy: { at: "desc" } },
    },
  });

  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  const items = rows.map((row) => {
    const followUpsSent = row.events.filter((e) => e.type === "follow_up").length;
    const replied = (ANSWERED as string[]).includes(row.status) || row.events.some((e) => e.type === "replied");
    return {
      id: row.id,
      status: row.status as OutreachStatus,
      lastActionAt: row.lastActionAt?.toISOString() ?? null,
      nextFollowUpAt: row.nextFollowUpAt?.toISOString() ?? null,
      followUpDue: !!row.nextFollowUpAt && row.nextFollowUpAt <= new Date() && !replied,
      // The follow-up to write next (followup_1..3), or null when all three went out.
      nextFollowUpKind: followUpsSent < 3 ? (`followup_${followUpsSent + 1}` as DraftKind) : null,
      replied,
      founder: {
        id: row.founder.id,
        name: row.founder.name,
        role: row.founder.role,
        startupName: row.founder.startup.name,
        source: founderSource(row.founder, row.founder.startup.domain),
      },
      events: row.events.map((e) => ({ id: e.id, type: e.type, note: e.note, at: e.at.toISOString() })),
    };
  });

  const contacted = items.filter((i) => i.status !== "not_contacted").length;
  const replied = items.filter((i) => i.replied).length;
  const stats = {
    contacted,
    replied,
    replyRate: contacted ? Math.round((replied / contacted) * 100) : 0,
    dueToday: items.filter(
      (i) =>
        (AWAITING_REPLY as string[]).includes(i.status) && i.nextFollowUpAt && new Date(i.nextFollowUpAt) <= endOfToday,
    ).length,
  };

  return { items, stats };
}
