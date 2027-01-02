# Agent-to-Agent Handoff

Passes work cleanly between **Antigravity (Gemini)**, **Codex**, **VitaCode**, **Gemini CLI**, and **Paseo** without replaying chat histories.

## Handoff Rules
1. **Two modes (zero merge conflicts):**
   - **In-flight parallel worktree handoff (pre-merge):** Update `status` (`"HANDOFF"` or `"REVIEW"`), `head_sha`, `heartbeat_at`/`heartbeat_epoch_ms`, and `next_action` in `$(git rev-parse --path-format=absolute --git-common-dir)/ai-locks/<TASK-ID>.json` so every worktree sees it immediately.
   - **Sequential / PR-boundary handoff:** Record below in `.ai/HANDOFF.md`.
2. Keep each entry <= 20 lines. Use **ISO-8601 UTC (`Z`)** timestamps (matching `.ai/LOCKS.md`). Cite paths and verified SHAs — never raw diffs or long logs.
3. Always state exact `HEAD` SHA, working tree status, and separate **Verified** from **Unverified / Blockers**.
4. Keep only active handoffs here; remove superseded entries once merged into `.ai/PROGRESS.md`.

## Handoff Template
```markdown
### Handoff: <TASK-ID> — <Short Title>
- **Timestamp (UTC):** YYYY-MM-DDTHH:MMZ
- **From → To:** <source agent> → <target agent or Any>
- **Worktree & Branch:** `<worktree>` on `<branch>`
- **HEAD SHA:** `<40-char SHA>` (`clean` | `dirty: <paths>`)
- **Owned Paths:** `<glob/list>`
- **Done:** <1–3 factual bullets>
- **Verified:** <exact commands / live checks + outcome>
- **Unverified / Blockers:** <what was NOT run or needs user input>
- **Next Action:** <single concrete next step>
```

---

## Active Handoffs

### Handoff: T-001 — Shared Project Memory PR Integration
- **Timestamp (UTC):** 2027-01-01T09:22Z
- **From → To:** Antigravity (Worker) → Paseo Reviewer (`02 · Reviewer` / Codex) & User
- **Worktree & Branch:** Isolated Paseo worktree on `chore/shared-project-memory` (branched from `origin/main` `7e8b18e`)
- **HEAD SHA:** See PR `HEAD` commit & `$LOCK_DIR/T-001.json` (`clean`)
- **Owned Paths:** `AGENTS.md`, `.gemini/settings.json`, `.ai/**`
- **Done:**
  - Established lean `AGENTS.md` (< 3.5 KB), `.gemini/settings.json`, and lazy-loaded `.ai/` memory on a clean branch from `origin/main`.
  - Hardened `.ai/LOCKS.md` for atomic double-claim blocking, cross-task `owned_paths` overlap detection, UTC epoch staleness, active-overdue protection, and owner-checked release.
- **Verified:** Live Paseo context recovery across Antigravity, Codex, and VitaCode; 7 coordination/failure test scenarios; zero source code modified; secrets & `<= 400` line budget checked.
- **Unverified / Blockers:** Standalone `gemini` CLI headless mode is optional (not configured with `GEMINI_API_KEY` on host). PR awaits user review; do not merge `main` or deploy production without approval.
- **Next Action:** Independent Paseo Reviewer verifies exact final `HEAD` SHA; then await user PR review.
