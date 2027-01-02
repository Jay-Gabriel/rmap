# Project Progress Snapshot

Factual state only. Updated from verified `git` history and repository files.

## Current Baseline (`origin/main`)
- **HEAD:** `2d84a973e72533a4f46d7585abd144719ee78507` (`Merge pull request #25 from Jay-Gabriel/fix/ai-source-evidence`, `2027-01-02`).
- **Auto-Deploy Warning:** Pushing/merging to `main` triggers `.github/workflows/deploy-web-pages.yml` (GitHub Pages deploy of `apps/web`).
- **Open PRs:** None. Open issues: #27 (host/domain/HTTPS), #28 (real-user test), #29 (Gò Vấp data G2).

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
| `M-022` | Drop email-like and phone-like values from tracking attribution/metadata (web + API) | PR #24 (`67a1de6`) | 2027-01-02 |
| `M-023` | Compound food query + token match ranking by milestone (issue #31) | PR #30 (`ed8fd81`) | 2027-01-02 |
| `M-024` | Vietnamese HTML metadata, Open Graph tags and favicon for /rmap | PR #33 (`890e231`) | 2027-01-02 |
| `M-025` | Production runbook: stop, backup, restore, rollback (issue #32) | PR #34 (`82b263e`) | 2027-01-02 |
| `M-026` | Shared project memory, AGENTS.md and .ai coordination docs | PR #22 (`8f2e83f`) | 2027-01-02 |
| `M-027` | HTTPS Caddy config check and API image build in CI | PR #23 (`72b401e`) | 2027-01-02 |
| `M-028` | Ground AI draft summaries, purpose tags and amenities in source notes | PR #25 (`2d84a97`) | 2027-01-02 |

## Branch & Toolchain Hygiene Notes
- Always branch new worktrees from `origin/main` (local `main` may lag behind remote).
- Keep concurrent write agents in separate Git worktrees (`isolation: "worktree"`); never share a single `local` checkout across active writers.
- Unmerged local feature candidate outside `origin/main`: `feat/menu-ocr-local` (`e89396c`, local Tesseract `vie+eng` menu OCR).

## Remaining Unverified / Pending Items (Before Full Go-Live)
1. Live `docker build` of `apps/api/Dockerfile` (confirming native `sharp` on Alpine) and `docker compose -f infra/docker-compose.prod.yml` smoke run.
2. Live `helm lint` / `k3d` verification (requires `helm` and `k3d` installed).
3. Cloud deployment target selection + real `.env.prod` configuration.
4. Publishing clean Gò Vấp places from draft to public + Week 4 real-user testing & tracking analysis.
