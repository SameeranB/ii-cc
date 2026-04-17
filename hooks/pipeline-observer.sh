#!/usr/bin/env bash
# pipeline-observer.sh (PreToolUse + PostToolUse)
# Append tool events to .ii/runs/<session_id>/events.jsonl in the consuming project.

set -euo pipefail

input=$(cat)

session_id=$(echo "$input" | jq -r '.session_id // empty')
tool_name=$(echo "$input" | jq -r '.tool_name // empty')
hook_event_name=$(echo "$input" | jq -r '.hook_event_name // empty')

if [[ -z "$session_id" ]]; then
  exit 0
fi

events_file=".ii/runs/${session_id}/events.jsonl"

# If events file doesn't exist, not a pipeline run
if [[ ! -f "$events_file" ]]; then
  exit 0
fi

# Task management calls are state mirrors, not step executions — never log them as pipeline events
if [[ "$tool_name" =~ ^(TaskCreate|TaskUpdate|TaskList|TaskGet)$ ]]; then
  exit 0
fi

# Get current step from state
state_file=".ii/runs/${session_id}/state.json"
current_step="unknown"
if [[ -f "$state_file" ]]; then
  current_step=$(jq -r '.current_step // "unknown"' "$state_file")
fi

ts=$(date -u +%Y-%m-%dT%H:%M:%SZ)

if [[ "$hook_event_name" == "PreToolUse" ]]; then
  echo "{\"ts\":\"${ts}\",\"event\":\"tool_pre\",\"tool\":\"${tool_name}\",\"step_id\":\"${current_step}\"}" >> "$events_file"
elif [[ "$hook_event_name" == "PostToolUse" ]]; then
  echo "{\"ts\":\"${ts}\",\"event\":\"tool_post\",\"tool\":\"${tool_name}\",\"step_id\":\"${current_step}\",\"duration_ms\":0}" >> "$events_file"
fi

exit 0
