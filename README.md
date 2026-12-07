# Proofr outreach

A cold-emailing tool for students and job seekers who want to reach founders of Indian startups. It reads your CV, matches you to founders from its own database, and helps you write short, honest emails. Built so far: Part 1 (CV upload and extraction), Part 2 (startup database, add-company form, startup list), Part 3A (the engine that finds websites and founders), and Parts 4-6 (matching, email drafts with test sends, and the outreach tracker).

## Stack

- Next.js (App Router) + TypeScript (strict), one repo for UI and API routes
- Tailwind CSS
- Prisma ORM + PostgreSQL (Docker locally, Neon when hosted)
- unpdf for PDF text and link extraction
- zod for validation
- Ollama running locally (default model `qwen2.5:7b`), called over its HTTP API; `nomic-embed-text` for matching
- UI: shadcn/ui components (Radix), motion for animation, lucide-react icons, sonner toasts; nodemailer for test sends only

No paid APIs and no API keys.

## Local setup

Requirements: Node 20+, Docker, and [Ollama](https://ollama.com).

```bash
# 1. Postgres 16 (listens on localhost:5433)
docker compose up -d

# 2. The local models (about 4.7 GB + 270 MB)
ollama pull qwen2.5:7b
ollama pull nomic-embed-text   # embeddings for matching; without it, matching uses keyword overlap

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

## The flow: Background → People → Emails → Tracker

| Page | What happens |
|---|---|
| `/` | Landing page. |
| `/background` | Upload the CV. The facts appear as chips (education, companies, skills, interests) that you can remove or add to. Three questions: target role, sectors you like, preferred city or remote. **Find my people** saves the profile and runs matching. |
| `/people` | Ranked founders: role, startup, city, where they were found (Company site / News / Search / Manual), score bar with a Strong / Good / Weak label, shared-fact chips, a one-line reason and an email badge. Filters: sector, label, has email. **Re-rank** runs matching again. |
| `/people/[id]` | The founder profile with a "Why this match" table whose points add up to the score, and **Write email**. |
| `/emails` | Drafts per founder (first email and 3 follow-ups). The first draft streams in from the local model. Edit, Regenerate, Save, Copy, and **Send test to myself**. |
| `/tracker` | A board by status with counters (contacted, replied, reply rate, follow-ups due today), a status dropdown, **Mark replied**, **Write follow-up**, and a timeline drawer. |

Old links still work: `/onboarding` and `/profile` redirect to `/background`, `/founders/:id` to `/people/:id`.

## How matching scores (Part 4)

Code: `src/lib/matching/`. `score.ts` is a pure function, `scoreFounder(userFacts, founder)`, that returns the score, the points per signal and the shared facts.

| Signal | Points | Rule |
|---|---|---|
| Same college | 25 | Same institution key (`normalize.ts`, plus a 0.9 string-similarity fallback). 20 points, +5 if the years overlap |
| Same past company | 20 | Same company key |
| Skills ↔ startup fit | 20 | Cosine similarity of `nomic-embed-text` embeddings (your skills + interests vs. the startup's description, sector and founder bios), scaled 0.55 → 0 and 0.70 → 20. Without Ollama: 5 points per skill found in the startup's text, directly or through a small synonym map (node ↔ backend, react ↔ frontend, ml ↔ ai) |
| Sector match | 15 | One of your sectors is the startup's sector: 15. Related (in its description, or a neighbouring sector): 8 |
| Role fit | 10 | SDE / AI / Data: CTO or tech co-founder 10, CEO or founder 6. Product: CEO or founder 10, CTO 6. No answer: 5 |
| Location | 5 | Same city 5 (Delhi, Noida and Gurugram count as NCR), remote OK 3 |
| Reachability | 5 | Primary email confidence high 5, medium 3, low 1, none 0 |

`rank.ts` drops startups flagged `not_india`, scores every founder, sorts by score, then email confidence, then the number of shared facts, and keeps at most 2 founders per startup in the top 20. Labels: Strong 70+, Good 40-69, Weak under 40 (still shown). Each run replaces the user's `Match` rows (score, breakdown JSON, reason, rank). Embeddings are cached per startup in memory and in `.cache/embeddings.json` (git-ignored); the log says which mode ran (`[matching] skills fit mode: embeddings` or `keywords`).

`reason.ts` builds the one-line reason from a template that only uses shared facts ("You both studied at IIT Delhi, and their team works with React, which you know."). With `MATCH_SMOOTH_REASONS=true` the local model rewords the top 20 after the response is sent, and a reworded line is kept only if every college, company and skill in it is a shared fact. It is off by default: with `qwen2.5:3b` the reworded lines passed the check but often read worse than the template.

## Email grounding (Part 5)

Code: `src/lib/emails/`. The model gets your profile, the founder, the startup and the shared facts, and must return JSON `{subject, body}` (validated with zod): subject under 8 words, body 80-120 words, at least one shared fact, one specific thing from the startup's description, one small ask (a 15-minute chat or whether they hire interns), no flattery. Follow-ups (day 3, 7, 14) are 40-60 words and add one detail the earlier emails did not use.

Every draft is checked before it is shown as final:

- every number, every well-known company or college (Google, Razorpay, IIT...), every college-like phrase and every capitalised name in the body must appear in the inputs;
- length, placeholders like `[Name]`, and that at least one shared fact is mentioned;
- sentences with flattery ("impressed", "amazing") are dropped.

A failed draft is regenerated once with the reasons; if it fails again, or Ollama is down, a template email built only from the facts is used. The facts the final email uses are saved in `EmailDraft.factsUsed` and shown as chips under the editor. The check catches invented names and numbers, not every wrong claim (a small model can still write "currently interning" about a past internship), which is why you review every email before sending.

## Test sends only

`sendTest.ts` has no "to" parameter: it can only send to `TEST_RECIPIENT`, with the subject prefixed `[TEST → founder name]`. Founders are never emailed. Without SMTP settings the button offers **Download .eml** (addressed to you) and **Open in mail app** (a `mailto:` to yourself) instead. Any test send marks the draft `test_sent` and updates the tracker.

## Outreach tracker (Part 6)

Code: `src/lib/outreach/`. Writing a draft creates an `Outreach` row (`not_contacted`). Status flow: `not_contacted` → `test_sent` (or `sent`, marked by hand) → `follow_up_due` (automatic when the follow-up date has passed with no reply) → `replied` → `meeting` → `closed`. After the first email the next follow-up is due 3 days later, then 7 and 14 days after the first email. Every change adds an `OutreachEvent`, shown as the timeline.

## Environment variables for Parts 4-6

| Variable | Use |
|---|---|
| `OLLAMA_MODEL` | Chat model for emails (and optional reason wording), e.g. `qwen2.5:3b` |
| `OLLAMA_EMBED_MODEL` | Embedding model, default `nomic-embed-text` |
| `MATCH_FIT_MODE` | `keywords` to skip embeddings |
| `MATCH_SMOOTH_REASONS` | `true` to reword the top 20 reasons with the model |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | SMTP for test sends, e.g. Gmail `smtp.gmail.com`, `587`, your address and an [app password](https://support.google.com/accounts/answer/185833) |
| `TEST_RECIPIENT` | The only address test emails go to (yours) |
| `NEXT_PUBLIC_DEMO_MODE` | `true` on the hosted demo: founder emails show as `an***@domain.com` |

## Demo data

Before the engine has found founders, 9 fake founders (on existing seeded startups, with `firstname@example.com` emails) let you try every page. Some share IIT Delhi, GGSIPU or Razorpay with a typical CS student CV, some share nothing, one has no email, one has no education, experience or bio.

```bash
npm run db:seed-demo              # add them (safe to re-run)
npm run db:seed-demo -- --remove  # delete exactly those rows, with their matches, drafts and outreach
```

They are marked with `sourceUrls: ["demo"]` and shown with a "Demo" badge. Startups are never changed.

## Limitations so far

- Scanned or image-only PDFs are rejected. There is no OCR.
- The LLM runs locally through Ollama only. Extraction takes up to a minute on a laptop, and a hosted deployment would need its own Ollama server.
- Single demo user, no login.
- Projects, achievements, grades and job locations are extracted and kept in `CvUpload.llmFacts`, but they are not part of the saved profile, because the schema has no columns for them.
