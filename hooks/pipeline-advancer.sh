#!/usr/bin/env bash
# pipeline-advancer.sh (PostToolUse)
# Call pipeline-advance.py --advance after each tool dispatch and inject the result as additionalContext.

set -euo pipefail

input=$(cat)

session_id=$(echo "$input" | jq -r '.session_id // empty')
tool_name=$(echo "$input" | jq -r '.tool_name // empty')
tool_input=$(echo "$input" | jq -c '.tool_input // {}')
tool_response=$(echo "$input" | jq -c '.tool_response // {}')

if [[ -z "$session_id" ]]; then
  exit 0
fi

run_dir=".ii/runs/${session_id}"

# If run dir doesn't exist, not a pipeline run
if [[ ! -d "$run_dir" ]]; then
  exit 0
fi

# Task management calls are state mirrors, not step executions — never advance on them
if [[ "$tool_name" =~ ^(TaskCreate|TaskUpdate|TaskList|TaskGet)$ ]]; then
  exit 0
fi

# Write tool_input and tool_response to temp files
tool_input_file=$(mktemp)
tool_response_file=$(mktemp)

echo "$tool_input" > "$tool_input_file"
echo "$tool_response" > "$tool_response_file"

advance_script="${CLAUDE_PLUGIN_ROOT}/primitives/procedures/pipeline-advance.py"

# Call the advance script
advance_output=""
advance_stderr=""
advance_exit=0

advance_output=$(uv run "$advance_script" \
  --advance \
  --session "$session_id" \
  --tool-name "$tool_name" \
  --tool-input-file "$tool_input_file" \
  --tool-response-file "$tool_response_file" 2>"${tool_response_file}.err") || advance_exit=$?

if [[ -f "${tool_response_file}.err" ]]; then
  advance_stderr=$(cat "${tool_response_file}.err")
fi

# Clean up temp files
rm -f "$tool_input_file" "$tool_response_file" "${tool_response_file}.err"

if [[ "$advance_exit" -eq 0 ]]; then
  jq -n \
    --arg ctx "<dispatch>${advance_output}</dispatch>" \
    '{
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: $ctx
      }
    }'
else
  jq -n \
    --arg reason "$advance_stderr" \
    '{
      hookSpecificOutput: {
        hookEventName: "PostToolUse",
        additionalContext: ("<error><reason>" + $reason + "</reason></error>")
      }
    }'
fi

exit 0
