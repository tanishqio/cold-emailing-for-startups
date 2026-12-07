// Demo data for building and testing the People, Emails and Tracker pages before the engine
// has found real founders. Adds 9 fake founders to existing seeded startups.
//   npm run db:seed-demo              add them (safe to re-run)
//   npm run db:seed-demo -- --remove  delete exactly these rows again
//
// Every demo founder has sourceUrls ["demo"], which is how --remove finds them. Their education,
// experience, emails, matches, drafts and outreach rows are deleted with them (onDelete: Cascade).
// Startups are only read, never changed. Emails use example.com, which cannot receive mail.
import { db } from "@/lib/db";
import { companyKey, institutionKey } from "@/lib/normalize";

const DEMO_SOURCE = "demo";

type DemoFounder = {
  startup: string; // an existing seeded startup, matched by name
  name: string;
  role: string;
  bio?: string;
  location?: string;
  education?: { institution: string; degree?: string; startYear?: number; endYear?: number }[];
  experience?: { company: string; title?: string; startDate?: string; endDate?: string }[];
  email?: { confidence: "high" | "medium" | "low"; status: string };
};

// A mix for a typical CS student CV (IIT Delhi or GGSIPU, an internship at Razorpay or Flipkart):
// some share a college or company, some share nothing, some have no email, education or bio.
const FOUNDERS: DemoFounder[] = [
  {
    startup: "Alchemyst AI",
    name: "Ananya Sharma",
    role: "Co-founder & CTO",
    bio: "Leads engineering at Alchemyst AI. The team builds the retrieval and storage layer with TypeScript, Node.js and PostgreSQL.",
    location: "Bengaluru",
    education: [{ institution: "Indian Institute of Technology, Delhi", degree: "B.Tech Computer Science", startYear: 2012, endYear: 2016 }],
    experience: [{ company: "Razorpay", title: "Software Engineer", startDate: "2016", endDate: "2021" }],
    email: { confidence: "high", status: "published" },
  },
  {
    startup: "Alchemyst AI",
    name: "Rohan Mehta",
    role: "Co-founder & CEO",
    education: [{ institution: "Indian Institute of Management Ahmedabad", degree: "MBA", startYear: 2014, endYear: 2016 }],
    experience: [{ company: "McKinsey & Company", title: "Associate" }],
    email: { confidence: "medium", status: "smtp_valid" },
  },
  {
    // A third founder at the same startup: diversity keeps at most two of them in the top 20.
    startup: "Alchemyst AI",
    name: "Ishaan Kapoor",
    role: "Co-founder",
    education: [{ institution: "IIT Delhi", degree: "B.Tech", startYear: 2013, endYear: 2017 }],
    email: { confidence: "low", status: "catch_all" },
  },
  {
    startup: "Infergent Labs",
    name: "Kavya Iyer",
    role: "Co-founder & CTO",
    bio: "Kavya leads engineering at Infergent Labs, where the team ships Python and React apps on top of LLMs.",
    location: "Delhi",
    education: [{ institution: "Guru Gobind Singh Indraprastha University", degree: "B.Tech", startYear: 2015, endYear: 2019 }],
    experience: [{ company: "Flipkart", title: "SDE 2", startDate: "2019", endDate: "2023" }],
    email: { confidence: "high", status: "published" },
  },
  {
    startup: "Wayam",
    name: "Aditya Rao",
    role: "Co-founder & CTO",
    bio: "Aditya builds agent systems at Wayam with Python and cloud infrastructure on AWS.",
    location: "Bengaluru",
    education: [{ institution: "IIT Delhi", degree: "B.Tech Computer Science", startYear: 2019, endYear: 2023 }],
    experience: [{ company: "Microsoft India", title: "Software Engineer", startDate: "2023", endDate: "2024" }],
    email: { confidence: "high", status: "smtp_valid" },
  },
  {
    // Shares nothing with the student and has no email: should rank low, labelled honestly.
    startup: "Swish",
    name: "Arjun Nair",
    role: "Founder & CEO",
    education: [{ institution: "BITS Pilani", degree: "B.E.", startYear: 2010, endYear: 2014 }],
    experience: [{ company: "Zomato", title: "Product Manager" }],
  },
  {
    startup: "Qneuro",
    name: "Meera Krishnan",
    role: "Co-founder",
    bio: "Works on deep learning models for brain MRI analysis.",
    education: [{ institution: "IIT Madras", degree: "M.Tech", startYear: 2016, endYear: 2018 }],
    email: { confidence: "low", status: "catch_all" },
  },
  {
    startup: "Zuperr",
    name: "Vikram Singh",
    role: "CTO",
    education: [{ institution: "Delhi Technological University", degree: "B.Tech", startYear: 2014, endYear: 2018 }],
    experience: [{ company: "Paytm", title: "Backend Engineer", startDate: "2018", endDate: "2022" }],
    email: { confidence: "medium", status: "smtp_valid" },
  },
  {
    // No education, experience or bio at all: the pages must still render.
    startup: "Credsetu",
    name: "Sneha Gupta",
    role: "Founder & CEO",
    email: { confidence: "low", status: "unknown" },
  },
];

async function addDemoFounders() {
  let added = 0;
  for (const f of FOUNDERS) {
    const startup = await db.startup.findFirst({
      where: { name: { equals: f.startup, mode: "insensitive" } },
      select: { id: true, name: true },
    });
    if (!startup) {
      console.log(`Skipped ${f.name}: startup "${f.startup}" not found (run npm run db:seed first).`);
      continue;
    }
    const exists = await db.founder.findFirst({
      where: { startupId: startup.id, name: f.name, sourceUrls: { has: DEMO_SOURCE } },
      select: { id: true, firstName: true, emails: { select: { id: true } } },
    });
    if (exists) {
      // Re-running restores a demo email if something removed it (the engine may re-check a startup's emails).
      if (f.email && exists.emails.length === 0) {
        await db.emailCandidate.create({
          data: {
            founderId: exists.id,
            address: `${exists.firstName.toLowerCase()}@example.com`,
            status: f.email.status,
            confidence: f.email.confidence,
            isPrimary: true,
          },
        });
        console.log(`Restored the demo email for ${f.name}.`);
      }
      continue;
    }

    const [firstName, ...rest] = f.name.split(" ");
    await db.founder.create({
      data: {
        startupId: startup.id,
        name: f.name,
        firstName,
        lastName: rest.join(" ") || null,
        role: f.role,
        bio: f.bio ?? null,
        location: f.location ?? null,
        interests: [],
        sourceUrls: [DEMO_SOURCE],
        education: {
          create: (f.education ?? []).map((e) => ({
            institution: e.institution,
            institutionKey: institutionKey(e.institution),
            degree: e.degree ?? null,
            startYear: e.startYear ?? null,
            endYear: e.endYear ?? null,
          })),
        },
        experience: {
          create: (f.experience ?? []).map((e) => ({
            company: e.company,
            companyKey: companyKey(e.company),
            title: e.title ?? null,
            startDate: e.startDate ?? null,
            endDate: e.endDate ?? null,
          })),
        },
        emails: f.email
          ? {
              create: {
                address: `${firstName.toLowerCase()}@example.com`,
                status: f.email.status,
                confidence: f.email.confidence,
                isPrimary: true,
              },
            }
          : undefined,
      },
    });
    added++;
    console.log(`Added ${f.name} (${f.role}) to ${startup.name}.`);
  }
  console.log(`${added} demo founder(s) added, ${FOUNDERS.length - added} already there or skipped.`);
}

async function removeDemoFounders() {
  const { count } = await db.founder.deleteMany({ where: { sourceUrls: { has: DEMO_SOURCE } } });
  console.log(`Removed ${count} demo founder(s) and their education, experience, emails, matches, drafts and outreach.`);
}

const run = process.argv.includes("--remove") ? removeDemoFounders : addDemoFounders;

run()
  .catch((error) => {
    console.error("Failed:", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
