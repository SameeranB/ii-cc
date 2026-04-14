---
last_updated: 2026-04-14T15:00:00Z
last_commit: 31b4fa1
---

# Planned Features

Backlog structured by **iteration** — each iteration produces a usable dashboard update. Background infrastructure work (authoring skills, test runner) is tracked separately and does not gate dashboard iterations.

---

## Dashboard Iterations

### ✅ Iteration 1 — Primitives Library (done)
*Goal: see all your Claude Code primitives in one place.*

- [x] SvelteKit dashboard app with live SSE pipeline
- [x] Primitives view: reads from disk, grouped by type, filtered by scope
- [x] Primitive inspector panel (read-only)
- [x] Multi-page shell: Activity Bar, Sidebar, Toolbar, Status Bar
- [x] Composer (mock canvas), Workflows (mock list), Runs (mock table)

---

### Iteration 2 — Primitive Editor (next)
*Goal: edit any primitive from the dashboard. The library becomes a live control panel, not just a viewer.*

- [ ] **Editable inspector panel** — "Edit" button in the inspector opens the file content in an editable text area (or simple code editor). Save writes back to disk. Live reload via SSE confirms the change landed.
- [ ] **Frontmatter field editing** — structured edit for key frontmatter fields (name, description, model, effort) with free-text fallback for the full file. Validation: block save if YAML/Markdown parse fails.
- [ ] **New primitive scaffolding** — "＋ New" button in the Toolbar opens a type-picker modal, scaffolds the minimal file for that primitive type in the correct location (e.g. `commands/name.md`, `skills/name/SKILL.md`), and opens it immediately in the editor.
- [ ] **Delete primitive** — trash icon in inspector with confirmation. Removes the file from disk.

**Scope notes:** No syntax highlighting required. A plain `<textarea>` is fine for v1. The key value is write-back — engineers can tune a skill description, adjust hook config, or fix a command without leaving the dashboard.

---

### Iteration 3 — Live Composer
*Goal: the Composer shows your real workflows, not mock data.*

- [ ] **Workflow YAML schema** — define `.claude/workflows/<name>.yaml` format: nodes (id, type, primitive reference, label, x/y), edges (from, to, label, branch), metadata (name, version, description). Keep it minimal — enough to render the canvas.
- [ ] **Seed a real workflow file** — create one `.claude/workflows/feature-scaffold.yaml` that mirrors the current mock. This is the first real workflow artifact.
- [ ] **Composer reads from disk** — replace hardcoded `NODES`/`EDGES`/`WORKFLOWS` mock with file reads from `.claude/workflows/`. SSE watches the workflows directory for changes.
- [ ] **Sidebar workflow list is live** — the ComposerSidebar lists files on disk, not the mock array.
- [ ] **Run simulation uses the loaded workflow** — `RUN_SEQ` derived from the loaded YAML node order.

---

### Iteration 4 — Composer ↔ Library Link
*Goal: the Composer and Primitives Library are connected. Clicking a node shows the primitive; editing it reflects immediately.*

- [ ] **Node → primitive link** — clicking a Composer node opens the Primitive inspector for the referenced file (same panel as in the Library view). If the primitive doesn't exist yet, offer to scaffold it.
- [ ] **Edit from Composer** — the inspector opened from a node is editable (same editor from Iteration 2). Changes save to disk and SSE reflects them.
- [ ] **Add node from library** — drag a primitive card from the Library sidebar onto the Composer canvas to add it as a node. Creates the edge to the selected node automatically.

---

### Iteration 5 — Workflow Editor
*Goal: build and modify workflows from the dashboard. No more editing YAML by hand.*

- [ ] **Add / remove nodes** — toolbar "+ Node" button opens type-picker, places a new node on the canvas, links to a primitive.
- [ ] **Draw edges** — click node output port, drag to another node to create an edge.
- [ ] **Branch editor** — right-click an edge to set label (YES/NO/PASS/FAIL) and branch type.
- [ ] **Save workflow** — writes back to `.claude/workflows/<name>.yaml`. Versioned automatically (v1 → v2 on each save).
- [ ] **Workflow metadata panel** — name, description, version shown in sidebar; editable inline.

---

### Iteration 6 — Live Run Execution (Phase 2 entry)
*Goal: workflows execute for real. The dashboard becomes an operations console.*

- [ ] **Invoke CC programmatically** — run workflow via CC CLI SDK; each node maps to a real CC operation.
- [ ] **Live token tracking per node** — displayed during run, stored in run log.
- [ ] **Run history** — Runs view shows real data from run log files, not mock.
- [ ] **Context score** — work tokens ÷ total tokens per workflow, surfaced per run.
- [ ] **Failure capture** — structured error when a gate fails; retry or branch.

---

### Future Iterations (Phase 3+)

- **Automated triggers** — Linear webhook, git hook, CI event triggers for workflows.
- **AI optimisation suggestions** — "Procedure X adds 8k tokens every run and is unused after step 3."
- **Team sync** — shared primitive library, workflow versioning with diff views.
- **Community packages** — workflow templates for FastAPI, SvelteKit, Django, etc.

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

## Ideas / Unscheduled
- [ ] **PM agent as a tracked primitive** — the `pm` skill is itself a primitive and could appear in the Library, dogfooding the dashboard on its own construction.
- [ ] **Workflow templates** — seed new projects with hardened workflows (feature scaffold, PR review, lint-gate-commit) as a starting point.
- [ ] **Context score as first-class metric** — A/B view: before/after a workflow edit, show token delta. Makes tuning visible.
