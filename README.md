# Proofr outreach

A cold-emailing tool for students and job seekers who want to reach founders of Indian startups. It reads your CV, matches you to founders from its own database, and helps you write short, honest emails. Built so far: Part 1 (project setup, CV upload and extraction) and Part 2 (startup database seed, add-company form, startup list and founder profile view).

## Stack

- Next.js (App Router) + TypeScript (strict), one repo for UI and API routes
- Tailwind CSS
- Prisma ORM + PostgreSQL (Docker locally, Neon when hosted)
- unpdf for PDF text and link extraction
- zod for validation
- Ollama running locally (default model `qwen2.5:7b`), called over its HTTP API

No paid APIs and no API keys.

## Local setup

Requirements: Node 20+, Docker, and [Ollama](https://ollama.com).

```bash
# 1. Postgres 16 (listens on localhost:5433)
docker compose up -d

# 2. The local model (about 4.7 GB)
ollama pull qwen2.5:7b

# 3. Env file: copy, then set the user and password in both URLs (proofr / proofr for the Docker database)
cp .env.example .env

# 4. Install, create the tables, run
npm install          # also runs prisma generate
npm run db:migrate
npm run db:seed      # loads the 220 seed startups
npm run dev          # http://localhost:3000
```

`npm run db:studio` opens Prisma Studio to inspect the data.

## How the CV pipeline works

`POST /api/cv` (code in `src/lib/cv/`):

1. **Validate** the upload: it must be a real PDF (checked by its `%PDF-` signature, not just the name) and 5 MB or smaller.
2. **Extract text and links** with unpdf. The pages are merged into one text. Links come from the PDF's link annotations, because a clickable word like "LinkedIn" hides its URL there and not in the text.
3. **Detect scans**: if there are fewer than 200 non-space characters, stop and ask for a text-based PDF.
4. **Regex facts**: emails, Indian and international phone numbers, and URLs, taken from the text plus the annotation links (including `mailto:` and `tel:`). URLs are de-duplicated and classified as linkedin, github, portfolio or other.
5. **LLM extraction**: the CV text and link list go to Ollama's `/api/chat` with temperature 0. The JSON schema, generated from a zod schema, is the output format. The prompt says to copy only what is written and never invent.
6. **Validate** the LLM reply with zod and retry once if it is invalid. If it is still invalid, or Ollama is down or times out, `llmStatus` is set to `failed` and the flow continues with regex facts only.
7. **Merge**: contact details (email, phone, links) always come from regex and annotations, never from the LLM.
8. **Save** a `CvUpload` row (raw text, links, both fact sets, status, model, duration). The PDF file itself is not stored.

The user then edits the facts and answers seven short questions on the confirm screen. `POST /api/profile` validates the result and saves it in one transaction: it upserts `UserProfile` and replaces the `UserEducation` and `UserExperience` rows. `institutionKey` and `companyKey` come from `src/lib/normalize.ts`, which turns "Indian Institute of Technology, Delhi" into `iit delhi`, for example.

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

Set `DEMO_MASK_EMAILS=true` to show founder emails as `p***@domain.com` in API responses. For checking the founder profile page before Part 3, `npm run db:dev-founder` adds one fake test founder to the first startup, and `npm run db:dev-founder -- --remove` deletes it.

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

## Limitations so far

- Scanned or image-only PDFs are rejected. There is no OCR.
- The LLM runs locally through Ollama only. Extraction takes up to a minute on a laptop, and a hosted deployment would need its own Ollama server.
- Single demo user, no login.
- Projects, achievements, grades and job locations are extracted and kept in `CvUpload.llmFacts`, but they are not part of the saved profile, because the schema has no columns for them.
