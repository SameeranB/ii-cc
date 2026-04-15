---
last_updated: 2026-04-14T18:00:00Z
last_commit: 79688e2
---

# Codebase Documentation Index

Each file here mirrors a meaningful module or directory in the codebase. The tree is reality; this file is the reading lens.

## Dashboard (Phase 1 — Library & Composer UI)

- [`dashboard.md`](./dashboard.md) — SvelteKit app. Four-view shell: Primitives (live), Composer (mock SVG graph), Workflows (mock), Runs (mock). Covers file structure, store wiring, SSE live-reload, and gotchas.

## Skills and primitives (Phase 1 — Primitive authoring layer)

_Codebase docs not yet written for `skills/`, `commands/`, `agents/`. These are plain markdown files, not compiled code — see `docs/current-state.md` for status._

## Pipeline runtime (Iteration 3 — specified, not yet implemented)

- [`hooks-architecture.md`](./hooks-architecture.md) — The 8 runtime concerns implemented via Claude Code hooks, not by the pipeline runner. Covers observability, step config injection, path/tool enforcement, verification gates, context score tracking, session lifecycle bookkeeping, retry logic, and DAG state machine enforcement. The runner stays deliberately dumb; hooks are the enforcement and intelligence layer.
