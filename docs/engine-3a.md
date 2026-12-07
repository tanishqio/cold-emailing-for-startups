# Engine 3A: find each startup's website, founders and country

This is the engine as built so far (Part 3A, second version). It turns a startup
**name** into a confirmed official website, its founders and an India check, with a
reason for every decision. Part 3B (founder emails) builds on it.

Code: `src/lib/engine/`. Batch runs: `npm run engine:3a`. One startup: the **Enrich**
button on `/startups/[id]`. Accuracy check: `npm run engine:eval`.

## Why it is built this way

The first version accepted the first website whose title contained the name, and it
took founders from any text that mentioned them. On 20 hand-checked startups it saved
two wrong websites (a Swedish app for "Swish", a French firm for "Sergent") and two
wrong founders (one from a research paper, one that was another company).

Published work on this exact problem shows that taking the top search hit is a
weak baseline, and that scoring several signals before deciding works much better:

- A Swiss study: the top Google result scored 62.6% F1; a classifier over several
  signals scored 89.2% ([Bardelli, Univ. of Fribourg](https://exascale.info/assets/pdf/students/2021_MSc_Zeno_Bardelli.pdf)).
- Statistics Netherlands finds business websites for its national register with
  several searches per company and a scored model ([urlfinding](https://github.com/SNStatComp/urlfinding)).
- LLMs are unreliable at deciding who owns a domain without outside evidence
  ([arXiv 2606.20868](https://arxiv.org/html/2606.20868v1)), so the model no longer picks domains.

So version 2 follows record linkage (the Fellegi-Sunter idea behind tools like
[Splink](https://github.com/moj-analytical-services/splink)): every piece of evidence
adds or subtracts points, the total decides, and unclear cases go to a person.

## The workflow

```mermaid
flowchart TD
    A[Startup name] --> K{Website already known?<br/>form or earlier run}
    K -- yes --> KS[Read the known site:<br/>CIN, legal name, schema.org data]
    K -- no --> M1[MCA register: try likely legal names<br/>'INFERGENT LABS PRIVATE LIMITED']
    M1 --> S1[Search 1: '&quot;name&quot; startup India'<br/>Serper, only if a key is set]
    S1 --> C[Score every live candidate<br/>A + MX records, homepage with the name]
    C --> W1{Clear winner?}
    W1 -- no --> G[Add guessed domains<br/>name.com, .ai, .in, getname.com ...]
    G --> W2{Clear winner?}
    W2 -- no, and MCA gave a legal name --> S2[Search 2: the registered legal name]
    S2 --> D
    W2 -- yes --> D
    W1 -- yes --> D
    D{Best score}
    D -- "≥ 6 (≥ 8 for short or common names)<br/>and 2+ points ahead" --> OK[Confirmed website]
    D -- "3 to 5, or a close runner-up" --> R[needs_review<br/>candidates saved, nothing trusted]
    D -- "below 3" --> N[no_website / ambiguous_name]
    KS --> P
    OK --> P[Fetch company pages<br/>about, team, contact, careers, privacy ...]
    P --> SS[Site signals: CIN, legal name,<br/>schema.org founders + country, India hints, page language]
    SS --> M2[MCA register: CIN or legal name<br/>from the site → verified Indian company]
    P --> E[Emails at the domain<br/>→ engine/output/domain.emails.json for 3B]
    M2 --> F[Founders from OWN pages only<br/>local model proposes, code grounds]
    F --> IC[India check, strongest evidence first]
    IC --> SV[(Save in one transaction<br/>+ report engine/output/reports/name.json)]
    R --> SV
    N --> SV
```

## Step 1: scoring a candidate website

A candidate must have A and MX DNS records and a homepage whose `<title>`,
`og:site_name` or `<h1>` contains the name. Short names (4 letters or fewer, like "IRC")
must appear as a whole word. A JavaScript-only page with no readable title can still
be a candidate if the domain is exactly the name; it then gets no title points, so it
usually ends up in `needs_review`. Then it gets points
(`src/lib/engine/scoreCandidate.ts`):

| Signal | Points |
|---|---|
| Name in `<title>` or `og:site_name` (only in `<h1>`: +2) | +3 |
| Domain is the name (`krystelis.com`); starts with it: +1 (not for short or common names) | +2 |
| First search result (top 3: +1) | +2 |
| India on the homepage, contact or about page (+91, ₹, GSTIN, an Indian city or state, "India") | +2 |
| `.in` domain | +1 |
| "<Name> Private Limited" on the site | +1 |
| **MCA register match**: the CIN or legal name on the site is in the register | **+5** |
| MCA has an Indian company with this name (may be a different one) | +1 |
| schema.org `addressCountry` India / another country | +2 / −4 |
| Page language not English or an Indian language (`<html lang="sv">`) | −4 |
| Foreign country ending (`.se`, `.fr`, `.co.uk`) | −2 |
| Parked or for-sale page | −6 |

**Decision** (`findDomain.ts`): accept the best candidate only if it scores at least 6
(8 for very short or common-word names) **and** beats the runner-up by 2 or more.
A score of 3 to 5, or a close second, is saved as `needs_review` with the candidates
listed in the startup's sources; the engine does not use that site. Below 3 is
`no_website` (or `ambiguous_name`).

Every score and signal is written to `engine/output/reports/<startup>.json`, so each
decision can be checked by hand.

## Step 2: the MCA register (India check)

The Ministry of Corporate Affairs company master data (about 3.7 million companies)
is published on data.gov.in. The engine uses it in three ways (`mca.ts`):

1. **CIN on the site.** Indian companies must show their name, registered office and
   CIN on their website's home page (Companies (Incorporation) Rules 2014, rule 26).
   A CIN found on the site and looked up in the register links the domain to the
   legal company exactly. Strongest evidence (+5).
2. **Legal name on the site.** "© 2026 Infergent Labs Private Limited" is looked up as
   `INFERGENT LABS PRIVATE LIMITED`. A hit is as strong as a CIN (+5).
3. **Name guess.** Before searching, likely legal names are built from the startup's
   name and looked up (up to 14 exact lookups; the API only matches exact uppercase
   names). A hit proves an Indian company with that name exists, not that it is this
   startup, so it is weak (+1). Its legal name feeds the second search.

The register needs a free `DATA_GOV_IN_API_KEY`. Without it, this step is skipped.
Directors (usually the founders) are only on the MCA portal, behind a captcha, so they
are a manual cross-check, not automated.

## Step 3: founders from the company's own pages only

- No search snippets, news or third-party pages. Every wrong founder in the first
  version came from those.
- No founders at all unless the website is confirmed.
- Founders named in the site's own schema.org data (`founder`, with `jobTitle`) are
  taken as they are.
- The local model (Ollama, `qwen2.5:3b`) proposes founders with a quote of the passage
  that names each one. Code then keeps a founder only if:
  - their name is on one of the company's pages,
  - a founder role (founder, CEO, CTO, managing director ...) is written next to it,
  - the name looks like a person (not "IIM alumni" or the company itself),
  - the role does not belong to another company ("Co-Founder, Mcaffeine" on a
    testimonial is a customer).
- **Attribution:** a college or past company is kept only if it is written in that
  person's own stretch of text, from their name up to the next founder's name. This
  stops facts from jumping from one person to the next.
- The model's quote is stored in the report only if it appears on the page word for word.

## Step 4: the India check

Strongest evidence first (`indiaCheck.ts`):

1. MCA register match tied to the site (CIN or legal name) → India.
2. The site's own schema.org `addressCountry`.
3. Foreign site signals (language, structured data) with no India mention → not India.
4. City and country the model read on the site.
5. India mentions on the site.
6. An MCA company with the same name (weakest; noted as such).

The basis is saved in the report. Startups outside India are flagged `not_india` and kept.

## What is never fetched

LinkedIn, X, Facebook, Instagram, Crunchbase, Tracxn, Wellfound, Glassdoor and
data-broker sites. Every request checks `robots.txt`, waits at least 1 second per site,
uses a clear user-agent and times out after 10 seconds. Requests are logged to
`engine/output/fetch-log.txt` (git-ignored). MCA lookups are logged without the key.

## Measuring accuracy

`engine/eval/gold3a.json` holds hand-checked answers: the correct domain(s), known
wrong domains, the founders the company's own site names, and known wrong founders.
`npm run engine:eval` compares the database with it.

| On 19 hand-checked startups | Version 1 | Version 2 |
|---|---|---|
| Domains saved that are right | 14 of 16 (88%) | 17 of 17 (100%) |
| Domains held for review | 0 | 1 (Sergent) |
| Founders right / wrong / missed | 11 / 2 / 1 | 10 / 0 / 2 |
| Founder precision | 85% | 100% |
| Founder recall | 92% | 83% |
| India check (labelled cases) | 2 / 2 | 3 / 3 |

Version 2 trades a little recall for precision: it no longer takes founders from other
sites (version 1 found Alchemyst AI's CEO on a second domain), and the 3b model missed one of
WaterScience's two founders. It found Dxora's founder, which version 1 missed, from the
site's own schema.org data. Both versions were scored against the same labels.

## Limitations

- JavaScript-only sites (no browser is used) give little text: flagged `js_only_site`.
- The 3b model sometimes misses a founder who is on the page (WaterScience: 1 of 2).
- Two real companies can share a name (Vaani AI: vaanivoice.ai and vaaniai.io); the
  engine picks the one with more evidence, which may not be the one you meant.
- An MCA name-guess match can be a different company with the same name.
- The scoring weights were tuned on 19 startups; more hand labels make them more reliable.
