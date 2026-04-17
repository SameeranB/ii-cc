# Implementation Plan: Pipeline Task-Mirror Fix

**Date:** 2026-04-16  
**Status:** Ready to implement  
**Scope:** Fix task-trigger conflation in the pipeline runner — tasks are a status mirror only, never an execution trigger.

---

## Problem

`pipeline-advancer.sh` (PostToolUse, matcher `.*`) fires after every tool call, including `TaskCreate` and `TaskUpdate`. During pipeline init, Haiku calls `TaskCreate` once per step (as instructed by `<todo-init>`). The advancer hook fires on each of those calls and incorrectly invokes `pipeline-advance.py --advance` against a task-creation event instead of a step-execution event. This conflates task management with pipeline advancement.

## Correct Architecture

**Haiku's role (four things, nothing more):**
1. Call `TaskCreate` once per step at init (as instructed by `<todo-init>`)
2. Execute the tool specified in each `<dispatch>` block (the actual step work)
3. Apply `todo_updates` via `TaskUpdate` as specified inside each `<dispatch>` (mechanical — no decision-making)
4. Print a step summary when `summarize_previous` is present

**Hook's role:**
- `pipeline-advancer.sh` is the sole authority on pipeline state transitions
- It reads the result of the **step tool** (not task management calls) and advances `state.json`
- It emits the next `<dispatch>` including `todo_updates` that tell Haiku which task statuses to set
- Haiku executes those `todo_updates` mechanically — it does not decide what state tasks should be in

**Why Haiku must still call TaskCreate/TaskUpdate:** CC model tools cannot be invoked from shell scripts. Hooks can only inject `additionalContext` for the model to act on. The model is the hand; the hook is the brain.

---

## Files to Read First

1. `hooks/pipeline-advancer.sh` — add the task-tool guard here
2. `skills/pipeline-run/SKILL.md` — tighten the agent prose to reflect the mechanical role
3. `.claude/primitives/procedures/pipeline-advance.py` — verify `--advance` mode does not need changes (it should already only care about the step tool response, not task tools)
4. `tests/procedures/test_pipeline_advance.sh` — add a test case confirming the advancer is not called (or no-ops) on task tool events

---

## Deliverables

### 1. `hooks/pipeline-advancer.sh` — add task-tool guard

After reading `tool_name` from the input JSON, add immediately after the run-dir check:

```bash
# Task management calls are state mirrors, not step executions — never advance on them
if [[ "$tool_name" =~ ^(TaskCreate|TaskUpdate|TaskList|TaskGet)$ ]]; then
  exit 0
fi
```

This must be placed **after** the `run_dir` existence check (so it only applies to active pipeline runs) and **before** the `uv run pipeline-advance.py --advance` call.

### 2. `skills/pipeline-run/SKILL.md` — tighten agent prose

In the "Your job" section, replace the existing task-management description with language that makes Haiku's mechanical role explicit:

- Remove any implication that Haiku decides what tasks to create or what states to set
- Make clear: Haiku creates tasks only as instructed by `<todo-init>`, applies `todo_updates` only as specified in `<dispatch>`, and never independently decides task state
- The hook is the authority; Haiku is the executor

Exact rewrite of the prose section:

```
You are executing pipeline `$ARGUMENTS`. The setup block above printed two tagged blocks:

1. A `<todo-init>` block containing a JSON object with a `tasks` array. **Before dispatching any tool, call TaskCreate once for each entry** — pass `id`, `content`, and `status` directly. Do this silently; do not narrate.
2. A `<dispatch>` block describing the **first tool dispatch**. Execute exactly that dispatch.

After every tool call, a hook will inject an `additionalContext` blob. It will be either:
- A `<dispatch>` block — apply any `todo_updates` via TaskUpdate **exactly as specified** (do not decide status yourself), then:
  - If the block contains `summarize_previous`: print a one-paragraph plain-language summary of that step's result to the user, then dispatch the next tool.
  - Otherwise: dispatch the next tool immediately.
- A `<dispatch>` block with `"done": true` — apply any `todo_updates`, print the `summary` field, and stop.
- An `<error>` block — stop and report the `reason` verbatim.

Never improvise. Never skip. Never decide what to do next or what task state to set — the hook tells you everything. If an `additionalContext` blob is malformed or absent after a tool call, stop and report the failure verbatim.
```

### 3. Verify `pipeline-advance.py --advance` needs no changes

Read `cmd_advance()` and confirm:
- It reads `--tool-name` from args and uses the step tool's response to determine outcome
- It does not have a guard against being called with task tool names (the hook fix in #1 means it will never be called with task tool names after this fix, but confirm there's no latent bug)
- No changes needed if the above is true; document in the PR that the procedure is clean

### 4. Add a unit test

In `tests/procedures/test_pipeline_advance.sh` or a new test file `tests/hooks/test_pipeline_advancer.sh`:

Add a test case that simulates the advancer hook being invoked with `tool_name = "TaskCreate"` against an active run directory, and asserts that:
- The hook exits 0
- The hook produces no `additionalContext` output (empty or no stdout)
- `state.json` is unchanged

---

## Constraints

- Do not change the `<todo-init>` contract — Haiku still calls TaskCreate at init, this is correct
- Do not remove `TaskCreate` or `TaskUpdate` from `allowed-tools` in the skill — they must stay
- Do not change `pipeline-advance.py --init` mode
- Do not change `pipeline-advance.py --advance` mode unless you find a bug in step 3
- The `pipeline-observer.sh` hook also fires on `.*` — it may also need the same task-tool guard if it logs task tool calls into `events.jsonl` (check and add if so — task management events should not appear as pipeline step events in the event log)

---

## Update Docs After Implementation

After all changes are verified:
- Run `/ii:update-docs` to sync `docs/current-state.md`
- Mark the "Task-trigger conflation fix" item done in the Phase 3 section
