// Copies the engine's results from the local database to the hosted one (Neon), so the hosted demo
// shows the same domains, founders and emails. The engine only runs locally (it needs Ollama, the
// search keys and SMTP), and nothing else moves its results across.
//
// Copied, per startup (matched by its unique name): the engine fields on Startup, its DomainChecks,
// and its founders with their education, experience, email candidates and evidence.
// Never copied: users, profiles, CVs, matches, drafts or outreach. Demo founders
// (sourceUrls ["demo"], from npm run db:seed-demo) are skipped.
//
//   npx tsx --env-file=.env scripts/sync-engine-to-hosted.ts              # dry run: prints what would change
//   TARGET_DATABASE_URL=... npx tsx --env-file=.env scripts/sync-engine-to-hosted.ts --write
//
// Source = DATABASE_URL (local). Target = TARGET_DATABASE_URL (use Neon's direct URL, not the pooler).
// Re-running is safe: a startup's founders and domain checks on the target are replaced, not added twice.
// Founders on the target that have matches, drafts or outreach are left alone (that startup is skipped).

import { Prisma, PrismaClient } from "@prisma/client";

const write = process.argv.includes("--write");
const targetUrl = process.env.TARGET_DATABASE_URL;
if (!targetUrl) {
  console.error("Set TARGET_DATABASE_URL to the hosted database's direct connection string.");
  process.exit(1);
}
if (targetUrl === process.env.DATABASE_URL) {
  console.error("TARGET_DATABASE_URL is the same as DATABASE_URL; nothing to sync.");
  process.exit(1);
}

const source = new PrismaClient();
const target = new PrismaClient({ datasources: { db: { url: targetUrl } } });

const json = (value: Prisma.JsonValue | null) => (value === null ? Prisma.JsonNull : (value as Prisma.InputJsonValue));
const isDemo = (sourceUrls: string[]) => sourceUrls.length === 1 && sourceUrls[0] === "demo";

async function main() {
  const startups = await source.startup.findMany({
    where: {
      OR: [{ domain: { not: null } }, { enrichedAt: { not: null } }, { engineNote: { not: null } }, { founders: { some: {} } }, { domainChecks: { some: {} } }],
    },
    orderBy: { name: "asc" },
    include: {
      domainChecks: true,
      founders: { include: { education: true, experience: true, emails: { include: { evidence: true } } } },
    },
  });

  let updated = 0;
  let created = 0;
  let founders = 0;
  let emails = 0;
  const skipped: string[] = [];

  for (const s of startups) {
    const realFounders = s.founders.filter((f) => !isDemo(f.sourceUrls));
    const existing = await target.startup.findUnique({
      where: { name: s.name },
      select: { id: true, domain: true, founders: { select: { id: true, _count: { select: { matches: true, drafts: true, outreach: true } } } } },
    });

    const inUse = existing?.founders.some((f) => f._count.matches + f._count.drafts + f._count.outreach > 0);
    if (inUse) {
      skipped.push(`${s.name} (its founders on the target already have matches, drafts or outreach)`);
      continue;
    }
    if (s.domain) {
      const clash = await target.startup.findFirst({ where: { domain: s.domain, name: { not: s.name } }, select: { name: true } });
      if (clash) {
        skipped.push(`${s.name} (domain ${s.domain} already belongs to ${clash.name} on the target)`);
        continue;
      }
    }

    const fields = {
      domain: s.domain,
      website: s.website,
      sector: s.sector,
      stage: s.stage,
      city: s.city,
      foundedYear: s.foundedYear,
      investors: s.investors,
      description: s.description,
      whyIWantToWorkHere: s.whyIWantToWorkHere,
      hiring: s.hiring,
      sourceUrls: s.sourceUrls,
      country: s.country,
      engineNote: s.engineNote,
      enrichedAt: s.enrichedAt,
      companyEmail: s.companyEmail,
      companyEmailSource: s.companyEmailSource,
    };

    console.log(
      `${existing ? "update" : "create"}  ${s.name.padEnd(28)} domain=${s.domain ?? "-"}  founders=${realFounders.length}  emails=${realFounders.reduce((n, f) => n + f.emails.length, 0)}`,
    );
    if (existing) updated++;
    else created++;
    founders += realFounders.length;
    emails += realFounders.reduce((n, f) => n + f.emails.length, 0);
    if (!write) continue;

    await target.$transaction(async (tx) => {
      const row = existing
        ? await tx.startup.update({ where: { id: existing.id }, data: fields, select: { id: true } })
        : await tx.startup.create({ data: { name: s.name, ...fields }, select: { id: true } });

      await tx.founder.deleteMany({ where: { startupId: row.id } });
      await tx.domainCheck.deleteMany({ where: { startupId: row.id } });

      for (const d of s.domainChecks) {
        const { id: _id, startupId: _sid, ...rest } = d;
        void _id;
        void _sid;
        await tx.domainCheck.create({ data: { ...rest, startupId: row.id } });
      }

      for (const f of realFounders) {
        await tx.founder.create({
          data: {
            startupId: row.id,
            name: f.name,
            firstName: f.firstName,
            lastName: f.lastName,
            role: f.role,
            bio: f.bio,
            location: f.location,
            hometown: f.hometown,
            interests: f.interests,
            linkedinUrl: f.linkedinUrl,
            xUrl: f.xUrl,
            personalSite: f.personalSite,
            sourceUrls: f.sourceUrls,
            foundVia: f.foundVia,
            confidence: f.confidence,
            education: { create: f.education.map(({ id: _i, founderId: _f, ...e }) => (void _i, void _f, e)) },
            experience: { create: f.experience.map(({ id: _i, founderId: _f, ...e }) => (void _i, void _f, e)) },
            emails: {
              create: f.emails.map((e) => ({
                address: e.address,
                pattern: e.pattern,
                status: e.status,
                confidence: e.confidence,
                isPrimary: e.isPrimary,
                createdAt: e.createdAt,
                evidence: {
                  create: e.evidence.map((v) => ({ type: v.type, url: v.url, snippet: v.snippet, rawResult: json(v.rawResult), checkedAt: v.checkedAt })),
                },
              })),
            },
          },
        });
      }
    }, { timeout: 60000 });
  }

  console.log(`\n${write ? "Done" : "Dry run (nothing written; add --write)"}: ${updated} startups updated, ${created} created, ${founders} founders, ${emails} email candidates.`);
  if (skipped.length) console.log(`Skipped:\n  ${skipped.join("\n  ")}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await source.$disconnect();
    await target.$disconnect();
  });
