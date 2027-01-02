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
| `T-001` | Establish & verify Shared Project Memory (`AGENTS.md`, `.gemini/settings.json`, `.ai/`) | `REVIEW` | Antigravity | `chore/shared-project-memory` | `AGENTS.md`, `.gemini/settings.json`, `.ai/**` | Isolated PR from `origin/main`; zero source code touched; independent Paseo Reviewer QA on final SHA. |
| `T-002` | Verify production Docker build & local prod compose + `golive-check.mjs` | `TODO` | — | `fix/prod-smoke-verify` | `apps/api/Dockerfile`, `infra/docker-compose.prod.yml`, `scripts/golive-check.mjs` | Confirm native `sharp` build on Alpine & live `/v1/catalog` smoke check. |
| `T-003` | Cloud deployment setup & `.env.prod` alignment | `BLOCKED` | — | — | `infra/.env.prod.example`, `infra/nginx.prod.conf` | Blocked: awaiting user target cloud host/domain choice. |
| `T-004` | Prepare & publish clean Gò Vấp dataset for Week 4 user test | `TODO` | — | `data/govap-publish` | `apps/api/tools/**` | Pending user choice on dataset size (25 vs 64 vs 108) & OCR/AI review. |
| `T-005` | Week 4 real-user testing & behavior tracking analysis | `BLOCKED` | — | — | `docs/research/**` | Depends on `T-003` and `T-004` go-live. |

## Completed Milestones
Maintained once in `.ai/PROGRESS.md` (PR #15–#21 on `origin/main` `7e8b18e`) to avoid duplication.

## Claiming Protocol
1. Inspect live locks per `.ai/LOCKS.md` (checking both task ID and `owned_paths` overlap).
2. Create an isolated worktree from `origin/main` (never stale local `main` or a shared checkout).
3. Atomically claim `<TASK-ID>.json` with your unique `owner_id` and minimal `owned_paths`.
4. Leave `.ai/TASKS.md` untouched in feature commits; update only at PR-merge/coordinator sync.
