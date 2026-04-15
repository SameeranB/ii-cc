---
last_updated: 2026-04-14T23:59:00Z
last_commit: 4d94f10
---

# dashboard/

## Purpose

SvelteKit web app that serves as the visual surface for the ii plugin. Provides a VS Code–style shell with four views: Primitives (live data from disk), Composer (directed-graph pipeline canvas — live data as of Phase 2), Workflows (mock), and Runs (mock).

Launched via the plugin dev loop at `http://localhost:<port>`.

## File structure

```
dashboard/src/
  app.html               # HTML shell
  app.css                # Global styles (dark theme, CSS vars for primitive type colors)
  hooks.server.ts        # SvelteKit server hooks
  routes/
    +layout.svelte       # App shell: ActivityBar + Sidebar + Toolbar + slot + StatusBar
                         # Owns run tick loop (uses $currentRunSeq store)
    +page.svelte         # Route for /: switches between view components based on activeView store
    +page.server.ts      # Loads initial primitives list from disk (server-side)
    api/
      events/+server.ts  # SSE endpoint — streams DashboardEvent (PrimitiveDelta | PipelineEvent) to browser
      primitives/
        +server.ts                  # GET /api/primitives — full list; POST /api/primitives — scaffold new primitive
        [...key]/+server.ts         # GET /api/primitives/<id> — single primitive
                                    # PUT /api/primitives/<id> — write updated file contents to disk
                                    # DELETE /api/primitives/<id> — delete file from disk
      pipelines/
        +server.ts                  # GET /api/pipelines — list all pipeline names from .ii/pipelines/
        [name]/+server.ts           # GET /api/pipelines/[name] — single pipeline YAML parsed + graph
  lib/
    types.ts             # Shared types: Primitive, PrimitiveDelta, PrimitiveType, ScopeKind
    mock.ts              # Remaining mock data: WORKFLOWS, RUNS (NODES/EDGES/RUN_SEQ retired in Phase 2)
    pipelines/
      types.ts           # TS types for iteration-3 pipeline schema: Step discriminated union,
                         # WhenExpr recursive type, ContextBlock, Pipeline
      toGraph.ts         # pipelineToGraph(): Pipeline → PipelineGraph (nodes + edges + runSeq)
                         # verify: entries become gate nodes chained step→gate_a→gate_b→next
                         # when: formatted as edge labels via formatWhen()
                         # runSeq follows next edges only
      toGraph.test.ts    # 22 tests (translator, formatWhen, layout, runSeq)
      layout.ts          # layoutGraph(): pure BFS-layered layout; no YAML positions, no sidecar file
                         # Constants: NW=168, NH=38, gate 28×28px
    stores/
      view.ts            # activeView (ViewId), selectedPipeline (string|null), currentRunSeq — nav state
      primitives.ts      # primitives[], lastUpdatedId — SSE-synced primitive list
      filters.ts         # FilterState (scopes, types, activeType) with toggleScope/toggleType helpers
      modal.ts           # modalOpen: boolean — controls NewPrimitiveModal visibility
    server/
      config.ts          # Server configuration (paths, etc.)
      events.ts          # SSE broadcaster — pushes DashboardEvent (PrimitiveDelta | PipelineEvent)
      primitives.ts      # Reads primitive files from disk, builds Primitive objects
      pipelines.ts       # loadPipelines(), loadPipeline(), applyPipelineChange(), PipelineParseError, PIPELINES_DIR
      pipelines.test.ts  # 8 tests (loader)
      scopes.ts          # Resolves CC scope paths (project / user / plugin-dev / plugin-installed)
      watcher.ts         # Chokidar watcher — watches CC primitives dirs + .ii/pipelines/
                         # Calls applyPipelineChange on pipeline file events
    components/
      ActivityBar.svelte       # Left rail — four icon buttons that set activeView
      Sidebar.svelte           # Delegates to per-view sidebar components
      PrimsSidebar.svelte      # Scope filter + type jump-links for Primitives view
      ComposerSidebar.svelte   # Live pipeline list: fetches /api/pipelines, SSE subscription, empty state
      WfSidebar.svelte         # Workflow detail sidebar for Workflows view
      RunsSidebar.svelte       # Run filter/detail sidebar for Runs view
      Toolbar.svelte           # Breadcrumb + Run button (uses $currentRunSeq), "＋ New" button
      StatusBar.svelte         # Run progress bar (uses $currentRunSeq)
      Card.svelte              # Primitive card shown in Primitives grid
      Inspector.svelte         # Right-side panel: markdown viewer (marked), Python syntax highlight (shiki),
                               # edit mode (<textarea>), Cmd+S save, saved toast, delete with confirmation
      NewPrimitiveModal.svelte # Type picker (all seven primitive types) + path preview; POSTs to /api/primitives
      TypeGroup.svelte         # Section header for a primitive type group
      ScopeFilter.svelte       # Scope toggle buttons in PrimsSidebar
      views/
        ComposerView.svelte    # Live SVG graph: fetches /api/pipelines/[name], renders step nodes +
                               # gate diamonds, when: edge labels with <title> tooltip, gate inspector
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
8. Inspector read mode: markdown files rendered via `marked`; `.py` files highlighted via `shiki`; others shown as plain text.
9. Inspector edit mode: "Edit" button or Cmd+S enters a `<textarea>`. Save sends PUT to `/api/primitives/[...key]`; SSE confirms the roundtrip with a saved toast.
10. Delete: trash icon in Inspector shows a confirmation dialog, then sends DELETE to `/api/primitives/[...key]` and closes the panel.

### Composer (`activeView === 'composer'`)
**Data: live (as of Phase 2).** ComposerSidebar fetches `/api/pipelines` and subscribes to SSE for live updates. Selecting a pipeline fetches `/api/pipelines/[name]` which returns `{ nodes, edges, runSeq }`.

Graph translation happens server-side in `lib/server/pipelines.ts` → `lib/pipelines/toGraph.ts` → `lib/pipelines/layout.ts`. Key rendering decisions:
- Step nodes: rectangular, 168×38px. Gate nodes (from `verify:` entries): diamond shape (rotate 45deg), 28×28px.
- `when:` expressions formatted via `formatWhen()` as edge labels on edges arriving at the target step. Tooltip via `<title>` element.
- `on_fail` edges rendered as plain labeled edges (no gate chain in Phase 2).
- Run simulation uses `$currentRunSeq` store, derived from the loaded pipeline's `next`-edge traversal order.

**Not yet verified in a browser** — headless environment; graph logic confirmed via API only (feature-scaffold returns 14 nodes, 13 edges, 14-node runSeq).

### Workflows (`activeView === 'workflows'`)
**Data: mock** (`lib/mock.ts` → `WORKFLOWS`). `selectedPipeline` store tracks which row is active. No server interaction.

### Runs (`activeView === 'runs'`)
**Data: mock** (`lib/mock.ts` → `RUNS`). No server interaction.

## Key stores

| Store | File | Purpose |
|---|---|---|
| `activeView` | `stores/view.ts` | Current view: `'composer' \| 'primitives' \| 'workflows' \| 'runs'` |
| `selectedPipeline` | `stores/view.ts` | Selected pipeline name in Composer view (`string \| null`); renamed from `selectedWorkflow` in Phase 2 |
| `currentRunSeq` | `stores/view.ts` | Ordered step IDs for run simulation, derived from loaded pipeline's `next` edges |
| `primitives` | `stores/primitives.ts` | SSE-synced list of all primitives |
| `lastUpdatedId` | `stores/primitives.ts` | ID of most recently changed primitive (cleared after 1.5 s) |
| `filters` | `stores/filters.ts` | `{ scopes: Set, types: Set, activeType }` — drives Primitives view filtering |
| `modalOpen` | `stores/modal.ts` | Controls whether `NewPrimitiveModal` is visible; set by Toolbar "＋ New" button |

## API endpoints

| Method | Path | Handler | Purpose |
|---|---|---|---|
| GET | `/api/events` | `api/events/+server.ts` | SSE stream of `DashboardEvent` (PrimitiveDelta \| PipelineEvent) |
| GET | `/api/primitives` | `api/primitives/+server.ts` | Full primitive list |
| POST | `/api/primitives` | `api/primitives/+server.ts` | Scaffold a new primitive file from type + name |
| GET | `/api/primitives/[...key]` | `api/primitives/[...key]/+server.ts` | Single primitive by ID |
| PUT | `/api/primitives/[...key]` | `api/primitives/[...key]/+server.ts` | Write updated file contents to disk |
| DELETE | `/api/primitives/[...key]` | `api/primitives/[...key]/+server.ts` | Delete primitive file from disk |
| GET | `/api/pipelines` | `api/pipelines/+server.ts` | List all pipeline names from `.ii/pipelines/` |
| GET | `/api/pipelines/[name]` | `api/pipelines/[name]/+server.ts` | Single pipeline: parsed YAML + graph (nodes, edges, runSeq) |

## SSE live-reload

### Primitives view
1. `server/watcher.ts` uses Chokidar to watch CC-native primitive directories across all scopes.
2. On file change, calls `server/events.ts` broadcaster with a `PrimitiveDelta`.
3. `api/events/+server.ts` holds open an SSE response and forwards the event.
4. `stores/primitives.ts:connectSSE()` opens an `EventSource('/api/events')` in the browser.
5. On error, `connectSSE` retries after 3 s automatically.

### Composer view (Phase 2)
1. `server/watcher.ts` additionally watches `.ii/pipelines/` (the `PIPELINES_DIR`).
2. On pipeline file change, calls `applyPipelineChange()` (reloads the pipeline into the in-memory cache), then broadcasts a `PipelineEvent` via `server/events.ts`.
3. The same SSE endpoint (`/api/events`) carries both `PrimitiveDelta` and `PipelineEvent` events (discriminated by `type` field).
4. `ComposerSidebar.svelte` subscribes to the SSE stream and refreshes the pipeline list on `PipelineEvent`.
5. `ComposerView.svelte` re-fetches `/api/pipelines/[name]` after a `PipelineEvent` matching the selected pipeline.

## Gotchas

- **Run simulation uses `$currentRunSeq` store, not Svelte context.** Phase 2 replaced the old `running`/`step` context pattern with a `currentRunSeq` writable store in `stores/view.ts`. `+layout.svelte` drives the tick loop against this store. Components read it via `$currentRunSeq`.
- **`git_commit` step has no incoming visual edge in feature-scaffold.** This is correct runtime behavior (reached only when `error_fixer` is skipped via its `when:` condition), but the graph has no visual edge showing this path. Noted as a design limitation of the current Phase 2 layout.
- **UI not verified in a browser.** Phase 2 was developed in a headless environment. Graph logic is confirmed via API responses (`/api/pipelines/feature-scaffold` → 14 nodes, 13 edges, 14-node runSeq). Browser rendering of gate diamonds and edge labels is unverified.
- **`WORKFLOWS` and `RUNS` in mock.ts are still mock.** The Workflows and Runs views remain on mock data. `NODES`, `EDGES`, `RUN_SEQ`, `NodeDef`, `EdgeDef`, `NW`, `NH`, `CW`, `CH`, `PT` were all removed in Phase 2.
- **Filters store has both `types` (Set) and `activeType` (single).** `activeType` is the type-jump filter in PrimsSidebar (click a type label to show only that type). The `types` Set is a multi-select toggle that was scaffolded but may not be fully wired in the current UI — check `ScopeFilter.svelte` and `PrimsSidebar.svelte` before adding new filter UI.
- **At least one scope must remain active.** `toggleScope` and `toggleType` both enforce a minimum of one active item. This prevents the UI from showing an empty grid with no obvious escape hatch.
- **Inspector edit mode is file-level, not field-level.** The editor exposes the raw file content as a single `<textarea>`. Structured frontmatter editing (individual field controls) was deferred to a later iteration. Validation (block save on parse failure) is also not implemented yet.
- **NewPrimitiveModal path preview is computed client-side.** The preview derives the expected file path from primitive type + name without a server call. The actual path written by POST may differ if server-side logic resolves scope differently — verify by checking the SSE event that follows the POST.
- **`modal.ts` is a single boolean store.** If a second modal is ever added, this store will need to become a discriminated-union store (`{ open: false } | { open: true, type: 'newPrimitive' | ... }`) rather than a boolean flag.
