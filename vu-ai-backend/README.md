# VU Student AI backend

This service keeps the existing `POST /api/chat` contract (`{ messages: [{ role, text }] }` -> `{ reply }`) so the current website chat widget remains compatible.

## Automatic website knowledge

On startup, the service loads its cached knowledge immediately, then refreshes website content in the background. It repeats the refresh every six hours.

Approved source websites:
- Official Victoria University website: `https://vu.ac.ug`
- Davis VU recruitment website: `https://ssemakuladavisisrael-bit.github.io/davis-vu-application-assitants/`

The crawler stays on those approved HTTPS hosts, follows relevant programme, admission, fee, intake, news, event, graduation, opportunity and contact pages, and stores its results in `knowledge/auto-index.json`. A failed website fetch does not erase the last successfully saved cache.

Official VU pages are labelled `official_website`. The Davis recruitment website is labelled `owner_website`; it is useful for understanding the enquiry journey and marketing content but is not treated as official VU policy. Website records show when they were last checked. This does not mean the underlying page was updated on that date.

The AI can use current programme and news material to create practical marketing suggestions, audience ideas, content plans and KPIs. Those strategies are AI-generated recommendations, not approved university campaigns. Fees, entry requirements and intake details are only stated when the relevant source page actually provides them. If the website links to a PDF or the amount is not displayed in readable page text, the assistant must say that the latest fee structure needs confirmation rather than guessing.

## Curated knowledge records

Optional human-reviewed facts belong in `knowledge/index.json`. They supplement—not silently overwrite—the automatically synced website content.

Each record should contain:
- `id`, `category`, `title`, `summary`, `tags`
- `source.type`: `official_website`, `official_document`, `official_social`, `owner_confirmed`, `owner_website`, or `general_guidance`
- `source.label` and (for institutional sources) an HTTPS `source.url`
- `verifiedAt` (ISO date), `verifiedBy`, and optional `expiresAt`
- optional `active: false` to disable a record

Supported categories: `programme`, `admission`, `fees`, `intake`, `scholarship`, `news`, `graduation`, `opportunity`, `contact`, `about`, `general_education`.

## Environment

Required:
- `AI_GEMINI_API_KEY` (or legacy `GEMINI_API_KEY`)

Optional:
- `GEMINI_MODEL`, `GEMINI_FAST_MODEL`
- `ALLOWED_ORIGIN` or comma-separated `ALLOWED_ORIGINS`
- `MAX_BODY_BYTES`, `MAX_MESSAGES`, `MAX_MESSAGE_CHARS`, `HISTORY_TURNS`
- `RATE_LIMIT_PER_MINUTE`
- `GEMINI_FAST_TIMEOUT_MS`, `GEMINI_PRIMARY_TIMEOUT_MS`, `AI_TOTAL_BUDGET_MS`
- `AI_MAX_OUTPUT_TOKENS`, `KNOWLEDGE_DIR`

## Deployment safety

This upgrade is on a separate branch and is not yet deployed to Render or GitHub Pages. Run the automated checks and test the existing website before merging to `main`.
