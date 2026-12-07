import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { DnsInfo } from "@/lib/engine/dnsCheck";
import type { CompanyFacts, FounderFact } from "@/lib/engine/extractFounders";
import { companyKey, institutionKey } from "@/lib/normalize";

export type SaveInput = {
  startupId: string;
  force: boolean;
  domain: string | null;
  website: string | null;
  evidenceUrl: string | null; // the confirmed homepage
  labels: string[]; // "engine: ..." and "mca: ..." notes for the sources list
  dns: DnsInfo | null;
  facts: CompanyFacts | null;
  country: string | null;
  flags: string[];
};

// Notes written by the engine; replaced on every run, unlike real source URLs.
const ENGINE_LABEL_RE = /^(engine|mca): /;

// All writes for one startup in one transaction. A field that already has a value
// counts as hand-edited and is kept, unless force is set. Nothing is ever set to null.
export async function saveStartup(input: SaveInput): Promise<{ flags: string[] }> {
  const flags = [...input.flags];

  await db.$transaction(async (tx) => {
    const startup = await tx.startup.findUniqueOrThrow({
      where: { id: input.startupId },
      include: { founders: { include: { education: true, experience: true } } },
    });
    const pick = <T>(old: T | null, next: T | null | undefined): T | null =>
      old !== null && old !== "" && !input.force ? old : (next ?? old);

    // The domain is unique: if another startup already has it, keep ours empty and flag it.
    let domain = pick(startup.domain, input.domain);
    if (domain && domain !== startup.domain) {
      const taken = await tx.startup.findFirst({ where: { domain, NOT: { id: startup.id } } });
      if (taken) {
        flags.push("domain_taken");
        domain = startup.domain;
      }
    }
    const usesFoundDomain = domain !== null && domain === input.domain;

    const sources = startup.sourceUrls.filter((s) => !ENGINE_LABEL_RE.test(s));
    sources.push(...input.labels);
    if (input.evidenceUrl && usesFoundDomain) sources.push(input.evidenceUrl);

    await tx.startup.update({
      where: { id: startup.id },
      data: {
        domain,
        website: usesFoundDomain ? pick(startup.website, input.website) : startup.website,
        description: pick(startup.description, input.facts?.description),
        sector: pick(startup.sector, input.facts?.sector),
        city: pick(startup.city, input.facts?.city),
        country: pick(startup.country, input.country),
        engineNote: flags.length ? [...new Set(flags)].join(",") : null,
        enrichedAt: new Date(),
        sourceUrls: [...new Set(sources)],
      },
    });

    if (input.dns && domain) {
      await tx.domainCheck.create({
        data: { startupId: startup.id, domain, mxHosts: input.dns.mxHosts, provider: input.dns.provider, port25Ok: false },
      });
    }

    for (const fact of input.facts?.founders ?? []) {
      const existing = startup.founders.find((f) => f.name.toLowerCase() === fact.name.toLowerCase());
      if (existing) await updateFounder(tx, existing, fact, pick);
      else await createFounder(tx, startup.id, fact);
    }
  });

  return { flags };
}

type Tx = Prisma.TransactionClient;
type ExistingFounder = Prisma.FounderGetPayload<{ include: { education: true; experience: true } }>;

async function createFounder(tx: Tx, startupId: string, fact: FounderFact) {
  const [firstName, ...rest] = fact.name.split(/\s+/);
  await tx.founder.create({
    data: {
      startupId,
      name: fact.name,
      firstName,
      lastName: rest.join(" ") || null,
      role: fact.role ?? "Founder",
      bio: fact.bio,
      sourceUrls: fact.sourceUrls,
      foundVia: fact.from === "structured_data" ? "schema" : "site",
      confidence: "confirmed",
      education: { create: fact.education.map((e) => educationRow(e)) },
      experience: { create: fact.pastCompanies.map((c) => ({ company: c, companyKey: companyKey(c) })) },
    },
  });
}

// Fills empty fields and adds new education or companies; never removes anything.
async function updateFounder(
  tx: Tx,
  existing: ExistingFounder,
  fact: FounderFact,
  pick: <T>(old: T | null, next: T | null | undefined) => T | null,
) {
  const knownSchools = new Set(existing.education.map((e) => e.institutionKey));
  const knownCompanies = new Set(existing.experience.map((e) => e.companyKey));

  await tx.founder.update({
    where: { id: existing.id },
    data: {
      role: pick(existing.role, fact.role) ?? existing.role,
      bio: pick(existing.bio, fact.bio),
      sourceUrls: [...new Set([...existing.sourceUrls, ...fact.sourceUrls])],
      education: {
        create: fact.education.filter((e) => !knownSchools.has(institutionKey(e.institution))).map(educationRow),
      },
      experience: {
        create: fact.pastCompanies
          .filter((c) => !knownCompanies.has(companyKey(c)))
          .map((c) => ({ company: c, companyKey: companyKey(c) })),
      },
    },
  });
}

function educationRow(e: { institution: string; degree: string | null }) {
  return { institution: e.institution, institutionKey: institutionKey(e.institution), degree: e.degree };
}
