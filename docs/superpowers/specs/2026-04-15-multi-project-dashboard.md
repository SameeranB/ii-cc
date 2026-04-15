---
created: 2026-04-15
status: ready-for-implementation
---

# Multi-Project Dashboard — Design Spec

## Goal

Allow multiple CC projects to connect to a single running dashboard instance simultaneously. Each project registers itself on connection. The dashboard shows a project selector in the ActivityBar; all project-scoped views are filtered to the active project. User and plugin scope primitives remain global (visible regardless of selected project).

---

## Architecture Overview

### Registration model

Projects connect via an in-memory registration endpoint. State is ephemeral — if the server restarts, the first `II_PROJECT_ROOT` env var seeds the initial project, and subsequent `/ii:dashboard` invocations re-register via HTTP POST.

**No file-based persistence.** The server only knows about currently-registered projects. Since the dashboard reads from the filesystem on-demand, registered projects don't become stale as long as their root paths exist.

### Project identity

- **Root:** absolute filesystem path (the project's working directory)
- **Name:** `basename(root)` — e.g. `/Users/sam/my-app` → `my-app`
- **Initials:** computed client-side from the name:
  - Single word → first letter uppercased: `myapp` → `M`
  - Multi-word (split on `-`, `_`, space) → first letter of each word, max 2: `my-app` → `MA`

---

## Server-Side Changes

### 1. In-memory project registry

New module: `dashboard/src/lib/server/projects.ts`

```typescript
export interface ProjectRecord {
  root: string;       // absolute fs path
  name: string;       // basename(root)
  registeredAt: Date;
}

// In-memory store — keyed by root path
const registry = new Map<string, ProjectRecord>();

export function registerProject(root: string): ProjectRecord { ... }
export function getProjects(): ProjectRecord[] { ... }
export function getProject(root: string): ProjectRecord | undefined { ... }
```

On server startup: if `II_PROJECT_ROOT` env var is set, auto-register it as the first project. This preserves backwards compatibility with the existing single-project launch pattern.

### 2. New API endpoints

**`POST /api/projects`**  
Body: `{ root: string }`  
Response: `{ root, name, registeredAt }`  
Registers a project. Idempotent — re-registering an existing root updates `registeredAt` and returns the record.  
Error: 400 if `root` is not an absolute path or the directory doesn't exist.

**`GET /api/projects`**  
Response: `ProjectRecord[]`  
Returns all currently registered projects.

### 3. Project-scoped endpoints — add `?root=` param

All endpoints that currently read from `PROJECT_ROOT` must accept an optional `?root=<absolute-path>` query parameter. If omitted, they fall back to the first registered project (preserves single-project behaviour).

Affected endpoints:
- `GET /api/primitives` — uses `getAllScopeRoots()` which calls `PROJECT_ROOT`
- `GET /api/pipelines` — reads `<root>/.ii/pipelines/`
- `GET /api/pipelines/[name]` — reads a specific pipeline file

**`server/config.ts` change:** `PROJECT_ROOT` becomes the startup default only. Request handlers should read the `?root=` param and resolve the project from the registry rather than using the module-level constant.

### 4. Pipeline scoping — two sources

`GET /api/pipelines?root=<path>` returns pipelines from two sources, merged and tagged with their scope:

1. **Project pipelines:** `<root>/.ii/pipelines/*.pipeline.yaml`
2. **Plugin pipelines:** `<PLUGIN_ROOT>/.ii/pipelines/*.pipeline.yaml` (and dev/installed plugins — mirrors the `getAllScopeRoots()` approach for plugins)

Each pipeline object in the response includes a `scope: 'project' | 'plugin'` field and the originating plugin name for plugin-scoped pipelines. The ComposerSidebar groups them by scope.

### 5. SSE watcher — multi-project

`server/watcher.ts` currently watches a single `PROJECT_ROOT`. Changes needed:

- Watcher must accept new roots dynamically (when `POST /api/projects` registers a new project, start watching that root's `.claude/` and `.ii/pipelines/` directories).
- All `PrimitiveDelta` and `PipelineEvent` events gain a `projectRoot: string` field so the browser can filter by active project.
- The watcher is responsible for starting watches on plugin roots too (unchanged — already global).

---

## Client-Side Changes

### 1. ActivityBar — project selector tile

Below the CC logo, add a project selector tile. This tile is always visible.

**Appearance:**
- Same square shape as the CC logo tile (28×28px, rounded corners)
- Shows the initials of the active project in the same monospace style
- Color: distinct from CC logo — use a neutral/green accent (e.g. `rgba(46, 160, 67, 0.15)` bg, `#3fb950` text) to differentiate from the CC blue
- On hover: shows a tooltip with the full project name
- When clicked: toggles the `ProjectsPanel`

**Positioning:** immediately below the CC logo, above the view navigation icons. Separated from the nav icons by a small gap.

### 2. New store: `projects.ts`

```typescript
// stores/projects.ts
export interface ProjectRecord { root: string; name: string; registeredAt: string }
export const projects = writable<ProjectRecord[]>([]);
export const activeProject = writable<ProjectRecord | null>(null);
```

On app mount: `GET /api/projects` populates `projects`. Set `activeProject` to the first project (the one from `II_PROJECT_ROOT` startup).

### 3. New component: `ProjectsPanel.svelte`

A slide-in panel (similar to Inspector) anchored to the left side of the ActivityBar. Triggered by clicking the project selector tile.

**Content:**
- Header: "Connected Projects"
- One row per registered project:
  - Large initials badge (same color scheme as the ActivityBar tile)
  - Full project name (basename)
  - Full root path in smaller muted text
  - Active indicator (highlighted row / checkmark) for the currently selected project
  - Clicking a row sets it as `activeProject` and closes the panel
- Footer: "Projects connect automatically when you run /ii:dashboard in a project"

The panel is not a view change — it overlays on top of the current view (like a drawer). The `activeView` store does not change when the panel is open.

### 4. Scoping all project-aware API calls

Everywhere the browser calls a project-scoped endpoint, append `?root=<$activeProject.root>`. Relevant locations:

- `+page.server.ts` initial load of primitives — becomes a client-side load post-project-select
- `stores/primitives.ts` connectSSE + event handling — filter events by `projectRoot`
- `ComposerSidebar.svelte` — `fetch('/api/pipelines?root=...')`
- `ComposerView.svelte` — `fetch('/api/pipelines/${name}?root=...')`

### 5. Initials computation (utility)

```typescript
// lib/utils/initials.ts
export function projectInitials(name: string): string {
  const words = name.split(/[-_ ]+/).filter(Boolean);
  if (words.length === 1) return words[0][0].toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
```

---

## `/ii:dashboard` Command Changes

Step 3 (check if running) remains.

**If server is running** (new step): register the current project:
```bash
curl -sf -X POST http://localhost:5173/api/projects \
  -H 'Content-Type: application/json' \
  -d "{\"root\": \"$PWD\"}" >/dev/null
echo "Project registered: $PWD"
```

**If server is not running**: start it with `II_PROJECT_ROOT=$PWD` as before. The server auto-registers on startup from this env var.

Remove the "Scope fence" note about "switching projects requires restarting" — that limitation is gone.

---

## Backwards Compatibility

- Single-project usage is unchanged. One project auto-registers from `II_PROJECT_ROOT` on startup.
- All existing API endpoints continue to work without `?root=` (fall back to first registered project).
- No changes to the Primitives view's scope filter (project/user/plugin toggle) — that filter controls which *scope* (not which *project*) to show. Project scope always means the `activeProject`.

---

## What's NOT in scope

- **Project deregistration** — no UI to remove a project. Projects persist for the lifetime of the server.
- **Cross-project primitive display** — all views show one project at a time. No "all projects" mode.
- **Project-specific settings** — no per-project configuration beyond what's already in the project's `.claude/settings.json`.
- **Persistence across server restarts** — ephemeral. Projects reconnect on next `/ii:dashboard`.
