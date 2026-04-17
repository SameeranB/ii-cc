#!/usr/bin/env bash
# Smoke tests for pipeline hooks

set -euo pipefail

HOOKS_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../hooks" && pwd)"
PASS=0
FAIL=0

pass() { echo "  PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "  FAIL: $1"; FAIL=$((FAIL+1)); }

# Setup: use a temp dir as CWD so we don't pollute the repo
WORK_DIR=$(mktemp -d)
trap 'rm -rf "$WORK_DIR"' EXIT
cd "$WORK_DIR"

SESSION="test-smoke-$$"

echo ""
echo "=== pipeline-step-guard.sh ==="

# Test 1: No bridge file → exit 0 silently (no output)
output=$(echo '{"session_id":"'"$SESSION"'","tool_name":"Bash"}' | "$HOOKS_DIR/pipeline-step-guard.sh" 2>&1)
if [[ -z "$output" ]]; then
  pass "no bridge file → silent exit 0"
else
  fail "no bridge file → expected no output, got: $output"
fi

# Test 2: Bridge file exists but is {} → exit 0 silently
echo '{}' > "/tmp/pipeline-${SESSION}.config.json"
output=$(echo '{"session_id":"'"$SESSION"'","tool_name":"Bash"}' | "$HOOKS_DIR/pipeline-step-guard.sh" 2>&1)
if [[ -z "$output" ]]; then
  pass "bridge file is {} → silent exit 0"
else
  fail "bridge file is {} → expected no output, got: $output"
fi
rm -f "/tmp/pipeline-${SESSION}.config.json"

# Test 3: Bridge with allowed_tools, disallowed tool → deny response
echo '{"step_id":"step-1","allowed_tools":["Read","Glob"]}' > "/tmp/pipeline-${SESSION}.config.json"
output=$(echo '{"session_id":"'"$SESSION"'","tool_name":"Bash"}' | "$HOOKS_DIR/pipeline-step-guard.sh" 2>&1)
decision=$(echo "$output" | jq -r '.hookSpecificOutput.permissionDecision // empty' 2>/dev/null)
if [[ "$decision" == "deny" ]]; then
  pass "disallowed tool → deny response"
else
  fail "disallowed tool → expected deny, got: $output"
fi
rm -f "/tmp/pipeline-${SESSION}.config.json"

# Test 4: Bridge with allowed_tools, allowed tool → silent exit 0
echo '{"step_id":"step-1","allowed_tools":["Bash","Read"]}' > "/tmp/pipeline-${SESSION}.config.json"
output=$(echo '{"session_id":"'"$SESSION"'","tool_name":"Bash"}' | "$HOOKS_DIR/pipeline-step-guard.sh" 2>&1)
if [[ -z "$output" ]]; then
  pass "allowed tool → silent exit 0"
else
  fail "allowed tool → expected no output, got: $output"
fi
rm -f "/tmp/pipeline-${SESSION}.config.json"

echo ""
echo "=== pipeline-advancer.sh ==="

# Test 5: No run dir → exit 0 silently
output=$(echo '{"session_id":"'"$SESSION"'","tool_name":"Bash","tool_input":{},"tool_response":{}}' | "$HOOKS_DIR/pipeline-advancer.sh" 2>&1)
if [[ -z "$output" ]]; then
  pass "no run dir → silent exit 0"
else
  fail "no run dir → expected no output, got: $output"
fi

echo ""
echo "=== pipeline-advancer.sh — task-tool guard ==="

# Test 5b: TaskCreate with active run dir → exit 0 silently, state.json unchanged
mkdir -p ".ii/runs/${SESSION}"
echo '{"pipeline":"test","session_id":"'"$SESSION"'","current_step":"step_a","status":"running","state":{},"retry_counts":{},"steps_executed":0,"max_steps":50}' > ".ii/runs/${SESSION}/state.json"
state_before=$(cat ".ii/runs/${SESSION}/state.json")
output=$(echo '{"session_id":"'"$SESSION"'","tool_name":"TaskCreate","tool_input":{},"tool_response":{}}' | "$HOOKS_DIR/pipeline-advancer.sh" 2>&1)
state_after=$(cat ".ii/runs/${SESSION}/state.json")
if [[ -z "$output" ]]; then
  pass "TaskCreate with active run dir → no additionalContext output"
else
  fail "TaskCreate with active run dir → expected no output, got: $output"
fi
if [[ "$state_before" == "$state_after" ]]; then
  pass "TaskCreate with active run dir → state.json unchanged"
else
  fail "TaskCreate with active run dir → state.json was modified unexpectedly"
fi
rm -rf ".ii/runs/${SESSION}"

# Test 5c: TaskUpdate with active run dir → exit 0 silently, state.json unchanged
mkdir -p ".ii/runs/${SESSION}"
echo '{"pipeline":"test","session_id":"'"$SESSION"'","current_step":"step_a","status":"running","state":{},"retry_counts":{},"steps_executed":0,"max_steps":50}' > ".ii/runs/${SESSION}/state.json"
state_before=$(cat ".ii/runs/${SESSION}/state.json")
output=$(echo '{"session_id":"'"$SESSION"'","tool_name":"TaskUpdate","tool_input":{},"tool_response":{}}' | "$HOOKS_DIR/pipeline-advancer.sh" 2>&1)
state_after=$(cat ".ii/runs/${SESSION}/state.json")
if [[ -z "$output" ]]; then
  pass "TaskUpdate with active run dir → no additionalContext output"
else
  fail "TaskUpdate with active run dir → expected no output, got: $output"
fi
if [[ "$state_before" == "$state_after" ]]; then
  pass "TaskUpdate with active run dir → state.json unchanged"
else
  fail "TaskUpdate with active run dir → state.json was modified unexpectedly"
fi
rm -rf ".ii/runs/${SESSION}"

echo ""
echo "=== pipeline-observer.sh ==="

# Test 6: No events.jsonl → exit 0 silently
output=$(echo '{"session_id":"'"$SESSION"'","tool_name":"Bash","hook_event_name":"PreToolUse"}' | "$HOOKS_DIR/pipeline-observer.sh" 2>&1)
if [[ -z "$output" ]]; then
  pass "no events.jsonl → silent exit 0"
else
  fail "no events.jsonl → expected no output, got: $output"
fi

# Test 7: events.jsonl exists → appends pre event
mkdir -p ".ii/runs/${SESSION}"
touch ".ii/runs/${SESSION}/events.jsonl"
echo '{"session_id":"'"$SESSION"'","tool_name":"Bash","hook_event_name":"PreToolUse"}' | "$HOOKS_DIR/pipeline-observer.sh" 2>&1
line=$(tail -1 ".ii/runs/${SESSION}/events.jsonl")
event=$(echo "$line" | jq -r '.event // empty' 2>/dev/null)
if [[ "$event" == "tool_pre" ]]; then
  pass "events.jsonl exists → appends tool_pre"
else
  fail "events.jsonl exists → expected tool_pre event, got: $line"
fi

# Test 8: PostToolUse appends tool_post
echo '{"session_id":"'"$SESSION"'","tool_name":"Read","hook_event_name":"PostToolUse"}' | "$HOOKS_DIR/pipeline-observer.sh" 2>&1
line=$(tail -1 ".ii/runs/${SESSION}/events.jsonl")
event=$(echo "$line" | jq -r '.event // empty' 2>/dev/null)
if [[ "$event" == "tool_post" ]]; then
  pass "PostToolUse → appends tool_post"
else
  fail "PostToolUse → expected tool_post event, got: $line"
fi

# Test 8b: TaskCreate with events.jsonl → does not append to event log
count_before=$(wc -l < ".ii/runs/${SESSION}/events.jsonl")
echo '{"session_id":"'"$SESSION"'","tool_name":"TaskCreate","hook_event_name":"PostToolUse"}' | "$HOOKS_DIR/pipeline-observer.sh" 2>&1
count_after=$(wc -l < ".ii/runs/${SESSION}/events.jsonl")
if [[ "$count_before" == "$count_after" ]]; then
  pass "TaskCreate → not logged as pipeline step event"
else
  fail "TaskCreate → expected no new event line, but count changed from $count_before to $count_after"
fi

# Test 8c: TaskUpdate with events.jsonl → does not append to event log
count_before=$(wc -l < ".ii/runs/${SESSION}/events.jsonl")
echo '{"session_id":"'"$SESSION"'","tool_name":"TaskUpdate","hook_event_name":"PreToolUse"}' | "$HOOKS_DIR/pipeline-observer.sh" 2>&1
count_after=$(wc -l < ".ii/runs/${SESSION}/events.jsonl")
if [[ "$count_before" == "$count_after" ]]; then
  pass "TaskUpdate → not logged as pipeline step event"
else
  fail "TaskUpdate → expected no new event line, but count changed from $count_before to $count_after"
fi

echo ""
echo "=== pipeline-session-cleanup.sh ==="

# Test 9: No session state → exits 0, removes bridge file
echo '{"session_id":"'"$SESSION"'"}' > "/tmp/pipeline-${SESSION}.config.json"
echo '{"session_id":"'"$SESSION"'"}' | "$HOOKS_DIR/pipeline-session-cleanup.sh" 2>&1
if [[ ! -f "/tmp/pipeline-${SESSION}.config.json" ]]; then
  pass "no state.json → exits 0, removes bridge file"
else
  fail "no state.json → bridge file should have been removed"
fi

# Test 10: State with status=running → aborted + event appended
mkdir -p ".ii/runs/${SESSION}"
echo '{"status":"running","current_step":"step-1"}' > ".ii/runs/${SESSION}/state.json"
touch ".ii/runs/${SESSION}/events.jsonl"
echo '{"session_id":"'"$SESSION"'"}' | "$HOOKS_DIR/pipeline-session-cleanup.sh" 2>&1
new_status=$(jq -r '.status' ".ii/runs/${SESSION}/state.json" 2>/dev/null)
last_event=$(tail -1 ".ii/runs/${SESSION}/events.jsonl" | jq -r '.event // empty' 2>/dev/null)
if [[ "$new_status" == "aborted" && "$last_event" == "run_aborted" ]]; then
  pass "running status → aborted + run_aborted event"
else
  fail "running status → expected aborted status and run_aborted event, got status=$new_status event=$last_event"
fi

# Test 11: State with status=completed → no change
echo '{"status":"completed","current_step":"step-1"}' > ".ii/runs/${SESSION}/state.json"
echo '{}' > ".ii/runs/${SESSION}/events.jsonl"
echo '{"session_id":"'"$SESSION"'"}' | "$HOOKS_DIR/pipeline-session-cleanup.sh" 2>&1
status_after=$(jq -r '.status' ".ii/runs/${SESSION}/state.json" 2>/dev/null)
if [[ "$status_after" == "completed" ]]; then
  pass "completed status → no change"
else
  fail "completed status → expected completed status unchanged, got: $status_after"
fi

echo ""
echo "=== Results ==="
echo "PASS: $PASS  FAIL: $FAIL"

if [[ "$FAIL" -gt 0 ]]; then
  exit 1
fi
exit 0
