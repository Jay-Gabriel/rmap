# Technical & Architecture Decisions (ADR Log)

Records durable, **verified** technical decisions present in the repository. Never record unapproved business assumptions.

## Template
```markdown
## ADR-XXX: <Title>
- **Date:** YYYY-MM-DD
- **Status:** Accepted | Superseded by ADR-YYY
- **Decision:** <What was decided>
- **Rationale:** <Verified technical constraint or repo evidence>
- **Source / Evidence:** <File path, PR, or commit SHA>
```

---

## ADR-001: Web-First Expo Router + Express/PostGIS/Redis Monorepo
- **Date:** 2026-12-23
- **Status:** Accepted
- **Decision:** Deliver MVP 1 as Expo Router + React Native Web (`apps/web`) backed by Node.js 22 TypeScript + Express 5 + PostgreSQL/PostGIS + Redis (`apps/api`).
- **Rationale:** Single React/TypeScript codebase ready for MVP 2 mobile app; PostGIS `GEOGRAPHY(Point, 4326)` with GiST indexing handles accurate distance queries.
- **Source / Evidence:** `7ce349f`, `57517fe`, `README.md`, `docs/technical-handbook.md`, `infra/postgres/01_schema.sql`.

## ADR-002: MapLibre GL JS + OpenFreeMap Vector Tiles (No Paid Map Key)
- **Date:** 2026-12-23
- **Status:** Accepted
- **Decision:** Render watercolor maps via MapLibre GL JS + OpenFreeMap vector tiles with GPU symbol layers; never attach symbol layers to `source-layer: 'building'`.
- **Rationale:** Avoids paid map API keys and preserves 60 FPS across Vietnam without DOM marker lag.
- **Source / Evidence:** `docs/technical-handbook.md` (Section 2.2–2.4).

## ADR-003: Local Ollama for AI Place Summaries & Filter Suggestions (Draft-Only)
- **Date:** 2026-12-31
- **Status:** Accepted
- **Decision:** Run AI summary/tag suggestions via local Ollama (`POST /v1/manage/ai-suggest`, batch CLI `apps/api/tools/ai-suggest-govap.mjs`) with mandatory human approval before publish; unknown attributes stay `'unknown'`.
- **Rationale:** Zero paid LLM API cost and strict alignment with non-fabrication guardrail.
- **Source / Evidence:** PR #16 (`b96dc95`).

## ADR-004: Privacy-Safe Behavior Tracking Using Existing `events` Table
- **Date:** 2026-12-31
- **Status:** Accepted
- **Decision:** Record anonymous session behavior events via `POST /v1/events` into Postgres `events` table and aggregate via admin-gated `GET /v1/admin/events/summary?days=14`.
- **Rationale:** Reuses existing schema without third-party analytics trackers or PII collection.
- **Source / Evidence:** PR #17 (`b69e977`), `infra/postgres/01_schema.sql`.

## ADR-005: Redis Catalog Cache with Graceful Degradation & Rate Limiting
- **Date:** 2026-12-31
- **Status:** Accepted
- **Decision:** Cache catalog responses in Redis (20s TTL, invalidated on revisions), enforce API rate limits, and degrade gracefully to Postgres if Redis is unavailable.
- **Rationale:** Prevents Redis outages from taking down `/v1/catalog` while protecting production endpoints.
- **Source / Evidence:** PR #19 (`0cc70c4`), `docs/technical-handbook.md` (Section 4).

## ADR-006: OpenTelemetry Dynamic ESM Bootstrap Without Default Metrics Reader
- **Date:** 2026-12-31
- **Status:** Accepted
- **Decision:** Load `dotenv/config` and run `initTelemetry()` in `apps/api/src/server.ts` **before** dynamically importing Express/PG modules; set `metricReaders: []` and `timeoutMillis: 3_000`.
- **Rationale:** Static ESM imports bypassed auto-instrumentation (0 spans), and the default OTLP metrics reader posted to an invalid path and hung `SIGTERM` shutdown.
- **Source / Evidence:** PR #20 (`c70d6c1`), PR #21 (`7e8b18e`).

## ADR-007: Multi-Agent Shared Memory (`AGENTS.md` + `.ai/` + `.git/ai-locks/`)
- **Date:** 2027-01-01
- **Status:** Accepted
- **Decision:** Standardize on lean root `AGENTS.md` (wired to optional Gemini CLI via `.gemini/settings.json`), lazy-loaded git-tracked snapshots in `.ai/`, and atomic cross-worktree runtime locks/handoffs in `$(git rev-parse --path-format=absolute --git-common-dir)/ai-locks/<TASK-ID>.json` with `owner_id` and UTC epoch timestamps. Never edit `.ai/*.md` inside parallel feature branches.
- **Rationale:** Live Paseo checks confirmed native `AGENTS.md` auto-load in Antigravity (Gemini), Codex, and VitaCode, caught UTC+7 stale-lock drift and `.ai/TASKS.md` merge conflicts, and verified `.git/ai-locks/` sharing across worktrees without adding a custom framework.
- **Source / Evidence:** `AGENTS.md`, `.gemini/settings.json`, `.ai/README.md`, `.ai/LOCKS.md`.
