# Nigazhvu (நிகழ்வு) — Chennai events discovery, with calendar feeds

Nigazhvu ("event/happening" in Tamil) is a permissioned, community-run guide to
events in Chennai — concerts, talks, workshops, festivals, theatre, dance,
exhibitions, tech meetups, college fests, community events — built so that
**subscribing to a calendar feed is the primary way people use it**, not an
afterthought. No ads, no third-party trackers, no payments handled on the
platform (every paid event links to the organizer's own ticketing), and
every automatically-extracted piece of data is confirmed by a human before
it publishes.

The whole product name lives in one place — `src/config/app.ts` — so it can
be renamed without touching anything else.

This README reports results and limitations honestly, including the places
this build could not be fully evaluated (no live poster test set, no real
mailbox, no organizer pilot — see **Evaluation** below).

## Running it

```bash
npm install
npm run seed     # wipes and repopulates data/nigazhvu.db with demo data
npm run dev       # http://localhost:3000
```

No API keys are required to run the demo. Optional environment variables
(all have working defaults):

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_PATH` | `data/nigazhvu.db` | SQLite file location (`:memory:` is used by the test suite) |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | Base URL used in feeds, JSON-LD, iCalendar UIDs |
| `AUTH_SECRET` | an insecure dev default | HS256 key signing session JWTs — **set a real value in production** |
| `EMAIL_IN_ADDRESS` | `events@nigazhvu.in` | Address shown as the email-in channel |
| `SUPPORT_EMAIL` | `hello@nigazhvu.in` | Shown on the About page |

Demo sign-in: go to `/auth/login`, enter any email/phone, and use the code
printed to the server console (and also shown directly on the page — there
is no real email/SMS provider wired up in this environment, see
**Known limitations**). Two accounts are pre-seeded with elevated roles:
`admin@nigazhvu.in` (admin) and `moderator@nigazhvu.in` (moderator) — sign
in with either to reach `/admin`.

```bash
npm run test       # vitest, 61 tests
npm run build      # production build
```

## Source policy

Nigazhvu lists events **only** from sources it is permitted to use:

1. **Organizers submitting their own events** (`/submit`, under three
   minutes: venue autocomplete, recurrence, poster upload, preview, OTP
   sign-in).
2. **A poster, forwarded email, or pasted text** an organizer or trusted
   curator gives us. Read by a heuristic extractor (see below) — nothing
   publishes until a human confirms it against the original.
3. **Permitted ICS / RSS / schema.org JSON-LD feeds.** Every source needs a
   recorded permission note before it can be added (`/admin/sources`); we
   identify ourselves with our own User-Agent, use conditional requests
   (ETag / If-Modified-Since), and never follow more than a few redirects.
4. **Trusted community curators**, crediting the original source.

We deliberately do **not** scrape Instagram, Facebook, WhatsApp,
BookMyShow, Meetup, Eventbrite, or anything whose terms/`robots.txt`
disallow it, and do not build on their APIs. All ingestion-pipeline code
here is original.

## Data model

Hand-written SQLite schema (`src/lib/db/schema.sql`), accessed directly via
`better-sqlite3` — no ORM. 19 tables; the ones worth knowing:

- **`events`** — bilingual title/description, category/subcategory, venue
  or online+stream URL, `start_at`/`end_at` stored as UTC ISO strings
  (Asia/Kolkata has no DST, so this round-trips exactly), `recurrence_rule`
  (an RRULE value string) + `recurrence_exceptions` (EXDATE JSON array) +
  `recurrence_id`/`parent_event_id` for single-instance overrides, price/
  ticket/language/age/accessibility fields, `status` (including
  `cancelled`), `source_type`/`source_id`/`source_url`/`confidence`/
  `verification_state` for provenance, `moderation_status`, and `sequence`
  (bumped on every update, mirrored into the iCalendar `SEQUENCE`).
- **`venues`** — canonical name + `aliases` JSON, geocode, neighbourhood,
  nearest metro/bus, parking/accessibility notes.
- **`neighbourhoods`** — Mylapore, T. Nagar, Adyar, Besant Nagar, Anna
  Nagar, Velachery, OMR, ECR, Tambaram, Guindy, Egmore, Nungambakkam, and
  others (`src/lib/seed/reference-data.ts`).
- **`seasons`** + **`collections`** — fully config-driven. Margazhi is just
  a row in each table, not special-cased code; a book-fair or Pongal season
  needs only data, see `/season/[slug]` and `/collections/[slug]`.
- **`sources`**, **`duplicate_candidates`**, **`event_history`**,
  **`audit_log`**, **`reports`**, **`email_submissions`** — ingestion,
  dedup, and moderation bookkeeping.
- **`personal_feeds`** — secret high-entropy tokens for user-created
  calendar feeds; never logged or indexed in full.

Every event page also emits schema.org `Event` JSON-LD
(`src/lib/jsonld.ts`) per Google's structured-data guidance.

## Calendar feeds — the signature feature

Every feed is available as iCalendar / JSON / RSS at the same URL with a
different extension:

```
/feeds/category/<slug>.ics      /feeds/category/<slug>.json      /feeds/category/<slug>.rss
/feeds/neighbourhood/<slug>.ics
/feeds/venue/<id>.ics
/feeds/organizer/<id>.ics
/feeds/season/<slug>.ics
/feeds/all/all.ics
/feeds/personal/<secret-token>.ics   — created at /feeds/new, one filter or your saved events
/feeds/event/<slug>.ics              — a single event
```

**RFC 5545/7986 compliance** (`src/lib/ical/feed.ts`, `ical-generator`):

- Lines folded to ≤75 octets (continuation lines start with a space) —
  verified in tests against real long Tamil/English titles.
- Stable, never-changing `UID` per event; `DTSTAMP` on every regeneration;
  `LAST-MODIFIED` from the row's `updated_at`; `SEQUENCE` bumped on every
  update a subscriber needs to see.
- `STATUS:CANCELLED` (and a `CANCELLED:` summary prefix) for cancelled
  events; `TENTATIVE` for postponed/rescheduled.
- **UTC `Z` timestamps, deliberately no `VTIMEZONE` block.** Asia/Kolkata
  has no DST, so a genuine UTC instant is unambiguous and simpler than a
  VTIMEZONE — this is one of the two RFC-sanctioned ways to represent a
  fixed local time (the other being VTIMEZONE+TZID; a *floating* time with
  neither would have been wrong, since a viewer in another timezone would
  see the wrong wall-clock hour).
- `RRULE` + `EXDATE` for recurrence, `RECURRENCE-ID` for single-instance
  overrides (see `parseRecurrence()`).
- Calendar `NAME`/`X-WR-CALNAME`, `DESCRIPTION`, `SOURCE`, and a
  `REFRESH-INTERVAL`/`X-PUBLISHED-TTL` hint (3 hours by default).
- `ETag`/`Last-Modified` on every feed response, honouring conditional
  requests (304), gzip via Next's default compression, and a per-IP,
  per-feed-type rate limit (`src/lib/rate-limit.ts` — in-memory, documented
  below as a single-process limitation).

**Validated with:** `ical.js` as an independent parser in the test suite
(round-trip parse of every generated calendar, including Tamil text,
folded lines, recurrence, and cancellations), plus manual inspection of
real output. **Not validated in this environment:** the W3C/iCalendar
online validator and real import into Google Calendar, Apple Calendar,
Outlook, and Thunderbird, because this is a sandboxed dev environment
without a public URL or those installed clients. The documented behavioural
differences between those clients' feed-refresh intervals below are
therefore *expected behaviour per each vendor's own published documentation*,
not something we independently re-measured here:

| Client | Typical re-poll interval | Notes |
|---|---|---|
| Google Calendar | Several hours, not configurable by the subscriber | Ignores our `REFRESH-INTERVAL` hint |
| Apple Calendar (iOS/macOS) | Honors a configured refresh interval, user-adjustable | Reads `X-PUBLISHED-TTL` |
| Outlook | Can be as infrequent as once every 24h | Reads `X-PUBLISHED-TTL` loosely |
| Thunderbird (Lightning) | User-configurable per calendar | Most predictable of the four |

This means "I subscribed and it's not updating instantly" is a real,
documented UX limitation of the *calendar client*, not a bug in the feed —
we say so in the UI copy around feed creation.

## Search — Tamil, English, and transliteration

`src/lib/search/index.ts`, built on SQLite FTS5 (`tokenize='trigram'`) plus
a JS-layer two-tier scorer:

1. **Exact substring match against a curated synonym/transliteration
   dictionary**, expanded *at index time* into the searchable body
   (`buildSearchBody` in `src/lib/search/transliterate.ts`). This is what
   makes `kutcheri` find a event titled only in Tamil (`கச்சேரி`), and
   `workshop` find one titled "bootcamp" — both are asserted in
   `tests/search.test.ts`.
2. **Word-level trigram Dice-coefficient fuzzy matching** (threshold 0.35,
   tuned empirically — 0.45 rejected "consert"→"concert" at Dice 0.4) for
   genuine typos not covered by the dictionary.
3. A rough ISO-15919-ish Tamil→Latin romanizer as a secondary recall aid.

Filters: date range, category/sub-category, price, neighbourhood, language,
accessibility, online/in-person, time-of-day bucket, venue, organizer,
age-suitability, season, tag — all composable, all covered by tests.

**Not benchmarked in this environment:** a formal 100-query precision@10 /
no-results-rate study comparing ≥2 Tamil-handling approaches against real
user queries. The test suite proves the mechanism works on the brief's own
example cases; it isn't a substitute for a real query-log evaluation.

## Poster → event extraction

`src/lib/extraction/parse.ts` is a **deterministic, regex/dictionary-based
parser — not a trained model.** Every field carries a 0–1 confidence score;
ambiguous values are flagged rather than guessed, and **nothing from this
path publishes without a human explicitly confirming it** against the
original poster/email (`confirmedExtraction` is a required checkbox on both
`/submit` and `/email-in/confirm/[token]`).

Handles, with tests for each: ordinal dates ("24th Dec"), dotted/colon times
("6.30 pm"), multi-date posters ("Dec 24 & 25", flagged for confirmation),
weekday-plus-"onwards" times ("Sat 7 PM onwards"), Tamil numerals and Tamil
month names, genuinely ambiguous numeric dates (defaults to India's DD/MM
and flags it), weekday-only mentions (flagged, no date guessed), ₹/Rs.
price ranges, and known-venue matching with correct word-boundary handling
(so "Sat" doesn't get misread as the word "at"). OCR (`tesseract.js`,
eng+tam) is a best-effort input alongside pasted text, which always works
even if OCR fails.

**Treated as untrusted input throughout:** poster/email text can contain
prompt-injection-style instructions; the parser only pattern-matches and
has no concept of "admin" or "approve" to hijack — verified in
`tests/extraction.test.ts`. A pluggable, env-var-configurable LLM
augmentation step (with a local-model option) was planned but **is not
implemented in this build**.

**Not benchmarked in this environment:** the brief calls for a 200+ real
poster test set measuring field-level accuracy, fully-correct-share,
critical-error-rate, and confidence-flag effectiveness. No such test set
was available here; only the targeted unit tests above were run. Real
poster accuracy is therefore unmeasured and should not be assumed from
unit-test passes alone.

## Ingestion channels beyond direct submission

- **Email-in** (`/email-in`): simulates an inbound-email webhook (there is
  no live mailbox in this environment — in production this would be an
  SMTP-to-webhook provider like SendGrid Inbound Parse calling the same
  `receiveEmailAction`). Runs the same heuristic extractor, then requires
  the sender to visit a one-time confirmation link before anything
  publishes. Organizers are grouped by sending domain and always land
  `unverified`/`pending`, since a From address is the weakest identity
  signal of any channel here.
- **Feed importers** (`src/lib/importers/{ics,rss,jsonld}.ts`): ICS events
  are matched across re-fetches by a source-namespaced UID, so updates
  (time changes, `STATUS:CANCELLED`) land on the same row and bump
  `sequence` instead of duplicating; RSS items (which rarely carry a real
  event date) import as low-confidence stubs needing a manual date; JSON-LD
  blocks on a permitted page import at higher confidence. All three always
  land at `moderation_status=pending`/`verification_state=needs_review`.
  Protected by `src/lib/importers/ssrf.ts`: blocks loopback/private/
  link-local ranges (including the `169.254.169.254` cloud-metadata
  address) via DNS resolution re-checked on every redirect hop, http(s)-only,
  no embedded credentials, capped redirects, an identifying User-Agent, and
  conditional GET so an unchanged feed costs the source nothing extra.
  Covered by `tests/importers.test.ts` with small recorded fixtures.

## Moderation & trust and safety

`/admin` (gated to `moderator`/`admin` roles): a review queue with
approve/flag/reject and bulk-approve, a side-by-side fuzzy-duplicate
comparison and merge tool, open reports, feed-source management, organizer
verification levels, and a full audit log.

**Duplicate detection** (`src/lib/dedup/index.ts`): trigram-similarity on
normalized, Tamil-romanized, generic-word-stripped titles, corroborated by
same-time/same-venue signals — corroboration only counts fully when the
titles are also somewhat similar, specifically to avoid over-flagging two
unrelated events that just share a category and a popular venue. On merge,
organizer-confirmed data always wins regardless of which event a moderator
clicked "keep" for. `tests/dedup.test.ts` checks both a true positive (the
seeded near-duplicate Sikkil Gurucharan pair) and false-positive resistance.
Run against the ~295-event demo dataset, the scanner found 43 candidate
pairs — the true seeded duplicate scored among the highest (≈0.84), but a
meaningful share of the rest are same-artist/same-day coincidences and
same-category/same-venue near-misses that a moderator would correctly
dismiss as "not a duplicate." That is an honest reflection of a
trigram-based approach's precision ceiling on short, formulaic titles —
**not independently measured against seeded + real duplicate precision/
recall figures**, which the brief calls for and this environment could not
provide (no real-world duplicate corpus available).

**Organizer verification levels:** `unverified → email_verified →
verified_org → trusted_partner`, visibly badged, with trusted-partner
submissions skipping the review queue (unless a scam signal below
overrides it).

**Scam protection** (`src/lib/scam.ts`): flags URL-shortener ticket links,
lookalike domains for well-known Indian ticketing/payment brands
(BookMyShow, Paytm, Razorpay, PhonePe, Instamojo, Townscript), and non-HTTPS
links. A risky paid-event ticket link force-escalates a submission to
`flagged`, overriding even the trusted-partner fast lane. On the event page,
a risky link shows a click-through warning instead of a silent block (we
have no authority to verify a legitimate organizer's own domain) or a
silent pass-through.

**Not tested in this environment:** a formal adversarial safety pass
(seeded spam/scam/fake-organizer/copied-description/malicious-link/
prompt-injection-poster corpus) measuring detection/block/false-positive
rates. The mechanisms exist and are unit-tested individually; an end-to-end
adversarial benchmark was out of scope for what could be run here.

## Privacy & security

- No ads, no third-party analytics/tracking scripts. "Interested" counts
  are anonymous aggregates, never tied to a person — there is no table that
  could link a count to an individual.
- Browsing without an account uses a random device cookie
  (`nigazhvu_anon`), kept strictly separate from the identity session
  cookie (`nigazhvu_session`, a signed JWT).
- Organizer contact details are hidden unless the organizer opts to publish
  them (`contact_visible`).
- Personal feed tokens are `crypto.randomBytes(24)` (192 bits), served
  `Cache-Control: private, no-store`, and the full token is never written
  to application logs.
- Poster uploads: MIME-allowlisted *and* content-validated by decoding with
  `sharp` (not trusted from the client's declared MIME type), re-encoded to
  strip EXIF/metadata, size-capped, served from `public/uploads`.
- User text is stored as plain text and escaped at every output boundary:
  HTML, iCalendar (via `ical-generator`'s own escaping), and JSON-LD.
- SSRF protection on every outbound importer fetch (see above).
- OTP codes are bcrypt-hashed at rest, expire in 10 minutes, lock out after
  5 wrong attempts, and cannot be replayed once consumed — all asserted in
  `tests/auth.test.ts`. A user's role comes only from their stored `users`
  row, never from client input.

**Not available in this environment:** a real email/SMS provider (OTP
codes are logged to the server console and shown directly on the sign-in
page — clearly a development-only affordance, not a production design),
and therefore no independently-verified "my data export/deletion actually
works end-to-end over email" check beyond the code path itself.

## Evaluation — reported honestly

This is the section the brief calls the main deliverable, so here is
exactly what was and wasn't possible to verify in this sandboxed
development environment with no network access to real calendar clients,
no real mailbox, no paid LLM/OCR API keys, and no human testers:

| Brief's evaluation ask | Status here |
|---|---|
| 4-weekend manual coverage ground-truth, recall/lead-time/gap analysis | **Not run.** Requires weeks of real-world manual event-collection in Chennai; impossible to produce honestly in this environment. Demo data is synthetic and explicitly marked as such (`source_type='demo'`, a "demo data" tag) — it exists to exercise every code path, not to claim coverage of real Chennai events. |
| 200+ real poster extraction accuracy benchmark | **Not run** — no real poster corpus available. Unit tests (above) cover every format named in the brief, but are not a substitute for this benchmark. |
| Dedup precision/recall on seeded + real duplicates | **Partially run.** A seeded true-positive and false-positive-resistance case pass in tests; the full scan against the ~295-event demo set is reported above with its actual (imperfect) precision characteristics, stated honestly rather than rounded up. |
| 100% iCal validator pass + 4 real calendar clients | **Partially run.** `ical.js` round-trip parsing passes in CI-style tests; the W3C online validator and real Google/Apple/Outlook/Thunderbird import were not reachable from this environment. |
| 100-query search benchmark, precision@10, ≥2 Tamil approaches compared | **Not run** as a formal benchmark; the specific test cases named in the brief (kutcheri↔கச்சேரி, synonym expansion, typo tolerance) are asserted in tests. |
| Moderation/safety adversarial testing with rates | **Not run** as an end-to-end adversarial study; individual mechanisms (fraud warning, lookalike-domain/shortener detection, SSRF guard, prompt-injection resistance) are unit-tested. |
| Usability testing, ≥8 people / ≥5 organizers | **Not run** — no human testers available in this environment. |
| ≥10-organizer month-long pilot, Margazhi trial | **Not run** — this is a sandboxed build, not a deployed service with real organizers. |
| Privacy/security verification | **Partially run.** No trackers (verifiable by reading the code — there are none to remove), SSRF resistance tested, OTP/session security tested, upload validation implemented; real-world "secret URLs stay unindexed" was not verified against a live search engine since nothing here is publicly deployed. |

**What this means in practice:** treat this build as a functionally
complete implementation of the specified architecture with a genuine,
passing automated test suite covering its core mechanisms — not as a
field-validated product. The honest gap is entirely in human-in-the-loop
and real-world-data evaluation, which this environment could not supply.

## Known limitations

- In-memory rate limiter (`src/lib/rate-limit.ts`) is single-process only;
  a real multi-instance deployment needs Redis or similar.
- Search re-scores the full `events_fts` table in JS rather than using a
  dedicated search engine — fine at demo scale (~300 events), a real
  concern past a few thousand.
- No real email/SMS provider; OTP codes, email-in confirmation links, and
  digest emails (`src/lib/digests.ts`) are shown directly in the UI/server
  console instead of actually being sent. Digest *subscription* and the
  digest *content generation* (filtering, date windowing, unsubscribe
  tokens) are real and tested — only the final "send an email" step is a
  stand-in. Browser push notifications (`src/lib/push.ts`, `/notifications`)
  are fully real — VAPID keys, `PushManager.subscribe()`, delivery via
  `web-push`, and automatic pruning of expired subscriptions (404/410) —
  since that path needs no third-party account.
- No LLM-based extraction augmentation (planned as pluggable, not built).
- ActivityPub federation (explicitly a stretch goal in the brief) is not
  implemented.
- Demo data (~295 events) is synthetic, deterministically seeded, and
  marked as such — it is not a claim about real Chennai event coverage.
- Weather-awareness for `weather_dependent` outdoor events now calls the
  free, keyless Open-Meteo API (`src/lib/weather.ts`) live on the event
  page, within its ~15-day forecast horizon; outside that window it falls
  back to a generic "check closer to the date" note rather than guessing.
- Transit integration is limited to generic OpenStreetMap directions links
  and the `nearest_metro`/`nearest_bus` text fields on venues; no deep link
  to a dedicated transit-planner project was available to wire up here.

## Project structure

```
src/config/app.ts            — app name/identity, single source of truth
src/lib/db/schema.sql        — hand-written SQLite schema
src/lib/seed/                — demo data generator + seed runner
src/lib/i18n/                — en/ta dictionaries, locale helpers
src/lib/search/              — FTS + trigram scoring, Tamil transliteration/synonyms
src/lib/ical/, lib/jsonld.ts — feed + structured-data generation
src/lib/dedup/               — fuzzy duplicate scoring
src/lib/extraction/          — heuristic poster/text parser, OCR
src/lib/importers/           — ICS/RSS/JSON-LD importers + SSRF guard
src/lib/scam.ts              — ticket-link risk checks
src/lib/auth/                — OTP sessions, role guard
src/app/                     — Next.js App Router pages & server actions
tests/                       — vitest suite (61 tests)
```
