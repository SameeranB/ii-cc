---
last_updated: 2026-04-17T12:00:00Z
last_commit: fb7bc8a
---

# Tech Debt

## Plugin-era artifacts need Electron migration assessment

**What it is.** The strategic pivot to a standalone Electron app (2026-04-17) means several plugin-era systems will need migration or replacement:
- **Hook-driven pipeline runner** (`pipeline-advance.py`, `pipeline-advancer.sh`, bridge files, `pipeline-step-guard.sh`, `pipeline-observer.sh`, `pipeline-session-cleanup.sh`) — replaced by Electron-side orchestrator + PTY-per-step. State management and `when:`/branching logic from `pipeline-advance.py` should be salvaged and ported to TypeScript.
- **CC plugin metadata** (`.claude-plugin/plugin.json`) — no longer needed as a plugin. May keep for backward compatibility during transition.
- **Skills, commands, hooks that depend on `$CLAUDE_PLUGIN_ROOT`** — need path resolution rethought for standalone app context.
- **`hooks/hooks.json` registrations** — pipeline hooks are replaced by app-level orchestration. Non-pipeline hooks (prompt-enricher, statusline) may still be useful but need a different registration mechanism.

**Why it exists.** ii was built as a CC plugin; the pivot happened after all this infrastructure was proven end-to-end.

**What the right fix looks like.** Phase-by-phase migration as the Electron app absorbs each responsibility. Don't delete anything until the Electron equivalent is working. The pipeline-advance.py logic (when evaluation, retry counting, state machine) is the most valuable salvage target.

**Rough cost.** Spread across Electron Phases 1–2. Not a single task.

---

## `skills/authoring-pipelines/SKILL.md` references the old pipeline schema

**What it is.** The authoring-pipelines skill was written against the pre-redesign pipeline schema (six step types including `display`, `outputs: [name, ...]` on subagent/skill steps, free-form `condition:` strings, `context.mcp`). The iteration-3 redesign (2026-04-14) dropped all of those in favor of five step types, `verify:` procedure lists, structured `when:` expressions, and a `context:` block limited to `allowed-tools` / `paths`. The skill body is now misleading: it will guide users to author pipelines the validator will reject.

**Why it exists.** The skill shipped at commit 79688e2 alongside the old schema. The schema was redesigned in a brainstorming session later the same day, but rewriting the skill in the same pass would have race-conditioned with the validator rewrite. Leaving it as debt lets the validator/schema/fixtures rework land independently.

**What the right fix looks like.** A rewrite pass on the six sections (`When to use`, `1. Create`, `2. Test locally`, `3. Verify`, `4. Guide the user to test`, `5. Tune on feedback`):
- Drop any mention of `display` step type.
- Drop `outputs: [...]` guidance; replace with `verify:` procedure-list guidance (including the argv envelope contract and 0/2/1 exit codes).
- Replace `condition:` string examples with structured `when:` trees.
- Remove `context.mcp` from the narrowing guidance.
- Update any example YAML to match the new shape (the spec's `feature-scaffold` example is a good template).

**Rough cost.** 1–2 hours. Mechanical rewrite against the rewritten spec; no new design decisions.

**Status note (2026-04-14).** Iteration-3 Phase 2 (Composer UI wire-up) explicitly fences this rewrite out of scope to avoid collision with the wire-up diff. This debt carries forward past Phase 2 and should be picked up as a standalone commit, ideally before Phase 3 runner work starts (otherwise users will author invalid pipelines against the stale skill, then try to run them).

---

## `commands/pipelines/new.md` scaffold emits old-schema YAML

**What it is.** The `/pipelines:new <pipeline-name>` slash command's prose body instructs the runtime to write a minimal pipeline scaffold that matches the pre-redesign schema. A freshly scaffolded file will fail the reworked validator (likely on `condition:` / `outputs:` / step-type fields, depending on exactly what the scaffold emits).

**Why it exists.** Same reason as the authoring-pipelines skill debt — shipped at 79688e2 against the old schema, the redesign came afterwards.

**What the right fix looks like.** Update the scaffold emission section of the command body so the minimal file it writes is a valid new-schema pipeline. Concretely: one-step minimal scaffold with a `procedure` or `input` step, a `name:` / `version:` / `steps:` skeleton, no `condition:` / `outputs:` / `display` / `context.mcp`. Verify by running the reworked `validate-pipeline.py` against the scaffold output.

**Rough cost.** 30 minutes. Single-file edit plus a validator round-trip.

**Status note (2026-04-14).** Iteration-3 Phase 2 (Composer UI wire-up) explicitly fences this rewrite out of scope. Same urgency signal as the authoring-pipelines skill debt: pick it up before Phase 3 so `/pipelines:new` doesn't scaffold files that the runner will reject.

---

## Composer `on_fail` edges don't render verify gate chains

**What it is.** The iteration-3 Phase 2 Composer wire-up renders `verify:` procedure lists as gate nodes inserted on the `next` edge between a step and its successor. `on_fail` edges are rendered as plain labeled edges only — they do not get their own gate chain, even though a verify procedure conceptually runs regardless of which branch is taken out of a step. Users reading the Composer canvas will see an asymmetric view where the happy path is fully gated and the failure path looks ungated.

**Why it exists.** Phase 2 is scoped as a read-path visualization pass. Deciding how `verify:` interacts with `on_fail` semantically (does verify even run on failure? does its result override `on_fail`?) touches runner semantics, not just rendering. Deferred to keep Phase 2 bounded.

**What the right fix looks like.** First, settle the semantics in the runner design spec: does `verify:` run on `on_fail` paths, and if so, what does a verify failure on an already-failing step mean? Then update `toGraph.ts` to emit gate chains on `on_fail` edges consistent with that answer. Likely lands alongside or after Phase 3 (runner) when the semantics get exercised in real runs.

**Rough cost.** Design call: 30 min. Implementation: 1 hour once settled.

---

## Dashboard pipeline loader has no TS-side structural validation

**What it is.** `dashboard/src/lib/server/pipelines.ts` (landing in Phase 2) parses `.ii/pipelines/*.pipeline.yaml` with a YAML parser and trusts the iteration-3 schema's authoritative validator (`validate-pipeline.py`) to have been run externally. If a malformed file reaches the loader — e.g., a user edits YAML directly and saves without running the validator — the Composer either crashes on a missing field, renders a broken graph, or surfaces a raw parse error with no structured feedback.

**Why it exists.** Re-implementing structural validation in TypeScript would duplicate the Python validator and drift from it. Phase 2 deliberately punts: the loader assumes well-formed input.

**What the right fix looks like.** One of: (a) a thin TS guard that catches obvious shape errors and surfaces them in the Composer UI as a per-file error card instead of rendering nothing; (b) shelling out to `validate-pipeline.py` from the loader on each load and surfacing its exit code 2 stderr in the UI; (c) a file-save hook that blocks writes of invalid YAML at the source. Option (b) keeps the validator as the single source of truth and is probably the right call — cost is one extra subprocess per load, which is fine for the read path.

**Rough cost.** 1–2 hours for option (b) including error-state UI.

---

## `workflow` → `pipeline` code symbol rename incomplete

**What it is.** The dashboard codebase still carries `workflow`-era naming in several places that should have been renamed when "pipelines" became the canonical term: `activeView === 'workflows'` in `lib/stores/view.ts`, the `WORKFLOWS` array in `lib/mock.ts`, `WfSidebar.svelte`, `WorkflowsView.svelte`, and the `selectedWorkflow` store. User-facing strings already say "Pipelines" but the code symbols lag. Iteration-3 Phase 2 partially updates this (the `selectedWorkflow` store gets renamed when ComposerSidebar is rewired) but the full sweep — file renames, component renames, `activeView` enum value — is explicitly not in scope.

**Why it exists.** The dashboard shell landed under the `workflow` naming before the pipeline terminology was settled. Renaming during active iteration work would churn the diffs unnecessarily; deferred until a quiet moment.

**What the right fix looks like.** A dedicated rename-only commit: `WfSidebar → PipelinesSidebar`, `WorkflowsView → PipelinesView`, `activeView === 'workflows' → 'pipelines'`, `WORKFLOWS → PIPELINES` (or delete, since Phase 2 retires the Composer mock anyway), and any lingering `workflow` identifiers. Mechanical sed-style edit; no behavior change. Do it after Phase 2 lands so the rename doesn't collide with the wire-up diff.

**Rough cost.** 30 minutes. Pure rename, verify `bun run check` stays clean.

---

## Test fixture primitives live alongside real primitives

**What it is.** Five primitives added as framework validation fixtures are not user-facing and should not appear in the plugin's primitive library:

- `agents/test-implementer.md` — pipeline narrowing test agent
- `agents/test-parser.md` — pipeline narrowing test agent
- `skills/test-flexible/SKILL.md` — no `allowed-tools` restriction test
- `skills/test-parser/SKILL.md` — pipeline narrowing test skill
- `skills/test-model-switch/SKILL.md` — model-switching frontmatter test (explicitly throwaway)

They surface in the dashboard Primitives view and in the `ii:*` skill picker alongside real primitives, which is misleading.

**Why it exists.** Quickest way to validate framework behavior was to drop real primitive files; no separate test harness exists for this layer yet.

**What the right fix looks like.** Either delete them once the behaviors they exercise are covered by the automated test runner (once built), or move them to a `tests/fixtures/primitives/` directory and exclude that path from the dashboard scanner and the plugin's primitive scan.

**Rough cost.** 15 minutes once the automated test runner exists. Until then, low priority — they don't break anything, just add noise.
