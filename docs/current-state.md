---
last_updated: 2026-04-16T21:00:00Z
last_commit: 602dee2
---

# Current State

**Phase:** Iteration 3 Phase 3.1 — **Pipeline runner now functional end-to-end** (first successful live run 2026-04-16, session `f0696309-d542-459b-ad94-a3c61b117914`, all 10 steps of `pipelines/example.pipeline.yaml` executed through the Haiku orchestrator, `state.json` status `completed`, `steps_executed: 8` with two `when:`-skipped). Uncommitted working tree on `master`.

**Previous phase:** Iteration 3.5 — Multi-project dashboard fully landed and working. `npm run check` exits 0.

**Previous phase:** Iteration 3 Phase 3 — Runner implementation landed (commits c1085ae → 01b0045). Unit tests green; live E2E proved out 2026-04-16 via Phase 3.1 debug pass (below).

## Iteration 3 Phase 3.1 — runner debug pass (2026-04-16)

First successful end-to-end live run of the pipeline runner in a fresh CC session. Session `f0696309-d542-459b-ad94-a3c61b117914` executed all 10 steps of `pipelines/example.pipeline.yaml` (`example` pipeline, version 3) through `run_subagent`, terminating on `confirm_done`. Final `state.json`: `status: completed`, `steps_executed: 8` (two steps skipped by `when:` clauses). This is the first live proof that the runner works — the Haiku-reliability smoke test flagged as the gating risk in the Phase 3 spec. Fixes below are all uncommitted on `master`.

**1. Removed the step-guard hook entirely.**
- Deleted `hooks/pipeline-step-guard.sh`.
- Edited `hooks/hooks.json` — the PreToolUse `.*` entry now registers only `pipeline-observer.sh` (guard reference removed).
- Why: the guard was enforcing step-level `context.allowed_tools` against the orchestrator's own dispatch calls (`Task`/`Skill`/`Bash`), blocking Haiku from spawning subagents whenever a step declared narrowing. Runtime permission enforcement is deferred; narrowing is now advisory (enforced via prompt when/if re-introduced). Static narrowing validation via `check-pipeline-narrowing.py` still runs in the `!<bash>` setup block.

**2. Fixed the orchestrator skill (`skills/pipeline-run/SKILL.md`).**
- Removed `disable-model-invocation: true` from frontmatter — this flag was preventing Haiku from ever being invoked after the setup blocks emitted their dispatch JSON. Pipeline never actually ran until this was removed.
- Added `ToolSearch` to `allowed-tools`: `TaskCreate`/`TaskUpdate` are deferred tools in this harness; Haiku needs `ToolSearch` to fetch their schemas before calling them. Without it, Haiku reached for `Agent`/`Task` as a fallback to "load schemas," which derailed the run.
- Rewrote the `## Your job` section: explicit `tool` → action table (`Bash`, `AskUserQuestion`, `SlashCommand`, `Task`, `Skill`) making clear ONLY `"tool": "Task"` means spawn a subagent, everything else Haiku does itself. Clarifies how to process `<todo-init>` (call `TaskCreate` directly, once per entry), the loop (apply `todo_updates` mechanically via `TaskUpdate`, dispatch next tool per rules), and how to handle `summarize_previous`.

**3. Fixed `pipeline-advance.py` (`primitives/procedures/pipeline-advance.py`).** Three bugs exposed by the first successful run plus an `events.jsonl` fix:

- **Env-var interpolation.** `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PROJECT_DIR}` were being left as literal placeholders for shell expansion, but CC's `Bash` tool doesn't expose those to its shell. Now resolved at dispatch-build time from the advancer's own environment. New `ENV_VARS` set replaces the old `PASSTHROUGH_VARS`; procedure-step dispatch builds the command with an absolute plugin-root path. Dies explicitly if `CLAUDE_PLUGIN_ROOT` isn't set when building a procedure dispatch.
- **Subagent/skill output capture.** `extract_outcome` now returns `(exit_code, answer, output_text)` — a 3-tuple. For `subagent` and `skill` step types, the flattened `tool_response.content` is returned as `output_text`. `cmd_advance` stores it as `step_result["output"]` when non-empty. The `summarize_previous` blob attached to the next dispatch now includes `"output"`, giving Haiku real content to summarize for `display: true` steps (previously only metadata was included, so display prints had nothing to summarize from).
- **`AskUserQuestion` answer extraction.** The tool_response shape is `{"questions": [...], "answers": {<question_text>: <answer_string>}, "annotations": {...}}` — confirmed by inspecting recorded session JSONL at `~/.claude/projects/-Users-caronex--claude-dev-plugins-ii/`. The top-level `content` string is narrative ("User has answered your questions: ...") and must not be treated as the answer. Previously `extract_outcome` used `content.strip()` as the answer, which either returned narration or bleed-through text from a prior assistant turn (this is why `confirm_done.answer` in the first successful run contained a subagent markdown blob instead of "yes"/"no"). Now prefers `tool_response["answers"]` (single value for single-question asks; joined with ` | ` for multi-question), falls back to `selected_option`, and only uses `content` if short (<200 chars), single-line, and not the "User has answered" narration prefix.
- **`events.jsonl` creation.** `cmd_init` now touches `run_dir/events.jsonl` after creating `step-outputs/`. The observer hook's `[[ ! -f $events_file ]]` guard meant no events were being logged for any run — the file simply didn't exist. Now the observer logs `tool_pre` / `tool_post` entries as designed.

**What's still NOT done in Phase 3 after this pass:**
- **Parallel-isolation test.** Two concurrent runs still not exercised to verify the session_id keying works.
- **Runs view reads `events.jsonl`.** Dashboard still renders mock data from `lib/mock.ts`.
- **Live E2E against `feature-scaffold.pipeline.yaml` specifically.** Not yet re-run with the `example` fixes in place, but the fixes were all schema-general so feature-scaffold should now work too.

## Iteration 3.5 — Multi-project dashboard (fully landed)

Multiple CC projects can now connect to a single running dashboard instance simultaneously. The dashboard shows a project selector in the ActivityBar; all project-scoped views filter to the active project.

**Bug fixes landed 2026-04-15:**

- **Primitives refetch on project switch** — Switching active projects now triggers a fresh `/api/primitives?root=` fetch. `fetchPrimitivesForProject(root)` added to `stores/primitives.ts`; reactive `$: if ($activeProject) fetchPrimitivesForProject($activeProject.root)` added to `+page.svelte`. The ComposerSidebar already had this pattern for pipelines; primitives now matches it. This was the last known gap — the multi-project dashboard is fully working.

- **Scanner hardening: `parseFrontmatter` fallback** (`lib/server/primitives.ts`) — Skills or other primitives with unquoted `colon: value` patterns in their frontmatter (e.g. a description containing `Triggers on: something`) caused gray-matter to throw a YAML parse error. `parseMd`'s try/catch swallowed it silently, dropping the primitive from scan results entirely. Fix: extracted a `parseFrontmatter()` helper that catches YAML errors and falls back to line-by-line regex extraction, recovering whatever fields it can. Primitives with malformed frontmatter now surface with degraded (but present) metadata rather than being silently dropped. Also fixed the root cause: `Alphaengage/.claude/skills/gamification-domain-planner/SKILL.md` had an unquoted `Triggers on:` in its description — now quoted.

**New server modules:**
- `dashboard/src/lib/server/projects.ts` — in-memory project registry. `registerProject()` / `getProjects()` / `getProject()` / `getFirstProject()`. Auto-registers `II_PROJECT_ROOT` at module load.
- `dashboard/src/routes/api/projects/+server.ts` — `GET /api/projects` (list) + `POST /api/projects` (register; validates absolute path + directory exists; starts watcher for new root).
- `dashboard/src/lib/utils/initials.ts` — `projectInitials()` utility (single word → first letter; multi-word → first letters of first two words, max 2 chars).

**Modified server modules:**
- `events.ts` — `PrimitiveEvent` and `PipelineEvent` gain optional `projectRoot?: string` field.
- `watcher.ts` — `addProjectRoot(root)` dynamically adds a project root to the Chokidar watcher; emits `projectRoot` on all events; tracks a `watchedProjectRoots` set.
- `pipelines.ts` — `loadPipelines(dir?, root?)` and `loadPipeline(name, dir?, root?)` accept optional root override; return `ScopedPipeline` (extends `Pipeline` with `scope: 'project' | 'plugin'` and `pluginName?`); `applyPipelineChange` check widened from hardcoded `PIPELINES_DIR` to `.ii/pipelines` substring match.
- `scopes.ts` — `getAllScopeRoots(projectRoot?)` accepts optional override (falls back to `PROJECT_ROOT`).
- `primitives.ts` — `scan(projectRoot?)` bypasses module cache when a root override is given (fresh scan per-project).
- `routes/api/pipelines/+server.ts` — reads `?root=` param, falls back to `getFirstProject()?.root`.
- `routes/api/pipelines/[name]/+server.ts` — same.
- `routes/api/primitives/+server.ts` — same; passes root to `scan()`.
- `routes/+page.server.ts` — seeds `projects` list alongside `primitives` in the load function.

**New client modules:**
- `dashboard/src/lib/stores/projects.ts` — `projects` + `activeProject` writable stores; `fetchProjects()` fetches `/api/projects` and seeds both stores.
- `dashboard/src/lib/components/ProjectsPanel.svelte` — slide-in panel (daisyUI + inline Tailwind) anchored at `left-[44px]`. Shows connected projects list with initials badge, name, full path, active indicator. Footer explains auto-registration. Clicking a row sets `activeProject` and closes panel.

**Modified client modules:**
- `ActivityBar.svelte` — project selector tile (green initials badge, 28×28px) inserted between CC logo and nav icons; clicking toggles `ProjectsPanel`.
- `+page.svelte` — seeds `projects` + `activeProject` from SSR data on mount; calls `fetchProjects()`.
- `ComposerSidebar.svelte` — appends `?root=` to `/api/pipelines` fetch; re-fetches on `activeProject` change.
- `ComposerView.svelte` — appends `?root=` to `/api/pipelines/[name]` fetch.
- `stores/primitives.ts` — filters SSE events by `delta.projectRoot === $activeProject.root` (events without `projectRoot` pass through unfiltered — preserves user/plugin scope behavior).
- `types.ts` — `PrimitiveDelta` gains `projectRoot?: string`.

**Updated command:**
- `commands/dashboard.md` — step 4 (if running) now POSTs to `/api/projects` to register the current project; step 5 (if not running) unchanged. Removed "switching projects requires restarting" scope-fence note.
**Plugin path:** `/Users/caronex/.claude/dev-plugins/ii/`
**Dev loop:** `cc --plugin-dir /Users/caronex/.claude/dev-plugins/ii`

## What's built

### Primitive-authoring skills (scaffolded, unverified)
Six model-invoked skills under `skills/`, each covering the create + test + verify + tune lifecycle for one CC primitive. Driven by the spec at `docs/superpowers/specs/2026-04-14-ii-primitive-authoring-skills-design.md`.

- `authoring-commands/SKILL.md` — slash commands (`commands/*.md`)
- `authoring-subagents/SKILL.md` — subagents (`agents/*.md`)
- `authoring-skills/SKILL.md` — skills (`skills/*/SKILL.md`)
- `authoring-hooks/SKILL.md` — hooks (`hooks/hooks.json`)
- `authoring-mcp-servers/SKILL.md` — MCP servers (`.mcp.json`)
- `authoring-procedures/SKILL.md` — deterministic `uv` Python scripts (`.claude/primitives/procedures/<name>.py`); landed and verified 2026-04-14
- `authoring-statusline/SKILL.md` — statusline segments (`lib/statusline/user-segments/*.sh`). Covers creating, disabling, re-enabling, and removing segments; the `$II_STATUSLINE_INPUT` env-var contract; the `disabled-segments` skip list; ANSI color usage; and registration via `install-statusline.sh`. Includes two worked examples (cost segment, rate-limit warning) and a testing recipe. Landed 2026-04-16.

Each is ~115–125 lines, written to the six-section template (When / Create / Test / Verify / Guide / Tune). **Not yet verified** against positive/negative trigger phrases in a fresh `cc` session.

### `implement` skill
`skills/implement/SKILL.md` — `model: sonnet`, `context: fork`, `effort: medium`. Executes PM-produced implementation prompts in an isolated fork, keeping the planning conversation clean. Triggered by: "implement this", "go ahead", "run the plan", or a pasted spec with explicit deliverables, constraints, and named files. Procedure: read every listed file before writing, implement in spec order, honour all scope constraints hard, verify each deliverable, report one line per deliverable. Does not update `docs/` unless the spec explicitly instructs it. Paired with the PM skill to close the plan → implement loop without manual copy-paste.

### Refine Mode — codebase context injection (fully landed)

`/ii:refine` command + `UserPromptSubmit` hook + Python procedure. When enabled, every prompt is automatically enriched with relevant file excerpts from the project codebase before Claude processes it.

**Toggle command:** `commands/refine.md` — checks whether `.ii/config/refine-mode` exists in `$PWD`, creates or deletes it, reports new state, and (on first enable) prints the `statusLine` settings snippet if the key is not yet configured.

**Hook:** `hooks/prompt-enricher.sh` — `UserPromptSubmit` shell hook. No-op unless `.ii/config/refine-mode` exists in the project `cwd` (project-scoped, not plugin-scoped). Calls `prompt-context-injector.py` via `uv run`; wraps its output in the `hookSpecificOutput.additionalContext` envelope. Any failure exits 0 — the hook never blocks the user's prompt.

**Procedure:** `primitives/procedures/prompt-context-injector.py` — standalone `uv` Python script (no model calls). Resolved at runtime via `$CLAUDE_PLUGIN_ROOT/primitives/procedures/prompt-context-injector.py`. Accepts `--prompt`, `--transcript-path`, `--cwd`. Logic:
- Parses last 10 user+assistant messages from the JSONL transcript for conversational context
- Extracts candidate entity names via regex: backtick-quoted tokens, path fragments, PascalCase/camelCase compounds, extension-bearing tokens, plain words (filtered against a stopword list)
- Resolves candidates to files: first tries `git ls-files` (gitignore-aware), falls back to recursive walk skipping `SKIP_DIRS` (`node_modules`, `.git`, `.svelte-kit`, etc.)
- Scores matches (exact filename = 100, exact stem = 80, substring = 60/50), depth-penalises deeper paths, falls back to content search for high-value candidates not matched by name
- Formats up to 5 files, up to 40 lines each, capped at 8 KB total, as a `## Prompt Context` markdown block
- Emits `{"additionalContext": "<block or empty string>"}` to stdout

**Statusline integration:** `lib/statusline/20-ii-refine.sh` (part of the composable statusline system) reads the same sentinel and renders `◈ REFINE ON` (green) or nothing when off.

### Composable statusline primitive
`lib/statusline/` — orchestrator + numbered segment files. The orchestrator (`lib/statusline/statusline.sh`) reads stdin once, exports it as `$II_STATUSLINE_INPUT`, then runs each enabled segment as a subprocess via `bash` in glob (lexicographic) order, collecting non-empty outputs and joining them with `  |  `. Built-in segments live under `lib/statusline/segments/`: `10-base.sh` (user@host, dir, git branch+status flags, model, ctx%, vim mode, agent name), `20-ii-refine.sh` (◈ REFINE ON/OFF indicator), `30-ii-pipeline.sh` (▶ PIPELINE indicator when a run dir exists for the session). Drop zone: `lib/statusline/user-segments/` — any `.sh` file placed here is run after built-in segments. Skip list: `lib/statusline/disabled-segments` — plain text file, one segment basename per line; matching segments are silently skipped. Segments read session context from the `$II_STATUSLINE_INPUT` env var set by the orchestrator. Installed via `lib/scripts/install-statusline.sh` (wired into `ii:init`).

### PM skill
`skills/pm/SKILL.md` — the PM role that authors these docs. Used via `/ii:pm`. Now versioning-aware: reads `last_updated`/`last_commit` on doc load, offers refresh when SHA lags HEAD, and has a `### 6. Doc Versioning` subsection documenting the convention.

### `/improve-skill` command (landed 2026-04-15)
`commands/improve-skill.md` — user-invocable slash command that reflects on the current session and automatically improves the most recently used skill file.

**Design:** User-triggered only. Agent reflects on knowledge it had to find on its own, unclear/missing steps, and instructions it deviated from. Writes directly to the skill file — no confirmation. Infers target from the last `Skill` tool call; if multiple distinct skills were used and ambiguous, asks the user to clarify; if an argument is provided, uses it directly. Free edit scope: no restrictions, but accurate content must not be removed. Omits `context: fork` — must run in the main session to access conversation history. `model: sonnet`, `effort: medium`, `allowed-tools: [Read, Edit, Glob]`.

### `test-model-switch` skill (test fixture)
`skills/test-model-switch/SKILL.md` — throwaway test fixture. `model: haiku`, `disable-model-invocation: true`. Used to verify that skill frontmatter model-switching and `disable-model-invocation` flag work correctly. Not a user-facing skill; exists solely as a test probe.

### Docs write-back pipeline (landed 2026-04-14)
- `commands/update-docs.md` — user-facing slash command. Thin dispatcher that routes to the `docs-updater` subagent and summarizes changes back to the user in ≤3 bullets.
- `agents/docs-updater.md` — the effector. Tools locked to `Read, Write, Edit, Glob, Grep` (no Bash, no Agent). Scope rule is conversation-only; the single git exception (reading `.git/HEAD` for SHA stamping) is explicitly called out so maintainers don't mistake it for a violation of the "no git inspection" rule. Stamps `last_updated` + `last_commit` frontmatter on every write. Never touches `docs/vision.md`. Handles legacy-doc first-writes by prepending the frontmatter block above the existing heading.
- `commands/init.md` — updated to stamp frontmatter on seeded docs (except `vision.md`) at scaffold time, with `uninitialized` sentinel for non-git directories.

### Plugin metadata
`.claude-plugin/plugin.json` and `README.md` have uncommitted edits aligning the plugin's self-description with the authoring-skills iteration. `commands/init.md` is user-authored, thin, and considered done.

### Dashboard multi-page shell (Iteration 3 Phase 2 — fully wired as of 2026-04-14)
`dashboard/` — SvelteKit app extended from a single Primitives Library view into a four-view shell matching `.ii/research/prototype.jsx`. Structured as a VS Code–style app: Activity Bar on the left, context-sensitive Sidebar, Toolbar, main content area, Status Bar.

**Four views:**

- **Primitives** (`activeView === 'primitives'`) — **live data.** Reads primitive files from disk via the existing SSE pipeline (`/api/events`, `lib/server/watcher.ts`). Grouped by type, filtered by scope and type. Primitive inspector panel slides in on card click. Full edit/save/delete in Inspector.
- **Composer** (`activeView === 'composer'`) — **live data (as of Phase 2).** SVG directed-graph canvas renders the selected pipeline from disk. Pipeline graph is translated from YAML via `lib/pipelines/toGraph.ts` and laid out via `lib/pipelines/layout.ts`. `verify:` entries render as gate nodes (diamond, 28×28px); `when:` renders as edge labels (with `<title>` tooltip). ComposerSidebar lists real `.ii/pipelines/` files; SSE watches for changes. Run simulation `currentRunSeq` is derived from the loaded pipeline's `next`-edge traversal order.
- **Pipelines** (`activeView === 'workflows'`) — **mock data.** Flat list from `WORKFLOWS` in `lib/mock.ts`. (Rename deferred.)
- **Runs** (`activeView === 'runs'`) — **mock data.** Flat list from `RUNS` in `lib/mock.ts`.

**Key components:**
- `ActivityBar.svelte` — four icon buttons, sets `activeView` store
- `Sidebar.svelte` — delegates to `PrimsSidebar`, `ComposerSidebar`, `WfSidebar`, `RunsSidebar` based on active view
- `ComposerSidebar.svelte` — **rewritten Phase 2:** fetches `/api/pipelines`, subscribes to SSE for live updates, empty state, live pipeline list
- `Toolbar.svelte` — breadcrumb + Run button for Composer (uses `$currentRunSeq`), plus "＋ New" button that opens `NewPrimitiveModal`
- `StatusBar.svelte` — run progress indicator (uses `$currentRunSeq`)
- `views/ComposerView.svelte` — **rewritten Phase 2:** fetches `/api/pipelines/[name]`, renders step nodes + gate diamonds, `when:` edge labels with `<title>` tooltip, gate inspector
- `views/WorkflowsView.svelte` — mock pipeline table (code symbol not yet renamed)
- `views/RunsView.svelte` — mock run log table
- `Inspector.svelte` — fully rewritten in Iteration 2: markdown viewer (marked), Python syntax highlighting (shiki), edit mode with `<textarea>`, Cmd+S shortcut, saved toast, delete with confirmation
- `NewPrimitiveModal.svelte` — type picker (all seven primitive types) + path preview; POST to `/api/primitives` scaffolds the file

**New library modules (Phase 2):**
- `lib/pipelines/types.ts` — TS types for iteration-3 pipeline schema: `Step` discriminated union, `WhenExpr` recursive type, `ContextBlock`, `Pipeline`
- `lib/pipelines/toGraph.ts` — `pipelineToGraph()`: translates a `Pipeline` to `PipelineGraph` (nodes + edges). `verify:` entries become `gate` nodes chained `step → gate_a → gate_b → next`. `when:` is formatted as edge label via `formatWhen()`. `runSeq` follows `next` edges only.
- `lib/pipelines/layout.ts` — `layoutGraph()`: pure BFS-layered layout. No YAML positions, no sidecar file. Constants: `NW=168`, `NH=38`, gate `28×28px`.
- `lib/server/pipelines.ts` — `loadPipelines()`, `loadPipeline()`, `applyPipelineChange()`, `PipelineParseError`, `PIPELINES_DIR`

**API endpoints (as of Phase 2):**
- `GET /api/primitives` — full primitive list
- `POST /api/primitives` — scaffold a new primitive file (NewPrimitiveModal)
- `GET /api/primitives/[...key]` — single primitive by ID
- `PUT /api/primitives/[...key]` — write updated file contents to disk
- `DELETE /api/primitives/[...key]` — delete primitive file from disk
- `GET /api/pipelines` — list all pipeline names from `.ii/pipelines/`
- `GET /api/pipelines/[name]` — single pipeline YAML parsed + graph (nodes, edges, runSeq)

**Stores (as of Phase 2):**
- `lib/stores/modal.ts` — `modalOpen: boolean` for NewPrimitiveModal
- `lib/stores/view.ts` — `activeView`; `selectedPipeline` (renamed from `selectedWorkflow`, `string | null`); `currentRunSeq` (writable, replaces the old hardcoded `RUN_SEQ`)

**SSE events (as of Phase 2):**
- `PrimitiveDelta` — file-watcher events for `.claude/` primitive directories (pre-existing)
- `PipelineEvent` — file-watcher events for `.ii/pipelines/` (new); type: `add | change | remove`
- `DashboardEvent` — union type: `PrimitiveDelta | PipelineEvent`; watcher and bus listener both widened to this union

**Test coverage:**
- `lib/server/pipelines.test.ts` — 8 tests (loader: loadPipelines, loadPipeline, PipelineParseError)
- `lib/pipelines/toGraph.test.ts` — 22 tests (translator, formatWhen, layout, runSeq)
- Run: `npm test` (vitest 4.1.x, first version with Vite 8 peer dep support)
- **UI not manually verified in browser** — headless environment; graph logic verified via API responses only (`/api/pipelines/feature-scaffold` returns 14 nodes, 13 edges, 14-node runSeq)

**Example pipelines:**

Two locations ship example YAML files:

- **Project-local (`.ii/pipelines/`)** — seeded into every project by `ii:init`. Contains:
  - `feature-scaffold.pipeline.yaml` — 10-step real-world pipeline (parse ticket → spec → implement → lint → optional commit). Exercises `procedure`, `skill`, `subagent`, `command`, and `input` step types with `when:` gating and a `next:` loop-back edge. Validates cleanly via `uv run validate-pipeline.py`.

- **Plugin-packaged (`pipelines/` inside the ii plugin repo)** — built-in pipelines resolved by `pipeline-advance.py`'s fallback lookup when no same-named file exists in the project's `.ii/pipelines/`. Contains:
  - `pipeline-features-example.pipeline.yaml` — comprehensive schema showcase (10 steps). Exercises every schema feature: all five step types, `when:` with `all:` / `any:` / `not:` operators, context narrowing (`allowed-tools` + `paths`), `verify:`, `on_fail:`, `maxRetries`, `next:`, and every built-in interpolation variable. Intended as an authoring reference, not a production workflow.

**Example procedure:**
`primitives/procedures/list-primitives.py` — first real procedure artifact, lists primitives using the ii data model. Dogfoods the `authoring-procedures` skill.

**Canvas prototype:**
`.canvas/` (live at `http://localhost:55464`) and `.ii/research/prototype.jsx` — the React prototype this dashboard session was derived from. Now superseded by the SvelteKit implementation for the Primitives and Composer views.

### Iteration 3 design specs (landed 2026-04-14, specs only — no implementation yet)
Two spec files under `docs/superpowers/specs/`:

- **`2026-04-14-ii-pipeline-schema-design.md`** — pipeline YAML schema. Path convention `.ii/pipelines/<name>.pipeline.yaml`. **Rewritten 2026-04-14 (iteration-3 redesign).** Five step types: `procedure`, `subagent`, `skill`, `command`, `input` (`display` removed). Narrowing-only `context:` block restricted to `allowed-tools` and `paths` on subagent/skill steps (`mcp:` removed). Per-step verification via `verify:` procedure lists (replaces the old `outputs: [...]` field); verify procedures use exit-code signaling (0/2/1) and an argv JSON envelope. Structured `when:` expression tree (replaces free-form `condition:` strings) with `all:` / `any:` / `not:` operators and `{step, success}` / `{step, answer}` leaves. Interpolation surface limited to `${steps.<id>.exit_code}` (procedure/command), `${steps.<id>.success}` (all), `${steps.<id>.answer}` (input only); no stdout capture. Control flow via `next` / `on_fail` / `maxRetries`; cycle safety via `maxSteps`. Includes a complete example: `feature-scaffold.pipeline.yaml` with a loop-back edge and a structured `when:` gating commit on both `lint_check.success` and `confirm_commit.answer == "yes"`.
- **`2026-04-14-ii-pipeline-runner-design.md`** — runner is built out of shipped ii primitives, not a bespoke engine. Entry point: `/pipeline:run` slash command, pinned to Haiku with `effort=minimal` and a rigid checklist body (the orchestrator is deliberately dumb). Two supporting procedures: `resolve-pipeline-step`, `check-pipeline-narrowing`. Three hooks: `pipeline-step-guard` (PreToolUse, denies out-of-scope tool calls), `pipeline-observer` (Pre+Post, streams events), `pipeline-session-cleanup` (SessionEnd). Run state lives at `.ii/runs/<session_id>/{state.json, events.jsonl, step-outputs/}`. Hook coordination uses a `/tmp/pipeline-${session_id}.config.json` bridge file. Parallel-safe because everything keys on `session_id`. **Observability-first:** no auto-detection of refusals / wrong-output / timeouts — every run is streamed to `events.jsonl` so failures surface in the dashboard Runs view instead of being swallowed by heuristics.

### Hooks architecture — 8 runtime concerns (specified 2026-04-14, not yet implemented)
The hook layer is now fully specified beyond the three hooks named in the runner design doc. Eight distinct pipeline runtime concerns are hook-implemented, keeping the runner deliberately dumb. Full reference: `docs/codebase_docs/hooks-architecture.md`. Key additions beyond the runner spec: step config injection (PreToolUse on Agent injects YAML step config into every subagent prompt), path/tool access enforcement (blocking even in bypassPermissions mode), context score tracking (Pre+PostToolUse token capture with no runner changes), session lifecycle bookkeeping (SessionStart/SubagentStart/SubagentStop/SessionEnd for run records), retry logic (PostToolUseFailure), and DAG state machine enforcement (PreToolUse checks dependency completion before allowing a step to run).

**Architectural commitments locked in:**
- Haiku-pinned, checklist-body orchestrator (cheap + deterministic; no clever routing).
- Narrowing-only context propagation (steps can restrict parent scope, never broaden it).
- `events.jsonl` as the observability substrate (no silent failures; dashboard reads the stream).

### Iteration 3 Phase 1 — Pipeline schema + authoring (landed 2026-04-14 at commit 79688e2; **schema redesigned in-flight 2026-04-14**)
Phase 1 ships the static surface of the pipeline subsystem: schema, validator, authoring skill, scaffold command, directory conventions. No runner, no UI wire-up yet — the Composer view still renders mock data from `lib/mock.ts`.

**Schema redesigned 2026-04-14 (post-79688e2).** A brainstorming session finalized an iteration-3 redesign of the pipeline schema. The design spec (`docs/superpowers/specs/2026-04-14-ii-pipeline-schema-design.md`) has been rewritten to match. The validator, JSON Schema file, and test fixtures listed below describe what landed at 79688e2 (the OLD schema) and are being reworked in parallel to the new shape by a separate subagent. The authoring skill and scaffold command still reference the OLD schema and are tech debt until rewritten — see `docs/tech-debt.md`.

**Redesign summary (the new shape):**
- **Five step types, not six.** `display` removed (never a primitive — a "show a message" step belongs inside a command or skill). Kept: `procedure`, `subagent`, `skill`, `command`, `input`. `input` stays as a control step (human-in-the-loop gate).
- **`outputs: [...]` removed.** The old per-step "declared output names" field is gone. Step completion is now gated by an optional `verify:` list of procedure-primitive names. Each verify procedure receives a JSON envelope as `argv[1]` (`{pipeline_name, step_id, step_type, args, exit_code, stdout_path, stderr_path, cwd, started_at, duration_ms}`) and signals via exit code: 0 = success, 2 = verification failed (stderr = reason), 1 = verify procedure itself crashed. Matches the `validate-pipeline.py` exit convention.
- **Interpolation surface narrowed.** Only `${steps.<id>.exit_code}` (procedure/command), `${steps.<id>.success}` (all types), `${steps.<id>.answer}` (input only), plus `${ARGUMENTS}`. No `stdout` / `stdout_path` interpolation. Subagent/skill steps have no addressable output beyond `success`; cross-step data handoff goes through disk via verify procedures and procedure-step `args`.
- **`condition:` replaced with structured `when:`.** Free-form strings like `'${steps.x.exit_code} == "0"'` are gone. Replaced with a recursive expression tree: leaves are `{step: <id>, success: <bool>}` or `{step: <id>, answer: "<string>"}` (the latter valid only on `input`-type steps); operators `all:` / `any:` take `minItems: 1` arrays, `not:` takes a single nested expression.
- **`context:` block narrowed.** `mcp:` field removed — MCP tools already surface through `allowed-tools` like any other tool. `agentMd:` is explicitly not part of the schema (separate subsystem). `context:` now carries only `allowed-tools` and `paths`, still only on `subagent` and `skill` steps.
- **Inline per-step `prompt:` stays.** The vision's "no inline prompts" rule applies to primitive *definitions*, not per-step task input. A subagent's persona lives in its agent.md; the pipeline supplies the dynamic task prompt per step.
- **Validator cross-reference additions.** The (reworked) validator will walk every `when:` recursively and reject: forward references (leaf `step:` must reference a previously-declared step), `answer:` checks on non-`input` steps, empty `all:` / `any:` arrays. Verify-procedure names are not cross-checked against the filesystem (runner concern).

**What landed at commit 79688e2 (OLD schema, being reworked):**
- **Directory conventions** — `.ii/pipelines/{.gitkeep,README.md}` and `.ii/runs/{.gitkeep,README.md}`. Unchanged by the redesign.
- **JSON Schema** — `schemas/pipeline.schema.json` (OLD). Encodes six step types including `display`, `condition:` as a free-form string, `outputs: [...]` on subagent/skill steps, `context.mcp`. Being rewritten.
- **Structural validator** — `.claude/primitives/procedures/validate-pipeline.py` (OLD). Single-file `uv` script, exit-code contract (0/2/1) will be preserved — the rework is about what gets checked, not how failures are signaled. Being rewritten to add `when:` tree walking and drop the `outputs:` / free-form-condition code paths.
- **Validator test corpus** — `tests/fixtures/pipelines/` (7 files) + `tests/procedures/test_validate_pipeline.sh`. Being rewritten to cover the new shape (every step type + `when:` operators + `verify:` lists + new narrowing/forward-ref/answer-on-non-input negative fixtures).
- **Authoring skill** — `skills/authoring-pipelines/SKILL.md`. **Tech debt: references old step types (`display`), old `outputs:` field, old free-form `condition:` strings.** Needs a rewrite pass to match the new schema.
- **Scaffold command** — `commands/pipelines/new.md`. **Tech debt: the minimal scaffold it emits is OLD-schema YAML.** Needs to be updated to emit a scaffold that passes the reworked validator.

### Iteration 2 — Primitive Editor (landed 2026-04-14, commit 37a6336)
All planned deliverables shipped:
- Inspector fully rewritten: markdown viewer (marked), Python syntax highlighting (shiki), edit/save/delete mode, Cmd+S shortcut, saved toast, delete confirmation
- PUT and DELETE handlers on `/api/primitives/[...key]/+server.ts`
- POST handler on `/api/primitives/+server.ts` for scaffolding new primitives
- `NewPrimitiveModal.svelte` — type picker + path preview, wired to Toolbar
- `modal.ts` store, `view.ts` store updates
- Authoring skills updated with complete frontmatter field reference

## In progress

### Other in progress
- **Automated test runner parked.** The `authoring-procedures` → test runner → fixtures sequence is deferred; manual verification is back on the table but not blocking other work. See planned-features.md.

## Needs verification
- **Trigger routing for the five `authoring-*` skills.** Positive + negative phrases from each spec. Will be handled by the test runner procedure once built, not manually.
- **Frontmatter field coverage for skills and commands.** `authoring-skills` documents 14 fields (`name`, `description`, `when_to_use`, `argument-hint`, `disable-model-invocation`, `user-invocable`, `model`, `effort`, `allowed-tools`, `paths`, `context`, `agent`, `shell`, `hooks`). `authoring-commands` documents 4 (`description`, `argument-hint`, `model`, `allowed-tools`). Source: claude-code-guide subagent run on 2026-04-14 — reported some fields without an "unverified" flag, so `when_to_use`, `user-invocable`, `shell`, skill-scoped `hooks`, and the ~1,536-char router budget for `description`+`when_to_use` need hands-on confirmation. Observable fields get probes in the test runner; non-observable fields get flagged "unverified" in the skill body or removed.

## Not started

### Iteration 3 Phase 3 (runner) — **landed 2026-04-15 at commit 01b0045**

All seven runner primitives from the rewritten spec have shipped across five commits (c1085ae → 01b0045). Unit-level tests pass: `test_pipeline_advance.sh` 32/32 and `test_check_pipeline_narrowing.sh` 5/5. The integration-level tests from the plan (live `/pipeline:run` in a fresh CC session, parallel isolation, 10-step Haiku-reliability smoke) have not yet been executed — the artifacts exist and the unit layer is sound, but the runner has not been proven end-to-end in an actual CC session.

**Landed artifacts:**
- `commands/pipelines/run.md` — `/pipeline:run` slash command with `model: haiku`, `effort: low`, narrow `allowed-tools`. Body has `!<bash>` SETUP lines calling `check-pipeline-narrowing.py` and `pipeline-advance.py --init`, followed by the prose instructing Haiku to process `<todo-init>` then `<dispatch>` and loop.
- `primitives/procedures/pipeline-advance.py` — the intelligence. Both `--init` and `--advance` modes. Implements:
  - TodoWrite init contract: emits `<todo-init>{tasks:[...]}</todo-init>` tagged JSON at lines 443–445.
  - Tool-response extraction: `tool_response.is_error` as the anchor field at line 327.
  - Retry counter semantics: increment at line 516, delete-on-branch-out at line 528, revisit-fresh logic at lines 540–541.
  - State mutation, `when:` evaluation, `next:`/`on_fail:` branching, terminal detection, summary formatting.
  - **Pipeline path resolution** (`resolve_pipeline_path()`, lines 57–68): checks `.ii/pipelines/<name>.pipeline.yaml` in the project working directory first; falls back to `$CLAUDE_PLUGIN_ROOT/pipelines/<name>.pipeline.yaml` if not found. This lets any project override or extend a built-in pipeline by dropping a same-named file in its `.ii/pipelines/` directory. If neither location has the file, the function calls `die_internal` with a message naming both checked paths.
- `primitives/procedures/check-pipeline-narrowing.py` — static narrowing validator. Rejects `context:` blocks loosening the referenced primitive's ceiling. 5/5 tests passing.
- `hooks/pipeline-step-guard.sh` — PreToolUse, unbypassable narrowing enforcement via bridge file.
- `hooks/pipeline-observer.sh` — Pre+PostToolUse, appends events to `events.jsonl`.
- `hooks/pipeline-advancer.sh` — PostToolUse, shells out to `pipeline-advance.py --advance` and wraps stdout in `additionalContext`.
- `hooks/pipeline-session-cleanup.sh` — SessionEnd, removes bridge file, marks interrupted runs aborted.
- `hooks/prompt-enricher.sh` — UserPromptSubmit, injects codebase context for entities named in the user's prompt. No-op unless `.ii/config/refine-mode` exists in the project `cwd`; when active, calls `prompt-context-injector.py` and returns `additionalContext` via `hookSpecificOutput`. Registered in `hooks.json` under `UserPromptSubmit` (no matcher — fires on every prompt submit).
- `hooks/hooks.json` — all hooks registered: PreToolUse (guard + observer), PostToolUse (observer + advancer), UserPromptSubmit (prompt-enricher), SessionEnd (cleanup).
- `tests/procedures/test_pipeline_advance.sh` — 32 unit tests covering init + advance modes, bridge file, linear fall-through, when-skip, retry-to-on_fail, verify-chain, terminal detection.
- `tests/procedures/test_check_pipeline_narrowing.sh` — 5 unit tests covering no-context, valid subset, tool-not-in-primitive, unrestricted primitive, missing-file.

**What's still NOT done in Phase 3:**
- **Task-trigger conflation fix (landed 2026-04-16).** The `pipeline-advancer` hook previously fired on `.*` PostToolUse matcher, including `TaskCreate`/`TaskUpdate` calls during init — incorrectly advancing pipeline state from task-management events. Fixed by adding a task-tool guard to both `pipeline-advancer.sh` and `pipeline-observer.sh`: when `tool_name` is `TaskCreate`, `TaskUpdate`, `TaskList`, or `TaskGet`, both hooks exit 0 immediately. Haiku remains the executor of task operations (CC model tools cannot be called from shell), but the hook is the authority: it emits `todo_updates` in `<dispatch>` blobs and Haiku applies them mechanically. Haiku's role: init tasks, execute step tools, apply todo_updates, report — nothing more. `skills/pipeline-run/SKILL.md` prose tightened to reflect this. Hook tests: 17/17 passing (`tests/hooks/test_pipeline_hooks.sh`).
- **Live E2E in a fresh CC session — landed 2026-04-16.** Session `f0696309-d542-459b-ad94-a3c61b117914` executed all 10 steps of `pipelines/example.pipeline.yaml` end-to-end; `state.json` status `completed`, `steps_executed: 8` with two `when:`-skipped. Required the debug pass documented in the Phase 3.1 section above (step-guard removal, skill frontmatter fix, four `pipeline-advance.py` bugs). `feature-scaffold.pipeline.yaml` not yet re-run with the fixes in place but fixes were schema-general.
- **Parallel isolation test.** Two concurrent runs have not been exercised to verify the session_id keying works.
- **Runs view in dashboard.** Still renders mock data from `lib/mock.ts`; does not read `.ii/runs/<session_id>/events.jsonl`. This is the Phase 3 dashboard follow-on task and is the last item on the plan.

The runner design was rewritten in a PM session on 2026-04-14 (after the previous docs snapshot). The spec at `docs/superpowers/specs/2026-04-14-ii-pipeline-runner-design.md` now reflects a hook-driven architecture where Haiku stays maximally dumb and a `pipeline-advance.py` procedure (called from a new `pipeline-advancer` PostToolUse hook) owns all interpretive work.

**Architectural shifts from the pre-rewrite spec:**
- **Single Haiku session runs the whole pipeline.** One `/pipeline:run` invocation = one Haiku session executing all steps to completion. No per-step re-invocation, no subagent spawn per step.
- **`additionalContext` is the control channel.** After every tool dispatch, the `pipeline-advancer` PostToolUse hook injects a `<dispatch>…</dispatch>` JSON blob into `additionalContext`. Haiku reads the blob and executes exactly the `tool` + `args` it specifies. Haiku never decides what to dispatch next.
- **Command body collapses to ~15 lines of prose.** SETUP happens via `!<bash>` lines in the command markdown (execute at command expansion time, inline stdout into Haiku's starting context). The `!<bash>` calls `check-pipeline-narrowing.py` and then `pipeline-advance.py --init`, which emits the first dispatch blob before Haiku's first turn.
- **`pipeline-advance.py` merges the old `resolve-pipeline-step`.** One procedure handles both `--init` (setup + first dispatch) and `--advance` (post-tool-call advancement: resolve interpolation, run verify chain in-process, evaluate `when:` / `next:` / `on_fail:`, mutate state.json, emit next dispatch blob).
- **Four hooks (not three).** Added `pipeline-advancer` (PostToolUse) — the intelligence channel. Kept `pipeline-step-guard`, `pipeline-observer`, `pipeline-session-cleanup`.
- **Verify chain runs in-process** inside `pipeline-advance.py`, not as separate tool dispatches. Verify procedures appear in `events.jsonl` as `verify_results` on the parent step's `step_end` event, not as distinct tool events. Matches the schema spec's conceptual model (verify is "part of the step's completion check").
- **State.json no longer stores `stdout` / `stderr`.** New schema interpolation surface is `exit_code` / `success` / `answer` only; state.json mirrors that.

**Still open (remaining Phase 3 work):**
- **Live E2E / Haiku-reliability smoke — landed 2026-04-16** (session `f0696309`, `pipelines/example.pipeline.yaml`, 8/10 steps executed, two `when:`-skipped, `status: completed`). See Phase 3.1 debug-pass section above for the fixes required to get there.
- **Parallel isolation test.** Two concurrent runs not yet exercised.
- **Runs view wires to `events.jsonl`.** Dashboard still renders mock data from `lib/mock.ts`. This is the Phase 3 dashboard follow-on.

**Deferred past v1** (listed in `hooks-architecture.md`): context score tracking hook, retry as dedicated hook (folded into the advancer procedure instead), DAG enforcement hook (redundant with advancer-as-single-source-of-next-dispatch), SessionStart/SubagentStart/SubagentStop lifecycle hooks.

**Spec contracts honored in implementation:**
- **TodoWrite init contract** — `<todo-init>{tasks:[...]}</todo-init>` tagged JSON emitted at `pipeline-advance.py:443–445`.
- **Tool-response outcome extraction** — `tool_response.is_error` anchor at `pipeline-advance.py:327`; per-step-type rules for `exit_code` / `success` / `answer` wired through the rest of `cmd_advance`.
- **Retry counter semantics** — five-case rules implemented at `pipeline-advance.py:510–541`. Increment on retry, delete on on_fail branch-out, per-visit budget preserved.

### Phase 3 implementation plan (drafted 2026-04-14, executed 2026-04-15)

`docs/superpowers/plans/2026-04-14-ii-pipeline-runner-phase-3-plan.md` — 14-task plan authored by an Opus subagent via `superpowers:writing-plans`. Core construction tasks (command file, init mode, advance mode, narrowing check, four hooks, hook registration, unit test corpora) are all landed. Remaining plan tasks are the integration layer (feature-scaffold E2E, parallel isolation, 10-step Haiku reliability smoke) and the dashboard Runs view follow-on.

### Other
- **Run execution.** Live invocation of CC per pipeline step; token tracking; run history persistence (follows from Phase 3 runner).
- **Context score calculation.** Work tokens ÷ total tokens per pipeline; threshold alerting.
- **Authoring layer is now structurally complete** for the six primitive types that get dedicated authoring skills (commands, subagents, skills, hooks, MCP servers, procedures). Only Agent.md remains, and it is intentionally managed via a different mechanism (CLI + hooks subsystem — see planned-features.md). **Scope narrowed 2026-04-14:** `Mode` and `CLI Tool` are no longer planned as distinct primitives. Mode is fully covered by skill/command frontmatter; CLI Tool folds into Procedure. Any future internal-ii CLI tooling lives under a separate `lib/` dir as plugin internals, not a user-facing primitive. Effective primitive count: **seven** (Agent.md, Agent, Skill, Procedure, MCP Server, Hook, Command), not nine. `docs/vision.md` updated in the same session to reflect the narrowing (nine → seven types, with a "What is deliberately not a primitive" subsection).
- **Agent.md management subsystem** — CLI + hooks to own Agent.md contents and prevent drift, plus a dashboard tuning agent that drives the CLI. See planned-features.md.

## Blockers / open questions
- Primary next decision: finish hardening the authoring skills (complete Phase 1 primitive layer) before pivoting to wiring the canvas to live primitive files, or parallelize.

## Procedures relocation — shipped primitive (landed 2026-04-16)

The 6 plugin-packaged procedures moved from `<ii-repo>/.claude/primitives/procedures/` to `<ii-repo>/primitives/procedures/` so they ship with the plugin. Moved files: `pipeline-advance.py`, `check-pipeline-narrowing.py`, `validate-pipeline.py`, `prompt-context-injector.py`, `list-primitives.py`, `scan-transcripts.py`. Empty `.claude/primitives/` tree removed. Runtime repointed across `pipeline-advance.py` (dispatch/verify path builders), `hooks/prompt-enricher.sh`, `hooks/pipeline-advancer.sh`, dashboard `primitives.ts` plugin-scope root, and 4 test scripts. Authoring docs updated in `skills/authoring-procedures/SKILL.md` (rewrote location block to distinguish plugin-shipped `$CLAUDE_PLUGIN_ROOT/primitives/procedures/` from consumer user-scope `.claude/primitives/procedures/`), `skills/pipeline-run`, `pipeline-new`, `authoring-pipelines`, `automation-manager`, and `.ii/pipelines/README.md`. Bug fix uncovered by move: `validate-pipeline.py` schema-path resolution corrected from `parents[3]` to `parents[2]` for the new shallower location.

**Convention codified:** plugin-root dirs (e.g. `primitives/`, `pipelines/`, `skills/`, `agents/`) ship with the plugin; `.claude/` and `.ii/` at the ii repo root are dev-only dogfooding artifacts. Consumer projects author their own procedures at `.claude/primitives/procedures/` matching the user-scope convention for skills/agents.

## Uncommitted changes
```
M .claude-plugin/plugin.json
M README.md
?? .canvas/
?? .ii/
?? commands/init.md
?? skills/authoring-commands/ ... authoring-subagents/
?? skills/pm/
```
Branch: `master`. No commits since `31b4fa1 Add design spec for primitive-authoring skills`.
