---
last_updated: 2026-04-14T15:00:00Z
last_commit: 31b4fa1
---

# Current State

**Phase:** Phase 1 — Library & Composer (foundations)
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

Each is ~115–125 lines, written to the six-section template (When / Create / Test / Verify / Guide / Tune). **Not yet verified** against positive/negative trigger phrases in a fresh `cc` session.

### PM skill
`skills/pm/SKILL.md` — the PM role that authors these docs. Used via `/ii:pm`. Now versioning-aware: reads `last_updated`/`last_commit` on doc load, offers refresh when SHA lags HEAD, and has a `### 6. Doc Versioning` subsection documenting the convention.

### Docs write-back pipeline (landed 2026-04-14)
- `commands/update-docs.md` — user-facing slash command. Thin dispatcher that routes to the `docs-updater` subagent and summarizes changes back to the user in ≤3 bullets.
- `agents/docs-updater.md` — the effector. Tools locked to `Read, Write, Edit, Glob, Grep` (no Bash, no Agent). Scope rule is conversation-only; the single git exception (reading `.git/HEAD` for SHA stamping) is explicitly called out so maintainers don't mistake it for a violation of the "no git inspection" rule. Stamps `last_updated` + `last_commit` frontmatter on every write. Never touches `docs/vision.md`. Handles legacy-doc first-writes by prepending the frontmatter block above the existing heading.
- `commands/init.md` — updated to stamp frontmatter on seeded docs (except `vision.md`) at scaffold time, with `uninitialized` sentinel for non-git directories.

### Plugin metadata
`.claude-plugin/plugin.json` and `README.md` have uncommitted edits aligning the plugin's self-description with the authoring-skills iteration. `commands/init.md` is user-authored, thin, and considered done.

### Dashboard multi-page shell (landed 2026-04-14)
`dashboard/` — SvelteKit app extended from a single Primitives Library view into a four-view shell matching `.ii/research/prototype.jsx`. Structured as a VS Code–style app: Activity Bar on the left, context-sensitive Sidebar, Toolbar, main content area, Status Bar.

**Four views:**

- **Primitives** (`activeView === 'primitives'`) — **live data.** Reads primitive files from disk via the existing SSE pipeline (`/api/events`, `lib/server/watcher.ts`). Grouped by type, filtered by scope and type. Primitive inspector panel slides in on card click. This is the only view backed by real data.
- **Composer** (`activeView === 'composer'`) — **mock data.** SVG directed-graph canvas rendering the "Feature Scaffold" workflow from `lib/mock.ts` (15 nodes, 17 edges). Run simulation animates through a fixed `RUN_SEQ` sequence at ~950 ms/step. State hoisted to `+layout.svelte` (`running`, `step`) and shared down via Svelte context (`'run'` and `'startRun'` keys).
- **Workflows** (`activeView === 'workflows'`) — **mock data.** Flat list from `WORKFLOWS` in `lib/mock.ts`. Selection tracked in `selectedWorkflow` store (`lib/stores/view.ts`).
- **Runs** (`activeView === 'runs'`) — **mock data.** Flat list from `RUNS` in `lib/mock.ts`.

**Key new components:**
- `ActivityBar.svelte` — four icon buttons, sets `activeView` store
- `Sidebar.svelte` — delegates to `PrimsSidebar`, `ComposerSidebar`, `WfSidebar`, `RunsSidebar` based on active view
- `Toolbar.svelte` — breadcrumb + Run button for Composer view
- `StatusBar.svelte` — run progress indicator
- `views/ComposerView.svelte` — SVG canvas + node animation
- `views/WorkflowsView.svelte` — mock workflow table
- `views/RunsView.svelte` — mock run log table

**Canvas prototype:**
`.canvas/` (live at `http://localhost:55464`) and `.ii/research/prototype.jsx` — the React prototype this dashboard session was derived from. Now superseded by the SvelteKit implementation for the Primitives and Composer views.

## In progress

### Iteration 2 — Primitive Editor (prompt written, deps added, implementation pending)
Iteration 2 was scoped and an implementation prompt was authored this session. Dependencies `marked` (markdown renderer) and `shiki` (syntax highlighter) were added to `dashboard/package.json`. Implementation has **not** been written yet — the next session should execute the prompt.

Planned deliverables for Iteration 2:
- Editable inspector panel with write-back to disk
- Markdown viewer (marked) + code viewer (shiki) in read mode
- Edit mode with plain `<textarea>` and Save button (SSE confirms roundtrip)
- New primitive scaffolding modal ("＋ New" in Toolbar)
- Delete primitive with confirmation

**Guiding constraint established this session:** every iteration must produce a usable dashboard update — no dark work, no purely internal refactors as a milestone. Iteration 2 satisfies this: after it lands, engineers can edit any primitive without leaving the dashboard.

### Other in progress
- **Automated test runner parked.** The `authoring-procedures` → test runner → fixtures sequence is deferred; manual verification is back on the table but not blocking other work. See planned-features.md.

## Needs verification
- **Trigger routing for the five `authoring-*` skills.** Positive + negative phrases from each spec. Will be handled by the test runner procedure once built, not manually.
- **Frontmatter field coverage for skills and commands.** `authoring-skills` documents 14 fields (`name`, `description`, `when_to_use`, `argument-hint`, `disable-model-invocation`, `user-invocable`, `model`, `effort`, `allowed-tools`, `paths`, `context`, `agent`, `shell`, `hooks`). `authoring-commands` documents 4 (`description`, `argument-hint`, `model`, `allowed-tools`). Source: claude-code-guide subagent run on 2026-04-14 — reported some fields without an "unverified" flag, so `when_to_use`, `user-invocable`, `shell`, skill-scoped `hooks`, and the ~1,536-char router budget for `description`+`when_to_use` need hands-on confirmation. Observable fields get probes in the test runner; non-observable fields get flagged "unverified" in the skill body or removed.

## Not started
- **Composer wired to live data.** The Composer view currently renders a hardcoded mock workflow. Needs to read real workflow YAML from `.claude/workflows/` and reference real primitives from disk.
- **Workflow YAML format.** No schema or storage convention defined yet for `.claude/workflows/<name>.yaml`.
- **Run execution.** Live invocation of CC per workflow node; token tracking; run history persistence.
- **Context score calculation.** Work tokens ÷ total tokens per workflow; threshold alerting.
- **Authoring layer is now structurally complete** for the six primitive types that get dedicated authoring skills (commands, subagents, skills, hooks, MCP servers, procedures). Only Agent.md remains, and it is intentionally managed via a different mechanism (CLI + hooks subsystem — see planned-features.md). **Scope narrowed 2026-04-14:** `Mode` and `CLI Tool` are no longer planned as distinct primitives. Mode is fully covered by skill/command frontmatter; CLI Tool folds into Procedure. Any future internal-ii CLI tooling lives under a separate `lib/` dir as plugin internals, not a user-facing primitive. Effective primitive count: **seven** (Agent.md, Agent, Skill, Procedure, MCP Server, Hook, Command), not nine. `docs/vision.md` updated in the same session to reflect the narrowing (nine → seven types, with a "What is deliberately not a primitive" subsection).
- **Agent.md management subsystem** — CLI + hooks to own Agent.md contents and prevent drift, plus a dashboard tuning agent that drives the CLI. See planned-features.md.

## Blockers / open questions
- Primary next decision: finish hardening the authoring skills (complete Phase 1 primitive layer) before pivoting to wiring the canvas to live primitive files, or parallelize.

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
