# `.ai/` — Shared Project Memory Index

Compact, git-tracked coordination memory shared across **Antigravity (Gemini)**, **Codex**, **VitaCode**, **Gemini CLI**, and **Paseo**.

## 1. File Map & Lazy-Load Policy
Load strictly on demand — never read all `.ai/` files upfront:

| File | Purpose | Read when | Update when |
|---|---|---|---|
| `AGENTS.md` (repo root) | Global rules, commands, guardrails | Auto-loaded at session start | Repo-wide workflow changes |
| `.ai/TASKS.md` | Task backlog & planned path ownership | Picking or scoping a task | Coordinator/PR-boundary sync only |
| `.ai/LOCKS.md` | Worktree commands, atomic lock & recovery protocol | Before editing files in parallel | Protocol changes only |
| `.ai/HANDOFF.md` | Sequential / PR-boundary handoffs | Resuming or handing off a branch | Sequential pause or PR boundary |
| `.ai/PROGRESS.md` | Factual `origin/main` & milestone snapshot | Orienting on project state | After PR merge or milestone |
| `.ai/DECISIONS.md` | Verified technical ADRs | Before architectural changes | Durable technical decision approved |

> **Parallel rule:** Live task claims, ownership locks, and in-flight cross-worktree handoffs live in `$(git rev-parse --path-format=absolute --git-common-dir)/ai-locks/<TASK-ID>.json` (untracked, shared across all worktrees). Never edit `.ai/*.md` inside parallel feature branches.

## 2. Verified Tool & Paseo Compatibility Matrix

| Agent / Tool | Paseo Provider / CLI | Reads `AGENTS.md`? | Verified Notes & Quirks |
|---|---|---|---|
| **Antigravity (Gemini)** | Paseo `antigravity/gemini-4-neon`, `gemini-4-carbon` | Native (auto-injected) | Live-verified via Paseo. `plan` mode prompts on shell/dot-git reads; use `node -e` lock commands in `.ai/LOCKS.md`. |
| **Codex** | `codex-cli` / Paseo `codex/gpt-6.3-astra` | Native (auto-loaded, max ~32 KiB) | Live-verified via Paseo (`modeId: "auto"`). Paseo profiles: `01 · Builder`, `02 · Reviewer`, `03 · Security`. |
| **VitaCode** | `vitacode` / Paseo `vitacode/vitacode-api-v2/v-llm-v1-xlarge` | Native (repo + user `AGENTS.md`) | Live-verified via Paseo. Modes: `build`, `ptnt`, `tech-lead`, `vinsoc` (`list_models` empty until launched). Prompts on shell unless `features.auto_accept: true`. |
| **Gemini CLI** (optional) | Standalone `gemini` CLI (not a Paseo provider) | Via `.gemini/settings.json` (`context.fileName`) | Avoids duplicate `GEMINI.md`; supports `-w/--worktree`. Headless `-p` requires configured auth/API key. |
| **Paseo** | Local daemon + MCP | Orchestrator | Always use `isolation: "worktree"` from `origin/main` for write tasks; attach `task_id` & `owned_paths` in workspace metadata. |

## 3. Paseo Launch Prompt Snippet (Token-Lean)
```text
Follow AGENTS.md. Inspect live locks per .ai/LOCKS.md, check .ai/TASKS.md for <TASK-ID>, and read .ai/HANDOFF.md if continuing prior work. Claim <TASK-ID>.json atomically before editing. Work only inside this worktree and owned paths.
```

## 4. Token Hygiene Rules
- Keep `AGENTS.md` under ~3.5 KB (~900 tokens) since it auto-loads every session.
- Keep each `.ai/*.md` concise (< 150 lines); store paths, SHAs, and 1-line outcomes only.
