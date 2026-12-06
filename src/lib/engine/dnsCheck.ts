import { Resolver } from "node:dns/promises";

const resolver = new Resolver({ timeout: 4000, tries: 2 });

export type DnsInfo = { hasA: boolean; mxHosts: string[]; provider: string | null };

export async function dnsCheck(domain: string): Promise<DnsInfo> {
  const [a, mx] = await Promise.all([
    resolver.resolve4(domain).catch(() => [] as string[]),
    resolver.resolveMx(domain).catch(() => [] as { exchange: string; priority: number }[]),
  ]);
  const mxHosts = mx
    .sort((x, y) => x.priority - y.priority)
    .map((record) => record.exchange.toLowerCase())
    .filter(Boolean);
  return { hasA: a.length > 0, mxHosts, provider: mxHosts.length ? mailProvider(mxHosts) : null };
}

export function mailProvider(mxHosts: string[]): string {
  const all = mxHosts.join(" ");
  if (/google\.com|googlemail\.com/.test(all)) return "google";
  if (/outlook\.com/.test(all)) return "microsoft";
  if (/zoho/.test(all)) return "zoho";
  return "other";
}
