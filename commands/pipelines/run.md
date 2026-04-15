---
description: Execute an ii pipeline from .ii/pipelines/<name>.pipeline.yaml
argument-hint: <pipeline_name> [args...]
model: Haiku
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

## Setup (executes before Haiku's first turn)

!PIPELINE_PATH=".ii/pipelines/${1}.pipeline.yaml"; [ -f "$PIPELINE_PATH" ] || PIPELINE_PATH="${CLAUDE_PLUGIN_ROOT}/pipelines/${1}.pipeline.yaml"; uv run ${CLAUDE_PLUGIN_ROOT}/.claude/primitives/procedures/check-pipeline-narrowing.py --pipeline "$PIPELINE_PATH"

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
