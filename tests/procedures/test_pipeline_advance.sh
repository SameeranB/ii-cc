#!/usr/bin/env bash
# Test harness for pipeline-advance.py
# Tests: init mode, advance (success), advance (retry), advance (when skip)

set -u

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PROCEDURE="$REPO_ROOT/primitives/procedures/pipeline-advance.py"
export CLAUDE_PLUGIN_ROOT="$REPO_ROOT"
FIXTURE_DIR="$REPO_ROOT/tests/fixtures/pipelines"

pass=0
fail=0
failures=()

check() {
  local name="$1"
  local condition="$2"
  if [ "$condition" -eq 0 ]; then
    pass=$((pass+1))
    echo "PASS: $name"
  else
    fail=$((fail+1))
    failures+=("$name")
    echo "FAIL: $name"
  fi
}

# Create a temp working dir to simulate project root
TMPDIR="$(mktemp -d)"
trap 'rm -rf "$TMPDIR"' EXIT

# Set up pipeline dir
mkdir -p "$TMPDIR/.ii/pipelines"

# -----------------------------------------------------------------------
# Fixture pipeline: two-step procedure pipeline
# -----------------------------------------------------------------------
cat > "$TMPDIR/.ii/pipelines/two-step.pipeline.yaml" <<'EOF'
name: two-step
version: 1
maxSteps: 10
steps:
  - id: step_a
    type: procedure
    procedure: noop
    args: "hello"
  - id: step_b
    type: skill
    skill: my-skill
    prompt: "Do ${ARGUMENTS}"
EOF

SESSION="test-session-001"

# -----------------------------------------------------------------------
# Test 1: init mode produces todo-init and dispatch blocks
# -----------------------------------------------------------------------
cd "$TMPDIR"
OUTPUT=$(uv run "$PROCEDURE" --init --pipeline two-step --args "world" --session "$SESSION" 2>&1)
EXIT_CODE=$?

check "init exits 0" $([ "$EXIT_CODE" -eq 0 ] && echo 0 || echo 1)
check "init outputs <todo-init>" $(echo "$OUTPUT" | grep -q '<todo-init>' && echo 0 || echo 1)
check "init outputs </todo-init>" $(echo "$OUTPUT" | grep -q '</todo-init>' && echo 0 || echo 1)
check "init outputs <dispatch>" $(echo "$OUTPUT" | grep -q '<dispatch>' && echo 0 || echo 1)
check "init outputs </dispatch>" $(echo "$OUTPUT" | grep -q '</dispatch>' && echo 0 || echo 1)
check "init dispatch has tool Bash" $(echo "$OUTPUT" | grep -q '"tool": "Bash"' && echo 0 || echo 1)
check "init state.json created" $([ -f "$TMPDIR/.ii/runs/$SESSION/state.json" ] && echo 0 || echo 1)

# Verify state contents
STATE=$(cat "$TMPDIR/.ii/runs/$SESSION/state.json")
check "state has pipeline name" $(echo "$STATE" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['pipeline']=='two-step' else 1)" && echo 0 || echo 1)
check "state has session_id" $(echo "$STATE" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['session_id']=='$SESSION' else 1)" && echo 0 || echo 1)
check "state current_step is step_a" $(echo "$STATE" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['current_step']=='step_a' else 1)" && echo 0 || echo 1)
check "state status is running" $(echo "$STATE" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['status']=='running' else 1)" && echo 0 || echo 1)
check "state args is world" $(echo "$STATE" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['args']=='world' else 1)" && echo 0 || echo 1)
check "state max_steps is 10" $(echo "$STATE" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['max_steps']==10 else 1)" && echo 0 || echo 1)

# Bridge file should be empty object (step_a has no context)
BRIDGE="/tmp/pipeline-$SESSION.config.json"
check "bridge file created" $([ -f "$BRIDGE" ] && echo 0 || echo 1)
check "bridge is empty object for no-context step" $(python3 -c "import json; d=json.loads(open('$BRIDGE').read()); exit(0 if d=={} else 1)" && echo 0 || echo 1)

# -----------------------------------------------------------------------
# Test 2: advance mode — successful tool response advances to step_b
# -----------------------------------------------------------------------
cd "$TMPDIR"
TOOL_INPUT_FILE="$TMPDIR/tool_input.json"
TOOL_RESPONSE_FILE="$TMPDIR/tool_response.json"
echo '{}' > "$TOOL_INPUT_FILE"
cat > "$TOOL_RESPONSE_FILE" <<'EOF'
{
  "is_error": false,
  "content": "procedure complete\nexit: 0"
}
EOF

OUTPUT2=$(uv run "$PROCEDURE" --advance --session "$SESSION" \
  --tool-name "Bash" \
  --tool-input-file "$TOOL_INPUT_FILE" \
  --tool-response-file "$TOOL_RESPONSE_FILE" 2>&1)
EXIT_CODE2=$?

check "advance exits 0" $([ "$EXIT_CODE2" -eq 0 ] && echo 0 || echo 1)
check "advance outputs <dispatch>" $(echo "$OUTPUT2" | grep -q '<dispatch>' && echo 0 || echo 1)
# Should NOT be done yet
check "advance is not done" $(echo "$OUTPUT2" | python3 -c "
import sys, json, re
txt = sys.stdin.read()
m = re.search(r'<dispatch>(.*?)</dispatch>', txt, re.DOTALL)
if not m: sys.exit(1)
d = json.loads(m.group(1))
sys.exit(0 if not d.get('done') else 1)
" && echo 0 || echo 1)
check "advance next tool is Skill" $(echo "$OUTPUT2" | grep -q '"tool": "Skill"' && echo 0 || echo 1)

STATE2=$(cat "$TMPDIR/.ii/runs/$SESSION/state.json")
check "advance state current_step is step_b" $(echo "$STATE2" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['current_step']=='step_b' else 1)" && echo 0 || echo 1)
check "advance step_a marked success" $(echo "$STATE2" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['state']['step_a']['success'] else 1)" && echo 0 || echo 1)

# -----------------------------------------------------------------------
# Test 3: advance mode — completing last step terminates pipeline
# -----------------------------------------------------------------------
cd "$TMPDIR"
cat > "$TOOL_RESPONSE_FILE" <<'EOF'
{
  "is_error": false,
  "content": ""
}
EOF

OUTPUT3=$(uv run "$PROCEDURE" --advance --session "$SESSION" \
  --tool-name "Skill" \
  --tool-input-file "$TOOL_INPUT_FILE" \
  --tool-response-file "$TOOL_RESPONSE_FILE" 2>&1)
EXIT_CODE3=$?

check "final advance exits 0" $([ "$EXIT_CODE3" -eq 0 ] && echo 0 || echo 1)
check "final advance emits done=true" $(echo "$OUTPUT3" | python3 -c "
import sys, json, re
txt = sys.stdin.read()
m = re.search(r'<dispatch>(.*?)</dispatch>', txt, re.DOTALL)
if not m: sys.exit(1)
d = json.loads(m.group(1))
sys.exit(0 if d.get('done') else 1)
" && echo 0 || echo 1)

STATE3=$(cat "$TMPDIR/.ii/runs/$SESSION/state.json")
check "final state status is completed" $(echo "$STATE3" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['status']=='completed' else 1)" && echo 0 || echo 1)
check "final state completed_at is set" $(echo "$STATE3" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['completed_at'] else 1)" && echo 0 || echo 1)

# -----------------------------------------------------------------------
# Test 4: retry semantics — failure increments retry count and re-dispatches same step
# -----------------------------------------------------------------------
mkdir -p "$TMPDIR/.ii/pipelines"
cat > "$TMPDIR/.ii/pipelines/retry-test.pipeline.yaml" <<'EOF'
name: retry-test
version: 1
steps:
  - id: flaky
    type: procedure
    procedure: noop
    maxRetries: 2
  - id: done_step
    type: procedure
    procedure: done
EOF

SESSION2="test-session-002"
cd "$TMPDIR"
uv run "$PROCEDURE" --init --pipeline retry-test --args "" --session "$SESSION2" > /dev/null 2>&1

# First failure
cat > "$TOOL_RESPONSE_FILE" <<'EOF'
{"is_error": true, "content": ""}
EOF
OUTPUT4=$(uv run "$PROCEDURE" --advance --session "$SESSION2" \
  --tool-name "Bash" \
  --tool-input-file "$TOOL_INPUT_FILE" \
  --tool-response-file "$TOOL_RESPONSE_FILE" 2>&1)
EXIT4=$?

check "retry: first failure exits 0" $([ "$EXIT4" -eq 0 ] && echo 0 || echo 1)
STATE4=$(cat "$TMPDIR/.ii/runs/$SESSION2/state.json")
check "retry: retry_counts[flaky]=1" $(echo "$STATE4" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['retry_counts'].get('flaky')==1 else 1)" && echo 0 || echo 1)
check "retry: current_step still flaky" $(echo "$STATE4" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['current_step']=='flaky' else 1)" && echo 0 || echo 1)

# -----------------------------------------------------------------------
# Test 5: when: false → step skipped
# -----------------------------------------------------------------------
cat > "$TMPDIR/.ii/pipelines/when-test.pipeline.yaml" <<'EOF'
name: when-test
version: 1
steps:
  - id: first
    type: procedure
    procedure: noop
  - id: skipped
    type: procedure
    procedure: skipped
    when:
      step: first
      success: false
  - id: last
    type: skill
    skill: finalizer
    prompt: "done"
EOF

SESSION3="test-session-003"
cd "$TMPDIR"
uv run "$PROCEDURE" --init --pipeline when-test --args "" --session "$SESSION3" > /dev/null 2>&1

# Successful completion of first step
cat > "$TOOL_RESPONSE_FILE" <<'EOF'
{"is_error": false, "content": "exit: 0"}
EOF
OUTPUT5=$(uv run "$PROCEDURE" --advance --session "$SESSION3" \
  --tool-name "Bash" \
  --tool-input-file "$TOOL_INPUT_FILE" \
  --tool-response-file "$TOOL_RESPONSE_FILE" 2>&1)
EXIT5=$?

check "when-skip: exits 0" $([ "$EXIT5" -eq 0 ] && echo 0 || echo 1)
STATE5=$(cat "$TMPDIR/.ii/runs/$SESSION3/state.json")
check "when-skip: current_step is last (skipped jumped over)" $(echo "$STATE5" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['current_step']=='last' else 1)" && echo 0 || echo 1)
check "when-skip: skipped step marked skipped" $(echo "$STATE5" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d['state'].get('skipped',{}).get('skipped') else 1)" && echo 0 || echo 1)
check "when-skip: dispatch is Skill for last" $(echo "$OUTPUT5" | grep -q '"tool": "Skill"' && echo 0 || echo 1)

# -----------------------------------------------------------------------
# Summary
# -----------------------------------------------------------------------
echo ""
echo "Results: $pass passed, $fail failed"
if [ "${#failures[@]}" -gt 0 ]; then
  echo "Failed tests:"
  for f in "${failures[@]}"; do
    echo "  - $f"
  done
  exit 1
fi
exit 0
