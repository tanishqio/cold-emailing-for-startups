// Dev only. Adds one obviously fake founder to the first startup so the founder
// profile page can be checked before the engine (Part 3) exists.
//   npm run db:dev-founder              add it
//   npm run db:dev-founder -- --remove  delete it again
import { db } from "@/lib/db";
import { companyKey, institutionKey } from "@/lib/normalize";

// Every test founder's bio starts with this, which is how --remove finds them.
const TEST_MARKER = "[TEST DATA]";

async function addTestFounder() {
  const existing = await db.founder.findFirst({ where: { bio: { startsWith: TEST_MARKER } } });
  if (existing) {
    console.log(`Test founder already exists (id ${existing.id}). Nothing added.`);
    return;
  }

  const startup = await db.startup.findFirst({ orderBy: { name: "asc" } });
  if (!startup) {
    console.log("No startups in the database. Run npm run db:seed first.");
    return;
  }

  const founder = await db.founder.create({
    data: {
      startupId: startup.id,
      name: "Test Founder",
      firstName: "Test",
      lastName: "Founder",
      role: "CEO",
      bio: `${TEST_MARKER} Fake founder created by npm run db:dev-founder. Not a real person.`,
      location: "Bengaluru",
      interests: ["chess", "open source"],
      personalSite: "https://example.com",
      sourceUrls: ["https://example.com/team"],
      education: {
        create: {
          institution: "Indian Institute of Technology, Delhi",
          institutionKey: institutionKey("Indian Institute of Technology, Delhi"),
          degree: "B.Tech",
          field: "Computer Science",
          startYear: 2010,
          endYear: 2014,
        },
      },
      experience: {
        create: {
          company: "Razorpay Software Pvt. Ltd.",
          companyKey: companyKey("Razorpay Software Pvt. Ltd."),
          title: "Software Engineer",
          startDate: "Jul 2014",
          endDate: "Mar 2018",
        },
      },
      // example.com is reserved and cannot receive mail, so this is safe to show.
      emails: {
        create: { address: "test.founder@example.com", status: "unknown", confidence: "low", isPrimary: true },
      },
    },
  });
  console.log(`Added test founder ${founder.id} to "${startup.name}".`);
}

async function removeTestFounders() {
  // Education, experience and emails are deleted with the founder (onDelete: Cascade).
  const { count } = await db.founder.deleteMany({ where: { bio: { startsWith: TEST_MARKER } } });
  console.log(`Removed ${count} test founder(s).`);
}

const run = process.argv.includes("--remove") ? removeTestFounders : addTestFounder;

run()
  .catch((error) => {
    console.error("Failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
