---
last_updated: 2026-04-14T20:30:00Z
last_commit: 79688e2
---

# ii Pipeline Schema

**Status:** Draft (iteration 3 redesign)
**Date:** 2026-04-14
**Plugin:** `ii` at `/Users/caronex/.claude/dev-plugins/ii/`
**Iteration:** 3 — Live Composer (schema half; runner is a separate spec)

## Goal

Define a YAML schema for ii **pipelines** — directed, conditional sequences of Claude Code primitives that the dashboard Composer renders and the (still-to-be-designed) pipeline runner executes. The schema is the single source of truth for what a pipeline is: what it contains, how nodes reference existing primitives, how control flow branches and loops, and how per-step completion is verified.

This spec covers the **schema and storage convention only**. The pipeline runner — the execution engine that walks these files and drives Claude Code — is a separate iteration-3 spec.

## Design Principles

1. **Pi as the base, ii as the domain.** The pi-mono editor's pipeline format is the starting point. Every deviation from pi is deliberate and motivated by Claude Code's primitive model.
2. **Primitives over inline prompts (for definitions).** A pipeline step references an existing primitive by name. It does not embed script bodies, agent personas, or skill prompts. The vision's "no inline prompts" rule applies to primitive **definitions**, not to the per-step task input a pipeline supplies to an agent or skill. Per-step `prompt:` is explicitly allowed and is how a pipeline shapes the dynamic task.
3. **Claude Code conventions, not invented ones.** Variable interpolation matches the `${VAR}` syntax already used in skills, commands, and hooks.
4. **Primitives own their baseline enforcement; pipelines may narrow it.** The tools, model, effort, skill dependencies, and memory configuration for a subagent / skill / command live in that primitive's own frontmatter. A pipeline step may carry a `context:` block that **narrows** the ceiling for one invocation — never loosen it.
5. **Per-step verification is delegated to procedures, not declared as output names.** Step completion is gated by zero or more verify-procedure primitives that inspect disk state or parse files and signal success or failure via exit codes. The schema does not promise outputs it cannot guarantee.
6. **Flat array, structured branching.** Control flow is a flat step list with optional `next` / `on_fail` jump targets and a structured `when:` expression tree for conditional execution.

## Scope

### In scope
- Top-level pipeline file structure
- The five step types and their type-specific fields
- The `context:` block for pipeline-time narrowing on `subagent` and `skill` steps
- Variable interpolation syntax and built-in variables
- Runner-level interpolation surface (`${steps.<id>.exit_code}`, `.success`, `.answer`)
- Structured `when:` expression tree for conditional execution
- Per-step verification via `verify:` procedure lists
- Control flow fields: `when`, `next`, `on_fail`, `maxRetries`
- Storage convention (`.ii/pipelines/<name>.pipeline.yaml`) and versioning
- One complete example pipeline that exercises every step type

### Out of scope
- The pipeline runner / execution engine (separate iteration-3 spec)
- Per-step `model`, `effort`, `hooks`, `memory`, `skills` fields — primitive identity concerns
- Loosening a primitive's frontmatter at pipeline time (narrowing only)
- Parallel step execution
- Stdout capture as an interpolation surface (deliberately omitted — see §"Interpolation Surface")
- Pipeline-to-pipeline composition (sub-pipelines as steps)
- Hot-reload of in-flight pipelines on file edit
- Agent.md injection at step level (Agent.md is ambient project context, managed by a separate subsystem)
- Cross-referencing verify-procedure names against the filesystem (runner concern, not validator)

## Primitives → Step Types

ii has seven primitive types. Four are runnable as pipeline steps. The remaining three exist in the project's primitive layer but are not referenced from pipeline files.

| Primitive | Runnable as step? | Role in pipelines |
|---|---|---|
| **Procedure** | ✅ step (`procedure`) | deterministic `uv` Python script; also the building block of `verify:` |
| **Agent** | ✅ step (`subagent`) | dispatches a subagent with a fresh context window |
| **Skill** | ✅ step (`skill`) | loads a skill into the main thread, inheriting prior state |
| **Command** | ✅ step (`command`) | runs a slash command's body |
| **MCP Server** | ❌ not referenced | tools surface inside the consuming primitive's `allowed-tools` |
| **Hook** | ❌ not referenced | hooks match their own events via their own frontmatter |
| **Agent.md** | ❌ not referenced | ambient project context, separate subsystem |

One structural step type completes the set:

| Type | Purpose |
|---|---|
| `input` | control step — blocks for user input (text or select); a human-in-the-loop gate |

**Five step types total:** `procedure`, `subagent`, `skill`, `command`, `input`.

### Why no `display` step

`display` was never a primitive. A "show a message to the user" step belongs inside a command or skill primitive that has a persona and context around the message. Having it as a schema-level step type encouraged drift away from primitive-authored UX. Removed.

### Why `input` stays

`input` is a **control step**, not a primitive. It is how a pipeline pauses for a human decision mid-run. It has no primitive file behind it; the runner renders it directly via Claude Code's native input mechanism and exposes the user's answer for downstream conditional branching.

### The `skill` vs `subagent` distinction

- **`skill`** steps run **in the main thread**. They inherit conversation context from prior steps. Use when a later step needs to see earlier results in the same context window.
- **`subagent`** steps run in a **fresh context window**. They receive only what the `prompt` field supplies. Use for isolated work where context pollution would hurt more than shared state would help.

## Top-Level Schema

```yaml
name: feature-scaffold          # required; unique within .ii/pipelines/
version: 1                      # required; integer, bumped in place on edits
description: "..."              # optional
maxSteps: 50                    # optional; default 50; global cycle-safety bound
steps:                          # required; non-empty
  - id: ...
    type: ...
```

### Versioning

`version` is an integer surfaced in the dashboard as the maturity indicator. Bumped in place — one file per pipeline, git is the history.

### `maxSteps`

A global safety bound on total step executions in a single run. Cycles via `next` / `on_fail` are legal but bounded — the runner aborts with `cycle_exceeded` once `maxSteps` executions elapse.

## Step Schema — Core Fields

```yaml
- id: implementer                    # required; unique within pipeline
  type: subagent                     # required; one of the five step types
  name: "Implement feature"          # optional; human label; defaults to id
  description: "..."                 # optional; prose
  when:                              # optional; structured condition tree
    all:
      - { step: ctx, success: true }
      - { step: confirm, answer: "yes" }
  verify:                            # optional; list of procedure names
    - check-files-exist
    - run-tests
  next: lint_check                   # optional; override linear fall-through
  on_fail: error_fixer               # optional; jump target on failure
  maxRetries: 2                      # optional; retry same step before on_fail
```

### Control flow semantics

- **Linear fall-through is default.** If `next` is omitted, the runner advances to the next step in the array.
- **`when`** is evaluated before the step runs. If it resolves false, the step is skipped and fall-through proceeds. A skipped step has `success: false` for downstream `when:` checks (nothing ran, so no success was achieved).
- **`next: <id>`** overrides fall-through after a successful run.
- **`on_fail: <id>`** is taken when the step fails. `on_fail: self` retries the same step.
- **`maxRetries`** applies before `on_fail` fires.
- **Terminal step.** The pipeline completes successfully when a step with no `next` is the last element and runs to success.
- **Cycle safety.** `maxSteps` is the only cycle protection.

### Per-step verification (`verify:`)

A step's completion is not judged by `exit_code == 0` alone (and for `subagent` / `skill` steps, exit code is meaningless — the step produces no addressable output beyond success/failure). Instead, a step may list one or more **verify procedures**:

```yaml
verify:
  - check-spec-written
  - lint-pass
```

Each listed name must refer to a **procedure primitive** (a `uv` Python script under `.claude/primitives/procedures/`). After the step's main body runs, the runner invokes each verify procedure in order. **Any verify procedure that fails causes the step itself to fail**, triggering `maxRetries` / `on_fail` semantics.

#### Verify-procedure calling convention

The runner invokes each verify procedure with a single positional argument: a JSON envelope passed as `argv[1]`. The envelope contains everything the procedure needs to make its decision without having to guess at environment state:

```json
{
  "pipeline_name": "feature-scaffold",
  "step_id": "implementer",
  "step_type": "subagent",
  "args": "payments v2",
  "exit_code": 0,
  "stdout_path": "/tmp/ii-run-<session>/implementer.stdout",
  "stderr_path": "/tmp/ii-run-<session>/implementer.stderr",
  "cwd": "/Users/.../project",
  "started_at": "2026-04-14T19:02:11Z",
  "duration_ms": 14203
}
```

**Exit-code contract** (matches `validate-pipeline.py` and the house convention):

- **exit 0** — verification succeeded
- **exit 2** — verification failed; human-readable reason on stderr
- **exit 1** — the verify procedure itself crashed (bug in the procedure, missing dep, bad argv); the runner treats it as a step failure but distinguishes it in logs from a legitimate exit-2

#### Why `verify:` replaces the old `outputs:` field

The previous draft of this schema had an `outputs: [name1, name2]` field on `subagent` and `skill` steps — a list of named output keys the primitive was expected to return. This was a promise the schema could not keep. Nothing in `agents/implementer.md` or `skills/ticket-parser/SKILL.md` declared which output names the primitive produced, and the runner had no reliable way to extract them from a free-form final message. The schema was pretending to offer structured data extraction that the runtime couldn't deliver.

`verify:` replaces the promise with a check. Instead of declaring "this step produces `title` and `priority`," the pipeline declares "after this step runs, the `parsed-ticket-exists` procedure must return success." The verify procedure inspects disk or parses a known file and decides. This is honest about what the runtime can guarantee, and it pushes the shape of inter-step data into file-on-disk conventions the author controls, not into schema-level promises the runner can't enforce.

**Consequence:** there is no `${steps.<id>.title}` style field access. Downstream steps that need data from an earlier step read it off disk themselves (via procedure `args`, or by a verify-procedure that writes a known file). If a future iteration needs structured inter-step data, the right path is a dedicated step type (`extract:` or similar) with an explicit contract, not a free-form `outputs:` list.

## Step Schema — Type-Specific Fields

Every step type is deliberately thin. Enforcement concerns (`model`, `effort`, `hooks`, `memory`, `skills`) live in the referenced primitive's frontmatter. Only `subagent` and `skill` steps accept a `context:` block, and that block is **narrowing-only**.

### `procedure`

Runs a `uv` Python procedure primitive.

```yaml
- id: context_builder
  type: procedure
  procedure: context-builder              # → .claude/primitives/procedures/context-builder.py
  args: ". ${ARGUMENTS}"
  verify:
    - check-context-file
```

**Fields:** `procedure` (required), `args` (optional), `verify` (optional).

### `subagent`

Dispatches an Agent primitive via the Task tool.

```yaml
- id: implementer
  type: subagent
  subagent: implementer                   # → agents/implementer.md
  prompt: |
    Update the docs under docs/.
    Spec: .ii/specs/${ARGUMENTS}/trd.yaml
  context:
    allowed-tools: [Read, Edit]           # narrowed from the primitive's ceiling
    paths: [docs/]                        # scoped filesystem access for this step
  verify:
    - docs-changed
```

**Fields:**
- `subagent` (required) — name of the Agent primitive to dispatch.
- `prompt` (required) — the body of the invocation. Variable interpolation applies. Free-form string; the vision's "no inline prompts" rule applies to primitive definitions, not per-step task input.
- `context` (optional) — pipeline-time narrowing. See §"The `context` Block".
- `verify` (optional) — verify-procedure list.

### `skill`

Loads a Skill primitive into the main thread via the Skill tool.

```yaml
- id: parse_ticket
  type: skill
  skill: ticket-parser                    # → skills/ticket-parser/SKILL.md
  prompt: "Parse ${ARGUMENTS} into structured fields."
  verify:
    - ticket-file-exists
```

**Fields:** identical shape to `subagent` except `skill:` replaces `subagent:`. `context:` is accepted and behaves identically.

### `command`

Runs a Command primitive via the SlashCommand tool.

```yaml
- id: create_spec
  type: command
  command: /spec:create                    # → commands/spec/create.md
  args: "${ARGUMENTS}"
  verify:
    - spec-written
```

**Fields:** `command` (required), `args` (optional), `verify` (optional).

### `input`

Blocks for user input. A control step, not a primitive invocation.

```yaml
- id: confirm_scope
  type: input
  kind: select                             # or `text`
  message: "Scope looks right?"
  options: [yes, revise, abort]
  default: yes
```

The user's response is addressable via `${steps.confirm_scope.answer}` in downstream `when:` leaves or interpolation.

## The `context` Block

The `context` block narrows a referenced primitive's declared capabilities for one invocation. It applies to `subagent` and `skill` steps only.

```yaml
context:
  allowed-tools: [Read, Edit]            # subset of the primitive's declared tools
  paths: [docs/, src/components/]        # restrict filesystem scope
```

### Permitted fields

| Field | Allowed at step level? | Rationale |
|---|---|---|
| `allowed-tools` | ✅ yes | primary scope-narrowing case |
| `paths` | ✅ yes | filesystem scope narrowing |
| `mcp` | ❌ no | removed — MCP servers are tracked by the dashboard; their tools surface inside `allowed-tools` like any other tool, so narrowing MCP access is already expressible via `allowed-tools` |
| `agentMd` | ❌ no | Agent.md is explicitly not part of the pipeline schema (separate subsystem) |
| `model` / `effort` / `hooks` / `skills` / `memory` | ❌ no | primitive-identity concerns; narrowing is scope-only |

### Narrowing-only rule

The `context` block can only **restrict**. If `agents/implementer.md` declares `allowed-tools: [Read, Write, Edit, Bash]`, a step may narrow to `[Read, Edit]` but cannot add `Grep`. The runner rejects any pipeline file whose `context:` block would grant a capability the referenced primitive did not declare.

### Enforcement mechanism

Unchanged from the previous draft: a session-keyed bridge file at `/tmp/pipeline-${CLAUDE_SESSION_ID}.config.json` and the `pipeline-step-guard` `PreToolUse` hook. The guard reads the current step's narrowed allowlists and denies out-of-scope tool calls via the JSON permission-decision response. Details in the runner spec.

## Interpolation Surface

Variable interpolation uses Claude Code's native `${VAR}` sigil.

### Built-ins

- `${CLAUDE_PROJECT_DIR}`, `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, `${CLAUDE_SESSION_ID}` — CC-native.
- `${II_PIPELINE_DIR}`, `${II_PIPELINE_NAME}`, `${II_PIPELINE_VERSION}` — ii-specific.
- `${ARGUMENTS}` — the full argument string passed to the pipeline at invocation.

### Step-state references

The runner exposes three addressable fields per step:

| Reference | Available on | Meaning |
|---|---|---|
| `${steps.<id>.exit_code}` | `procedure`, `command` | raw integer exit code of the step's main body |
| `${steps.<id>.success}` | all step types | `true` iff the main body exited 0 **and** every verify procedure passed |
| `${steps.<id>.answer}` | `input` only | the user's selected option or typed text |

**`stdout` / `stdout_path` are deliberately NOT interpolation surfaces.** Subagent and skill steps have no addressable output beyond `success`. If a pipeline needs structured data from an agent or skill, the answer is a verify procedure that inspects disk (and writes a file downstream steps can read via their own `args`), not a schema-level output capture.

**Why the narrow surface:** the runner cannot reliably extract structured data from a free-form model response, and promising a `stdout` field for subagent/skill steps would reopen the exact contract hole `verify:` was introduced to close. The surface is deliberately boring so the schema doesn't lie about what it can guarantee.

## Structured `when:` Expressions

The old free-form `condition: '${steps.ctx.exit_code} == "0"'` string is **gone**. It is replaced with a structured recursive expression tree under `when:`.

### Leaves

```yaml
when: { step: ctx, success: true }      # or success: false
when: { step: confirm, answer: "yes" }  # exact string match
```

- `{ step: <id>, success: <bool> }` — valid on any previously-declared step.
- `{ step: <id>, answer: "<string>" }` — exact match; only valid when `<id>` refers to an **`input`-type** step.

### Operators

```yaml
when:
  all:
    - { step: ctx, success: true }
    - { step: confirm, answer: "yes" }

when:
  any:
    - { step: lint, success: true }
    - { step: format, success: true }

when:
  not:
    { step: review, success: true }
```

- `all:` / `any:` take an array with `minItems: 1`. Empty operator arrays are a schema error.
- `not:` takes a single nested expression.
- Nesting is allowed to arbitrary depth.

### Validator cross-reference rules

The structural validator (`validate-pipeline.py`) walks every `when:` recursively:

1. Every leaf `step:` value must reference a **previously-declared** step in the array (no forward references).
2. Every leaf `answer:` check must reference a step of `type: input`. Referencing `answer:` on any other type is a validation error.
3. `verify:` procedure names are **not** cross-checked against the filesystem. That's a runner concern (the runner resolves the name when it invokes the verify procedure and fails loudly if missing).

### Why structured beats free-form strings

The previous draft accepted strings like `'${steps.lint.exit_code} == "0"'` and deferred parsing to the runner. That made the validator blind to condition errors (typos in step ids, references to non-existent fields, malformed expressions) and made any future expression-language expansion a breaking change for authors. A structured tree is parseable, validatable, and maps 1:1 to a canvas-editor UI in a later iteration without a string-parser detour.

## Storage and Discovery

- **Directory:** `.ii/pipelines/`
- **File convention:** `<name>.pipeline.yaml` where `<name>` matches the `name:` field.
- **Versioning:** single file per pipeline; `version:` bumped in place; git is the history.
- **Discovery:** the dashboard and runner read every `*.pipeline.yaml` in `.ii/pipelines/` on startup. SSE picks up file changes.
- **Invalid files:** surfaced as errors, do not block discovery of other files.

## Complete Example — `feature-scaffold.pipeline.yaml`

```yaml
name: feature-scaffold
version: 1
description: "Scaffold a new feature from a ticket — parse, spec, implement, lint, commit"
maxSteps: 30

steps:
  - id: context_builder
    type: procedure
    procedure: context-builder
    args: "."
    verify:
      - context-file-exists

  - id: parse_ticket
    type: skill
    skill: ticket-parser
    prompt: "Parse ${ARGUMENTS} into structured fields and write .ii/tickets/${ARGUMENTS}.json."
    verify:
      - ticket-json-written

  - id: spec_exists
    type: procedure
    procedure: check-spec-exists
    args: "${ARGUMENTS}"

  - id: create_spec
    type: command
    command: /spec:create
    args: "${ARGUMENTS}"
    when: { step: spec_exists, success: false }

  - id: spec_writer
    type: subagent
    subagent: spec-writer
    prompt: "Write spec for ${ARGUMENTS}"
    when: { step: spec_exists, success: true }
    verify:
      - spec-file-written

  - id: implementer
    type: subagent
    subagent: implementer
    prompt: |
      Implement ${ARGUMENTS}.
      Ticket at .ii/tickets/${ARGUMENTS}.json.
    context:
      paths: [src/, tests/]
    verify:
      - files-changed

  - id: lint_check
    type: procedure
    procedure: lint
    args: "."

  - id: confirm_commit
    type: input
    kind: select
    message: "Lint passed. Commit?"
    options: [yes, no]
    default: yes
    when: { step: lint_check, success: true }

  - id: error_fixer
    type: subagent
    subagent: error-fixer
    prompt: "Fix lint errors. See stderr at /tmp/ii-run-${CLAUDE_SESSION_ID}/lint_check.stderr."
    when: { step: lint_check, success: false }
    next: implementer

  - id: git_commit
    type: procedure
    procedure: git-commit
    args: "feat: ${ARGUMENTS}"
    when:
      all:
        - { step: lint_check, success: true }
        - { step: confirm_commit, answer: "yes" }
```

The `error_fixer` → `implementer` jump demonstrates the loop-back pattern. The `git_commit` step demonstrates a structured `when:` with both a `success:` leaf and an `answer:` leaf on an `input` step.

## What v1 Deliberately Omits

- **Parallel step execution.** All steps run sequentially.
- **Stdout/stderr as interpolation surfaces.** Only `exit_code`, `success`, and (for input steps) `answer` are addressable. Cross-step data handoff goes through disk, shaped by verify procedures.
- **Free-form expression language.** `when:` is a structured tree; arithmetic, regex, and string concat are not supported.
- **Pipeline-to-pipeline composition.** No `pipeline:` step type.
- **Hot-reload of in-flight pipelines.** Edits take effect on the next run.
- **Agent.md injection per step.** Managed by a separate subsystem.
- **Filesystem cross-check of `verify:` procedure names.** The validator does not confirm the procedure file exists; the runner resolves it at dispatch time.

## Acceptance Criteria

- [ ] `.ii/pipelines/` directory convention documented in planned-features.md and current-state.md.
- [ ] `feature-scaffold.pipeline.yaml` example parses under the schema without error.
- [ ] Every step type, `context` field, built-in variable, `when:` operator, and `verify:` usage in the schema is exercised by at least one test fixture.
- [ ] A narrowing-violation fixture exists and the runner's pipeline-load validation rejects it.
- [ ] A forward-reference `when:` fixture exists and the validator rejects it.
- [ ] An `answer:` check against a non-`input` step exists as a fixture and the validator rejects it.
- [ ] The Composer view's mock data can be re-expressed as a valid pipeline file without loss of meaning.
- [ ] The runner spec can reference this document as its input contract.

## Related Work

- **Pi pipelines** at `~/.pi/packages/ii/pipelines/` — the source material.
- **Pi `StepDefinition`** at `~/.pi/packages/ii/lib/types/pipeline.ts` — the TypeScript type we modeled the ii schema after.
- **ii vision** at `docs/vision.md` — source of the "primitives first, composition second" framing.
- **Iteration 3 planned work** at `docs/planned-features.md`.
- **Pipeline runner spec** at `docs/superpowers/specs/2026-04-14-ii-pipeline-runner-design.md`.
