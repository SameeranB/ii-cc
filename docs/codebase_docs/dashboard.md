---
last_updated: 2026-04-14T09:00:00Z
last_commit: 31b4fa1
---

# dashboard/

## Purpose

SvelteKit web app that serves as the visual surface for the ii plugin. Provides a VS Code–style shell with four views: Primitives (live data from disk), Composer (directed-graph workflow canvas), Workflows, and Runs. The Primitives view is the only one backed by live data; Composer, Workflows, and Runs are currently mock/prototype.

Launched via the plugin dev loop at `http://localhost:<port>`.

## File structure

```
dashboard/src/
  app.html               # HTML shell
  app.css                # Global styles (dark theme, CSS vars for primitive type colors)
  hooks.server.ts        # SvelteKit server hooks
  routes/
    +layout.svelte       # App shell: ActivityBar + Sidebar + Toolbar + slot + StatusBar
                         # Also owns run simulation state (running, step) shared via Svelte context
    +page.svelte         # Route for /: switches between view components based on activeView store
    +page.server.ts      # Loads initial primitives list from disk (server-side)
    api/
      events/+server.ts  # SSE endpoint — streams PrimitiveDelta events to the browser
      primitives/
        +server.ts                  # GET /api/primitives — full list
        [...key]/+server.ts         # GET /api/primitives/<id> — single primitive
  lib/
    types.ts             # Shared types: Primitive, PrimitiveDelta, PrimitiveType, ScopeKind
    mock.ts              # All mock data: WORKFLOWS, RUNS, NODES, EDGES, RUN_SEQ, PT (node type palette)
    stores/
      view.ts            # activeView (ViewId), selectedWorkflow — global navigation state
      primitives.ts      # primitives[], lastUpdatedId — SSE-synced primitive list
      filters.ts         # FilterState (scopes, types, activeType) with toggleScope/toggleType helpers
    server/
      config.ts          # Server configuration (paths, etc.)
      events.ts          # SSE broadcaster — pushes PrimitiveDelta to connected clients
      primitives.ts      # Reads primitive files from disk, builds Primitive objects
      scopes.ts          # Resolves CC scope paths (project / user / plugin-dev / plugin-installed)
      watcher.ts         # Chokidar file watcher — detects adds/changes/removes, fires events.ts
    components/
      ActivityBar.svelte       # Left rail — four icon buttons that set activeView
      Sidebar.svelte           # Delegates to per-view sidebar components
      PrimsSidebar.svelte      # Scope filter + type jump-links for Primitives view
      ComposerSidebar.svelte   # Workflow list (mock) for Composer view
      WfSidebar.svelte         # Workflow detail sidebar for Workflows view
      RunsSidebar.svelte       # Run filter/detail sidebar for Runs view
      Toolbar.svelte           # Breadcrumb + Run button (Composer: active; others: hidden/passive)
      StatusBar.svelte         # Run progress bar shown during simulation
      Card.svelte              # Primitive card shown in Primitives grid
      Inspector.svelte         # Right-side panel: full primitive file contents on card click
      TypeGroup.svelte         # Section header for a primitive type group
      ScopeFilter.svelte       # Scope toggle buttons in PrimsSidebar
      views/
        ComposerView.svelte    # SVG directed-graph canvas + node animation
        WorkflowsView.svelte   # Mock workflow table
        RunsView.svelte        # Mock run log table
```

## The four views

### Primitives (`activeView === 'primitives'`)
**Data: live.** Initial load via `+page.server.ts` (server-side read). Live updates via SSE from `/api/events`.

Flow:
1. `+page.server.ts` calls `server/primitives.ts` to scan disk and returns `data.primitives` array.
2. `+page.svelte` calls `initPrimitives(data.primitives)` on mount, then `connectSSE()`.
3. SSE events arrive as `PrimitiveDelta` (type: `add | change | remove`), applied in the `primitives` store.
4. `lastUpdatedId` is set for 1.5 s after a change — Card uses it to flash a highlight.
5. `visiblePrimitives` derived store applies scope and type filters from `filters` store.
6. `grouped` derived store buckets by `PrimitiveType` for sectioned rendering.
7. Clicking a Card sets `selectedPrimitive`, which opens `Inspector` as a right-side panel.

### Composer (`activeView === 'composer'`)
**Data: mock** (`lib/mock.ts` → `NODES`, `EDGES`, `RUN_SEQ`).

The SVG canvas renders the "Feature Scaffold" workflow. Run simulation state (`running: boolean`, `step: number`) is owned by `+layout.svelte` and distributed via two Svelte context keys:
- `'run'` — a `Writable<{ running, step }>` that ComposerView subscribes to for node highlighting
- `'startRun'` — a plain function called by Toolbar's Run button

Simulation: `startRun()` sets `step = 0`, then `tick()` advances `step` every 950 ms through `RUN_SEQ`. When `step >= RUN_SEQ.length`, resets after 800 ms delay.

### Workflows (`activeView === 'workflows'`)
**Data: mock** (`lib/mock.ts` → `WORKFLOWS`). `selectedWorkflow` store (default `'wf1'`) tracks which row is active. No server interaction.

### Runs (`activeView === 'runs'`)
**Data: mock** (`lib/mock.ts` → `RUNS`). No server interaction.

## Key stores

| Store | File | Purpose |
|---|---|---|
| `activeView` | `stores/view.ts` | Current view: `'composer' \| 'primitives' \| 'workflows' \| 'runs'` |
| `selectedWorkflow` | `stores/view.ts` | Selected workflow ID in Workflows/Composer views |
| `primitives` | `stores/primitives.ts` | SSE-synced list of all primitives |
| `lastUpdatedId` | `stores/primitives.ts` | ID of most recently changed primitive (cleared after 1.5 s) |
| `filters` | `stores/filters.ts` | `{ scopes: Set, types: Set, activeType }` — drives Primitives view filtering |

## SSE live-reload (Primitives view)

1. `server/watcher.ts` uses Chokidar to watch CC-native primitive directories across all scopes.
2. On file change, calls `server/events.ts` broadcaster with a `PrimitiveDelta`.
3. `api/events/+server.ts` holds open an SSE response and forwards deltas.
4. `stores/primitives.ts:connectSSE()` opens an `EventSource('/api/events')` in the browser.
5. On error, `connectSSE` retries after 3 s automatically.

## Gotchas

- **Run simulation state in layout.** `running` and `step` are plain `let` variables in `+layout.svelte`, not a store. They are reactive via `$:` assignments into a `writable` context value (`runCtx`). If you need to read them from a new component, use `getContext('run')` — do not try to import them directly.
- **Mock data still contains retired primitive types.** `lib/mock.ts` references `mode` and `cli` node types in `NODES` and `PT`. These were retired from the primitive taxonomy (2026-04-14: seven primitives, not nine). The mock data predates that decision and will need cleanup when Composer is wired to live workflow files.
- **Filters store has both `types` (Set) and `activeType` (single).** `activeType` is the type-jump filter in PrimsSidebar (click a type label to show only that type). The `types` Set is a multi-select toggle that was scaffolded but may not be fully wired in the current UI — check `ScopeFilter.svelte` and `PrimsSidebar.svelte` before adding new filter UI.
- **At least one scope must remain active.** `toggleScope` and `toggleType` both enforce a minimum of one active item. This prevents the UI from showing an empty grid with no obvious escape hatch.
