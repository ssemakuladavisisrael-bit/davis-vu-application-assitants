# VU Student AI backend

This service keeps the existing `POST /api/chat` contract (`{ messages: [{ role, text }] }` -> `{ reply }`) so the current website chat widget remains compatible.

## Environment

Required:
- `AI_GEMINI_API_KEY` (or legacy `GEMINI_API_KEY`)

Optional:
- `GEMINI_MODEL` (default: `gemini-3.8-flash`)
- `GEMINI_FAST_MODEL` (default: `gemini-3.5-flash-lite`)
- `ALLOWED_ORIGIN` or comma-separated `ALLOWED_ORIGINS`
- `MAX_BODY_BYTES`, `MAX_MESSAGES`, `MAX_MESSAGE_CHARS`, `HISTORY_TURNS`
- `RATE_LIMIT_PER_MINUTE`
- `GEMINI_FAST_TIMEOUT_MS`, `GEMINI_PRIMARY_TIMEOUT_MS`, `AI_TOTAL_BUDGET_MS`
- `AI_MAX_OUTPUT_TOKENS`, `KNOWLEDGE_DIR`

## Verified knowledge records

Add only facts that have been checked by a responsible person. Records belong in `knowledge/index.json`.

Each record must contain:
- `id`, `category`, `title`, `summary`, `tags`
- `source.type`: `official_website`, `official_document`, `official_social`, `owner_confirmed`, or `general_guidance`
- `source.label` and (for institutional sources) an HTTPS `source.url`
- `verifiedAt` (ISO date), `verifiedBy`, and optional `expiresAt`
- optional `active: false` to disable a record

Supported categories: `programme`, `admission`, `fees`, `intake`, `scholarship`, `news`, `graduation`, `opportunity`, `contact`, `about`, `general_education`.

The knowledge store is intentionally empty until real VU facts and their sources are supplied. The assistant must not invent institutional facts to fill it.

## Deployment safety

This upgrade is on a separate branch and is not yet deployed to Render or GitHub Pages. Test the backend and verify the existing website before merging to `main`.
