---
last_updated: 2026-04-16T14:00:00Z
last_commit: a59cddc
---

# Codebase Documentation Index

Each file here mirrors a meaningful module or directory in the codebase. The tree is reality; this file is the reading lens.

## Dashboard (Phase 1 — Library & Composer UI)

- [`dashboard.md`](./dashboard.md) — SvelteKit app. Four-view shell: Primitives (live), Composer (mock SVG graph), Workflows (mock), Runs (mock). Covers file structure, store wiring, SSE live-reload, and gotchas.

## Skills and primitives (Phase 1 — Primitive authoring layer)

_Codebase docs not yet written for `skills/`, `commands/`, `agents/`. These are plain markdown files, not compiled code — see `docs/current-state.md` for status._

## Pipeline runtime (Iteration 3 — landed 2026-04-15)

- [`hooks-architecture.md`](./hooks-architecture.md) — The 8 runtime concerns implemented via Claude Code hooks, not by the pipeline runner. Covers observability, step config injection, path/tool enforcement, verification gates, context score tracking, session lifecycle bookkeeping, retry logic, and DAG state machine enforcement. The runner stays deliberately dumb; hooks are the enforcement and intelligence layer.
- [`pipelines.md`](./pipelines.md) — Pipeline schema, runner, validator, and related server-side modules.

## Statusline (composable primitive — landed 2026-04-16)

- [`claude-code-statusline.md`](./claude-code-statusline.md) — Composable statusline architecture (`lib/statusline/`). Covers orchestrator, built-in segments, user-segment drop zone, disabled-segments skip list, the `$II_STATUSLINE_INPUT` env-var contract, installation, and authoring patterns. The `authoring-statusline` skill (`skills/authoring-statusline/SKILL.md`) teaches the model to create, disable, re-enable, and remove segments.
