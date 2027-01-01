# File Ownership, Locking & Parallel Worktree Protocol

Simple, zero-framework rules preventing concurrent agents (**Antigravity**, **Codex**, **VitaCode**, **Gemini CLI**, **Paseo**) from clobbering files, colliding on paths, or stealing active locks.

## 1. Two-Layer Coordination
1. **Planned ownership (git-tracked, coordinator-synced):** `Exclusive Paths` in `.ai/TASKS.md`.
2. **Live locks & in-flight handoffs (untracked, shared across all worktrees):**
   ```bash
   LOCK_DIR="$(git rev-parse --path-format=absolute --git-common-dir)/ai-locks"
   ```
   Always use `--path-format=absolute` so subdirs and linked worktrees resolve to the exact same `.git/ai-locks` directory.

## 2. Lock Schema (`$LOCK_DIR/<TASK-ID>.json`)
Filename MUST match a `<TASK-ID>` in `.ai/TASKS.md`. Always record `owner_id` (unique agent/session ID, e.g. `$PASEO_AGENT_ID` or `<agent>:<pid>`) and UTC timestamps + `heartbeat_epoch_ms`:

```json
{
  "task_id": "T-002",
  "status": "IN_PROGRESS",
  "agent": "codex | vitacode | antigravity | gemini-cli",
  "owner_id": "agent-uuid-or-unique-session-id",
  "worktree": "/abs/path/to/worktree",
  "branch": "fix/prod-smoke-verify",
  "head_sha": "7e8b18e21f3a571071c2aef0be2c897ebe837b0c",
  "owned_paths": ["apps/api/Dockerfile", "infra/docker-compose.prod.yml"],
  "acquired_at": "2027-01-01T09:00:00Z",
  "heartbeat_at": "2027-01-01T09:00:00Z",
  "heartbeat_epoch_ms": 1798794000000,
  "next_action": ""
}
```
- `status`: `"IN_PROGRESS"` | `"REVIEW"` | `"HANDOFF"`.
- **UTC staleness rule:** A heartbeat is overdue when `(Date.now() - heartbeat_epoch_ms) > 14_400_000` (4h). **Never** subtract a `Z` timestamp from local `UTC+7` wall-clock time.

## 3. Conflict, Crash, Expiry & Ownership Rules
1. **Same task double-claim:** Atomic create (`flag: "wx"`) fails with `EEXIST` — second agent must abort.
2. **Cross-task path overlap:** Acquire checks all existing `*.json` locks inside an atomic `mkdir` mutex (`$LOCK_DIR/.claim.lock`) for exact, directory-prefix, or glob overlap (`/**`, `/*`) and aborts with `PATH_OVERLAP` if any lock (active or overdue) collides.
3. **Crashed agent / lost heartbeat (`> 4h`):** Never silently delete. Verify liveness via Paseo (`get_agent_status(owner_id)` / `list_agents`) and `git -C <worktree> status --short`. Only remove an abandoned lock after confirming the agent is dead/closed AND with user/coordinator approval.
4. **Expired heartbeat (`> 4h`) while agent is STILL running:** Heartbeat expiry NEVER authorizes stealing a lock. If Paseo shows `owner_id` is `running` or worktree is actively changing, treat as **ACTIVE (heartbeat overdue)** and notify owner/user to refresh `heartbeat_at` + `heartbeat_epoch_ms`.
5. **Owner-only release:** Release MUST verify `lock.owner_id === caller_owner_id`. Any mismatch aborts with `OWNER_MISMATCH`.

## 4. Standard Zero-Framework Commands (`node -e`)
**Create isolated worktree (always from `origin/main`, never local `main`):**
- Paseo: `paseo workspace create --isolation worktree --mode branch-off --new-branch <type>/<slug> --base origin/main`
- Git CLI: `git worktree add ../rmap-<slug> -b <type>/<slug> origin/main`

**Inspect live locks & UTC age:**
```bash
node -e 'const fs=require("fs"),cp=require("child_process"),d=cp.execSync("git rev-parse --path-format=absolute --git-common-dir").toString().trim()+"/ai-locks",now=Date.now(); for(const f of (fs.existsSync(d)?fs.readdirSync(d).filter(x=>x.endsWith(".json")).sort():[])){const j=JSON.parse(fs.readFileSync(d+"/"+f,"utf8")); const ageMs=now-(j.heartbeat_epoch_ms??Date.parse(j.heartbeat_at)); console.log(f,j.status,j.agent,"owner="+j.owner_id,"age_min="+Math.round(ageMs/60000),ageMs>14400000?"OVERDUE_HEARTBEAT":"OK",JSON.stringify(j.owned_paths));}'
```

**Acquire lock atomically (blocks duplicate task, empty paths, AND overlapping `owned_paths`):**
```bash
TASK_ID=T-XXX AGENT=codex OWNER_ID="${PASEO_AGENT_ID:-$AGENT-$$}" OWNED_PATHS="path/a,path/b" node -e 'const fs=require("fs"),cp=require("child_process"),d=cp.execSync("git rev-parse --path-format=absolute --git-common-dir").toString().trim()+"/ai-locks"; fs.mkdirSync(d,{recursive:true}); const m=d+"/.claim.lock"; fs.mkdirSync(m); (()=>{try{const want=(process.env.OWNED_PATHS||"").split(",").map(s=>s.trim()).filter(Boolean); if(!want.length){console.error("EMPTY_OWNED_PATHS"); process.exitCode=2; return;} const base=p=>p.replace(/^\.\//,"").replace(/\/+$/,"").replace(/\/\*\*$/,"").replace(/\/\*[^/]*$/,""); const hit=(a,b)=>{const x=base(a),y=base(b); return !x||!y||x==="."||y==="."||x==="*"||y==="*"||x===y||x.startsWith(y+"/")||y.startsWith(x+"/");}; for(const f of fs.readdirSync(d).filter(x=>x.endsWith(".json"))){const j=JSON.parse(fs.readFileSync(d+"/"+f,"utf8")); for(const w of want) for(const o of (j.owned_paths||[])) if(hit(w,o)){console.error("PATH_OVERLAP",f,o,w); process.exitCode=2; return;}} const now=Date.now(),iso=new Date(now).toISOString(); fs.writeFileSync(d+"/"+process.env.TASK_ID+".json",JSON.stringify({task_id:process.env.TASK_ID,status:"IN_PROGRESS",agent:process.env.AGENT,owner_id:process.env.OWNER_ID,worktree:process.cwd(),branch:cp.execSync("git branch --show-current").toString().trim(),head_sha:cp.execSync("git rev-parse HEAD").toString().trim(),owned_paths:want,acquired_at:iso,heartbeat_at:iso,heartbeat_epoch_ms:now,next_action:""},null,2)+"\n",{flag:"wx"});} finally{fs.rmdirSync(m);}})();'
```

**Owner-checked release (blocks non-owners):**
```bash
TASK_ID=T-XXX OWNER_ID="${PASEO_AGENT_ID:-codex-$$}" node -e 'const fs=require("fs"),cp=require("child_process"),p=cp.execSync("git rev-parse --path-format=absolute --git-common-dir").toString().trim()+"/ai-locks/"+process.env.TASK_ID+".json"; const j=JSON.parse(fs.readFileSync(p,"utf8")); if(j.owner_id!==process.env.OWNER_ID){console.error("OWNER_MISMATCH",j.owner_id,process.env.OWNER_ID); process.exit(3);} fs.unlinkSync(p);'
```

## 5. Shared Hot-File Rules (Serialize Edits) & Paseo Metadata
Only **one** active lock may own: `apps/api/src/{app,server}.ts`, `apps/web/app/{_layout,index,manage,research}.tsx`, `apps/web/app/places/[id].tsx`, `.github/workflows/{profile,deploy-web-pages}.yml`, `apps/{api,web}/package{,-lock}.json`, `infra/postgres/*.sql`. Never edit `.ai/*.md` inside parallel feature branches. Attach `task_id` and `owned_paths` to Paseo workspace metadata (`update_workspace`) and never run concurrent write agents in a shared `local` checkout.
