// Outreach status flow:
// not_contacted → test_sent (or sent, marked by hand) → follow_up_due (automatic) → replied → meeting → closed
export const OUTREACH_STATUSES = [
  "not_contacted",
  "test_sent",
  "sent",
  "follow_up_due",
  "replied",
  "meeting",
  "closed",
] as const;

export type OutreachStatus = (typeof OUTREACH_STATUSES)[number];

export const OUTREACH_LABELS: Record<OutreachStatus, string> = {
  not_contacted: "Not contacted",
  test_sent: "Test sent",
  sent: "Sent",
  follow_up_due: "Follow-up due",
  replied: "Replied",
  meeting: "Meeting",
  closed: "Closed",
};

export function isOutreachStatus(value: unknown): value is OutreachStatus {
  return typeof value === "string" && (OUTREACH_STATUSES as readonly string[]).includes(value);
}

// One follow-up, due 3 days after the first email.
export const FOLLOW_UP_DAYS = [3] as const;

export const DRAFT_KINDS = ["initial", "followup_1", "followup_2", "followup_3"] as const;
export type DraftKind = (typeof DRAFT_KINDS)[number];

// The emails the app offers now: the first email and one follow-up. followup_2 and followup_3
// stay valid so drafts written before still load.
export const SHOWN_DRAFT_KINDS = ["initial", "followup_1"] as const satisfies readonly DraftKind[];

export function isDraftKind(value: unknown): value is DraftKind {
  return typeof value === "string" && (DRAFT_KINDS as readonly string[]).includes(value);
}

export const DRAFT_KIND_LABELS: Record<DraftKind, string> = {
  initial: "First email",
  followup_1: "Follow-up (day 3)",
  followup_2: "Follow-up 2 (day 7)",
  followup_3: "Follow-up 3 (day 14)",
};

// 0 for the first email, 1-3 for follow-ups.
export function followUpNumber(kind: DraftKind): number {
  return kind === "initial" ? 0 : Number(kind.slice(-1));
}

// Waiting on the founder: these statuses have a follow-up date.
export const AWAITING_REPLY: OutreachStatus[] = ["test_sent", "sent", "follow_up_due"];
// The founder answered.
export const ANSWERED: OutreachStatus[] = ["replied", "meeting"];
