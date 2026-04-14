#!/usr/bin/env bash
# pipeline-step-guard.sh (PreToolUse)
# Gate-keeps tool calls to the current step's narrowed allowlist.

set -euo pipefail

input=$(cat)

session_id=$(echo "$input" | jq -r '.session_id // empty')
tool_name=$(echo "$input" | jq -r '.tool_name // empty')

# If no session_id or tool_name, nothing to do
if [[ -z "$session_id" || -z "$tool_name" ]]; then
  exit 0
fi

bridge_file="/tmp/pipeline-${session_id}.config.json"

# If bridge file doesn't exist, no restriction in force
if [[ ! -f "$bridge_file" ]]; then
  exit 0
fi

bridge=$(cat "$bridge_file")

# If bridge is empty or {}, no restriction
if [[ -z "$bridge" || "$bridge" == "{}" ]]; then
  exit 0
fi

# Check if allowed_tools key is present and non-empty
allowed_tools=$(echo "$bridge" | jq -r '.allowed_tools // empty')

if [[ -z "$allowed_tools" || "$allowed_tools" == "null" || "$allowed_tools" == "[]" ]]; then
  exit 0
fi

step_id=$(echo "$bridge" | jq -r '.step_id // "unknown"')

# Check if tool_name is in the allowed_tools list
is_allowed=$(echo "$bridge" | jq -r --arg tool "$tool_name" '.allowed_tools | index($tool) != null')

if [[ "$is_allowed" == "false" ]]; then
  jq -n \
    --arg tool "$tool_name" \
    --arg step "$step_id" \
    '{
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: ("Tool " + $tool + " is not allowed in current pipeline step " + $step)
      }
    }'
fi

exit 0
