---
last_updated: 2026-04-16T21:00:00Z
last_commit: 602dee2
---

# Pipelines

The pipeline subsystem lets users declare multi-step CC workflows as YAML files under `.ii/pipelines/<name>.pipeline.yaml`, validate them structurally, and (eventually) run them via a Haiku-pinned orchestrator that streams every tool call to `.ii/runs/<session_id>/events.jsonl`. Phase 1 ships the static surface — schema, validator, authoring skill, scaffold command. Phase 2 wires the Composer UI to real files. Phase 3 ships the runner.

## Schema shape (iteration-3 redesign, 2026-04-14)

The canonical schema spec is `docs/superpowers/specs/2026-04-14-ii-pipeline-schema-design.md`. Key shape:

- **Five step types.** `procedure`, `subagent`, `skill`, `command`, `input`. No `display` — removed in the redesign; a "show a message" step belongs inside a command or skill.
- **Per-step verification via `verify:`.** Each step may carry a `verify: [procedure-name, ...]` list. After the step's body runs, the runner invokes each verify procedure with an argv JSON envelope (`{pipeline_name, step_id, step_type, args, exit_code, stdout_path, stderr_path, cwd, started_at, duration_ms}`). Verify procedures signal via exit codes: 0 = success, 2 = verification failed (stderr = reason), 1 = verify procedure itself crashed. Matches the `validate-pipeline.py` house convention.
- **No `outputs:` field.** Removed in the redesign. Subagent/skill steps have no addressable output beyond `success`; cross-step data handoff goes through disk, shaped by verify procedures.
- **Interpolation surface.** `${steps.<id>.exit_code}` (procedure/command only), `${steps.<id>.success}` (all types; true iff exit 0 and all verify procedures passed), `${steps.<id>.answer}` (input only). Plus `${ARGUMENTS}` and the usual `${CLAUDE_*}` / `${II_PIPELINE_*}` built-ins. **No `stdout` / `stdout_path` interpolation.**
- **Structured `when:` expressions.** Free-form `condition:` strings are gone. `when:` is a recursive tree: leaves `{step: <id>, success: <bool>}` or `{step: <id>, answer: "<str>"}` (latter valid only on `input`-type steps); operators `all:` / `any:` (`minItems: 1` arrays) and `not:` (single nested expression).
- **`context:` block.** Narrowing-only. Fields: `allowed-tools` and `paths`. `mcp:` removed — MCP tools surface through `allowed-tools` like any other tool. Allowed only on `subagent` and `skill` steps.
- **Inline per-step `prompt:` is allowed.** The "no inline prompts" vision rule applies to primitive definitions, not to the per-step task input a pipeline supplies to an agent or skill.

## Phase 1 surface (landed at commit 79688e2, **being reworked in-flight to the new schema**)

The files below shipped at 79688e2 against the OLD schema (six step types, `outputs: [...]`, free-form `condition:`, `context.mcp`). They are being rewritten by a separate subagent in parallel with this doc update. The shape described above is the target; the list below is the artifact inventory.

- **JSON Schema** — `schemas/pipeline.schema.json`. JSON Schema draft 2020-12. Being rewritten: drop `display`, drop `outputs:`, replace `condition:` (string) with `when:` (structured tree), drop `context.mcp`, add `verify:` field.
- **Structural validator** — `primitives/procedures/validate-pipeline.py` (plugin-shipped; resolved at runtime via `$CLAUDE_PLUGIN_ROOT/primitives/procedures/validate-pipeline.py`). Single-file `uv` script (PEP 723 deps: `pyyaml==6.0.2`, `jsonschema==4.23.0`). Positional path arg.
  - Exit contract (preserved): `0 + stdout "OK"` on success; `2 + stderr "invalid: <msg>"` on validation failure; `1 + stderr "internal error: <msg>"` on internal failure.
  - Existing checks (preserved): file readable, YAML parses to mapping, JSON Schema match, unique step ids, every `next:` / `on_fail:` target resolves (literal `self` allowed), `name:` matches filename stem under `.ii/pipelines/`.
  - **New checks to add:** walk every `when:` recursively; every leaf `step:` references a previously-declared step (no forward refs); every leaf `answer:` references an `input`-type step; empty `all:` / `any:` arrays rejected.
  - **Not checked:** `verify:` procedure names are not cross-referenced against the filesystem (that's a runner-time concern).
- **Test corpus** — `tests/fixtures/pipelines/` + `tests/procedures/test_validate_pipeline.sh`. Being rewritten to cover: every step type, `context` block, `when:` operators and leaves, `verify:` usage; plus negative fixtures for forward-ref in `when:`, `answer:` on non-input steps, empty operator arrays, narrowing violation shape, and the pre-existing invalid cases.
- **Authoring skill** — `skills/authoring-pipelines/SKILL.md`. **Tech debt:** still references `display`, `outputs:`, and free-form `condition:` strings. Needs a rewrite pass to match the new schema.
- **Scaffold skill** — `skills/pipeline-new/SKILL.md`. **Tech debt:** the minimal scaffold it emits is OLD-schema YAML. Needs to be updated so `pipeline-new <name>` produces a file that passes the reworked validator.
- **Directory conventions** — `.ii/pipelines/{.gitkeep,README.md}` and `.ii/runs/{.gitkeep,README.md}`. Unchanged by the redesign.

## Phase 2 surface (landed 2026-04-14)

Composer UI wire-up. All items shipped and verified (30 tests passing, `npm run check` 0 errors).

### Demo pipeline
`.ii/pipelines/feature-scaffold.pipeline.yaml` — 10-step pipeline seeded from the schema spec example. Validates cleanly via `uv run validate-pipeline.py`. Contains: `procedure`, `subagent`, `skill`, `command`, and `input` step types; a loop-back `on_fail` edge; a `verify:` list on the `lint_check` step (producing gate nodes); and a structured `when:` on the `git_commit` step.

### Loader (`dashboard/src/lib/server/pipelines.ts`)
- `PIPELINES_DIR` — absolute path to `.ii/pipelines/` in the consuming project.
- `loadPipelines(): Promise<string[]>` — returns list of pipeline names (filename stems without `.pipeline.yaml`).
- `loadPipeline(name: string): Promise<Pipeline>` — reads and parses one pipeline YAML, throws `PipelineParseError` on bad YAML or schema mismatch.
- `applyPipelineChange(path: string): Promise<void>` — called by `watcher.ts` on file change; reloads the affected pipeline into the in-memory cache and broadcasts a `PipelineEvent`.
- `PipelineParseError` — typed error class carrying `name` and `cause`.

### Types (`dashboard/src/lib/pipelines/types.ts`)
- `Step` — discriminated union on `type`: `ProcedureStep | SubagentStep | SkillStep | CommandStep | InputStep`.
- `WhenExpr` — recursive type: `AllExpr | AnyExpr | NotExpr | StepSuccessLeaf | StepAnswerLeaf`.
- `ContextBlock` — `{ 'allowed-tools'?: string[], paths?: string[] }`.
- `Pipeline` — top-level parsed object: `{ name, description, steps: Step[] }`.

### Graph translator (`dashboard/src/lib/pipelines/toGraph.ts`)
- `pipelineToGraph(pipeline: Pipeline): PipelineGraph` — translates a `Pipeline` to `{ nodes: GraphNode[], edges: GraphEdge[], runSeq: string[] }`.
- **Step nodes.** One `GraphNode` per step; `type: 'step'`, `id` = step id.
- **Gate nodes.** Each `verify:` procedure entry on a step produces a `type: 'gate'` node. Gates are chained: `step → gate_0 → gate_1 → ... → next_step`. Gate node id: `<step_id>:verify:<procedure_name>`.
- **`when:` edge labels.** `formatWhen(expr: WhenExpr): string` produces a compact label (e.g. `lint_check ✓ & confirm =="yes"`). Label applied to the edge arriving at the target step.
- **`on_fail` edges.** Rendered as plain labeled edges (`label: 'on_fail'`) with no gate chain.
- **`runSeq`.** BFS traversal following `next` edges only (ignores `when:`, ignores `on_fail`). Used for run simulation ordering.

### Layout engine (`dashboard/src/lib/pipelines/layout.ts`)
- `layoutGraph(graph: PipelineGraph): PositionedGraph` — assigns `x, y` to each node. Pure derivation; no YAML positions, no sidecar file.
- Algorithm: runSeq-ordered BFS layering. Steps get their layer from BFS depth; gate nodes are placed in intermediate columns between their parent step and the next step.
- Constants: `NW = 168` (step node width), `NH = 38` (step node height), `GATE_W = GATE_H = 28` (gate node size).

### API endpoints
- `GET /api/pipelines` — returns `{ pipelines: string[] }`.
- `GET /api/pipelines/[name]` — returns `{ name, pipeline: Pipeline, graph: PositionedGraph }` or 404 with `{ error }`.

### SSE integration
- `watcher.ts` watches `PIPELINES_DIR` in addition to primitive dirs.
- On pipeline file event, calls `applyPipelineChange(path)` then emits a `PipelineEvent` (`{ type: 'add' | 'change' | 'remove', name: string }`).
- `events.ts` bus widenied to `DashboardEvent = PrimitiveDelta | PipelineEvent`.
- `ComposerSidebar.svelte` subscribes to SSE and refreshes the pipeline list on `PipelineEvent`.

### Test coverage
- `dashboard/src/lib/server/pipelines.test.ts` — 8 tests: loadPipelines (empty dir, files present), loadPipeline (valid, bad YAML, missing step type), PipelineParseError shape, applyPipelineChange smoke.
- `dashboard/src/lib/pipelines/toGraph.test.ts` — 22 tests: step nodes, gate chains, edge labels, `formatWhen` all operators and leaves, layout (layer assignment, gate placement, coordinate ranges), runSeq (next-only traversal, cycle safety).

### Known limitations (Phase 2)
- **UI not verified in a browser.** Headless environment; graph logic confirmed via API only (`/api/pipelines/feature-scaffold` → 14 nodes, 13 edges, 14-node runSeq).
- **`git_commit` has no incoming visual edge** in feature-scaffold. This is correct runtime behavior (only reached when `error_fixer` is skipped via its `when:` condition) but the graph shows no visual edge to `git_commit`. Tracked as a Phase 2 design note.
- **No node position persistence.** Positions are fully computed on every load; drag-to-reposition is Phase 5 (Pipeline Editor).
- **Composer editing/drag/save** — deferred to Phase 5.
- **`on_fail` has no gate chain** — plain labeled edge only in Phase 2.

## Phase 3 surface (landed 2026-04-15 at commit 01b0045)

Runner shipped across five commits (c1085ae → 01b0045). Unit tests green: `test_pipeline_advance.sh` 32/32, `test_check_pipeline_narrowing.sh` 5/5. Live E2E, parallel-isolation, and 10-step Haiku-reliability smoke tests are NOT yet run in a fresh CC session — the runner has been verified at the unit layer but not end-to-end against real Claude Code.

### `pipeline-run` skill

`skills/pipeline-run/SKILL.md`. Frontmatter: `model: haiku`, `disable-model-invocation: true`, narrow `allowed-tools` (Read, Bash, Task, Skill, SlashCommand, TaskCreate, TaskUpdate, Write, AskUserQuestion).

Body is two `!<bash>` SETUP lines followed by ~15 lines of prose:
1. `!uv run .../check-pipeline-narrowing.py --pipeline .ii/pipelines/${1}.pipeline.yaml`
2. `!uv run .../pipeline-advance.py --init --pipeline ${1} --args "${2:-}" --session ${CLAUDE_SESSION_ID}`

Both `!<bash>` lines execute at command expansion time; their stdout is inlined into Haiku's starting context. The init call emits a `<todo-init>` block (TaskCreate instructions) and a `<dispatch>` block (first tool dispatch) that Haiku processes on its first turn.

### `pipeline-advance.py` — the intelligence

`primitives/procedures/pipeline-advance.py` (plugin-shipped; resolved at runtime via `$CLAUDE_PLUGIN_ROOT/primitives/procedures/pipeline-advance.py`). Single-file `uv` script. Two modes:

**`--init` mode.** Parses `.ii/pipelines/<name>.pipeline.yaml`, creates `.ii/runs/<session_id>/` and `step-outputs/`, writes initial `state.json`, resolves step 0's interpolation against state, writes bridge file if step 0 has a `context:` block, emits `<todo-init>{tasks:[...]}</todo-init>` (lines 443–445) followed by the first `<dispatch>` blob.

**`--advance` mode.** Called by `pipeline-advancer` PostToolUse hook after every tool dispatch. Reads state.json + tool response files, extracts outcome via the `tool_response.is_error` anchor (line 327) with per-step-type rules for `exit_code` / `success` / `answer`, runs any `verify:` chain in-process, updates `state.steps[current_step]`, evaluates `when:` / `next:` / `on_fail:` / retry counter (lines 510–541 — increment on retry, delete on on_fail branch-out), emits next `<dispatch>` blob or terminal `{done: true, summary: "..."}`.

### `check-pipeline-narrowing.py`

`primitives/procedures/check-pipeline-narrowing.py` (plugin-shipped; resolved at runtime via `$CLAUDE_PLUGIN_ROOT/primitives/procedures/check-pipeline-narrowing.py`). Static validator. Walks every `context:` block on subagent/skill steps, resolves the referenced primitive file, verifies `allowed-tools` / `paths` are a subset. Exit 0 pass, 2 violation, 1 internal error. 5/5 unit tests passing.

### Hooks

Registered in `hooks/hooks.json`:
- **PreToolUse (matcher `.*`):** `pipeline-step-guard.sh` (reads `/tmp/pipeline-<session_id>.config.json`, denies out-of-narrowing tool calls via unbypassable permission-decision response), then `pipeline-observer.sh` (appends `tool_pre` event to `events.jsonl`).
- **PostToolUse (matcher `.*`):** `pipeline-observer.sh` (appends `tool_post` event), then `pipeline-advancer.sh` (shells out to `pipeline-advance.py --advance`, wraps stdout in `additionalContext`).
- **SessionEnd:** `pipeline-session-cleanup.sh` (removes bridge file, marks interrupted runs as aborted in state.json + events.jsonl).

All four hooks exit 0 silently when `.ii/runs/<session_id>/` doesn't exist (the session isn't a pipeline run — they don't interfere with non-pipeline CC usage).

`pipeline-advancer.sh` and `pipeline-observer.sh` both include a task-tool guard: when `tool_name` is `TaskCreate`, `TaskUpdate`, `TaskList`, or `TaskGet`, the hook exits 0 immediately. This prevents task management calls (which Haiku executes mechanically as instructed by `<dispatch>` blobs) from being mistaken for pipeline step executions. Tasks are a status mirror only — the hook is the sole authority on state transitions.

### Runtime state files

- `.ii/runs/<session_id>/state.json` — mutable run state. Shape: `{pipeline, version, session_id, args, started_at, completed_at, status, current_step, steps_executed, max_steps, state: {<step_id>: {exit_code, success, answer?}}, retry_counts: {<step_id>: N}}`. Written by `pipeline-advance.py` (both modes) and by `pipeline-session-cleanup.sh` on abort.
- `.ii/runs/<session_id>/events.jsonl` — append-only tool event log. One JSON object per line. Written by `pipeline-observer.sh` (tool_pre, tool_post), `pipeline-advance.py --init` (run_start), `pipeline-advance.py --advance` (step_start, step_end, step_skipped, run_end), and `pipeline-session-cleanup.sh` (run_aborted).
- `.ii/runs/<session_id>/step-outputs/` — optional; one file per step with the full tool response dump.
- `/tmp/pipeline-<session_id>.config.json` — bridge file. Written by `pipeline-advance.py` before each step with a `context:` block; truncated to `{}` or deleted for steps without. Read by `pipeline-step-guard.sh` on every PreToolUse.

### `display: boolean` step field

When a step carries `display: true`, the runner signals the orchestrator to narrate that step's result before proceeding.

- **Schema.** `display: boolean` is an optional property on every step type in `schemas/pipeline.schema.json`.
- **`pipeline-advance.py` behavior.** After processing a completed step, if `current_step.get('display')` is truthy, `pipeline-advance.py` attaches a `summarize_previous` object to the next `<dispatch>` blob. Shape: `{step_id, step_type, success, answer?, exit_code?}` — only `answer` (input steps) and `exit_code` (procedure/command steps) are included when present.
- **`pipeline-run` skill behavior.** Haiku checks each incoming `<dispatch>` blob for a `summarize_previous` key. When present, it prints a plain-language summary of the previous step's result to the user before dispatching the next tool. This gives users visibility into intermediate outcomes without requiring a separate `input` step.

### Tagged JSON contracts

Two shapes Haiku parses, both tagged for reliability under `effort: low`:

- `<todo-init>{tasks: [{id, content, status}, ...]}</todo-init>` — appears in init-mode stdout only. Haiku calls TaskCreate once per entry before first dispatch.
- `<dispatch>{tool, args, todo_updates, done}</dispatch>` — appears in init stdout (first dispatch) and in every PostToolUse `additionalContext` thereafter. Haiku applies `todo_updates` via TaskUpdate, then dispatches `tool` with `args`. On `done: true`, prints `summary` and stops. On `<error><reason>...</reason></error>` (malformed state / advancer crash), stops and reports verbatim.

### Known limitations (Phase 3 v1)

- **Not yet proven end-to-end in a fresh CC session.** Unit tests cover all branches but the Haiku-dispatching-from-additionalContext loop is only validated under simulated hook responses in the test harness. Needs a real `pipeline-run feature-scaffold` invocation.
- **`input` step halts.** The command body's `AskUserQuestion` path is declared in `allowed-tools` but the advancer does not yet emit dispatch blobs for `input` steps. First pipeline that needs `input` will drive the implementation.
- **No refusal / wrong-output / timeout detection.** Observability-first posture — failures surface in the dashboard Runs view instead of being caught automatically.
- **Runs view still mock.** Dashboard does not yet read `.ii/runs/<session_id>/events.jsonl`. Follow-on task from the Phase 3 plan.

## Authoritative references

- `docs/superpowers/specs/2026-04-14-ii-pipeline-schema-design.md` — schema spec (source of truth for the JSON Schema).
- `docs/superpowers/specs/2026-04-14-ii-pipeline-runner-design.md` — runner architecture.

## What this does NOT touch

- **Narrowing enforcement.** `validate-pipeline.py` checks structural shape only. Cross-referencing a step's `context:` block against the target primitive's frontmatter is Phase 3's `check-pipeline-narrowing.py`.
- **Runner execution.** No code executes pipelines today. The Phase 3 runner is unshipped.
- **Composer UI wire-up.** The dashboard Composer view still renders the hardcoded mock from `lib/mock.ts`. Phase 2 replaces it.
