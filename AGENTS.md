# AGENTS.md — RMap Shared Agent Rules

Single Source of Truth for **Antigravity (Gemini)**, **Codex**, **VitaCode**, **Gemini CLI**, and **Paseo** on `rmap`.

## 1. Non-Negotiable Guardrails
- **No business inference:** Never invent requirements, pricing, amenities, hours, or UX flows; verify canonical docs or ask the user.
- **No duplicate agent docs:** Never create `GEMINI.md` or `CLAUDE.md`; cite canonical files by path.
- **Scope & safety:** Edit only claimed paths. Never edit source code on docs/memory/audit tasks. Never commit `.env*`, keys, or PII. Never push, merge, or deploy without explicit user approval.
- **Deploy warning:** Push to `main` triggers `.github/workflows/deploy-web-pages.yml` (GitHub Pages deploy of `apps/web`).
- **Strict verification:** Never claim done without real command output on the exact final `HEAD` SHA.

## 2. Canonical Docs (Read On Demand)
- Plan & specs: `README.md`, `docs/product-brief.md`, `docs/prd-mvp1.md`, `docs/ux-specs.md`, `docs/op1-preview.md`
- Architecture & stack: `docs/technical-handbook.md`, `infra/local-stack.md`; research principles (if on branch): `GOALS.md`, `PRINCIPLES.md`
- CI & deploy: `.github/workflows/profile.yml`, `.github/workflows/deploy-web-pages.yml`
- Shared AI memory index: `.ai/README.md`

## 3. Repository Layout (`origin/main`)
- `apps/api/` — Node 22 ESM + TS + Express 5 + Postgres/PostGIS + Redis + OTel (`Dockerfile`, `src/`, `tests/`, `tools/`)
- `apps/web/` — Expo Router + React Native Web + MapLibre GL JS (`app/`, `tests/`)
- `infra/` — Compose (`docker-compose.yml`, `compose.local.yml`, `compose.otel.yml`, `docker-compose.prod.yml`), `postgres/*.sql`, `nginx.prod.conf`, `helm/rmap/`, `k3d/README.md`
- `scripts/`, `tools/` — Go-live checker (`scripts/golive-check.mjs`), Python video utils (`tools/govap_videos.py`)

## 4. Verified Build & Test Commands (`origin/main` CI)
Run touched-area checks first; full CI gate is `.github/workflows/profile.yml`:
- API build & unit (`node --test`): `(cd apps/api && npm run typecheck && npm run build)` & `node --test tests/<op1|govap|ai-suggest|events|hardening|telemetry>.mjs`
- API DB/stack/media (CI): `apps/api/tests/{profile,demo,media,local-stack}.mjs`
- Web build & Playwright (CI): `(cd apps/web && npm run typecheck && EXPO_PUBLIC_API_URL=/v1 npm run build)`; `apps/web/tests/{location,menu,profiles}.cjs`
- Utilities: `python3 -m unittest discover -s tools -p test_govap_videos.py`; `node --test scripts/tests/golive-check.test.cjs` (local; not in `profile.yml`)

## 5. Multi-Agent Coordination
1. **Lazy-load:** Read `AGENTS.md` + only the `.ai/` file needed (`.ai/TASKS.md`, `.ai/LOCKS.md`, or `.ai/HANDOFF.md`).
2. **Worktrees:** Never let 2 write agents share one directory. Always branch from `origin/main` (never stale local `main`); commands are in `.ai/LOCKS.md`.
3. **Live locks & handoffs:** Before editing, inspect and atomically claim `$(git rev-parse --path-format=absolute --git-common-dir)/ai-locks/<TASK-ID>.json` per `.ai/LOCKS.md`. Never edit `.ai/*.md` inside parallel feature branches; put live status/handoff notes in the lock JSON and sync `.ai/*.md` at PR/coordinator boundaries.
4. **PR & CI evidence:** Keep diffs `<= 400` added+deleted lines. PR body MUST include exact `HEAD` SHA + 4 non-empty lines (`Cỡ —`, `Dọn —`, `Ca thật —`, `Ca xấu —`). Independent read-only QA verifies on final SHA before merge.
