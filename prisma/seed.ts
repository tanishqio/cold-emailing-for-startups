// npm run db:seed                        add the 220 seed startups (safe to re-run)
// npm run db:seed -- --reset-startups    delete every startup first, after confirmation
import { createInterface } from "node:readline/promises";
import { db } from "@/lib/db";
import { findExistingStartup } from "@/lib/startups/addStartup";
import { SEED_STARTUPS } from "./seed-data/startups";

const SEED_SOURCE = "seed: own applications list";

async function seedStartups() {
  let inserted = 0;
  let present = 0;

  for (const raw of SEED_STARTUPS) {
    const name = raw.trim();
    // Only creates missing rows. Existing rows are never touched, so anything the
    // engine or I filled in later stays as it is.
    if (await findExistingStartup(name)) {
      present++;
      continue;
    }
    await db.startup.create({ data: { name, sourceUrls: [SEED_SOURCE] } });
    inserted++;
  }

  console.log(`${SEED_STARTUPS.length} read, ${inserted} inserted, ${present} already present`);
}

// Deletes all startups. Founders, emails, evidence, domain checks, matches,
// drafts and outreach go with them through onDelete: Cascade.
async function resetStartups(): Promise<boolean> {
  const count = await db.startup.count();
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(
    `This deletes all ${count} startups and their founders, emails, matches, drafts and outreach. Type "yes" to continue: `,
  );
  rl.close();

  if (answer.trim().toLowerCase() !== "yes") {
    console.log("Cancelled. Nothing was deleted.");
    return false;
  }
  const { count: deleted } = await db.startup.deleteMany();
  console.log(`Deleted ${deleted} startups.`);
  return true;
}

async function main() {
  // npm passes "-- --reset-startups" through as an argument. PowerShell's npm
  // wrapper drops the "--", and npm then hands the flag over as npm_config_reset_startups.
  const reset = process.argv.includes("--reset-startups") || process.env.npm_config_reset_startups === "true";
  if (reset) {
    const confirmed = await resetStartups();
    if (!confirmed) return;
  }
  await seedStartups();
}

main()
  .catch((error) => {
    console.error("Seed failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
