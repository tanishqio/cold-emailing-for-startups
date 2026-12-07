# Engine 3B: find founders and their emails

3B starts from 3A's output: a confirmed domain, its mail servers (MX) and the emails
published on the company's own site. It has two stages:

- **Stage 0, find founders**: only for startups whose own site named no founder.
- **Stage 1, the email ladder** (E1-E9 from `Part3_Engine_Plan.md`), for every
  confirmed, likely or hand-added founder.

Code: `src/lib/engine/` (`findEmails.ts` runs both stages). Batch: `npm run engine:3b`.
One startup: the **Find emails** button on `/startups/[id]`. Reports:
`engine/output/reports/<startup>.3b.json` (git-ignored).

## The workflow

```mermaid
flowchart TD
    A[Startup with a confirmed domain from 3A] --> Q{Confirmed or hand-added founder,<br/>and 2+ founders already?}
    Q -- yes --> L
    Q -- no --> F2[F2: up to 2 searches<br/>'name founder OR co-founder OR CEO'<br/>'LEGAL NAME director founder'<br/>read titles + snippets from the API only]
    F2 --> R2{about OUR company?<br/>domain, MCA legal name, city,<br/>or 2+ description words}
    R2 -- no --> X[dropped: same-name company]
    R2 -- yes --> G2[titles parsed by code:<br/>'Name - Founder & CEO - Company'<br/>snippets: local model + word-for-word quote<br/>code grounds every claim]
    G2 --> C1{confirmed?}
    C1 -- no --> F3[F3: trusted pages from the same results<br/>news, accelerators, startupindia.gov.in<br/>robots.txt allowed]
    F3 --> C2{confirmed?}
    C2 -- no --> F4[F4: Wayback Machine copies of<br/>the company's own /about and /team]
    F4 --> C3[decide: confirmed / likely / dropped]
    C1 -- yes --> S[(save founders, max 3)]
    C2 -- yes --> S
    C3 --> S
    S --> L[Stage 1]
    L --> E1[E1: emails published on the site]
    E1 --> E2[E2: one search '@domain'<br/>every real address at the domain]
    E2 --> E3[E3: learn the pattern<br/>first.last, first, flast ...]
    E3 --> E4[E4: candidates<br/>pattern known: 1-2, else 8 formats<br/>likely founder: top 3]
    E4 --> E7[E7: catch-all test<br/>RCPT TO a random address]
    E7 --> E6[E6: RCPT TO each candidate<br/>no DATA, no email sent]
    E6 --> E5[E5: quoted search of the top guess<br/>confirmed founder, unknown pattern, max 20 a run]
    E5 --> E8[E8: Gravatar, max 3 per founder]
    E8 --> SC[score high / medium / low<br/>cap: likely founder -> medium]
    SC --> DB[(EmailCandidate + EmailEvidence<br/>DomainCheck pattern + catch-all<br/>Startup.companyEmail if no founder email)]
```

## Stage 0: founder sources (in order, stop when one is confirmed)

| # | Source | How | Notes |
|---|---|---|---|
| F1 | Company site + schema.org | 3A, not redone | `foundVia = site / schema` |
| F2 | Search results (Serper) | At most 2 queries. Only the API's JSON is read. Titles like `Name - Founder & CEO - Company \| LinkedIn` are parsed by code; snippets go to the local model, which must quote the passage word for word | LinkedIn and X results are read as titles only, **never fetched**. Data-broker and email-finder results are dropped completely. Google redirect links that hide the real site are dropped. |
| F3 | Trusted third-party pages | From the same results, only YourStory, Inc42, Entrackr, Economic Times, TechCrunch, VCCircle, BusinessLine (`news`), Y Combinator, Product Hunt, startupindia.gov.in, incubator, accelerator and E-cell pages (`accelerator`), if robots.txt allows. Only the text around the startup's name goes to the model | Max 3 pages per startup |
| F4 | Wayback Machine | Free CDX API, `<domain>/about*` and `/team*`, the 2 newest snapshots, then the 3A founder extraction | The CDX API takes about 20 s per call; on a timeout the step is skipped |
| F5 | Personal emails on the site | `rahul@` or `rahul.mehta@` from 3A's email file | Corroborates a name; feeds E3 |

**Grounding (rule 1).** A claim is kept only if the quote is in the text word for word,
names the person and a founder role (founder, co-founder, CEO, CTO, COO, MD), the
startup's name is written within 400 characters, and the role is not "founder of" a
different company.

**About our company (rule 2).** The result or page must mention the confirmed domain,
the MCA legal name, the city, or at least two distinctive words from the startup's
description. Otherwise it is dropped as a possible same-name company.

**Confidence.**
- **Confirmed**: 2 independent sources (different domains) agree, or 1 source plus
  company evidence: a Wayback copy of their own page, the name on the current site,
  or a personal email on the site that matches the name.
- **Likely**: one source that passed rules 1 and 2. Saved, shown as "Likely" in the UI,
  and its email confidence is capped at medium.
- Anything else is dropped and only written to the report.

At most 3 founders per startup. Hand-added and confirmed founders are never changed
or deleted.

## Stage 1: the email ladder

| Step | What | Detail |
|---|---|---|
| E1 | Published on the site | 3A's emails at the domain, matched to the founder's name formats. `founder@`, `founders@` or `ceo@` belongs to the founder when there is only one |
| E2 | Published elsewhere | One search `"@domain"` per domain; addresses at the domain from snippets and trusted pages. Every real address (employees too) feeds E3 |
| E3 | Pattern | The most common format among real personal addresses; an address that matches a known founder counts for sure. Saved as `DomainCheck.pattern` and `patternExamples` |
| E4 | Candidates | Pattern known: 1-2. Unknown: 8 formats (`first.last, first, firstlast, flast, first_last, firstl, f.last, last`) for a confirmed founder, the top 3 for a likely one. Names are lowercased, honorifics and middle initials removed; a single-name founder gets `first@` only |
| E7 | Catch-all | Once per domain, `RCPT TO` a random address. 250 = catch-all, so SMTP proves nothing there |
| E6 | SMTP mailbox check | `smtpCheck.ts`, Node `net`: port 25 to the preferred MX, `EHLO`, `MAIL FROM:<>` (or `SMTP_PROBE_FROM`), `RCPT TO`, `QUIT`. **Never `DATA`**: the code refuses any other command. 10 s timeout, 3 s between checks, at most 8 `RCPT` per connection, one connection at a time. 250/251 = exists; 550/551/553 for an unknown user = missing; 4xx, timeouts and **blocks** = unknown (one retry for 4xx). Every raw reply goes to `engine/output/smtp-log.txt` and to the evidence |
| E5 | Quoted search | Off by default. Only the top guess of a confirmed founder whose pattern is unknown; at most 20 a run. An exact hit counts as published |
| E8 | Gravatar | SHA-256 of the address, `gravatar.com/avatar/<hash>?d=404`; 200 = a real account. At most 3 per founder |
| E9 | Provider | Google / Microsoft / Zoho / other from 3A, in the report |

**Scoring (as in the plan).**
- **High**: published with a source (E1/E2/E5), or SMTP 250 on a non-catch-all domain
  with the pattern confirmed by at least one real address.
- **Medium**: SMTP 250 with an unconfirmed pattern, or a pattern seen in 2+ real
  addresses plus a Gravatar hit on a catch-all (or unverifiable) domain.
- **Low**: the best guess on a catch-all domain, or when SMTP could not tell.
- **Cap**: a likely founder's email is at most medium.

Every candidate is saved (`EmailCandidate`: status, confidence, `isPrimary` on the best
one per founder) with its evidence (`EmailEvidence`: type, URL, snippet, raw SMTP reply).

**Company inbox.** With no founder email, the best generic inbox goes to
`Startup.companyEmail` (founders@ > founder@ > hello@ > contact@ > business@ > info@), only if it is
published on the site or SMTP-valid on a non-catch-all domain, with its source.

## What we learned while building it

- **Home internet connections are blocked by many mail servers.** This laptop's IP is
  on the Spamhaus block list for home connections (normal for home IPs). Microsoft 365
  answers `550 5.7.1 ... blocked using Spamhaus` to every `RCPT`. A first version read
  that as "mailbox does not exist"; now any reply about the sender (5.7.x, block lists,
  policy) counts as **unknown**, and the session stops early. We keep "unknown" as the
  honest answer. At scale, run the SMTP checks from a small VPS with a clean IP, a
  reverse DNS (PTR) record that matches the HELO name, and a warmed-up sender domain
  for `MAIL FROM` (about $5-6 a month, see Cost).
- **Search results include data brokers.** The quoted search found one founder's
  address on ContactOut and another on a people-data site. Those are data brokers, so
  their results are now dropped and never count as evidence.
- **Serper's free tier refuses quoted domain queries.** `"justswish.in" email` returns
  HTTP 400 ("Query pattern not allowed for free accounts"). Quoted company names still
  work. So the E2 query is unquoted (`justswish.in email contact`) and the E5 query is
  the bare address; a hit still has to contain the exact address to count.
- **Some search results hide their real site.** Serper returns some results as
  `google.com/goto?url=...` links. When the result's displayed URL names the site
  (`https://www.instagram.com > reel > ...`), that real URL is stored instead, rebuilt
  from the breadcrumb and cut where Google shortened it with "...". Social posts often
  show only "2 likes · 8 months ago", so those keep the redirect link and the shared
  host `hidden-source.search`. These results are never fetched, never count as email
  evidence, and cannot confirm a founder: confirmed needs at least one source a person
  can open as-is, or the name on the company's own site. Otherwise the founder is
  "likely".
- **The "about our company" check costs recall.** A search result only counts if it
  names the domain, the MCA legal name, the city, or two words from the description.
  This stops name clashes (there are many "Swish" companies), but it also dropped the
  real founders of Alchemyst AI, whose LinkedIn snippets name only "Alchemyst". The
  founder-role check dropped FynoLabs' founder, whose GitHub bio says "Founder of
  FynoLabs" (not in the result title). Per the one-round time box this is not tuned.
- **Stage 0 first ran only when no confirmed founder existed**, so co-founders missing
  from a company's own site (WaterScience's other two) were not looked for. It now also
  runs when fewer than 2 founders are known, adding new ones up to 3 in total without
  changing existing founders.

## Results (10 random enriched startups)

Hand-checked founders are in `engine/eval/gold3b.json` (names only).
`npm run engine:eval3b`:

| Source | Right | Wrong | Precision |
| --- | --- | --- | --- |
| site | 2 | 0 | 100% |
| schema | 1 | 0 | 100% |
| search | 3 | 0 | 100% |
| All | 6 | 0 | 100%, recall 55% (6 of 11 known founders) |

Search found WaterScience's co-founder Pavithra Rao after the "fewer than 2 founders"
fix. Qneuro's gold entry first named the founder of Qneuro Inc (qneuro.com, US), a
different company from QNeuroAI (qneuroai.com); it was corrected to no known founder.
One more search founder (DataTroops) could not be confirmed from an open page and is
not scored. Emails on the same 10: high 1, medium 2, low 3, company inbox only 4; 2
catch-all domains; 32 SMTP answers were "unknown", mostly Spamhaus blocks.

## Privacy and safety

- **No email is ever sent.** The SMTP check stops after `RCPT TO` and `QUIT`; `send()`
  refuses any command other than EHLO, HELO, MAIL FROM, RCPT TO, RSET and QUIT.
- **Founder emails are never committed.** `engine/output/` (reports, SMTP log, email
  files) is git-ignored. No email addresses are in the seed or eval files; the CLI
  and the button show masked addresses (`po***@domain`), and the API masks them when
  `DEMO_MASK_EMAILS=true`.
- **Never fetched**: LinkedIn, X, Facebook, Instagram, Crunchbase, Tracxn, Wellfound,
  Glassdoor, Zaubacorp, Tofler and data brokers or email finders. Their search result
  titles may be read from the search API's JSON (LinkedIn, X) or are dropped (brokers).
- Every request follows robots.txt, waits 1 second per site and is logged to
  `engine/output/fetch-log.txt`.

## Cost

Only the search API costs money today. DNS, SMTP, Gravatar, Wayback, MCA (data.gov.in)
and Ollama are free. At scale, add a small VPS for the SMTP checks (below).

- **Price used:** $1.00 per 1,000 searches, Serper's smallest paid pack ($50 for 50,000
  credits); bulk packs go down to about $0.30 per 1,000. Source: Serper pricing as
  summarised by [Parallel](https://parallel.ai/articles/serper-to-parallel-search-api)
  (the serper.dev pricing page needs JavaScript). The free tier gives 2,500 one-time
  credits.
- **Searches per startup:** at most 2 for founders (F2) and 1 for the domain email
  search (E2), plus quoted searches (E5, max 20 per run). The 10-startup test used 21
  searches, 2.1 per startup.
- **Real run (10 startups, 6 founders found):** 21 searches = $0.021, 381 s (38 s per
  startup). Most of the time is the 1-second-per-site wait, Wayback (about 20 s per CDX
  call) and SMTP (3 s between connections).
- **Per 1,000 founders:** this test found 0.6 founders per startup, so 1,000 founders
  means about 1,700 startups and about 3,500 searches: **about $3.50** at $1 per 1,000,
  or about $1.05 at bulk price. At 38 s per startup that is about 17.6 hours one at a
  time; startups on different sites can run in parallel because the wait is per site.
- **Full run (the other 11 enriched startups with a domain, 13 founders):** 28 searches
  = $0.028, 643 s (58 s per startup), which works out to about 2,150 searches = **about
  $2.15 per 1,000 founders** ($0.65 at bulk price).
- **SMTP server at scale: about $5-6 a month.** A small VPS with a clean IP, reverse DNS
  and a warmed-up sender domain, so mail servers answer instead of blocking a home IP.
  It is a fixed monthly cost, not per founder; not used in this assignment.
