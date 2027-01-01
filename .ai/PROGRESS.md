# Project Progress Snapshot

Factual state only. Updated from verified `git` history and repository files.

## Current Baseline (`origin/main`)
- **HEAD:** `7e8b18e21f3a571071c2aef0be2c897ebe837b0c` (`Merge pull request #21 from Jay-Gabriel/fix/otel-esm-bootstrap`, `2026-12-31`).
- **Auto-Deploy Warning:** Pushing/merging to `main` triggers `.github/workflows/deploy-web-pages.yml` (GitHub Pages deploy of `apps/web`).
- **Open PRs:** PR for `T-001` (`chore/shared-project-memory`, docs/config only — pending user review).

## Completed Milestones (Merged to `origin/main`)

| ID | Summary | PR / Merge SHA | Date |
|---|---|---|---|
| `M-015` | Import 108 Gò Vấp draft places, 183 clips, 63 reviewers, 5 verified menu sources | PR #15 (`34a5ef5`) | 2026-12-30 |
| `M-016` | Local Ollama AI place summary & filter tag suggestions + `/manage` UI | PR #16 (`b96dc95`) | 2026-12-31 |
| `M-017` | Privacy-safe behavior tracking (`POST /v1/events`, admin summary, web tracker) | PR #17 (`b69e977`) | 2026-12-31 |
| `M-019` | Redis catalog cache, rate limiting, production env & OAuth hardening | PR #19 (`0cc70c4`) | 2026-12-31 |
| `M-018` | Production `apps/api/Dockerfile`, `docker-compose.prod.yml`, `nginx.prod.conf`, `golive-check.mjs` | PR #18 (`80f26a3`) | 2026-12-31 |
| `M-020` | OpenTelemetry Jaeger tracing + Helm chart (`infra/helm/rmap/`) + k3d guide | PR #20 (`c70d6c1`) | 2026-12-31 |
| `M-021` | Fix OpenTelemetry dynamic ESM bootstrap order & disable default OTLP metrics reader | PR #21 (`7e8b18e`) | 2026-12-31 |

## Branch & Toolchain Hygiene Notes
- Always branch new worktrees from `origin/main` (local `main` may lag behind remote).
- Keep concurrent write agents in separate Git worktrees (`isolation: "worktree"`); never share a single `local` checkout across active writers.
- Unmerged local feature candidate outside `origin/main`: `feat/menu-ocr-local` (`e89396c`, local Tesseract `vie+eng` menu OCR).

## Remaining Unverified / Pending Items (Before Full Go-Live)
1. Live `docker build` of `apps/api/Dockerfile` (confirming native `sharp` on Alpine) and `docker compose -f infra/docker-compose.prod.yml` smoke run.
2. Live `helm lint` / `k3d` verification (requires `helm` and `k3d` installed).
3. Cloud deployment target selection + real `.env.prod` configuration.
4. Publishing clean Gò Vấp places from draft to public + Week 4 real-user testing & tracking analysis.
