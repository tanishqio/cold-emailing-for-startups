// How far the engine has got with a startup. Computed from the data, not stored.
export const STARTUP_STATUSES = ["imported", "domain_found", "enriched", "emails_found"] as const;
export type StartupStatus = (typeof STARTUP_STATUSES)[number];

type StatusInput = {
  domain: string | null;
  description: string | null;
  founderCount: number;
  hasPrimaryEmail: boolean;
};

export function startupStatus(s: StatusInput): StartupStatus {
  if (s.hasPrimaryEmail) return "emails_found";
  if (s.description || s.founderCount > 0) return "enriched";
  if (s.domain) return "domain_found";
  return "imported";
}

export function isStartupStatus(value: string): value is StartupStatus {
  return (STARTUP_STATUSES as readonly string[]).includes(value);
}

// engineNote holds the engine's flags as "no_website,js_only_site".
export function engineFlags(engineNote: string | null): string[] {
  return engineNote ? engineNote.split(",").filter(Boolean) : [];
}
