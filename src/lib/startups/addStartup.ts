import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/db";

// Startup has no "source" column, so where a row came from is kept as the
// first entry of sourceUrls (see the report for this choice).
export const FORM_SOURCE = "added via form";

const DOMAIN_RE = /^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;

// "https://www.Krystelis.com/about" -> "krystelis.com". The engine reuses this.
export function domainFromUrl(url: URL): string {
  return url.hostname.toLowerCase().replace(/^www\./, "");
}

// Turns what the user typed into { website, domain }, or null if it is not a
// valid http(s) website. "krystelis.com" is accepted and gets https:// added.
export function parseWebsite(input: string): { website: string; domain: string } | null {
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(input) ? input : `https://${input}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  const domain = domainFromUrl(url);
  if (!DOMAIN_RE.test(domain)) return null;
  // Keep only the homepage: that is what the engine starts from.
  return { website: url.origin, domain };
}

export const addStartupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Company name is required.")
    .max(100, "Company name must be 100 characters or fewer."),
  website: z
    .string()
    .trim()
    .max(300, "Website is too long.")
    .optional()
    .transform((value) => value || undefined)
    .refine((value) => value === undefined || parseWebsite(value) !== null, {
      message: "Enter a valid website, for example https://krystelis.com",
    }),
});

export type AddStartupInput = z.input<typeof addStartupSchema>;

export type AddStartupResult =
  | { ok: true; startup: { id: string; name: string } }
  | { ok: false; error: string; existing?: { id: string; name: string } };

// Same name (ignoring case) or same domain counts as the same company.
export async function findExistingStartup(name: string, domain?: string) {
  return db.startup.findFirst({
    where: {
      OR: [{ name: { equals: name, mode: "insensitive" } }, ...(domain ? [{ domain }] : [])],
    },
    select: { id: true, name: true, domain: true },
  });
}

export async function addStartup(input: unknown): Promise<AddStartupResult> {
  const parsed = addStartupSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const { name } = parsed.data;
  const site = parsed.data.website ? parseWebsite(parsed.data.website) : null;

  const existing = await findExistingStartup(name, site?.domain);
  if (existing) return duplicate(existing, name);

  try {
    const startup = await db.startup.create({
      data: { name, website: site?.website, domain: site?.domain, sourceUrls: [FORM_SOURCE] },
      select: { id: true, name: true },
    });
    // TODO(3A): a startup that already has a website from this form skips domain
    // finding in the engine and goes straight to DNS checks and page fetching.
    return { ok: true, startup };
  } catch (error) {
    // Two people adding the same company at the same moment: the unique index catches it.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const raced = await findExistingStartup(name, site?.domain);
      if (raced) return duplicate(raced, name);
    }
    throw error;
  }
}

function duplicate(existing: { id: string; name: string }, name: string): AddStartupResult {
  const sameName = existing.name.toLowerCase() === name.toLowerCase();
  return {
    ok: false,
    error: sameName ? "A startup with this name already exists." : "A startup with this website already exists.",
    existing: { id: existing.id, name: existing.name },
  };
}
