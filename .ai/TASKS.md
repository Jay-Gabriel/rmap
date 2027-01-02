# Shared Task Board

Backlog and planned `Exclusive Paths` for all agents. One task = one worktree branched from `origin/main` = non-overlapping paths.

> **Anti-conflict rule:** Never edit `.ai/TASKS.md` inside parallel feature branches. Live claims (`IN_PROGRESS` / `REVIEW` / `HANDOFF`) live in `$(git rev-parse --path-format=absolute --git-common-dir)/ai-locks/<TASK-ID>.json` (see `.ai/LOCKS.md`). Sync `.ai/TASKS.md` only at coordinator/PR-merge boundaries.

## Status Values
- `TODO` — Unclaimed, ready to start
- `IN_PROGRESS` — Claimed with active lock `<TASK-ID>.json`
- `REVIEW` — Code complete; awaiting independent read-only QA and/or CI
- `BLOCKED` — Waiting on user decision, credentials, or upstream dependency
- `DONE` — Verified and merged to `origin/main` (recorded in `.ai/PROGRESS.md`)

## Active Tasks

| ID | Title | Status | Owner | Target Branch (`origin/main`) | Exclusive Paths | Notes / Acceptance |
|---|---|---|---|---|---|---|
| `T-001` | Establish & verify Shared Project Memory (`AGENTS.md`, `.gemini/settings.json`, `.ai/`) | `DONE` | Antigravity | `chore/shared-project-memory` | `AGENTS.md`, `.gemini/settings.json`, `.ai/**` | Gộp PR #22 (`8f2e83f`) trên `56dc4de`; CI evidence+verify qua. |
| `T-002` | Verify production Docker build & local prod compose + `golive-check.mjs` | `TODO` | — | `fix/prod-smoke-verify` | `apps/api/Dockerfile`, `infra/docker-compose.prod.yml`, `scripts/golive-check.mjs` | Confirm native `sharp` build on Alpine & live `/v1/catalog` smoke check. |
| `T-003` | Cloud deployment setup & `.env.prod` alignment | `BLOCKED` | — | — | `infra/.env.prod.example`, `infra/nginx.prod.conf` | Blocked: awaiting user target cloud host/domain choice (issue #27). |
| `T-004` | Prepare & publish clean Gò Vấp dataset for Week 4 user test | `TODO` | — | `data/govap-publish` | `apps/api/tools/**` | Pending user choice on dataset size (25 vs 64 vs 108) & OCR/AI review (issue #29). |
| `T-005` | Week 4 real-user testing & behavior tracking analysis | `BLOCKED` | — | — | `docs/research/**` | Depends on `T-003` and `T-004` go-live (issue #28). |
| `T-006` | F7 · Ground AI purpose tags and amenities in source notes | `DONE` | Codex | `fix/ai-source-evidence` | `apps/api/src/aiSuggest.ts`, `apps/api/tests/ai-suggest.mjs` | Gộp PR #25 (`2d84a97`) trên `3399347`; CI evidence+verify qua. |
| `T-007` | T08 · Consent per event and PR 24 CI tests | `DONE` | Codex + VitaCode | `feat/golive-tracking-consent` | `apps/api/src/events.ts`, `apps/api/tests/events.mjs`, `apps/web/src/lib/tracking.ts`, `apps/web/tests/consent.test.mjs`, `.github/workflows/profile.yml` | Gộp PR #24 (`67a1de6`) trên `11500db`; đóng issue #26. |
| `T-008` | Tìm món quanh điểm hẹn (compound query + token match) | `DONE` | VitaCode | `feat/remote-search` | `apps/web/app/index.tsx`, `apps/web/src/lib/placeSearch.ts`, `apps/web/tests/search.cjs` | Gộp PR #30 (`ed8fd81`) trên `800def6`; đóng issue #31. |
| `T-009` | HTML xuất bản tiếng Việt và favicon | `DONE` | VitaCode | `fix/gold-web-export` | `apps/web/app.config.js`, `apps/web/public/index.html` | Gộp PR #33 (`890e231`) trên `6184e50`. |
| `T-010` | Runbook vận hành production: tắt máy, sao lưu, phục hồi | `DONE` | VitaCode | `docs/prod-runbook` | `docs/prod-runbook.md` | Gộp PR #34 (`82b263e`) trên `66aacd8`; đóng issue #32. |
| `T-011` | HTTPS Caddy và build image API trong CI | `DONE` | — | `feat/golive-prod-https` | `.github/workflows/profile.yml`, `infra/docker-compose.prod.yml`, `scripts/golive-check.mjs`, `scripts/tests/golive-check.test.cjs` | Gộp PR #23 (`72b401e`) trên `9ea4c43`; CI evidence+verify qua. |

## Completed Milestones
Maintained once in `.ai/PROGRESS.md` (PR #15–#34 on `origin/main` `2d84a97`) to avoid duplication.

## Claiming Protocol
1. Inspect live locks per `.ai/LOCKS.md` (checking both task ID and `owned_paths` overlap).
2. Create an isolated worktree from `origin/main` (never stale local `main` or a shared checkout).
3. Atomically claim `<TASK-ID>.json` with your unique `owner_id` and minimal `owned_paths`.
4. Leave `.ai/TASKS.md` untouched in feature commits; update only at PR-merge/coordinator sync.
