---
last_updated: 2026-04-17T12:00:00Z
last_commit: fb7bc8a
---

# Planned Features

Backlog structured by **iteration** — each iteration produces a usable dashboard update. Background infrastructure work (authoring skills, test runner) is tracked separately and does not gate dashboard iterations.

---

## Strategic Pivot — Standalone Electron App (2026-04-17)

ii is transitioning from a Claude Code plugin to a standalone Electron application. The existing SvelteKit dashboard is ported into the Electron renderer. All existing features remain — they gain PTY terminals, app-level pipeline orchestration, and eventually DSPy-inspired signature-based primitive configuration.

### Electron Phase 1 — Shell + PTY
*Goal: standalone app that replaces the dev-server workflow. All existing views work in Electron.*

- [ ] **Electron wrapper** — Electron main process hosts the SvelteKit app in BrowserWindow. Existing pages, API routes, SSE, and file watching work unchanged.
- [ ] **PTY terminal panel** — integrated terminal panel (like VS Code) using node-pty + xterm.js. Can spawn `claude` CLI sessions. Multiple terminals supported.
- [ ] **CC discovery** — find Claude Code CLI at default install location (`~/.claude/local/`). Settings page for override path. Validate on startup.
- [ ] **Build + packaging** — electron-builder or electron-forge config. Dev mode with hot reload. macOS .dmg packaging.

### Electron Phase 2 — PTY Pipeline Runner
*Goal: pipelines run as visible, interactive, steerable agent sessions.*

- [ ] **App-level pipeline orchestrator** — Electron main process owns pipeline execution. Reads pipeline YAML, manages step sequencing, `when:` evaluation, `next:`/`on_fail:` branching, retry logic. Salvages state management logic from `pipeline-advance.py`.
- [ ] **One PTY per step** — each pipeline step spawns a `claude` CLI process in a dedicated PTY terminal. Terminal is visible in the app; user can type into it to steer the agent.
- [ ] **Step result collection** — orchestrator reads step exit codes and output from the PTY process. Maps to `success`/`exit_code`/`answer` for `when:` evaluation.
- [ ] **Composer live view** — Composer canvas highlights the currently executing node. Terminal panel shows the active step's PTY.
- [ ] **Run state persistence** — `.ii/runs/<run_id>/state.json` written by the Electron orchestrator (same schema, different writer).

### Electron Phase 3 — Signature-Based Primitives (research required)
*Goal: primitives become programmable, not just promptable.*

- [ ] **DSPy research** — study DSPy signatures, optimizers, and the "programming not prompting" model. Identify what translates to a TypeScript/Node implementation.
- [ ] **Signature type system** — TypeScript types for primitive signatures: typed inputs, typed outputs, constraints, assertions. No Python dependency.
- [ ] **Prompt generation from signatures** — given a signature, generate the actual prompt text automatically. The signature is the source of truth; the prompt is derived.
- [ ] **Signature editor UI** — primitive detail views show the signature (inputs, outputs, constraints) instead of raw markdown. Edit the signature; the prompt updates.
- [ ] **Signature optimization** — run a primitive multiple times, measure output quality against assertions, auto-tune the generated prompt. The DSPy loop, in TS.

### Electron Phase 4+ — Observability, Triggers, Team
*Unchanged from previous roadmap — see Future Iterations below.*

---

## Previous Dashboard Iterations (carried forward — all still apply in Electron context)

### ✅ Iteration 1 — Primitives Library (done)
*Goal: see all your Claude Code primitives in one place.*

- [x] SvelteKit dashboard app with live SSE pipeline
- [x] Primitives view: reads from disk, grouped by type, filtered by scope
- [x] Primitive inspector panel (read-only)
- [x] Multi-page shell: Activity Bar, Sidebar, Toolbar, Status Bar
- [x] Composer (mock canvas), Pipelines (mock list), Runs (mock table)

---

### ✅ Iteration 2 — Primitive Editor (done, commit 37a6336)
*Goal: edit any primitive from the dashboard. The library becomes a live control panel, not just a viewer.*

- [x] **Editable inspector panel** — Inspector fully rewritten with edit mode (`<textarea>`), Save (Cmd+S shortcut + button) writes back to disk via PUT, saved toast confirms. SSE picks up the change.
- [x] **Markdown viewer + syntax highlighting** — read mode renders markdown with `marked`; Python files highlighted with `shiki`. Plain text fallback for other types.
- [x] **New primitive scaffolding** — "＋ New" in Toolbar opens `NewPrimitiveModal` (type picker + path preview). POST to `/api/primitives` scaffolds the minimal file in the correct location.
- [x] **Delete primitive** — trash icon in inspector with confirmation dialog. DELETE to `/api/primitives/[...key]` removes the file from disk.
- [x] **Authoring skills updated** — complete frontmatter field reference added to authoring-skills skill docs.

---

### Iteration 3 — Live Composer
*Goal: the Composer shows your real pipelines, not mock data.*

Split across three phases.

**Design phase: done (2026-04-14).** Two specs landed:
- `docs/superpowers/specs/2026-04-14-ii-pipeline-schema-design.md` — pipeline YAML schema.
- `docs/superpowers/specs/2026-04-14-ii-pipeline-runner-design.md` — runner architecture (Haiku-pinned `/pipeline:run` slash command + two procedures + three hooks + `.ii/runs/<session_id>/` layout).

#### Phase 1 — Schema + authoring (landed 2026-04-14 at commit 79688e2; **schema redesigned in-flight 2026-04-14**)

The design spec was rewritten on 2026-04-14 (after the commit) to reflect an iteration-3 redesign: five step types (`display` removed), `verify:` procedure lists replacing `outputs: [...]`, structured `when:` expression tree replacing free-form `condition:` strings, `mcp:` removed from `context:`, interpolation surface narrowed to `exit_code` / `success` / `answer`. The schema, validator, and fixtures are being reworked by a separate subagent in parallel to this update. The authoring skill and scaffold command still reference the OLD schema and are tracked as tech debt.

- [x] **Pipeline YAML schema (OLD)** — `schemas/pipeline.schema.json` at commit 79688e2. Being rewritten to the new shape.
- [x] **Structural validator (OLD)** — `.claude/primitives/procedures/validate-pipeline.py` at commit 79688e2. Exit-code contract (0/2/1) preserved; being rewritten to drop `outputs:` / free-form-condition checks and add `when:` tree walking (forward-ref check, `answer:`-on-non-input check, empty-operator check).
- [x] **Validator test corpus (OLD)** — `tests/fixtures/pipelines/` (7 fixtures) + `tests/procedures/test_validate_pipeline.sh`. Being rewritten to cover the new shape.
- [x] **Directory conventions** — `.ii/pipelines/{.gitkeep,README.md}` and `.ii/runs/{.gitkeep,README.md}`. Unchanged by the redesign.
- [x] **Authoring skill (OLD-schema)** — `skills/authoring-pipelines/SKILL.md`, six-section template. **Tech debt: references `display` step type, `outputs:` field, free-form `condition:` strings. Needs rewrite pass.**
- [x] **Scaffold command (OLD-schema)** — `commands/pipelines/new.md`, `/pipelines:new <name>`. **Tech debt: minimal scaffold emitted is OLD-schema YAML. Needs update to emit valid new-schema YAML.**
- [ ] **Rework validator, schema, fixtures to new shape** — drop `display` step type, drop `outputs:`, replace `condition:` with structured `when:` tree validation, drop `context.mcp`, add negative fixtures for `when:` forward-refs, `answer:` on non-input steps, empty operator arrays.
- [ ] **Rewrite `skills/authoring-pipelines/SKILL.md` to the new schema.**
- [ ] **Rewrite `commands/pipelines/new.md` scaffold emitter to the new schema.**

Note: Phase 1 deliberately did **not** seed `.ii/pipelines/feature-scaffold.pipeline.yaml` — that is the UI-demo artifact owned by Phase 2 (distinct from the validator test fixtures under `tests/fixtures/pipelines/`).

#### ✅ Phase 2 — Composer UI wire-up (done, 2026-04-14)

- [x] **Seed feature-scaffold pipeline** — `.ii/pipelines/feature-scaffold.pipeline.yaml` written from the schema-spec example (10 steps, validates cleanly). Seeded into `.ii/pipelines/` by `ii:init` for every new project.
- [x] **Plugin-packaged schema showcase** — `pipelines/pipeline-features-example.pipeline.yaml` added to the ii plugin repo. Covers every schema feature (all five step types, all `when:` operators, `verify:`, `on_fail:`, `maxRetries`, `next:`, all built-in vars). Resolved automatically by `pipeline-advance.py` fallback lookup when not overridden locally. Serves as an authoring reference and a manual test fixture for the runner.
- [x] **Pipeline types** — `dashboard/src/lib/pipelines/types.ts`: `Step` discriminated union, `WhenExpr` recursive type, `ContextBlock`, `Pipeline`.
- [x] **Pipeline loader** — `dashboard/src/lib/server/pipelines.ts`: `loadPipelines()`, `loadPipeline()`, `applyPipelineChange()`, `PipelineParseError`.
- [x] **Pipeline → graph translator** — `dashboard/src/lib/pipelines/toGraph.ts`: `pipelineToGraph()`, `formatWhen()`, `GraphNode`/`GraphEdge`/`PipelineGraph` types. `verify:` entries become gate nodes; `when:` becomes edge labels; `runSeq` follows `next` edges only.
- [x] **Layout engine** — `dashboard/src/lib/pipelines/layout.ts`: `layoutGraph()` pure BFS-layered layout. No YAML positions, no sidecar file. Constants: `NW=168`, `NH=38`, gate `28×28px`.
- [x] **API endpoints** — `GET /api/pipelines` (list), `GET /api/pipelines/[name]` (single pipeline + graph).
- [x] **SSE watches `.ii/pipelines/`** — `watcher.ts` invokes `applyPipelineChange` + emits `PipelineEvent`; `events.ts` bus widened to `DashboardEvent` union.
- [x] **ComposerSidebar live list** — rewritten: fetches `/api/pipelines`, SSE subscription, empty state.
- [x] **ComposerView live graph** — rewritten: fetches `/api/pipelines/[name]`, renders step nodes + gate diamonds, `when:` edge labels with `<title>` tooltip, gate inspector.
- [x] **Mock data retired** — `NODES`, `EDGES`, `RUN_SEQ`, `NodeDef`, `EdgeDef`, `NW`, `NH`, `CW`, `CH`, `PT` removed from `lib/mock.ts`; `WORKFLOWS` and `RUNS` kept.
- [x] **Store cleanup** — `selectedWorkflow` → `selectedPipeline` (`string | null`), `currentRunSeq` writable store added.
- [x] **Test coverage** — 30 tests passing: 8 loader tests + 22 graph/layout/runSeq tests.
- [x] **Type check** — `npm run check` → 0 errors, 0 warnings.

**Design decisions locked in Phase 2:**
- Layout is pure derivation (no YAML positions, no sidecar file) using runSeq-ordered BFS layering.
- `when:` renders as edge label on the edge arriving at the target step (not source).
- `on_fail` edges are plain labeled edges (no gate chain).
- Gate nodes are `type: 'gate'`, diamond shape (rotate 45deg), 28×28px.
- `git_commit` step in feature-scaffold has no incoming visual edge — correct runtime behavior (only reached when `error_fixer` is skipped via its `when:` condition), but graph shows no visual edge. Noted as a design limitation.
- vitest 4.1.x required (first version with Vite 8 peer dep support).
- **UI not verified in browser** — headless environment; logic verified via API only.

#### Phase 3 — Runner (hook-driven architecture; landed 2026-04-15 at commit 01b0045)

A single Haiku session executes the whole pipeline end to end. The command body is ~15 lines of prose — all interpretive work (interpolation, `when:` evaluation, `next:` / `on_fail:`, retry counting, state.json mutation) lives in `pipeline-advance.py` called from a PostToolUse hook. The hook writes the next dispatch blob into `additionalContext`; Haiku reads it and executes exactly the tool named in it.

- [x] **`/pipeline:run` slash command** — `commands/pipelines/run.md` with Haiku frontmatter, `!<bash>` SETUP lines, `<todo-init>` + `<dispatch>` body prose. (c1085ae)
- [x] **`pipeline-advance.py` procedure** — both `--init` and `--advance` modes. Implements TodoWrite init contract, tool-response extraction (`is_error` anchor), retry counter semantics, `when:` evaluation, `next:`/`on_fail:` branching, verify-chain in-process. (022ef1e, a6b5626)
- [x] **`check-pipeline-narrowing.py` procedure** — static narrowing validator. 5/5 unit tests passing. (a4e98da)
- [x] **Four hooks + hooks.json registration** — `pipeline-step-guard` (PreToolUse), `pipeline-observer` (Pre+Post), `pipeline-advancer` (PostToolUse), `pipeline-session-cleanup` (SessionEnd). (01b0045)
- [x] **State layout** — `.ii/runs/<session_id>/{state.json, events.jsonl, step-outputs/}` + `/tmp/pipeline-<session_id>.config.json` bridge file, session-keyed for parallel isolation.
- [x] **`<dispatch>` and `<todo-init>` contracts** — tagged JSON, strict shapes, specified in the runner spec and implemented in `pipeline-advance.py`.
- [x] **Unit tests** — `test_pipeline_advance.sh` 32/32, `test_check_pipeline_narrowing.sh` 5/5.

**Still open:**
- [x] **Live E2E / Haiku-reliability smoke** — landed 2026-04-16. Session `f0696309-d542-459b-ad94-a3c61b117914` ran `pipelines/example.pipeline.yaml` end-to-end; `steps_executed: 8` of 10 (two `when:`-skipped), `status: completed`. Required a debug pass: removed `pipeline-step-guard.sh`, removed `disable-model-invocation` from `skills/pipeline-run/SKILL.md` + added `ToolSearch`, fixed four `pipeline-advance.py` bugs (env-var interpolation, subagent/skill output capture, `AskUserQuestion` answer extraction via `tool_response["answers"]`, `events.jsonl` creation in `cmd_init`). See `docs/current-state.md` Phase 3.1 section. `feature-scaffold.pipeline.yaml` not yet re-run but fixes are schema-general.
- [ ] **Parallel-isolation test.** Two concurrent runs, verify session_id keying holds.
- [ ] **Runs view reads `events.jsonl`** — dashboard surfaces real runner events. Still renders mock data from `lib/mock.ts`.

**Hooks deliberately deferred past v1** (listed in `hooks-architecture.md` as concerns 5/7/8): context score tracking, retry as a dedicated hook (folded into the advancer procedure), DAG state machine enforcement (redundant), session lifecycle bookkeeping beyond SessionEnd.

---

### ✅ Iteration 3.5 — Multi-Project Dashboard (done, 2026-04-16)
*Goal: multiple CC projects can connect to a single running dashboard. Switch between them via a project selector in the ActivityBar.*

Full spec: `docs/superpowers/specs/2026-04-15-multi-project-dashboard.md`

- [x] **In-memory project registry** — `lib/server/projects.ts`: `registerProject()`, `getProjects()`, `getProject()`, `getFirstProject()`, startup auto-register from `II_PROJECT_ROOT`.
- [x] **`POST /api/projects`** — register a project root; validates absolute path + directory exists; starts watcher for new root.
- [x] **`GET /api/projects`** — list all registered projects.
- [x] **Project-scoped endpoints accept `?root=`** — `/api/primitives`, `/api/pipelines`, `/api/pipelines/[name]` all accept an optional `?root=<path>` param; fall back to `getFirstProject()?.root`.
- [x] **Pipeline scoping** — `GET /api/pipelines` merges project + plugin pipelines, each tagged with `scope: 'project' | 'plugin'` and optional `pluginName`. `loadPipelines(dir?, root?)` and `loadPipeline(name, dir?, root?)` accept optional root override. Project-local pipelines win over same-named plugin pipelines.
- [x] **Multi-root SSE watcher** — `watcher.ts` `addProjectRoot(root)` dynamically extends the Chokidar watcher; `PrimitiveDelta` and `PipelineEvent` gain `projectRoot?: string` field; `applyPipelineChange` widened to `.ii/pipelines` substring match.
- [x] **`projects` + `activeProject` stores** — `stores/projects.ts`; `fetchProjects()` calls `GET /api/projects` and restores last active project from `localStorage`; app mount seeds stores from SSR data then calls `fetchProjects()`.
- [x] **Project selector tile in ActivityBar** — green initials badge (28×28px) below CC logo, toggles `ProjectsPanel`.
- [x] **`ProjectsPanel.svelte`** — slide-in panel (daisyUI + inline Tailwind) anchored at `left-[44px]`; lists connected projects with initials badge, name, full path, active indicator; clicking a row sets `activeProject` and closes panel.
- [x] **`projectInitials()` utility** — `lib/utils/initials.ts`.
- [x] **All project-scoped API calls pass `?root=`** — `+page.server.ts` seeds `projects` list; `stores/primitives.ts` filters SSE events by `projectRoot`; `ComposerSidebar` and `ComposerView` append `?root=` and re-fetch on `activeProject` change; `+page.svelte` reactively fetches primitives on project switch.
- [x] **`/ii:dashboard` command** — if server running: `POST /api/projects` to register current project. "Restart required" limitation removed.
- [x] **Bug fix: primitives refetch on project switch** — `fetchPrimitivesForProject(root)` added to `stores/primitives.ts`; reactive `$: if ($activeProject) fetchPrimitivesForProject($activeProject.root)` in `+page.svelte`.
- [x] **Bug fix: `parseFrontmatter` fallback** — `lib/server/primitives.ts` now catches YAML parse errors in a `parseFrontmatter()` helper and falls back to line-by-line regex extraction, preventing malformed frontmatter from silently dropping primitives.

---

### Iteration 4 — Composer ↔ Library Link
*Goal: the Composer and Primitives Library are connected. Clicking a node shows the primitive; editing it reflects immediately.*

- [ ] **Node → primitive link** — clicking a Composer node opens the Primitive inspector for the referenced file (same panel as in the Library view). If the primitive doesn't exist yet, offer to scaffold it.
- [ ] **Edit from Composer** — the inspector opened from a node is editable (same editor from Iteration 2). Changes save to disk and SSE reflects them.
- [ ] **Add node from library** — drag a primitive card from the Library sidebar onto the Composer canvas to add it as a node. Creates the edge to the selected node automatically.

---

### Iteration 5 — Pipeline Editor
*Goal: build and modify pipelines from the dashboard. No more editing YAML by hand.*

- [ ] **Add / remove nodes** — toolbar "+ Node" button opens type-picker, places a new node on the canvas, links to a primitive.
- [ ] **Draw edges** — click node output port, drag to another node to create an edge.
- [ ] **Branch editor** — right-click an edge to set label (YES/NO/PASS/FAIL) and branch type.
- [ ] **Save pipeline** — writes back to `.ii/pipelines/<name>.pipeline.yaml`. Versioned automatically (v1 → v2 on each save).
- [ ] **Pipeline metadata panel** — name, description, version shown in sidebar; editable inline.

---

### Iteration 6 — Live Run Execution (Phase 2 entry)
*Goal: pipelines execute for real. The dashboard becomes an operations console.*

- [ ] **Invoke CC programmatically** — run pipeline via CC CLI SDK; each node maps to a real CC operation.
- [ ] **Live token tracking per node** — displayed during run, stored in run log.
- [ ] **Run history** — Runs view shows real data from run log files, not mock.
- [ ] **Context score** — work tokens ÷ total tokens per pipeline, surfaced per run.
- [ ] **Failure capture** — structured error when a gate fails; retry or branch.

---

### Future Iterations (Phase 3+)

- **Automated triggers** — Linear webhook, git hook, CI event triggers for pipelines.
- **AI optimisation suggestions** — "Procedure X adds 8k tokens every run and is unused after step 3."
- **Team sync** — shared primitive library, pipeline versioning with diff views.
- **Community packages** — pipeline templates for FastAPI, SvelteKit, Django, etc.

---

## Background Infrastructure (parallel track, does not gate dashboard iterations)

These improve the quality of the plugin itself but don't produce dashboard updates.

### Authoring-skills layer
- [ ] **Authoring-skills test runner procedure** — `uv` Python script that runs positive/negative trigger phrase fixtures against each authoring-* skill via `claude -p`. N=3 majority vote for nondeterminism. Reports pass/fail + cost per phrase.
- [ ] **Fixture authoring** — `tests/authoring/<skill>.yaml` for each of the six authoring-* skills.
- [ ] **Run the test runner** — validates trigger routing for all authoring-* skills. Dogfoods `authoring-procedures`.
- [ ] **Frontmatter field probes** — verify `when_to_use`, `user-invocable`, `shell`, skill-scoped `hooks`, and the ~1,536-char router budget behave as documented.

### Agent.md management subsystem
- [ ] **Agent.md management CLI** — script that owns Agent.md contents across the project, preventing instruction drift.
- [ ] **Hook integration** — hooks invoke the CLI at the right lifecycle points.
- [ ] **Dashboard tuning agent** — conversational agent in the dashboard that drives the CLI to tune Agent.md content.

### Docs infrastructure
- [ ] **PM-side staleness sweep** — compute commit-count delta per doc on session start; surface top offenders.
- [ ] **Instruction propagation** — feature-building skills / agents should dispatch `docs-updater` before declaring done.
- [ ] **Codebase-mirrored tree** — one `codebase_docs/` file per meaningful module, path matching the code.

---

## Automation Manager (Background Infrastructure)

A developer-facing skill that analyzes past CC sessions to identify repeat patterns and recommend primitives or pipelines. The ii equivalent of a retrospective that writes its own action items.

### Data access — how it reads session history

CC has no CLI for listing/querying sessions. The skill reads JSONL transcripts directly from `~/.claude/projects/<encoded-project-path>/`. Each project path is encoded as a directory name (e.g., `/Users/caronex/myproject` → `-Users-caronex-myproject`).

**Transcript record types (verified 2026-04-14):**

| `type` field | Meaning |
|---|---|
| `"user"` | A user turn. `message.content` is a string or `[{type:"text", text:"..."}]` array. |
| `"assistant"` (role in `message`) | An assistant turn. `message.content` is an array; `tool_use` items carry `name` (tool) and `input`. |
| `"system"` | System messages, hook outputs, metadata. Skip for analysis. |
| `"file-history-snapshot"`, `"attachment"`, `"queue-operation"` | CC internals. Skip. |

**Signals to extract per session:**
- User messages → intent/task descriptions (what the user asked for)
- Tool call sequences → `Bash`, `Edit`, `Grep`, `Glob`, `Write`, `Skill`, `Agent` invocations
- Skill invocations → `Skill` tool calls with `skill` input field (which skill was used)
- Session file: mtime → recency ranking

**What makes a good candidate:**
- A Bash command (or near-identical variant) that appears in ≥3 sessions → **Procedure candidate**
- A multi-step tool sequence (Read → Edit → Bash) repeated across sessions → **Pipeline candidate**
- A user message pattern ("add X to Y", "create a Z for W") recurring → **Skill or Command candidate**
- A Skill already being invoked frequently → **Pipeline node candidate** (it belongs in a formal pipeline)

### Skill design (`/ii:automation-manager`)

**Trigger:** user-invoked only via `/ii:automation-manager`

---

#### Startup routine

On every invocation, before engaging the user:

1. Read `docs/recommended-automations.md` frontmatter (`last_updated`, `last_commit`)
2. Compute staleness: `git rev-list --count <last_commit>..HEAD` — how many commits since last scan
3. **Decide whether to re-scan:**
   - If `last_commit` is missing or sentinel `uninitialized` → scan required
   - If ≥10 commits behind HEAD → scan required (library may have changed significantly)
   - If `last_updated` is >7 days ago → scan required (new session patterns likely)
   - Otherwise → skip scan, work from existing `recommended-automations.md`
4. If scan required: **dispatch scan as background agent** (does not block the conversation)
   - Background agent calls `scan-transcripts` procedure + `list-primitives` procedure
   - Merges results into `recommended-automations.md`, stamps frontmatter
   - Notifies skill when done; skill incorporates fresh data before first response
5. While scan runs (or if skipped): load existing recommendations + current primitive/pipeline inventory into context so the skill is ready to discuss immediately

The startup routine is transparent to the user — announce "Running a fresh scan in the background, will incorporate results shortly" only if a scan is triggered. Otherwise, proceed silently.

---

#### Operating modes

The skill operates in two modes within the same conversation. The user can switch between them freely.

**Mode 1 — Discovery (pattern-driven)**
Surfaces what the scan found. Presents open suggestions from `recommended-automations.md`, explains the evidence behind each, and asks the user to prioritize. No action taken until the user says so.

**Mode 2 — Feedback (user-driven)**
User describes a problem or friction point ("this keeps failing", "I always have to do X before Y", "this skill doesn't handle Z"). The skill:
1. Identifies which existing primitive or pipeline is relevant (or notes that nothing covers it)
2. Proposes a specific, scoped change — not a general suggestion, a named edit (e.g., "add a retry branch after node 3 in `feature-scaffold.pipeline.yaml`", "update the `when_to_use` field in `skills/tdd/SKILL.md` to include phrase X")
3. Asks for confirmation before doing anything
4. On approval: **dispatches the appropriate `authoring-*` subagent** with a precise task brief
   - Primitive update → relevant `ii:authoring-skills`, `ii:authoring-hooks`, `ii:authoring-procedures`, etc.
   - Pipeline change → `pipeline-builder` skill (once it exists) or direct YAML edit via subagent
5. After subagent completes: verifies the change looks correct, updates `recommended-automations.md` status to `addressed`

---

#### Existing coverage check — suppression rules (applies in both modes)

- Pattern matches a known Skill's trigger phrases → already covered, skip
- Bash command stem matches a known Procedure's documented purpose → already covered, skip
- Tool sequence matches a known Pipeline's node sequence → already covered, skip
- Partial overlap → flag as "extend existing" rather than "create new", surface which primitive to extend

---

#### What it does NOT do
- Access transcripts from other projects
- Make changes without user confirmation
- Merge with token/cost analysis (separate Phase 3 concern)
- Run the authoring subagents unsupervised — always one confirmation turn before dispatch

### Transcript scanner procedure

`uv` Python script at `primitives/procedures/scan-transcripts.py` (plugin-shipped; resolved at runtime via `$CLAUDE_PLUGIN_ROOT/primitives/procedures/scan-transcripts.py`)

**Inputs (CLI args or env):**
- `--project-path` — the actual fs path to analyze (default: current `$PWD`)
- `--sessions N` — how many most-recent sessions to scan (default: 10, cap: 20 — cost control)
- `--output json|text` (default: json)

**Output (JSON):**
```json
{
  "project_path": "...",
  "sessions_scanned": 10,
  "bash_patterns": [
    {"command_stem": "git diff --staged", "count": 7, "sessions": [...uuids...]}
  ],
  "tool_sequences": [
    {"sequence": ["Read", "Edit", "Bash"], "count": 5, "sessions": [...]}
  ],
  "skill_invocations": [
    {"skill": "superpowers:tdd", "count": 4, "sessions": [...]}
  ],
  "user_message_themes": [
    {"theme": "create a new skill for X", "count": 3, "example": "..."}
  ]
}
```

The primitive inventory (step 2) comes from the existing `list-primitives` procedure (`primitives/procedures/list-primitives.py`, plugin-shipped). The skill calls both procedures independently and holds both outputs in context simultaneously for cross-referencing. The two procedures are deliberately kept separate — `list-primitives` is reusable across other skills and agents; `scan-transcripts` is reusable anywhere session pattern analysis is needed. The automation manager skill is the orchestrator, not the implementation.

Cost note: reading 10 sessions of ~200 records each = ~2000 JSON lines. The procedure does all parsing locally (no model calls); the skill then interprets the structured output. Total model cost is the skill call itself, not the transcript scan.

### Semantic analyzer (planned — supersedes lexical scan for suggestion quality)

The existing `scan-transcripts.py` is a cheap lexical pass: bash-stem counts, 3-tool sliding windows, and 6-word-prefix clustering of user messages. It surfaces repetition but cannot tell you *what the user is doing* — planning style, which libraries recur, which codebase domains get touched, whether subagent orchestration is linear or fan-out.

A second procedure — `analyze-transcripts-llm.py` — drives an LLM over a **reduced trace** of each session and writes a structured profile to `docs/automation-profile.yaml`. The `automation-manager` skill prefers this profile when fresh; the lexical scan remains as a zero-cost fallback.

The analyzer runs in **five staged phases** — four programmatic, one LLM. The programmatic phases do the real compression; the LLM is reserved for pattern synthesis.

**Phase 1 — Programmatic filter (pure Python, per session).**

Drop all assistant messages and system messages entirely. From each remaining record, keep only structured signals:
- `model` used in the session
- `skill_invocations` — every `Skill` tool call with its `skill` and `args`
- `file_reads` — every path passed to `Read`
- `file_writes` — every path passed to `Edit`, `Write`, `NotebookEdit`
- `tool_invocations` — ordered list of tool names (one per tool_use block)
- `bash_commands` — every `Bash.command` first line
- `mcp_invocations` — every `mcp__*` tool call with server + method + input summary
- `user_messages` — full text of user turns (including slash-command args)
- `subagent_prompts` — the `prompt` field from every `Agent` call + `subagent_type`

Output: one structured dict per session. Assistant prose is gone; JSONL typically shrinks 20–50×.

**Phase 2 — File-frequency analysis (pure Python, cross-session).**

Aggregate `file_reads` across all sessions. Identify:
- **Hot files** — paths read in ≥N sessions (candidates for inlining into a skill).
- **Read clusters** — sets of files repeatedly read together in the same session (candidates for a skill that bundles the context and removes the Read step).
- **Business-domain groupings** — cluster hot files by top-level directory or path pattern (`src/auth/*`, `src/payments/*`, etc.).
- **Architecture-level groupings** — by filename pattern (`*.schema.*`, `*.test.*`, migrations, etc.).

Output: a `file_signals` block with hot files, clusters, and groupings. This is the most important programmatic output — clustered reads are the strongest signal for "this should be a skill."

**Phase 3 — Library + external-dependency extraction (Haiku agent).**

Feed each session's Phase-1 output to a Haiku call. The model returns structured JSON:
- `libraries` — frameworks/libs in play (sveltekit, fastapi, vercel-ai-sdk, ...)
- `external_clients` — third-party SDKs / services (firecrawl, openai, stripe, ...)
- `codebase_subdomains` — the business areas touched (auth, payments, ingestion, ...)

Haiku is scoped narrowly here — one small structured extraction per session, cached by session UUID. Failures log-and-skip.

**Phase 4 — Per-session bundle (programmatic).**

Merge Phase 1 + Phase 3 outputs into a per-session bundle. Attach the cross-session file_signals (Phase 2) to the top level of the payload.

**Phase 5 — Opus synthesis (single 1M-context call, low thinking effort).**

Prompt contents:
- The taxonomy + feature schemas from `automation-profile.yaml`
- The `list-primitives.py` output (existing coverage, for suppression)
- The cross-session `file_signals` block
- Every per-session bundle that fits (most recent first; drop silently when context is exhausted)

Opus's job is **pattern → solution**, not classification:
- Identify agentic-development patterns in this codebase
- Flag file clusters that should become skills (with proposed skill names + contents)
- Flag repeated workflow patterns (tool sequences, user-intent recurrences) that should become pipelines
- Flag recurring bash / mcp commands that should become procedures
- Cross-reference against `list-primitives.py` → "create new" vs "extend existing"
- Output per-session domain classification + features (as a byproduct, since it has the traces anyway)

Opus emits the full structured profile in one shot. Sessions that don't fit are dropped for this run.

**Cost ceiling:** bounded by one Opus 1M call + N cached Haiku calls (one per new session). Re-runs skip already-cached sessions, so steady-state cost is ~1 Opus call + a handful of Haiku calls. Programmatic phases carry the load.

**LLM execution vehicle:** `claude -p --output-format json --model <model>` in headless mode, spawned by the procedure. Models are configured via the `models` section of `automation-profile.yaml`.

**Domain taxonomy (fixed, extensible via YAML):** `development`, `database`, `deployment`, `documentation`, `testing`, `library-usage`, `cli-usage`, `debugging`, `refactoring`, `infrastructure`, `other`. Each domain declares its own feature schema in the YAML so new domains can be added without code changes.

**Canonical file:** `docs/automation-profile.yaml` — see that file for the full schema (taxonomy, per-domain feature schemas, per-session cache, aggregate profile, model config).

**Open design questions (for the implementer):**
- Invalidation beyond "new session UUID": do we re-analyze when the taxonomy or feature schema changes? (Recommend: yes, bump a `schema_version` in the YAML and invalidate on mismatch.)
- Partial-failure handling — if the single Opus call fails, the whole refresh fails; the procedure should leave the existing `automation-profile.yaml` intact (no partial writes) and exit non-zero. Haiku summarization failures on individual sessions should log and drop that session from the Opus prompt.

### `recommended-automations.md` format

New doc at `docs/recommended-automations.md`. Read by the dashboard and displayed as a "Suggested Optimisations" panel. Users can mark entries from the dashboard (ignore / address), which writes back to the file.

```markdown
---
last_updated: <ISO 8601>
last_commit: <sha>
---

# Recommended Automations

## Open Suggestions

### [SKILL] Auto-commit after verified changes
- **Status:** suggested
- **Pattern:** `git add -p && git commit` appears in 6 of last 10 sessions
- **Evidence sessions:** uuid1, uuid2, uuid3
- **Proposed primitive:** Skill — `commit-verified` — stages, runs tests, commits only on green
- **Fingerprint:** bash:git-add-commit

### [PIPELINE] Feature scaffold pipeline
- **Status:** suggested
- ...

## Addressed

### [HOOK] Pre-commit lint gate
- **Status:** addressed
- **Addressed in:** `hooks/hooks.json` — `PreToolCall` on `Bash(git commit:*)`
- ...

## Ignored

### [PROCEDURE] Port scan helper
- **Status:** ignored
- **Ignored:** 2026-04-14
```

**Status values:** `suggested` | `addressed` | `ignored`
**Fingerprint field:** stable identifier for dedup across invocations (e.g. `bash:<stem>`, `sequence:<hash>`, `skill:<name>`)

**Who writes status transitions:**
- `suggested` → `addressed`: written by the automation manager skill after an authoring subagent completes a change, OR by the user via the dashboard
- `suggested` → `ignored`: written by the user (dashboard action or direct edit)
- `addressed` entries include a `**Addressed in:**` line pointing to the specific file/primitive that now covers the pattern — this is what the dashboard displays as the resolution

### Dashboard integration (deferred — after skill is built)

The Primitives view (or a new "Optimisations" tab in the sidebar) reads `recommended-automations.md` and renders a card per open suggestion. Card actions: **Address** (opens relevant primitive authoring flow — hands off to the relevant `authoring-*` skill), **Ignore** (writes status back to file). This is a Phase 2 dashboard concern — the skill can ship and be useful before the dashboard integration exists.

---

## ✅ Prompt Enrichment Hook ("Refine Mode") — fully landed

*Goal: automatically inject relevant codebase context into every prompt, without the user having to manually locate files or spell out references.*

A `UserPromptSubmit` hook with `type: "agent"` (Haiku-pinned). When active, it runs before Claude processes any user message. The agent:

1. Reads the user's prompt from the hook input (`prompt` field)
2. Reads the session transcript (`transcript_path` JSONL) to extract the last 10 messages for conversational context
3. Searches the codebase (Glob + Grep) to find files, components, and symbols referenced in the prompt
4. Returns `additionalContext` containing: resolved file paths, relevant code snippets, component locations

**Example:** `"fix the discovery tab in the habit section"` → hook locates `DiscoveryTab.svelte`, `+page.svelte` for the habits route, relevant CSS — and injects them. Claude starts with the right files already in context; the user's shorthand prompt is sufficient.

**Toggleable:** on/off via a `/ii:refine` slash command that creates/deletes a `.ii/config/refine-mode` sentinel file. The current state is visible in the Claude Code statusline.

### Implementation pieces

- [x] **`commands/refine.md`** — `/ii:refine` slash command. Checks if `.ii/config/refine-mode` exists; toggles it (create or delete). Reports new state to user.
- [x] **`prompt-enricher.sh`** — `UserPromptSubmit` shell hook. Exits immediately if `.ii/config/refine-mode` is absent. Otherwise calls `prompt-context-injector.py` and emits `hookSpecificOutput.additionalContext`.
- [x] **`prompt-context-injector.py`** — Python procedure (uv). Accepts `--prompt`, `--transcript-path`, `--cwd`. Parses last 10 transcript messages, extracts candidate entity names (files, components, feature areas), runs Glob/Grep to resolve them, formats a structured context block. Exits 0 on success; writes context JSON to stdout.
- [x] **`hooks/statusline.sh`** — statusline script. Reads the sentinel file; outputs `◈ REFINE ON` (with ANSI green) or nothing when off. Configured in user's `settings.json` under `statusLine`.
- [x] **`hooks/hooks.json`** — registers `UserPromptSubmit` hook pointing at `prompt-enricher.sh`.

### Design decisions

- **File sentinel, not env var** — `.ii/config/refine-mode` is project-scoped and persists across sessions. The toggle command is the only way to change it — no accidental reset on shell restart.
- **Statusline shows state** — the statusline script checks the same sentinel file and re-runs on every CC event, so the indicator updates immediately after the toggle command runs.
- **Statusline is opt-in user config** — the `statusLine` key in `settings.json` must be set once by the user (or via `/update-config`). The `/ii:refine` command prompts the user to do this on first enable if the statusline isn't already configured.
- **Shell script wraps Python procedure** — same pattern as `pipeline-advancer.sh` + `pipeline-advance.py`. Shell owns the hook I/O contract; Python owns the codebase search logic (reusable, testable).
- **No prompt replacement** — Claude Code's `UserPromptSubmit` hook cannot replace the user's message, only add context. The enrichment surfaces alongside the original prompt.
- **Haiku-free by default** — the Python procedure uses only Glob/Grep/filesystem reads (no model calls). This keeps the hook fast (<5s) and free. A future "deep enrichment" mode could spawn a Haiku subagent for semantic resolution, but that is not the v1 scope.
- **Graceful degradation** — if the procedure finds no matches, it returns no `additionalContext` (empty string). The hook never blocks the user's prompt.

---

## Statusline System

*Goal: make the Claude Code statusline a first-class information surface for ii — showing live session state, feature modes, and pipeline progress without requiring the user to ask.*

### What the statusline can receive

Claude Code passes a JSON payload on stdin each time the statusline runs. Confirmed available fields:

| Field | Type | Notes |
|-------|------|-------|
| `session_id` | string | Active CC session — links to `.ii/runs/<id>/` |
| `model.display_name` | string | e.g. `claude-sonnet-4-6` |
| `workspace.current_dir` | string | Project root path |
| `context_window.used` | int | Tokens used this session |
| `context_window.total` | int | Model context limit |
| `context_window.used_percentage` | float | Percentage used |
| `cost.session_total_usd` | float | Running cost for this session |
| `permission_mode` | string | `default`, `acceptEdits`, etc. |

Update triggers: after each assistant message, permission mode change, vim mode toggle — debounced at 300ms. Optional `refreshInterval` (minimum 1s) for polling external state.

Output: plain text to stdout, ANSI colors supported (`\033[32m` green, `\033[33m` yellow, `\033[31m` red, `\033[90m` dim, `\033[0m` reset), OSC 8 hyperlinks supported.

### Current state

**Composable segment architecture landed 2026-04-16.** `lib/statusline/` ships as a first-class ii primitive: the orchestrator (`lib/statusline/statusline.sh`) reads stdin once, exports `$II_STATUSLINE_INPUT`, then runs each enabled segment as a `bash` subprocess in glob order and joins non-empty outputs with `  |  `. Built-in segments under `lib/statusline/segments/`: `10-base.sh` (user@host, dir, git, model, ctx%, vim mode), `20-ii-refine.sh` (refine-mode indicator), `30-ii-pipeline.sh` (pipeline run indicator). Users drop additional segment scripts into `lib/statusline/user-segments/`; segments listed by basename in `lib/statusline/disabled-segments` are skipped. Installed via `lib/scripts/install-statusline.sh`. This replaces the previous monolithic `hooks/statusline.sh`.

Registered in `.claude/settings.local.json` (project-level) for the ii dev repo. Users of consuming projects configure it once via the snippet printed by `/ii:refine`.

**Previous state (pre-2026-04-16):** `hooks/statusline.sh` was a single composite script showing base line, `◈ REFINE ON/OFF`, and `▶ PIPELINE`. Superseded by the composable architecture above.

### Planned indicators

These are implemented by adding a new numbered segment to `lib/statusline/segments/` (built-in) or dropping a script into `lib/statusline/user-segments/` (project-local). No changes to the orchestrator or `settings.json` are needed.

#### Pipeline progress (`▶ PIPELINE step 3/10 · step-id`)

Replace the bare `▶ PIPELINE` with detail from `.ii/runs/<session_id>/state.json`: `steps_executed`, `current_step` (step ID), `max_steps`. Example: `▶ PIPELINE step 3/10 · validate-schema`.

Design: inline `jq` read in `statusline.sh`, gated on run dir existing. Under 5ms.

#### Pipeline retry warning

Read `retry_counts` from `state.json`. If any step has retried ≥ 2 times, append `⚠ retry` in yellow. Signals a stuck or flaky step without interrupting the run.

#### Enrichment coverage (`◈ REFINE ON · 4 files`)

When refine mode is ON, show how many files the last enrichment injected. `prompt-context-injector.py` writes the count to `.ii/config/refine-last-count` after each run; the statusline reads it. Example: `◈ REFINE ON · 4 files`. Cleared on `SessionEnd` by `pipeline-session-cleanup.sh` (extend that hook).

#### Dashboard connection (`◈ dashboard`)

Show whether the ii dashboard is reachable. The dashboard server writes `.ii/config/dashboard-running` on start and removes it on exit. The statusline reads the sentinel (no port check needed — no network calls). Use `refreshInterval: 10` in settings so it updates during idle. Show as OSC 8 link pointing to `http://localhost:11011` on supporting terminals.

### Design principles for new indicators

1. **Segment-per-concern** — each indicator lives in its own numbered segment file under `lib/statusline/segments/` (or `user-segments/`). The orchestrator is unchanged; one `settings.json` entry covers all segments.
2. **Fast** — total execution including all `jq` calls must stay < 30ms. No network calls, no `uv run`, no subprocess spawns beyond `jq`.
3. **Graceful** — if a sentinel or state file is missing, the indicator simply doesn't render. No errors, no fallback text.
4. **Dim when inactive** — features that are off or idle show dim text (not nothing), so users know they exist. Example: `◈ REFINE OFF (/ii:refine to turn on)`.
5. **OSC 8 links for actionable items** — if an indicator can open something (dashboard, pipeline run dir), link it. Only for terminals that support it (iTerm2, Kitty, WezTerm).

---

## Ideas / Unscheduled
- [ ] **`implement-interactive` sibling skill** — duplicate of `skills/implement/SKILL.md` without `context: fork` and `agent: general-purpose`, so implementation runs in the main session and the user can steer mid-flight. Keep the original forked variant for fire-and-forget; use the interactive one when the plan is likely to need course-correction. Trigger on "implement this interactively", "build this, I want to steer", or explicit `/ii:implement-interactive`. Cost: ~5 min (copy + frontmatter edit + disambiguate descriptions so trigger routing picks the right one).
- [ ] **PM agent as a tracked primitive** — the `pm` skill is itself a primitive and could appear in the Library, dogfooding the dashboard on its own construction.
- [ ] **Pipeline templates** — seed new projects with hardened pipelines (feature scaffold, PR review, lint-gate-commit) as a starting point.
- [ ] **Context score as first-class metric** — A/B view: before/after a pipeline edit, show token delta. Makes tuning visible.
