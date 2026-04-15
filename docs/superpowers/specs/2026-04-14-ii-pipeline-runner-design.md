# ii Pipeline Runner

**Status:** Draft (rewritten 2026-04-14 — hook-driven architecture)
**Date:** 2026-04-14
**Plugin:** `ii` at `/Users/caronex/.claude/dev-plugins/ii/`
**Iteration:** 3 — Live Composer (runner half)
**Input contract:** `docs/superpowers/specs/2026-04-14-ii-pipeline-schema-design.md`

## Goal

Specify the execution layer that turns a `.ii/pipelines/<name>.pipeline.yaml` file into an actual run. The schema spec defined *what* a pipeline is. This spec defines *how* it runs inside Claude Code.

The runner is a small set of primitives shipped with the ii plugin — one slash command, two procedures, four hooks — that together turn a single Claude Code session into a deterministic pipeline executor when the user types `/pipeline:run <name>`.

## Design Principles

1. **The slash command *is* the runner.** `/pipeline:run` is a Claude Code slash command whose frontmatter pins Haiku + minimal effort + a narrow tool allowlist. One invocation = one Haiku session that executes the whole pipeline end to end. There is no per-step re-invocation.
2. **Haiku stays dumb; hooks do the thinking.** The command body is a minimal loop: dispatch the tool the advancer told you to dispatch, then wait for the next instruction. All interpretive work — interpolation, control-flow evaluation, narrowing resolution, retry bookkeeping — lives in a Python procedure called from a PostToolUse hook.
3. **`additionalContext` is the control channel.** The `pipeline-advancer` hook writes the next step's dispatch instructions into the PostToolUse response's `additionalContext` field. Haiku reads that context in-session and executes the instruction on its next turn. No inter-session coordination; no reading state.json from the command body.
4. **Deterministic work lives in a procedure.** A single `pipeline-advance.py` handles: interpolation, `when:` evaluation, `next:` / `on_fail:` branching, retry counting, state.json mutation, and formatting the next-dispatch blob. Hook scripts are thin shell wrappers that shell out to this procedure.
5. **Observability via hooks, not runner internals.** Every tool dispatch passes through `pipeline-observer`, which appends to `.ii/runs/<session_id>/events.jsonl`. The dashboard Runs view tails this log. No runner-internal logging.
6. **Parallel isolation via `session_id`.** Every piece of mutable per-run state — state.json, events.jsonl, bridge file — is keyed by the Haiku session's `session_id`. Two concurrent runs never collide.

## Scope

### In scope
- The `/pipeline:run` slash command (frontmatter + minimal body)
- `pipeline-advance.py` procedure (the intelligence — resolve + evaluate + advance + format)
- `check-pipeline-narrowing.py` procedure (static pipeline-load validation)
- Four hooks: `pipeline-step-guard`, `pipeline-observer`, `pipeline-advancer`, `pipeline-session-cleanup`
- Run state layout (`.ii/runs/<session_id>/`)
- Bridge file layout (`/tmp/pipeline-${session_id}.config.json`)
- `events.jsonl` schema
- The `additionalContext` dispatch-instruction schema
- Parallel isolation

### Out of scope (deferred past v1)
- Retry logic as a dedicated hook (`pipeline-advance.py` handles retries internally via state.json counters, no hook needed)
- Context score tracking hook
- DAG enforcement hook (redundant — the advancer is the only thing telling Haiku what to dispatch next, so ordering is guaranteed by construction)
- SessionStart / SubagentStart / SubagentStop lifecycle bookkeeping hooks
- Live CC-from-dashboard invocation
- `input` step implementation (halts with "input steps not yet supported" in v1)
- Resumption of a crashed run across sessions
- Pipeline-to-pipeline composition

## The Runner's Anatomy

| Primitive | Type | Role |
|---|---|---|
| `/pipeline:run` | Command | entry point; Haiku executes the whole run in this one session |
| `pipeline-advance` | Procedure | the brain — resolves interpolation, evaluates `when:` / `next:` / `on_fail:`, mutates state.json, emits next-dispatch JSON |
| `check-pipeline-narrowing` | Procedure | static validation at pipeline load; fails fast if a `context:` block loosens its primitive's ceiling |
| `pipeline-step-guard` | Hook (PreToolUse) | reads the bridge file; denies tool calls outside the current step's narrowing |
| `pipeline-observer` | Hook (PreToolUse + PostToolUse) | appends tool events to `events.jsonl` |
| `pipeline-advancer` | Hook (PostToolUse) | shells out to `pipeline-advance.py` with the tool response; writes the returned dispatch blob into `additionalContext` |
| `pipeline-session-cleanup` | Hook (SessionEnd) | removes bridge file; finalizes state.json and events.jsonl if the run was interrupted |

All seven ship in the ii plugin. None is user-authored. Users author *pipelines*, not runner internals.

## `/pipeline:run` — The Entry-Point Command

### Frontmatter

```yaml
---
description: Execute an ii pipeline from .ii/pipelines/<name>.pipeline.yaml
argument-hint: <pipeline_name> [args...]
model: claude-haiku-4-5-20251001
effort: minimal
disable-model-invocation: true
allowed-tools:
  - Read
  - Bash
  - Task
  - Skill
  - SlashCommand
  - TaskCreate
  - TaskUpdate
  - Write
  - AskUserQuestion
---
```

### Body

The body is deliberately short. `!<bash>` lines execute at command expansion time and inline their stdout directly into Haiku's starting context, so SETUP is handled before Haiku's first turn.

```markdown
## Setup (executes before Haiku's first turn)

!uv run ${CLAUDE_PLUGIN_ROOT}/.claude/primitives/procedures/check-pipeline-narrowing.py --pipeline .ii/pipelines/${1}.pipeline.yaml

!uv run ${CLAUDE_PLUGIN_ROOT}/.claude/primitives/procedures/pipeline-advance.py --init --pipeline ${1} --args "${2:-}" --session ${CLAUDE_SESSION_ID}

## Your job

You are executing pipeline `${1}`. The setup block above printed two tagged blocks:

1. A `<todo-init>` block containing a JSON object with a `tasks` array. **Before dispatching any tool, call TaskCreate once for each entry** — pass `id`, `content`, and `status` directly. Do this silently; do not narrate.
2. A `<dispatch>` block describing the **first tool dispatch**. Execute exactly that dispatch — the tool named in `tool`, with the arguments in `args`. Nothing else.

After every tool call, a hook will inject an `additionalContext` blob. It will be either:
- A `<dispatch>` block — apply any `todo_updates` via TaskUpdate, then dispatch the next tool exactly as specified.
- A `<dispatch>` block with `"done": true` — print the `summary` field and stop.
- An `<error>` block — stop and report the `reason` verbatim.

Never improvise. Never skip. Never decide what to do next yourself — the hook tells you. If an `additionalContext` blob is malformed or absent after a tool call, stop and report the failure verbatim.
```

That's the entire body. ~15 lines of prose. Everything else is handled by the advancer procedure and the PostToolUse hook.

**Why this works:**
- `check-pipeline-narrowing` runs first and aborts with exit 2 if the pipeline is invalid. Haiku never sees a broken pipeline.
- `pipeline-advance.py --init` creates `.ii/runs/${session_id}/`, writes the initial state.json, creates TodoWrite tasks (returned as part of its output for Haiku to execute on first turn), and emits the first dispatch blob.
- The body's prose collapses Haiku's job to: "execute the dispatch above, then follow instructions on every subsequent turn."
- Haiku under `effort: minimal` is reliable at pattern-matching "the tool field says Bash, the args field is …, dispatch it." That's a well-rehearsed capability.

## Procedures

### `pipeline-advance.py` — The Intelligence

Path: `.claude/primitives/procedures/pipeline-advance.py`. Single-file `uv` script (PEP 723 deps: `pyyaml`).

**Two invocation modes:**

**Init mode** — called once by the command body before Haiku's first turn:
```bash
uv run pipeline-advance.py --init --pipeline <name> --args "<raw args>" --session <session_id>
```

Does:
1. Parses `.ii/pipelines/<name>.pipeline.yaml`.
2. Creates `.ii/runs/<session_id>/` and `step-outputs/`.
3. Writes initial `state.json`: `{pipeline, version, args, started_at, status: "running", current_step: steps[0].id, steps_executed: 0, state: {}, retry_counts: {}}`.
4. Computes step 0's dispatch (resolve interpolation, write bridge file if `context:` present, format dispatch JSON).
5. Prints to stdout two tagged blocks in order: (a) a `<todo-init>` block listing the initial TodoWrite tasks to create, (b) the first dispatch JSON blob wrapped in `<dispatch>…</dispatch>` tags. See "TodoWrite init contract" below for the exact `<todo-init>` shape.

Exit codes: 0 on success, 2 on pipeline parse error or narrowing violation (redundant with check-pipeline-narrowing but belt-and-braces), 1 on internal error.

**Advance mode** — called by the `pipeline-advancer` PostToolUse hook after every tool dispatch:
```bash
uv run pipeline-advance.py --advance --session <session_id> --tool-name <name> --tool-input-file <path> --tool-response-file <path>
```

Does:
1. Reads `.ii/runs/<session_id>/state.json`.
2. Extracts the current step's outcome from the tool response:
   - procedure/command → exit code + stdout/stderr paths
   - subagent/skill → success iff tool call succeeded; runner has no declared-outputs contract in the new schema
   - verify chain → each `verify:` procedure in the step's list runs via sequential dispatch (see "Verify chain" below)
3. Runs every `verify:` procedure listed on the current step (via recursive advancer calls — see below). Each verify procedure receives the argv JSON envelope defined in the schema spec. `success = (tool_exit == 0) AND (all verify procs exited 0)`.
4. Updates `state.steps[current_step] = {exit_code, success, answer?}`.
5. Marks the TodoWrite task for current_step as completed (instruction included in the next dispatch blob).
6. Evaluates `when:` / `next:` / `on_fail:` / `maxRetries` to pick the next step id. On failure with retries remaining, increments `retry_counts[current_step]` and re-dispatches the same step.
7. If no next step (terminal), writes `status: "completed"`, prints a `{done: true, summary: "…"}` blob, exits 0.
8. Otherwise, resolves interpolation for the next step, writes the bridge file, and prints the next dispatch JSON blob.

**Dispatch blob shape** (stdout output, wrapped so Haiku can parse it):

```
<dispatch>
{
  "tool": "Bash",
  "args": {"command": "…", "description": "…"},
  "todo_updates": [
    {"id": "step_3", "status": "completed"},
    {"id": "step_4", "status": "in_progress"}
  ],
  "done": false
}
</dispatch>
```

Or on terminal:

```
<dispatch>
{"done": true, "summary": "Pipeline feature-scaffold completed. 10 steps, 2 retries, 1 skipped."}
</dispatch>
```

**Verify chain implementation:** when a step has `verify: [proc_a, proc_b]`, the advancer does NOT dispatch the verify procedures itself via additionalContext. It shells out to them directly (they're Python, fast, deterministic) and folds their results into the step's `success` computation before emitting the next dispatch. Verify procedures are procedure primitives and declare their own tool needs, but in the verify-chain role they're called as pure functions from within `pipeline-advance.py` — no tool dispatch involved.

This means the dashboard doesn't see verify procedures as separate tool events in `events.jsonl`. They appear as fields on the parent step's `step_end` event: `{step_end, step_id, success, verify_results: [{name, exit, reason}]}`. This matches the schema spec's conceptual model (verify is "part of the step's completion check," not a separate step).

#### TodoWrite init contract

The `<todo-init>` block emitted by `--init` on stdout has the following exact shape, paralleling the `<dispatch>` contract so Haiku parses it with the same rules:

```
<todo-init>
{
  "tasks": [
    {"id": "context_builder", "content": "context_builder — procedure", "status": "in_progress"},
    {"id": "parse_ticket", "content": "parse_ticket — skill", "status": "pending"},
    {"id": "implementer", "content": "implementer — subagent", "status": "pending"},
    ...
  ]
}
</todo-init>
```

**Rules:**
- One entry per step in the pipeline's `steps:` array, in declaration order.
- `id` is the step id (same key used everywhere — state.json, events.jsonl, todo_updates).
- `content` is `"<step_id> — <step_type>"` — deterministic, human-readable, one line.
- The first step is `in_progress`; every other step is `pending`.
- Haiku's body prose says: "if you see a `<todo-init>` block in your context, call TaskCreate once for each entry before doing anything else." The `<todo-init>` block appears only in init-mode stdout; it never appears in `additionalContext` from hooks.

**Why a tag, not free-form markdown:** same reason as `<dispatch>` — Haiku under `effort: minimal` pattern-matches reliably on tagged JSON, drifts on free-form prose. Keep the contract mechanical.

#### Tool-response outcome extraction contract

The advancer procedure has to turn a `tool_response` into a canonical `{exit_code, success, answer?}` triple regardless of which tool produced it. The contract:

**Source of truth: `tool_response.is_error`** (Claude Code's canonical field for tool failure). When it's set, honor it. Per-tool extraction rules fill in the fields `is_error` doesn't express:

| Step type | Tool | exit_code | success | answer |
|---|---|---|---|---|
| `procedure` | Bash | parse from `tool_response.content` (last line "exit: N" convention, or 0 if absent and `is_error == false`) | `(exit_code == 0) AND (all verify == 0)` | `null` |
| `command` | SlashCommand | parse from `tool_response.content` the same way as Bash; SlashCommand wraps a Bash-style response when it dispatches a procedure-backed command | same as procedure | `null` |
| `subagent` | Task | `0` if `is_error == false`, else `1` | `(is_error == false) AND (all verify == 0)` | `null` |
| `skill` | Skill | `0` if `is_error == false`, else `1` | `(is_error == false) AND (all verify == 0)` | `null` |
| `input` | AskUserQuestion | `0` if `is_error == false`, else `1` | `(is_error == false)` (no verify on input steps) | extract from `tool_response.content` — the user's chosen option text |

**Why `is_error` is the anchor:** it is the one field Claude Code guarantees on every tool response regardless of tool type. Tools that don't naturally have an exit code (Task, Skill) map `is_error` directly; tools that do (Bash, SlashCommand) get a parsed exit code for interpolation into `${steps.<id>.exit_code}` and still cross-check against `is_error`.

**Failure modes:**
- If `tool_response` is missing or malformed → advancer exits 1 (internal error), hook emits `<error>` block.
- If a Bash-style tool's exit code can't be parsed → treat as `exit_code: null`, `success: (is_error == false) AND (all verify == 0)`. The schema's interpolation surface will return empty string for `${steps.<id>.exit_code}` — same as the schema spec says for unset fields.

**What this does NOT cover:** stdout/stderr capture. The new schema's interpolation surface is `exit_code` / `success` / `answer` only. If a procedure needs to pass data to a later step, it writes to disk under `step-outputs/` and the later step reads it by path — no interpolation needed.

#### Retry counter semantics

`state.retry_counts` is a `{<step_id>: <count>}` map. The five cases, explicitly:

| Event | Effect on `retry_counts` |
|---|---|
| Step succeeds and advances to a **different** step (linear fall-through, `next: <other>`, `when:` branch-out) | Leave the succeeded step's counter alone (it's inert — the step is done). Do not touch the new step's counter either. If the new step later fails and retries, its counter starts at 0 or from a prior visit — see below. |
| Step succeeds with `next: self` | No counter change. `next: self` on success is a loop-back construct (rare but legal); the counter is only meaningful on failure. |
| Step fails with `retry_counts[step] < maxRetries` | Increment `retry_counts[step]` by 1. Re-dispatch the same step. Bridge file, interpolation, everything re-runs. |
| Step fails with `retry_counts[step] >= maxRetries` and has `on_fail: <target>` | Delete `retry_counts[step]` entirely. Advance to `<target>`. The failed step's counter is reset to "absent," so if the pipeline loops back to it later, retries start fresh. |
| Step fails with retries exhausted and **no** `on_fail:` | Terminate with `status: "failed"`, reason `step_failed`, `failed_step: <id>`. Counter stays in state.json for forensics. |

**Revisits.** If a step is visited a second time (via `next:` or `on_fail:` loop-back after other steps), its retry budget depends on whether the prior visit ended in success-and-advance (counter left alone, inert) or on_fail-and-branch (counter deleted). Either way, a second visit finds no meaningful counter and starts fresh at 0 — the only case where a non-zero counter persists across what looks like "a new visit" is when control never actually left the step (the retry loop itself, and `next: self` on failure). This is the one-line rule: **retry budget is per-visit, where a visit starts at entry and ends at either success-and-advance or on_fail-and-branch.**

**`maxRetries: 0`** (the default) means "no retries" — first failure goes directly to `on_fail:` or terminates. `maxRetries: N` means "up to N re-dispatches after the first attempt" — so `N=2` gives 3 total attempts.

### `check-pipeline-narrowing.py`

Unchanged from the original spec in intent, but updated for the iteration-3 schema:

- Static validator, run once at pipeline load via the command body's `!<bash>` setup.
- For every step with a `context:` block (subagent/skill only), resolve the referenced primitive file and verify `allowed-tools` / `paths` are a subset of the primitive's declared allowlist.
- `context.mcp` is no longer a schema field; no MCP check.
- Exit 0 on pass, 2 on violation (printed to stderr for visibility), 1 on internal error.
- Complements `validate-pipeline.py` (which checks structural shape only — narrowing is a runtime-semantics concern the structural validator deliberately skips).

## Hooks

### `pipeline-step-guard` (PreToolUse)

Unchanged from the original spec. Reads `/tmp/pipeline-${session_id}.config.json`, denies tool calls that violate narrowing. Deny responses are unbypassable.

### `pipeline-observer` (PreToolUse + PostToolUse)

Appends one JSON line per tool event to `.ii/runs/${session_id}/events.jsonl`. Exits 0 if the session isn't a pipeline run (no run directory). Fires alongside but independently of `pipeline-advancer` — guard decides permit/deny, observer records, advancer instructs. Three hooks, three jobs, no coupling.

### `pipeline-advancer` (PostToolUse) **— new, the intelligence layer**

Path: `hooks/pipeline-advancer.sh`. Registered in `hooks.json` as a PostToolUse hook with matcher `.*`.

**Flow:**
1. Read hook input JSON from stdin (contains `session_id`, `tool_name`, `tool_input`, `tool_response`).
2. Check `.ii/runs/${session_id}/` exists. If not, exit 0 (not a pipeline run).
3. Write `tool_input` and `tool_response` to temp files (to keep argv short and binary-safe).
4. Shell out to `pipeline-advance.py --advance`.
5. Capture stdout. The stdout is the next dispatch blob (already wrapped in `<dispatch>…</dispatch>`).
6. Emit a hook response with the blob in `additionalContext`:
   ```json
   {
     "hookSpecificOutput": {
       "hookEventName": "PostToolUse",
       "additionalContext": "<dispatch>{…}</dispatch>"
     }
   }
   ```
7. Exit 0.

If `pipeline-advance.py` exits non-zero, the hook emits an `additionalContext` containing an `<error>` block with the stderr. Haiku's command body handles this per its "if instructions are absent or malformed, stop and report" rule.

### `pipeline-session-cleanup` (SessionEnd)

Unchanged. Removes bridge file. Appends a final `{event: "run_aborted"}` line to events.jsonl if state.json wasn't marked terminal.

## Run Lifecycle — End to End

1. **User invocation.** User types `/pipeline:run feature-scaffold AE-247`.
2. **Command expansion.** CC loads the command file. The `!<bash>` lines execute in order:
   - `check-pipeline-narrowing.py` — exits 0 (pipeline is valid).
   - `pipeline-advance.py --init` — creates `.ii/runs/${SESSION_ID}/`, writes state.json, prints a `<todo-init>` block followed by the first `<dispatch>` block to stdout. That stdout is inlined into Haiku's starting context.
3. **Haiku's first turn.** Haiku reads the body prose, processes the `<todo-init>` block (one TaskCreate per entry), then reads the `<dispatch>` block and executes the tool named inside.
4. **Hooks fire on the first tool call.** `pipeline-step-guard` (permit), `pipeline-observer` (log `tool_pre`), tool executes, `pipeline-observer` (log `tool_post`), `pipeline-advancer` shells out to `pipeline-advance.py --advance`, gets the next dispatch, returns it as `additionalContext`.
5. **Haiku's next turn.** Reads the `additionalContext`, dispatches the next tool. Repeat.
6. **Terminal.** When a step completes and there's no next step, `pipeline-advance.py` emits `{done: true, summary: …}`. Haiku's prose tells it to print the summary and stop.
7. **Session end.** `pipeline-session-cleanup` runs, cleans up bridge file. If the session was killed mid-run, state.json still shows `status: running` and the cleanup hook marks it `aborted`.

## State files

### `.ii/runs/<session_id>/state.json`

```json
{
  "pipeline": "feature-scaffold",
  "version": 1,
  "session_id": "abc123def",
  "args": "AE-247",
  "started_at": "2026-04-14T16:30:00Z",
  "completed_at": null,
  "status": "running",
  "current_step": "implementer",
  "steps_executed": 5,
  "max_steps": 30,
  "state": {
    "context_builder": {"exit_code": 0, "success": true},
    "parse_ticket": {"success": true, "answer": null},
    "lint_check": {"exit_code": 0, "success": true, "verify_results": [{"name": "check_lint_green", "exit": 0}]}
  },
  "retry_counts": {"implementer": 1}
}
```

**Note vs. old spec:** no `stdout` / `stderr` fields in `state.steps[...]`. The new schema's interpolation surface is `exit_code`, `success`, `answer` only. Cross-step data handoff goes through disk via verify procedures and procedure-step `args`.

### `events.jsonl`

One JSON object per line. Schema:
```json
{"ts": "…", "event": "run_start", "pipeline": "feature-scaffold", "version": 1, "args": "AE-247"}
{"ts": "…", "event": "step_start", "step_id": "context_builder", "type": "procedure"}
{"ts": "…", "event": "tool_pre", "tool": "Bash", "step_id": "context_builder"}
{"ts": "…", "event": "tool_post", "tool": "Bash", "step_id": "context_builder", "duration_ms": 223}
{"ts": "…", "event": "step_end", "step_id": "context_builder", "success": true, "exit_code": 0, "verify_results": []}
…
{"ts": "…", "event": "run_end", "status": "completed", "steps_executed": 10}
```

Event types: `run_start`, `run_end`, `step_start`, `step_end`, `step_skipped`, `tool_pre`, `tool_post`, `denied`, `error`, `run_aborted`.

### Bridge file: `/tmp/pipeline-<session_id>.config.json`

```json
{
  "step_id": "implementer",
  "allowed_tools": ["Read", "Edit"],
  "paths": ["/abs/path/to/src"]
}
```

Written by `pipeline-advance.py` before each step that has a `context:` block. Deleted (or truncated to `{}`) before each step that doesn't. Empty/absent = no narrowing, guard permits by default.

## Parallel Isolation

All mutable state is keyed by `session_id`. Two concurrent `/pipeline:run` invocations run in two Claude Code sessions with different session_ids, so they write to different run directories and different bridge files. The advancer procedure reads session_id from its argv, not from any global state. Acceptance test: launch two runs in parallel, verify each state.json is internally consistent.

## Control Flow Implementation

All control-flow rules live in `pipeline-advance.py`, not in Haiku:

- **Linear fall-through** — pick `steps[index + 1]` if no `next:` / `on_fail:`.
- **`next: <id>`** — lookup in step-index map; set cursor.
- **`next: self`** — same step. On success, no retry counter change. On failure, same retry accounting as any other failed step (see "Retry counter semantics" above).
- **`on_fail: <id>`** — taken after `retry_counts[step] >= maxRetries`. Deletes the failed step's retry counter entry and advances to `<id>`. See "Retry counter semantics" for the full case table.
- **`when:` evaluation** — recursive walk over the expression tree; leaves resolve to `state.steps[<id>].success` or `.answer`; operators compose. If `when:` is false, the step is marked `skipped` and we advance linearly.
- **`maxSteps`** — `steps_executed` increments on every dispatch. Exceeding `maxSteps` terminates the run with `status: "failed"` and reason `cycle_exceeded`.
- **Terminal** — step has no `next:` and is the last array element, and `success == true` → write `status: "completed"` and emit `{done: true}`.

Haiku never evaluates any of these. Every decision is pre-computed by the advancer procedure and handed to Haiku as a single tool dispatch.

## The `additionalContext` Dispatch Contract

The blob Haiku receives in `additionalContext` is strictly one of two shapes:

**Continue:**
```
<dispatch>
{
  "tool": "<Bash|Task|Skill|SlashCommand|AskUserQuestion>",
  "args": { /* exact tool argument shape */ },
  "todo_updates": [{"id": "…", "status": "completed|in_progress|pending"}],
  "done": false
}
</dispatch>
```

**Terminate:**
```
<dispatch>
{"done": true, "summary": "<one-line human summary>"}
</dispatch>
```

**Error (malformed state, procedure crash):**
```
<error>
<reason>…</reason>
</error>
```

Haiku's body prose instructs it to: execute the `tool` with the exact `args`; apply the `todo_updates`; on `done: true` print the summary and stop; on `<error>` stop and report the reason verbatim. Nothing else.

## Failure Handling and Observability (v1)

Same posture as the original spec:
- Detects: procedure/command non-zero exit, verify-procedure failure, explicit `when:` false → skip.
- Does NOT detect: refusals, wrong-but-plausible subagent output, timeouts, token exhaustion.
- Compensates via full observability in `events.jsonl`. The dashboard Runs view tails the log so users can *see* failures even when detection is absent. When a failure mode is worth auto-detecting, add a verify procedure to the relevant steps.

## Acceptance Criteria

- [ ] `commands/pipelines/run.md` lands with the specified frontmatter and body.
- [ ] `.claude/primitives/procedures/pipeline-advance.py` lands. Init-mode and advance-mode both pass fixture tests.
- [ ] `.claude/primitives/procedures/check-pipeline-narrowing.py` lands. Passing and failing narrowing cases both have fixtures.
- [ ] `hooks/pipeline-step-guard.sh`, `hooks/pipeline-observer.sh`, `hooks/pipeline-advancer.sh`, `hooks/pipeline-session-cleanup.sh` land and are registered in `hooks/hooks.json`.
- [ ] `feature-scaffold.pipeline.yaml` runs end-to-end via `/pipeline:run feature-scaffold` and produces a complete `state.json` + `events.jsonl`.
- [ ] Parallel-run isolation test passes (two concurrent `/pipeline:run` invocations, no collision).
- [ ] Narrowing-violation test: a pipeline with a `context.allowed-tools` entry the primitive did not declare is rejected by `check-pipeline-narrowing` at init.
- [ ] Retry test: a step with `maxRetries: 2` that fails 3× is correctly routed to `on_fail:` or terminated.
- [ ] `when:`-skip test: a step whose `when:` evaluates false is marked skipped and the run advances linearly past it.
- [ ] Haiku-reliability smoke test: the minimal-effort Haiku correctly dispatches the `tool`/`args` shape on every turn across a 10-step pipeline. (Flagged risk; expected to pass but verify before declaring Phase 3 done.)

## Open Questions Deferred to Post-v1

- **Refusal detection** — no automated detection; observability substitute.
- **Token budget enforcement** — `tool_post` events capture tokens but nothing enforces a budget.
- **Resumption of a crashed run** — state.json persists for forensics only.
- **Step-level timeouts** — a runaway step blocks the run until CC itself halts the session.
- **`input` step implementation** — the command body's AskUserQuestion path is declared in `allowed-tools` but not wired to the dispatch contract yet. First pipeline that needs `input` will drive the implementation.

## Related Work

- **Pipeline schema** at `docs/superpowers/specs/2026-04-14-ii-pipeline-schema-design.md` — input contract.
- **Hooks architecture** at `docs/codebase_docs/hooks-architecture.md` — the 8-concern breakdown. This runner spec's hook cut (guard + observer + advancer + cleanup) is the v1 subset; concerns 5/7/8 (context score, retry, DAG enforcement) are folded into the advancer procedure or deferred.
- **ii vision** at `docs/vision.md` — "Observability via hooks" commitment in Technical Architecture. Rationale for hooks-as-intelligence.
