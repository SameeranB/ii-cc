#!/usr/bin/env bash
# prompt-enricher.sh (UserPromptSubmit)
# Inject codebase context for entities referenced in the user's prompt.
# No-op unless .ii/config/refine-mode exists in the project cwd.

set -euo pipefail

input=$(cat)
cwd=$(echo "$input" | jq -r '.cwd // empty')

# Project-scoped toggle: check cwd, NOT $CLAUDE_PLUGIN_ROOT
[[ -n "$cwd" && -f "${cwd}/.ii/config/refine-mode" ]] || exit 0

prompt=$(echo "$input" | jq -r '.prompt // empty')
transcript_path=$(echo "$input" | jq -r '.transcript_path // empty')

[[ -z "$prompt" ]] && exit 0

injector="${CLAUDE_PLUGIN_ROOT}/.claude/primitives/procedures/prompt-context-injector.py"

# Never let this hook block the user's message. Any failure → silent no-op.
output=$(uv run "$injector" \
  --prompt "$prompt" \
  --transcript-path "$transcript_path" \
  --cwd "$cwd" 2>/dev/null) || exit 0

ctx=$(echo "$output" | jq -r '.additionalContext // empty' 2>/dev/null) || exit 0
[[ -z "$ctx" ]] && exit 0

jq -n \
  --arg ctx "$ctx" \
  '{hookSpecificOutput: {hookEventName: "UserPromptSubmit", additionalContext: $ctx}}'

exit 0
