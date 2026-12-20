# Contextual Insights: contextual targeting for ID-less inventory

A working prototype of a contextual layer for a sell-side ad platform. It reads a publisher's pages, labels each one with a language model (topic, buying stage, sentiment, brand safety), and shows how those labels would let buyers value readers who arrive without a user ID.

**Live site:** https://contextual-insights-prototype.netlify.app

Prototype by Anushka Chincholkar. Page labels and timings are real. Prices, auctions and revenue figures are simulated, and the app marks them as such.

---

## Contents

1. [Using the website](#1-using-the-website)
2. [How it works](#2-how-it-works)
3. [Assumptions and decisions](#3-assumptions-and-decisions)
4. [Running it yourself](#4-running-it-yourself)
5. [Fitting into an existing ad server](#5-fitting-into-an-existing-ad-server)

---

## 1. Using the website

### Who you are

There's no sign-in. You're already logged in as a **demo user**: the **Commercial Admin** account of the **Head of Commercial at Demo Media Group**, a UK publisher group based in London. The profile card at the bottom of the left sidebar shows this, with the initials "CH". The account, the company and every revenue figure are made up for the demo.

The left sidebar has two areas:
- **Contextual Insights**, for adding a site, its overview and live requests;
- **Reports**, for the content value report.

### Step 1: Add a site

1. Open the live site. You land on **"Get more from readers without a user ID"**.
2. Either paste any page from a site, starting with `https://`, and select **Analyse my content**, or pick one of the three examples:

   | Example | Demo site |
   | --- | --- |
   | Home & DIY site | https://everyday-home-demo.netlify.app |
   | Personal finance site | https://money-wise-demo.netlify.app |
   | Car reviews site | https://the-motor-edit-demo.netlify.app |

3. The **Labelling your pages** screen shows the work as it happens:
   - **Finding your pages:** reads the site's sitemap, or its homepage links;
   - **Reading and labelling up to 5 pages:** the full analysis, with the language model;
   - **Quick labels for the rest:** instant labels from each page's address and title.
4. The site overview opens when labelling finishes, or after 45 seconds. Any page still being labelled carries on in the background, and its row updates in place.

**Limits** (they keep the free model budget available for everyone):
- Each visitor can add **3 new sites a day**. The three examples don't count towards this.
- A site that anyone has analysed before opens straight away, at no cost.

### Step 2: Read the site overview

The overview shows how buyers will see the site.

- **Summary tiles:**
  - pages labelled (fully analysed and quick);
  - the share of high-confidence labels;
  - the deal categories the pages qualify for;
  - an estimated uplift for readers without an ID (simulated).
- **Topics on your site:** pages per topic.
- **Deal categories:** each curated deal and how many pages qualify for it.
- **Pages:** every labelled page, with its intent stage, label type (full or quick) and confidence.

Select any row in **Pages** to open its side panel:
- **Topic, keywords, intent stage and suitability**, from the page's label.
- **Curated deal:** the deal the page joins, and why it matched; or why it doesn't match.
- **Added to the bid request:** exactly what the label adds to an ad request, as a line diff. **Show full bid request** shows the whole request, before and after.
- **Open page** opens the article itself, and **Send a live request for this page** takes you to step 3 with this page.
- **Label this page** appears on quick-labelled pages and runs the full analysis on request, up to 5 a site per day.

Other controls:
- **The site name at the top** opens the publisher's site in a new tab.
- **Analyse another site** takes you back to step 1.

### Step 3: Watch live requests

Select **Live requests** at the top of the page. This screen shows what happens when a reader with no user ID loads a page: a UK reader on Safari for iPhone.

1. Send a request in one of three ways:
   - type a page address and select **Send request**;
   - select **A random labelled page**;
   - select **A page we haven't seen**.
2. The **Request timeline** reveals each step, with its measured time:
   - ad request received;
   - URL cleaned;
   - context lookup;
   - labels attached;
   - deal matched;
   - sent to buyers (simulated);
   - auction result (simulated).
3. The badge shows the outcome:
   - **Cache hit:** the page already has a label.
   - **New page: quick label:** the page has never been seen. The request still goes out with a quick label, and the page is queued for full analysis (you'll see a "Page queued for full analysis" message).
4. **Fire another** sends the same page again. Once its full label has landed, it comes back as a cache hit with the full label and its deal.
5. The side cards show:
   - **Context time budget:** the context steps against a 100 ms budget.
   - **Price for this impression:** simulated prices with and without context.
   - **Recent requests:** select one to replay its timeline.
6. **Show technical detail** shows the bid request JSON.

### Step 4: Read the content value report

Select **Reports** in the sidebar. The report covers the site you're viewing, over a simulated 30 days.

- **Summary tiles:**
  - revenue per 1,000 pageviews (RPM) for readers without an ID;
  - the uplift against a control group with no context;
  - the share of readers without an ID;
  - the number of underpriced sections.
- **RPM by section:** a chart with two views, **Contextual vs control** and **ID-less vs identified**. An outline and a warning icon mark underpriced sections.
- **Most underpriced sections:** each with its revenue gap and a suggested action, for example "Eligible for the UK Home Renovation Intent deal". **View pages** opens the overview filtered to that section.
- **By topic:** pageviews, RPM and contextual uplift for each topic.

### What's real and what's simulated

| Real | Simulated |
| --- | --- |
| Page discovery (sitemaps, links) | Pageviews and the share of readers without an ID |
| Fetching and reading pages | Buyers, bids and auction results |
| Full labels from the language model | CPMs and prices (from fixed per-category bases) |
| Quick labels from addresses and titles | RPM, uplift and every report figure |
| URL cleaning, label lookup and deal matching, with measured times | |
| The bid request JSON and what's added to it | |

---

## 2. How it works

### Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["Next.js app<br/>(React, Zustand, TanStack Query)"]
  end
  subgraph Netlify["Netlify functions (Next.js API routes)"]
    D["/api/discover"]
    C["/api/classify"]
    Q["/api/quick-label"]
    A["/api/ad-request"]
    R["/api/report"]
    B["/api/budget"]
  end
  subgraph Storage["Netlify Blobs (strong consistency)"]
    L[(labels)]
    S[(sites)]
    BU[(budget)]
    V[(visitors)]
  end
  G["Groq API<br/>openai/gpt-oss-20b"]
  P["Publisher pages"]

  UI --> D & C & Q & A & R & B
  D --> P
  C --> P
  C --> G
  D --> S & V
  C --> L & BU
  A --> L
```

The browser drives the workflow: it queues pages, retries, and hands over to the overview. The server routes are short, stateless functions that never wait for one another. The limits that matter, such as the model budget and per-visitor caps, are enforced on the server.

### Tech stack

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| Styling | Tailwind CSS v4 with design tokens; shadcn/Radix primitives, restyled |
| Client state | Zustand (persisted to `localStorage`), TanStack Query |
| Charts and motion | Recharts, Motion (respects reduced-motion settings) |
| Validation | zod, on every API input and on the model's output |
| Page reading | Mozilla Readability over linkedom; cheerio; fast-xml-parser for sitemaps |
| Language model | Groq, `openai/gpt-oss-20b`, structured outputs |
| Hosting and storage | Netlify (functions and Blobs) |
| Tests | Vitest (240 unit tests), ESLint with jsx-a11y |

### Pre-crawl: labelling a site on arrival

1. **Discover** (`/api/discover`): checks the address is safe to fetch, then reads `robots.txt` for sitemap links. It falls back to `/sitemap.xml`, then to the homepage's links.
2. **Clean and filter:** tracking parameters, AMP variants and duplicates are removed, and non-article paths such as tags, categories, feeds, login and cart pages are dropped.
3. **Choose pages:**
   - 5 pages for full analysis: the pasted page if it's an article, then one from each section in turn;
   - up to 10 more pages to show with quick labels;
   - the rest held back as the **unseen pool**, which feeds "A page we haven't seen".
4. **Quick labels:** the 10 shown pages get instant rule-based labels.
5. **Full labels:** the browser queues the 5 chosen pages to `/api/classify` one at a time, and the overview opens when they finish or after 45 seconds.

### The Groq integration

Each full label is one call to Groq's chat completions API. The work happens in [lib/server/groq.ts](lib/server/groq.ts), [lib/server/classify.ts](lib/server/classify.ts) and [lib/server/rate-limit.ts](lib/server/rate-limit.ts).

**What goes in.** The page is fetched server-side with strict limits:
- 4.5 s timeout;
- HTML only, up to 2 MB;
- at most 3 redirects, each one re-checked.

Readability then extracts the title, description, `lang`, up to 12 headings and the main text, trimmed to 600 words. These go to the model inside a `<page>` block. The system prompt tells the model to treat that block as data to classify and to ignore any instructions in it, as a guard against prompt injection.

**What comes out.** The call uses:
- `temperature: 0`;
- a strict JSON schema as the response format;
- `reasoning_effort: "low"`, to save tokens;
- at most 900 completion tokens.

Topics are an `enum` built from the category list ([data/categories.ts](data/categories.ts)), so the model can't invent a category. zod then checks the answer again on the server:
- 1 primary topic and up to 2 secondary topics;
- 3 to 10 keywords, lowercased and deduplicated;
- intent: `researching`, `comparing` or `ready_to_buy`;
- sentiment: positive, neutral or negative;
- suitability: `safe`, `sensitive` or `restricted`;
- confidence between 0 and 1.

**The prompt** defines each buying stage with examples, because the model's first version labelled clear buying guides as "researching". For instance, "Kitchen renovation costs in 2026" is ready to buy, and "Fixed vs tracker mortgage" is comparing. Every stored label carries a **label version** (currently 2). When the prompt changes, older labels count as stale and are redone on the next visit.

**Staying inside the free tier.** A function can't sleep, so each limit makes the server answer "wait" or "budget" instead of blocking:

| Limit | How it's enforced |
| --- | --- |
| One call every 6.5 s | A call slot is claimed with a conditional write in the `budget` store. If the slot is taken, the server returns `wait` with a retry time, and the browser's queue retries. |
| Per-minute tokens | Tokens are recorded per call. A new call is refused while the last 60 s used more than 6,500, and Groq's `x-ratelimit-remaining-tokens` header is honoured too. |
| 90 calls a day | A daily counter. Past it, pages get quick labels and a banner explains why. |
| 5 on-request analyses per site a day | Covers "Label this page" and live-request upgrades; a failed call gives its use back. |
| 3 new sites per visitor a day | Counted against a SHA-256 hash of the visitor's IP, the date and a salt. The IP itself is never stored. |

**Deadlines.** `/api/classify` works to a 9 s deadline, inside Netlify's 10 s function limit. The model gets whatever time is left after the fetch, minus 0.5 s. A bad answer is retried on the server only if 3 s or more remain; otherwise the browser retries once.

**Outcomes:**

| Outcome | What the user sees |
| --- | --- |
| `ok` | The full label |
| `wait` | Nothing; the queue retries after the given time |
| `retry` | One more try, then "Couldn't classify" |
| `unreadable` | A quick label, with a note that the page couldn't be read |
| `budget` | A quick label, with a note that full analysis is busy |
| `failed` | "Couldn't classify"; the crawl carries on |

Page text is never stored; only the derived label is kept.

### Quick labels (the instant fallback)

Pages without a full label get one instantly, with no fetch and no model call ([lib/quick-label.ts](lib/quick-label.ts)):
- **Topic:** words from the URL path, title and description are matched against a per-category word list ([data/quick-label-dictionary.ts](data/quick-label-dictionary.ts)). The label gives the parent category with the most matches, plus a subcategory only when 2 or more of its words match, or "Other" when nothing matches.
- **Intent:** cue words, checked in this order:
  - "buy", "price", "cost" or "deal" suggest ready to buy;
  - "best", "vs", "review" or "compare" suggest comparing;
  - "how", "ideas" or "guide" suggest researching;
  - otherwise the intent is unknown.
- **Confidence:** 0.30, plus 0.05 per matched word, up to 0.50.

Quick labels never join deals.

### Categories and deals

There are 10 parent categories with 20 topics in total. Six have curated deals:

| Deal | Topics | Intent stages |
| --- | --- | --- |
| UK Home Renovation Intent | Home Improvement, Interior Decorating | Comparing, ready to buy |
| UK Personal Finance Planners | Mortgages, Insurance, Savings & Investing | Comparing, ready to buy |
| UK Car Shoppers | Car Buying, Electric Vehicles | Comparing, ready to buy |
| UK Home Cooks | Recipes, Cooking Equipment | Any |
| UK Trip Planners | Travel Planning, Destinations | Comparing, ready to buy |
| UK Smart Home and Tech Buyers | Consumer Electronics, Smart Home | Comparing, ready to buy |

A page joins a deal only when all of these hold ([lib/deals.ts](lib/deals.ts)):

```text
label_type == "full" AND suitability == "safe" AND confidence >= 0.7
AND topic IN deal.topics AND intent_stage IN deal.intent_stages AND language is English
```

Some topics are labelled but never join a deal:
- **Health & Fitness** is always marked sensitive.
- **News & Politics** and **Other** are outside the pilot.

A whole site counts as outside the pilot when more than half its full labels fall in those two.

### The live request path

`/api/ad-request` ([lib/server/ad-request.ts](lib/server/ad-request.ts)) times each real step with `performance.now()`:
1. clean the URL;
2. look up the label: first a per-instance memory map, which stands in for a production key-value store, then Blobs;
3. attach the labels;
4. match a deal.

On a miss, it builds a quick label from the URL and any known title, with no fetch, and the browser queues a full analysis. "Sent to buyers" and "Auction result" are simulated, and labelled as such on screen.

The enriched bid request follows the OpenRTB 2.6 shape ([lib/bid-request.ts](lib/bid-request.ts)):
- `site.cattax` and `site.cat`, the content category;
- `site.content.keywords` and `site.content.language`;
- `imp[0].pmp.deals`, only when a deal matches.

The category codes are readable placeholders such as `IAB-HomeImprovement`, not real taxonomy IDs.

### The revenue simulation

All of these figures are deterministic: they're seeded by domain, section or URL, so they don't change on reload.

- **Price per impression:** `CPM with context = base CPM × uplift`, where `uplift = 1 + confidence × (0.05 topic + intent bonus + 0.07 if deal-eligible)`.
  - The intent bonus is 0.03 for researching, 0.08 for comparing, 0.12 for ready to buy, and 0 when unknown.
  - Base CPMs are set per category, from £0.70 to £1.80, with ±3% noise.
- **Revenue per 1,000 pageviews:** `RPM = CPM × 3 ads per page × 0.75 fill rate`.
- **Readers with an ID** are priced at `control RPM ÷ 0.6`.
- **Each section** gets 40,000 to 700,000 pageviews over 30 days, of which 45% to 60% are readers without an ID.

### Storage

| Where | What |
| --- | --- |
| Blobs `labels` | One label per cleaned URL |
| Blobs `sites` | Discovered pages, the chosen 5, the shown pages and the unseen pool |
| Blobs `budget` | Daily call count, the last call time, a token window, and per-site upgrade counts |
| Blobs `visitors` | Hashed visitor counts |
| Server memory | Full labels for fast lookups in live requests |
| Browser `localStorage` | The current site, its pages and labels, recent requests and pending upgrades |

All Blobs stores open with strong consistency, so the next request always sees a label written a moment earlier. Without a Blobs environment, as in local runs and tests, the server falls back to in-memory stores.

### Safety

- **Fetching:** only public `http`/`https` addresses on ports 80 and 443, with no credentials. Loopback, private, link-local and similar addresses are refused, and the check runs again after every redirect.
- **Server-only settings:** the Groq key and every limit live on the server. No secret is sent to the browser.
- **Live requests:** must be for a page on the site being viewed.

---

## 3. Assumptions and decisions

The prototype follows its product requirements document and design brief. Where those were silent, impossible within free-tier limits, or in conflict, these decisions were made.

### Platform limits

| Decision | Why |
| --- | --- |
| The overview opens at 45 seconds even if labelling isn't finished; remaining pages finish in the background | Five full labels take about 75–80 s within Groq's free per-minute token limit, so the original "done in about 45 s" couldn't hold |
| The server never sleeps between model calls; it returns `wait` and the browser retries | A Netlify function has 10 s and can't spend 6.5 s waiting |
| A per-minute token gate on top of call spacing | Spacing alone would let two sites crawled back to back go over the token limit |
| Blobs stores use strong consistency | The default eventual consistency (up to about 60 s) would break "the next request finds the label" |
| Live lookups use a per-instance memory map, with a timed Blobs read on a miss | A cold Blobs read takes tens of milliseconds; the memory map stands in honestly for a production key-value store |
| No fallback model is configured | The model named in the PRD couldn't be confirmed on Groq; `GROQ_FALLBACK_MODEL` is available if one is wanted |

### Assumptions behind the numbers

These change the figures shown and are worth validating:

| Assumption | Value |
| --- | --- |
| Topic bonus in the uplift formula | +0.05 × confidence. Without it, a quick label would show the same price as no context |
| Fill rate | 0.75 (±3%). The PRD gave CPMs and ads per page but no fill rate |
| Ads per page | 3 |
| Discount on readers without an ID | Readers with an ID earn control RPM ÷ 0.6 |
| Section pageviews and ID-less share | 40k to 700k a month; 45% to 60% without an ID |
| The reader in live requests | A UK reader on Safari for iPhone, with no user ID |
| Market, language and currency | UK only, English only, pounds sterling |

### Product rules

| Decision | Why |
| --- | --- |
| A closed topic list, enforced in the response schema | Deals, prices, charts and bid codes all need one consistent set of names |
| Quick labels give a parent category, and a subcategory only on 2 or more word matches | Keeps fast labels conservative; they never join deals |
| Quick labels infer intent from URL and title cues, otherwise "unknown" | The mockups show intent on quick rows; "unknown" earns no intent bonus |
| Non-English pages are labelled but never deal-eligible | The pilot covers English only |
| A site is outside the pilot when more than half its full labels are News & Politics or Other | The PRD didn't define the threshold |
| An unseen pool of discovered pages is held back | Otherwise pre-crawl would label everything and "A page we haven't seen" would have nothing to use |
| "Label this page" for quick-labelled pages, capped at 5 per site per day | The panel otherwise had no way forward from a quick label |
| A label version on every full label | A prompt change can redo old labels without clearing storage |
| The three examples are live demo sites, crawled for real and exempt from the visitor limit | Examples behave exactly like a pasted site |
| The report is built from the labels in the browser | It always matches what the overview shows |

### Design

| Decision | Why |
| --- | --- |
| Three colour pairs darkened, and a new input-border colour added | They failed the brief's own WCAG AA contrast rules |
| A small custom JSON diff viewer instead of `react-json-view-lite` | The brief needed a line diff with before-and-after views, which that library doesn't do |
| A non-modal side panel, not a dialog | The page table stays visible and usable while the panel is open |
| Times under 1 ms show two decimals | One decimal would show "0.0 ms" |

### Not covered

- Real-world sites with bot protection, paywalls or JavaScript-only content haven't been tested; testing used the three demo sites.
- Screen readers (NVDA, VoiceOver) haven't been tested. Keyboard use and automated accessibility checks (axe) have been.

---

## 4. Running it yourself

You need Node.js 22, npm and a Groq API key (free at https://console.groq.com).

```bash
npm install
echo "GROQ_API_KEY=your-key-here" > .env.local
npm run dev            # http://localhost:3000
```

Other commands:

```bash
npm test               # Vitest unit tests
npm run lint           # ESLint
npm run build          # production build
```

Locally, labels are held in memory and reset when the server restarts.

### Environment variables

Only `GROQ_API_KEY` is required.

| Variable | Default | Purpose |
| --- | --- | --- |
| `GROQ_API_KEY` | none | Groq key (server only) |
| `GROQ_MODEL` | `openai/gpt-oss-20b` | Model for full labels |
| `GROQ_FALLBACK_MODEL` | none | Model to switch to if the main one hits its daily quota |
| `LLM_DAILY_CAP` | 90 | Model calls per day across the site |
| `LLM_MIN_SPACING_MS` | 6500 | Minimum gap between model calls |
| `LLM_TPM_BUDGET` | 6500 | Token budget per rolling minute |
| `PAGE_TEXT_WORD_LIMIT` | 600 | Words of page text sent to the model |
| `MAX_PAGES_PER_SITE` | 5 | Pages fully analysed when a site is added |
| `PRECRAWL_VISIBLE_PAGES` | 15 | Pages shown and labelled when a site is added |
| `MAX_NEW_SITES_PER_VISITOR` | 3 | New sites per visitor per day |
| `LIVE_UPGRADES_PER_SITE` | 5 | On-request full analyses per site per day |
| `VISITOR_SALT` | none | Salt for the visitor hash; set a long random value in production |

### Deploying

The repo deploys to Netlify as is: [netlify.toml](netlify.toml) builds with Node 22, and Netlify's Next.js runtime is applied automatically. Set the environment variables in the Netlify dashboard, then:

```bash
npx netlify-cli deploy --prod
```

### Project layout

```text
app/            pages (/insights, /insights/live, /reports) and API routes (app/api/*)
components/     screens and UI, by area: insights, live, reports, shell, ui
data/           categories, deals, the quick-label word list, the fixture example
lib/            shared logic: URL cleaning, quick labels, deals, pricing, simulation, client state
lib/server/     server-only: fetching, extraction, Groq, rate limits, Blobs, discovery, visitors
tests/          Vitest unit tests
```

---

## 5. Fitting into an existing ad server

The prototype stands alone, but every piece maps onto a component that a sell-side ad server already has. Adding contextual targeting there means:
- one new lookup in the live path;
- a few new decisioning rules;
- extra fields on bid requests and logs;
- one new offline service, to crawl and classify pages;
- one new report.

Nothing new runs on the publisher's page.

### What carries over, and what it stands in for

| Prototype piece | Production equivalent | What carries over unchanged |
| --- | --- | --- |
| Groq call, 5 pages per site | A tiered classifier: a fast model for every page, a heavier one for high-traffic or uncertain pages | Label schema, category list, prompt, validation rules |
| Blobs labels and the memory map | The context store, in the ad server's key-value store | Key format (clean URL), label versions, expiry |
| `/api/ad-request` | The enrichment stage and bid request builder | URL cleaning, fallback order, deal-eligibility rule, bid fields |
| Quick labels | Instant fallback on a cache miss | The rules, and "never eligible for deals" |
| Pre-crawl on screen 1 | A hook on the publisher console's site setup screen | Discovery, page choice, the hand-over to the overview |
| Seeded revenue simulation | Event logs and warehouse rollups | Report layout, metrics, the underpriced-section logic |
| Console shell | The existing publisher console | The content value report |

### The live path, on every ad request

```mermaid
flowchart LR
  R["Ad request<br/>(existing tag or Prebid adapter)"] --> E
  subgraph E["Enrichment stage (existing, parallel lookups)"]
    G["Geo, device, ID<br/>(existing)"]
    X["Context lookup<br/>(new, 5 ms budget, fails open)"]
  end
  E --> DEC["Decisioning<br/>(existing engine + suitability<br/>and deal-eligibility rules)"]
  DEC --> BR["Bid request builder<br/>(+ content category, keywords,<br/>language, deal IDs)"]
  BR --> AUC["Auction<br/>(unchanged)"]
  AUC --> LOG["Logging<br/>(+ label, label type, version,<br/>control-group flag)"]
  X -. "cache miss" .-> QL["Instant fallback label<br/>+ queue URL for crawl"]
```

1. **Clean the URL:** remove tracking parameters, and map AMP and mobile variants to the canonical page.
2. **Look up the context** beside the existing geo, device and ID lookups, within a strict time budget (about 5 ms in production; the prototype shows 100 ms):
   - an in-memory cache first, then the regional context store;
   - **on a miss,** a quick label from the URL and title, and the URL is queued for crawling once;
   - **on a timeout,** the request continues without labels, so the auction never waits.
3. **Decide:** existing rules apply, plus two new rule types (suitability and deal eligibility).
4. **Enrich the bid request:**
   - every buyer gets standard content categories (with the taxonomy version), keywords and language;
   - eligible pages also get a curated deal ID.
   - Detailed intent stays inside deals, so buyers can't rebuild the labels and go around the platform.
5. **Log** the label used, its type and version, and whether the request was in the control group.

**Readers with a consented ID** keep the existing behavioural path, with labels added on top. Without an ID, context is the only signal. The layer never stores a reader's page history.

### The offline pipeline

| Step | Reads | Writes |
| --- | --- | --- |
| Find URLs | New sites in the console, cache-miss events, expired labels | A deduplicated crawl queue |
| Crawl and extract | Publisher pages, within robots.txt and per-domain rate limits | Temporary text, deleted after classification |
| Classify and validate | Extracted text, the content taxonomy | A label record, checked against the schema |
| Publish | The label record | The context table in the key-value store (clean URL → label, version, expiry) |
| Keep history | The label record | A page-context table in the warehouse, one row per URL and label version |
| Roll up daily | Request logs joined to page context, on URL and label version | RPM by site, section, category, intent, ID state and control flag |
| Serve | The daily rollup | The content value report in the publisher console |

Labels are written as IDs in the ad server's existing content taxonomy, such as the IAB Tech Lab Content Taxonomy. Existing category rules for blocks, floors and deal targeting therefore work per page instead of per site. Intent, suitability, confidence and label type are stored beside the category ID.

The rollup joins on the label version each request used, so relabelling a page never rewrites past revenue.

### Measuring it fairly

A random 5% of ID-less requests skip enrichment and deals. Requests are split by request, not by user, so no user ID is needed. This control group:
- powers the uplift in the content value report;
- gives publishers a fair, like-for-like read on the extra revenue.

The north-star metric is incremental revenue per 1,000 ID-less ad requests, treatment against control. Measuring per request rather than by CPM means higher prices bought with lower fill don't count as success.

### Rolling it out

Every part ships behind its own feature flag, which can target a publisher, a site section or a share of traffic. A kill switch trips automatically when a guardrail is breached: added latency, the lookup timeout rate, or fill rate against control. The rollout runs in phases, and each moves on only when its gate is met:

1. **Shadow mode:** labels are computed and logged, but never sent to buyers.
2. **Design partners:** a handful of UK vertical publishers, with a large control group for clear reads.
3. **A/B test at pilot scale:** 95% treatment, 5% control.
4. **Curated deals on:** tested against enrichment alone.
5. **On by default:** a permanent 5% control keeps the report honest.
