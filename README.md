# Proofr outreach

A cold-emailing tool for students and job seekers who want to reach founders of Indian startups. It reads your CV, matches you to founders from its own database, and helps you write short, honest emails. Built so far: Part 1 (CV upload and extraction), Part 2 (startup database, add-company form, startup list), Part 3A (the engine that finds websites and founders), Part 3B (founder discovery and email finding and checking), and Parts 4-6 (matching, email drafts with test sends, and the outreach tracker).

## Stack

- Next.js (App Router) + TypeScript (strict), one repo for UI and API routes
- Tailwind CSS
- Prisma ORM + PostgreSQL (Docker locally, Neon when hosted)
- unpdf for PDF text and link extraction
- zod for validation
- Ollama running locally (model `qwen2.5:3b`), called over its HTTP API; `nomic-embed-text` for matching. With `GROQ_API_KEY` set (the hosted demo), the same chat calls go to Groq instead
- UI: shadcn/ui components (Radix), motion for animation, lucide-react icons, sonner toasts; nodemailer for test sends only

No paid APIs. Two optional free keys: `SERPER_API_KEY` (Serper free tier, 2,500 searches) and `DATA_GOV_IN_API_KEY` (MCA register). Everything runs without them.

## Local setup

Requirements: Node 20+, Docker, and [Ollama](https://ollama.com).

```bash
# 1. Postgres 16 (listens on localhost:5433)
docker compose up -d

# 2. The local models (about 1.9 GB + 270 MB); keep `ollama serve` running
ollama pull qwen2.5:3b
ollama pull nomic-embed-text   # embeddings for matching; without it, matching uses keyword overlap

# 3. Env file: copy, then set the user and password in both URLs (proofr / proofr for the Docker database)
cp .env.example .env

# 4. Install, create the tables, load the startups
npm install               # also runs prisma generate
npx prisma migrate deploy # applies every migration in prisma/migrations
npm run db:seed           # loads the 220 seed startups

# 5. Optional: run the engine (needs Ollama; SERPER_API_KEY and DATA_GOV_IN_API_KEY are optional)
npm run engine:3a -- --random 10   # websites, founders on the site, India check
npm run engine:3b -- --limit 10    # more founders, then their emails

# 6. Run the app
npm run dev               # http://localhost:3000
```

`npm run db:studio` opens Prisma Studio to inspect the data.

## How the CV pipeline works

`POST /api/cv/extract` (code in `src/lib/cv/extract/`) streams one JSON line per step as it really finishes; the processing page (`/upload/processing`) prints them in a terminal window. Code does most of the work; the local model (`qwen2.5:3b`) only gets small, focused jobs.

1. **Validate** the upload: a real PDF (checked by its `%PDF-` signature) of at most 5 MB. Fewer than 200 characters of text means a scan, which is rejected.
2. **Read the PDF** with unpdf. Links come from the PDF's link annotations too, because a clickable "LinkedIn" hides its URL there. The raw text is saved in `UserProfile.cvText`.
3. **Sections** (`sections.ts`, regex): Education, Experience / Work / Internships, Projects, Skills, Achievements / Awards, Leadership / Positions of responsibility. Wrapped lines are glued back onto their bullet.
4. **Education** (`education.ts`): code splits entries and reads years and the grade (`CGPA: 8.9/10`, `8.7 CGPA`, `Aggregate: 70%`) with regex, plus a normalised value and scale. The model is asked for institution or degree only when code cannot find them, and its answer must be written in that entry.
5. **Experience** (`experience.ts`): code splits roles and keeps every bullet word for word. One model call per role reads company, title and location and writes a one-line summary per bullet (at most 12 words) and a short role summary. A summary is kept only if it names nothing that is not in its bullet; otherwise the bullet's first clause is used.
6. **Skills** (`skills.ts`, code only): category prefixes (`ML/DL:`, `Tools:`) are stripped, lists are split on commas, slashes and brackets, names are normalised with an alias map (`node` to `Node.js`, `postgres` to `PostgreSQL`), each keyword is at most 3 words and must appear in the CV. Well-known tech named in experience and project bullets is added. Skills are grouped (Languages, Frameworks, Databases, AI / ML, Tools, Other) for display.
7. **Achievements and leadership** (`achievements.ts`): each line becomes a `UserAchievement` with the original text and a one-line summary from one model call, checked the same way.
8. **Save** (`saveExtracted.ts`) in one transaction, unverified. Interests are not extracted any more.

Without Ollama every step still runs on its code-only fallback. `npm run test:cv` runs the extractor on `test/fixtures/sample-cv.pdf` (a fictional CV) and prints the parsed JSON; it fails if a skill is longer than 3 words or not in the CV, or if a role's summaries do not match its bullets.

The user then checks everything on `/profile?verify=1`. `POST /api/profile` validates the whole profile with zod and saves it in one transaction (profile, education, experience, achievements). With `finalize: true` it also sets `verifiedAt`; matching only uses verified profiles. `institutionKey` and `companyKey` come from `src/lib/normalize.ts`.

**Profile columns.** The CV fields (`grade`, `gradeValue`, `gradeScale`, `bullets`, `bulletSummaries`, `location`, `employmentType`, `verifiedAt`, `cvText`, and the `UserAchievement` table) come from `prisma/migrations/20261208100000_profile_cv_fields/migration.sql`. It is written with `ADD COLUMN IF NOT EXISTS` / `CREATE TABLE IF NOT EXISTS`, so `npx prisma migrate deploy` applies it safely even on a database where it was run by hand before.

## Data sourcing

**Seed.** The starting pool is the companies I applied to for internships over the last 5 months: 273 entries. I removed MNCs, unicorns and non-companies by hand and kept 220 startups. They live in `prisma/seed-data/startups.ts` and are loaded once:

```bash
npm run db:seed                        # 220 read, X inserted, Y already present
npm run db:seed -- --reset-startups    # deletes every startup first (asks to confirm)
```

The seed only creates missing rows, matching names without case. It never changes an existing row, so re-running it is safe and never wipes what the engine or I filled in later. Seeded rows have `seed: own applications list` as their source.

**Growing the database.** Anyone can add a company at `/startups/new` with a name and, ideally, its website. The name must be 1 to 100 characters, and the website must be a valid http(s) URL (`krystelis.com` is accepted and gets `https://` added). The domain is stored as the hostname without `www.`, so `https://www.krystelis.com/about` becomes `krystelis.com`. A company with the same name (ignoring case) or the same domain is rejected with a link to the existing one. These rows have `added via form` as their source.

**What the engine fills later (Part 3).** The official website and domain (skipped when the form already gave one), description, sector, stage, city, founders with their education and experience, and their emails, each with the source URLs it came from. Short or ambiguous names (for example "M" or "Kedge") and companies outside India stay as they are; the engine flags them when it cannot find a clear official website.

**Status** is computed from the data, not stored:

| Status | Meaning |
|---|---|
| `imported` | name only, no domain yet |
| `domain_found` | has a domain, but no founders or description yet |
| `enriched` | has a description or founders |
| `emails_found` | at least one founder has a primary email candidate |

Set `DEMO_MASK_EMAILS=true` to show founder emails as `pa***@domain.com` in API responses. For checking the founder profile page before Part 3, `npm run db:dev-founder` adds one fake test founder to the first startup, and `npm run db:dev-founder -- --remove` deletes it.

## Engine 3A: find each startup's website, founders and country

The full design, with a workflow diagram, the scoring table and accuracy numbers, is in [docs/engine-3a.md](docs/engine-3a.md).

```bash
npm run engine:3a -- --limit 60          # startups not enriched yet, in list order
npm run engine:3a -- --random 10         # 10 random ones (printed)
npm run engine:3a -- --name "Krystelis"  # one by name (repeat --name for more)
npm run engine:3a -- --random 10 --force # include already enriched startups
npm run engine:eval                      # score the results against hand-checked answers
```

In short:

1. **Website.** Candidates come from up to two searches (`SERPER_API_KEY`, optional) and from domains guessed from the name. Every live candidate gets points for evidence such as the name in its title, India on its pages, or its registration number found in the MCA register, and loses points for a foreign language or country. The best one is accepted only if it scores high enough and clearly beats the runner-up; otherwise the startup is marked `needs_review`.
2. **MCA register (India check).** The Ministry of Corporate Affairs company data on data.gov.in (`DATA_GOV_IN_API_KEY`, free) confirms a company is registered in India when the CIN or legal name on its own site is in the register.
3. **Founders** come only from the confirmed site's own pages: its schema.org data, or the local model (Ollama) with a grounding check. A founder is kept only if their name and a founder role are written together on the page, and a college or past company only if it sits in that person's own text.
4. **Emails** published on the site go to `engine/output/<domain>.emails.json` for Part 3B.
5. Every decision and its reasons are written to `engine/output/reports/<startup>.json`. `engine/output/` is git-ignored.

**Never fetched:** LinkedIn, X, Facebook, Instagram, Crunchbase, Tracxn, Wellfound, Glassdoor and data-broker sites, because their terms forbid scraping or they sell personal data. Every request checks `robots.txt`, waits at least 1 second per site and uses a clear user-agent.

**Keys** (all optional, in `.env`): `SERPER_API_KEY` for search, `DATA_GOV_IN_API_KEY` for the MCA register. Without them the engine still runs on guessed domains. Ollama must run locally for founder extraction; without it, domains, DNS and the MCA check still work.

## Engine 3B: find more founders, then their emails

The full design, costs and test results are in [docs/engine-3b.md](docs/engine-3b.md).

```bash
npm run engine:3b                          # every startup with a domain that has no email result yet
npm run engine:3b -- --limit 10            # the first 10 of those
npm run engine:3b -- --random 10           # 10 random ones
npm run engine:3b -- --name "Krystelis"    # one by name
npm run engine:3b -- --name "Krystelis" --force       # run again even if it has results
npm run engine:3b -- --random 10 --skip-smtp          # no mailbox checks
npm run engine:eval3b                      # founder precision and recall against engine/eval/gold3b.json
```

The **Find emails** button on `/startups/[id]` runs the same thing for one startup.

1. **Stage 0, founders** (when a startup has no confirmed founder, or fewer than 2): up to 2 searches, read from the search API only; trusted news and accelerator pages if `robots.txt` allows; older copies of the site's About and Team pages from the Wayback Machine. Two independent sources (or one plus the company's own site) make a founder `confirmed`; one source makes them `likely`. At most 3 founders per startup.
2. **Stage 1, emails**: addresses published on the site and in search results, the company's address pattern learned from real addresses, guesses from that pattern, a mailbox check (`RCPT TO`, never `DATA`: no email is ever sent), a catch-all test, and Gravatar. Each email gets high, medium or low confidence with its evidence; the app shows them as Verified, Probable and Guess. With no founder email, the best published company inbox (founders@, founder@, hello@, contact@, business@, info@) is saved instead.

Mailbox checks from a home connection are often refused (many home IPs are on the Spamhaus block list); those answers are saved as `unknown`, never as valid. Reports go to `engine/output/reports/<startup>.3b.json` (git-ignored); emails are shown masked in the CLI.

## The flow: Upload, Profile, People, Emails, Tracker

| Page | What happens |
|---|---|
| `/` | Landing page (globe hero, numbers, footer). |
| `/landing-v1` | The previous landing page, kept as a backup. |
| `/upload` | Drop in a PDF (or **Fill manually instead**). |
| `/upload/processing` | The real extraction steps appear in a terminal window as they finish, with a checklist and the elapsed time. On error: **Retry** or **Fill manually**. |
| `/profile?verify=1` | The profile as a clean page: header, education timeline with grades, an experience table whose rows open to every bullet and its one-line summary, grouped skill keywords, and achievements / leadership one-liners. Every card has its own Edit. **Everything looks right** leads to one question card at a time (target role, sectors, city or remote, startup stage), only for answers that are missing, then **Finalize profile and find my people**. |
| `/profile` | The same page later, with a preferences card and Edit everywhere. |
| `/people` | Ranked founders: role, startup, city, where they were found (Company site / Site data / Search / News / Archive / Accelerator / Manual, plus a "Likely" chip when only one source names them), score bar with a Strong / Good / Weak label, shared-fact chips, a one-line reason and an email badge (Verified / Probable / Guess / Company inbox). Filters: sector, label, has email. **Re-rank** runs matching again. |
| `/people/[id]` | The founder profile with a "Why this match" table whose points add up to the score, and **Write email**. |
| `/emails` | Drafts per founder (first email and 3 follow-ups). The first draft streams in from the local model. Edit, Regenerate, Save, Copy, and **Send test to myself**. |
| `/tracker` | A board by status with counters (contacted, replied, reply rate, follow-ups due today), a status dropdown, **Mark replied**, **Write follow-up**, and a timeline drawer. |

Old links still work: `/onboarding` redirects to `/upload`, `/background` to `/profile`, `/founders/:id` to `/people/:id`. Every page after the landing page uses the dark theme.

## How matching scores (Part 4)

Code: `src/lib/matching/`. `score.ts` is a pure function, `scoreFounder(userFacts, founder)`, that returns the score, the points per signal and the shared facts.

| Signal | Points | Rule |
|---|---|---|
| Same college | 25 | Same institution key (`normalize.ts`, plus a 0.9 string-similarity fallback). 20 points, +5 if the years overlap |
| Same past company | 20 | Same company key |
| Skills ↔ startup fit | 20 | Cosine similarity of `nomic-embed-text` embeddings (your skills vs. the startup's description, sector and founder bios), scaled 0.55 → 0 and 0.70 → 20. Without Ollama: 5 points per skill found in the startup's text, directly or through a small synonym map (node ↔ backend, react ↔ frontend, ml ↔ ai) |
| Sector match | 15 | One of your sectors is the startup's sector: 15. Related (in its description, or a neighbouring sector): 8 |
| Role fit | 10 | SDE / AI / Data: CTO or tech co-founder 10, CEO or founder 6. Product: CEO or founder 10, CTO 6. No answer: 5 |
| Location | 5 | Same city 5 (Delhi, Noida and Gurugram count as NCR), remote OK 3 |
| Reachability | 5 | Primary email confidence high 5, medium 3, low 1, none 0 |

`rank.ts` drops startups flagged `not_india`, scores every founder, sorts by score, then email confidence, then the number of shared facts, and keeps at most 2 founders per startup in the top 20. Labels: Strong 70+, Good 40-69, Weak under 40 (still shown). Each run replaces the user's `Match` rows (score, breakdown JSON, reason, rank). Embeddings are cached per startup in memory and in `.cache/embeddings.json` (git-ignored); the log says which mode ran (`[matching] skills fit mode: embeddings` or `keywords`).

`reason.ts` builds the one-line reason from a template that only uses shared facts ("You both studied at IIT Delhi, and their team works with React, which you know."). With `MATCH_SMOOTH_REASONS=true` the local model rewords the top 20 after the response is sent, and a reworded line is kept only if every college, company and skill in it is a shared fact. It is off by default: with `qwen2.5:3b` the reworded lines passed the check but often read worse than the template.

## Email grounding (Part 5)

Code: `src/lib/emails/`. Every first email has the same short, scannable format (`template.ts`): subject `Internship at <Startup> - <Your name>`, a greeting, one opening line (who you are and what the startup does), one "We're both from..." line only for a shared college or past company, "A bit of what I've done:" with 2-3 pointers (your strongest CV results with their real numbers, preferring ones that fit the startup), an optional fit line, your graduation line, "Can you help me with this?", "Attaching my resume." and a signature with your LinkedIn and GitHub when the profile has them. City, sector and skill overlaps stay in the match score and are never written as "shared". The code builds this draft from the facts; the local model may only reword the opening, the pointers and the fit line (JSON `{subject, body}`, validated with zod), and the fixed lines are put back from code. Follow-ups (day 3, 7, 14) are 2-4 short lines with the same signature.

Every draft is checked before it is shown as final:

- every number, every well-known company or college (Google, Razorpay, IIT...), every college-like phrase and every capitalised name in the body must appear in the inputs;
- every number in a pointer must be in your CV, and no line may claim a weak shared fact ("we're both in Bengaluru", "we share an interest in Python");
- length (under about 110 words above the signature), placeholders like `[Name]`, em dashes, stock phrases ("I hope this finds you well", "I came across your profile"), buzzwords and emojis;
- sentences with flattery ("impressed", "amazing") are dropped.

A failed draft is regenerated once with the reasons; if it fails again, or Ollama is down, a template email built only from the facts is used. The facts the final email uses are saved in `EmailDraft.factsUsed` and shown as chips under the editor. The check catches invented names and numbers, not every wrong claim (a small model can still write "currently interning" about a past internship), which is why you review every email before sending.

## Test sends only

`sendTest.ts` has no "to" parameter: it can only send to `TEST_RECIPIENT`, with the subject prefixed `[TEST → founder name]`. Founders are never emailed. Without SMTP settings the button offers **Download .eml** (addressed to you) and **Open in mail app** (a `mailto:` to yourself) instead. Any test send marks the draft `test_sent` and updates the tracker.

## Outreach tracker (Part 6)

Code: `src/lib/outreach/`. Writing a draft creates an `Outreach` row (`not_contacted`). Status flow: `not_contacted` → `test_sent` (or `sent`, marked by hand) → `follow_up_due` (automatic when the follow-up date has passed with no reply) → `replied` → `meeting` → `closed`. After the first email the next follow-up is due 3 days later, then 7 and 14 days after the first email. Every change adds an `OutreachEvent`, shown as the timeline.

## Environment variables for Parts 4-6

| Variable | Use |
|---|---|
| `OLLAMA_MODEL` | Local chat model for CV extraction, emails and optional reason wording, e.g. `qwen2.5:3b` |
| `GROQ_API_KEY` | Use Groq's hosted API instead of Ollama for the same calls (free key from [console.groq.com](https://console.groq.com/keys)). Server-only |
| `GROQ_MODEL` | Groq chat model, default `openai/gpt-oss-120b` |
| `LLM_PROVIDER` | `ollama` or `groq` to force one; empty = Groq when `GROQ_API_KEY` is set, else Ollama |
| `OLLAMA_EMBED_MODEL` | Embedding model, default `nomic-embed-text` |
| `MATCH_FIT_MODE` | `keywords` to skip embeddings |
| `MATCH_SMOOTH_REASONS` | `true` to reword the top 20 reasons with the model |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | SMTP for test sends, e.g. Gmail `smtp.gmail.com`, `587`, your address and an [app password](https://support.google.com/accounts/answer/185833) |
| `TEST_RECIPIENT` | The only address test emails go to (yours) |
| `NEXT_PUBLIC_DEMO_MODE` | `true` on the hosted demo: founder emails show as `an***@domain.com`, each browser gets its own private profile, and Enrich, Find emails and test sends are switched off, because they need the search keys and SMTP on your own machine. Leave it unset locally |
| `NEXT_PUBLIC_HOSTED_AI` | `true` on the hosted demo when `GROQ_API_KEY` is set: CV extraction and email drafts are switched back on. Without it they show "AI features run locally" |

## Demo data

Before the engine has found founders, 9 fake founders (on existing seeded startups, with `firstname@example.com` emails) let you try every page. Some share IIT Delhi, GGSIPU or Razorpay with a typical CS student CV, some share nothing, one has no email, one has no education, experience or bio.

```bash
npm run db:seed-demo              # add them (safe to re-run)
npm run db:seed-demo -- --remove  # delete exactly those rows, with their matches, drafts and outreach
```

They are marked with `sourceUrls: ["demo"]` and shown with a "Demo" badge. Startups are never changed.

## Hosted demo

The hosted copy (Vercel + Neon, free tier) runs with `NEXT_PUBLIC_DEMO_MODE=true`. Founder emails show masked (`po***@domain.com`). There is no login, so each browser gets a random id in an httpOnly cookie (`src/proxy.ts`) and its own user: one visitor's CV, email and phone are never shown to another.

With `GROQ_API_KEY` and `NEXT_PUBLIC_HOSTED_AI=true`, CV extraction and email drafts run on Groq (`openai/gpt-oss-120b` by default). A CV takes a few seconds, and the same code checks every answer as with Ollama. Matching uses keyword overlap there, because embeddings need Ollama. Enrich, Find emails and test sends stay off with the note "AI features run locally — see README", because they need the search keys and outgoing port 25, which Vercel blocks. The free Groq tier allows about 8,000 tokens a minute; when a request hits the limit, the app waits as long as Groq asks (up to 20 s) and tries again.

On Vercel, set `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) to the Neon connection strings, and `GROQ_API_KEY`. `NEXT_PUBLIC_DEMO_MODE=true` and `NEXT_PUBLIC_HOSTED_AI=true` come from the tracked `.env.production`. Without `GROQ_API_KEY`, CV extraction still runs on its code-only rules and drafts use the template.

The engine only runs locally, so its results (domains, founders, emails) start out only in the local database. Copy them to Neon after an engine run. The command prints what would change; add `--write` to apply it. It matches startups by name, replaces each startup's founders on Neon (safe to re-run), and never copies users, profiles, drafts or demo founders:

```bash
TARGET_DATABASE_URL="<Neon direct URL>" npm run db:sync-hosted            # dry run
TARGET_DATABASE_URL="<Neon direct URL>" npm run db:sync-hosted -- --write
```

## Limitations so far

- Scanned or image-only PDFs are rejected. There is no OCR.
- Locally the LLM runs through Ollama, and extraction takes about a minute on a laptop. Hosted, it runs on Groq's free tier, which caps tokens per minute, so many visitors at once will wait or fall back to the code-only results and template emails.
- Single demo user, no login.
- Mailbox checks from a home IP are mostly answered "unknown"; a small server with a clean IP and reverse DNS is needed for real verification.
