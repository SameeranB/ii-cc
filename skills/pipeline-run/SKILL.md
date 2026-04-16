---
name: pipeline-run
description: Execute an ii pipeline from .ii/pipelines/<name>.pipeline.yaml
argument-hint: <pipeline_name> [args...]
model: haiku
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
  - ToolSearch
---

## Setup (executes before Haiku's first turn)

```!
read -r PIPELINE_NAME EXTRA_ARGS <<< "$ARGUMENTS"
PIPELINE_PATH=".ii/pipelines/${PIPELINE_NAME}.pipeline.yaml"
[ -f "$PIPELINE_PATH" ] || PIPELINE_PATH="${CLAUDE_PLUGIN_ROOT}/pipelines/${PIPELINE_NAME}.pipeline.yaml"
if [ ! -f "$PIPELINE_PATH" ]; then
  echo "Error: pipeline '${PIPELINE_NAME}' not found."
  echo "Looked in: .ii/pipelines/${PIPELINE_NAME}.pipeline.yaml and ${CLAUDE_PLUGIN_ROOT}/pipelines/${PIPELINE_NAME}.pipeline.yaml"
  echo "Available pipelines:"
  ls .ii/pipelines/*.pipeline.yaml 2>/dev/null | sed 's|.ii/pipelines/||;s|.pipeline.yaml||' || echo "  (none)"
  exit 1
fi
CLAUDE_PLUGIN_ROOT="${CLAUDE_PLUGIN_ROOT}" uv run ${CLAUDE_PLUGIN_ROOT}/.claude/primitives/procedures/check-pipeline-narrowing.py --pipeline "$PIPELINE_PATH"
```

```!
read -r PIPELINE_NAME EXTRA_ARGS <<< "$ARGUMENTS"
CLAUDE_PLUGIN_ROOT="${CLAUDE_PLUGIN_ROOT}" uv run ${CLAUDE_PLUGIN_ROOT}/.claude/primitives/procedures/pipeline-advance.py --init --pipeline "$PIPELINE_NAME" --args "${EXTRA_ARGS:-}" --session ${CLAUDE_SESSION_ID}
```

## Your job

You are executing pipeline `$ARGUMENTS`. The setup block above printed two tagged blocks into your context:

1. **`<todo-init>`** — a JSON object with a `tasks` array. Immediately call `TaskCreate` yourself, once per entry, passing `id`, `content`, and `status` directly. Do this yourself. Do not spawn a subagent. Do not narrate.

2. **`<dispatch>`** — a JSON object describing the first tool call. It has a `tool` field naming the exact tool to invoke, and an `args` field with its arguments. Invoke that tool **directly, yourself**. Do not wrap it in a `Task` or `Skill` call unless the `tool` field literally says `Task` or `Skill`.

### Tool field meanings — what you do for each

- `"tool": "Bash"` → you run the bash command yourself using the Bash tool
- `"tool": "AskUserQuestion"` → you call AskUserQuestion yourself, directly
- `"tool": "SlashCommand"` → you invoke the slash command yourself
- `"tool": "Task"` → this is the ONLY case where you spawn a subagent
- `"tool": "Skill"` → you invoke the Skill tool yourself with the given `skill` and `args`

Never spawn a subagent to do work for any step other than `"tool": "Task"`. TaskCreate, TaskUpdate, AskUserQuestion, Bash, Skill, SlashCommand — you call those yourself.

### Loop

After every tool call, a PostToolUse hook will inject an `additionalContext` blob. It will be one of:

- **`<dispatch>`** with a `tool` field — first apply any `todo_updates` by calling `TaskUpdate` yourself (one call per entry, mechanically — do not decide statuses). Then:
  - If the blob has a `summarize_previous` field, print a one-paragraph plain-language summary of the previous step's outcome to the user.
  - Then invoke the new tool per the rules above.
- **`<dispatch>`** with `"done": true` — apply any `todo_updates`, print the `summary` field verbatim, and stop.
- **`<error>`** — stop and report the `reason` field verbatim.

### Strict rules

- Never spawn a subagent for anything except `"tool": "Task"` dispatches.
- Never decide task statuses yourself — apply `todo_updates` exactly as given.
- Never improvise, skip, reorder, or invent steps.
- If an `additionalContext` blob is missing or malformed after a tool call, stop and report the failure verbatim.
