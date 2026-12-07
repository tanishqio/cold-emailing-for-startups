// The hosted demo's per-browser id (a random UUID in an httpOnly cookie, set by proxy.ts).
export const VISITOR_COOKIE = "proofr_visitor";
export const VISITOR_MAX_AGE_S = 60 * 60 * 24 * 365;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isVisitorId(value: string): boolean {
  return UUID.test(value);
}
