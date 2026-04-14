#!/usr/bin/env bash
# pipeline-session-cleanup.sh (SessionEnd)
# Clean up bridge file and finalize events.jsonl if the run was aborted.

set -euo pipefail

input=$(cat)

session_id=$(echo "$input" | jq -r '.session_id // empty')

if [[ -z "$session_id" ]]; then
  exit 0
fi

# Remove bridge file
rm -f "/tmp/pipeline-${session_id}.config.json"

state_file=".ii/runs/${session_id}/state.json"

if [[ ! -f "$state_file" ]]; then
  exit 0
fi

status=$(jq -r '.status // "unknown"' "$state_file")

if [[ "$status" == "running" ]]; then
  # Update status to aborted
  tmp=$(mktemp)
  jq '.status = "aborted"' "$state_file" > "$tmp" && mv "$tmp" "$state_file"

  # Append aborted event to events.jsonl
  events_file=".ii/runs/${session_id}/events.jsonl"
  ts=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  echo "{\"ts\":\"${ts}\",\"event\":\"run_aborted\"}" >> "$events_file"
fi

exit 0
