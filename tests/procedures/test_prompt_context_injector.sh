#!/usr/bin/env bash
# Test harness for prompt-context-injector.py
# Tests: no matches, filename hit, transcript windowing, cap at 5, malformed transcript

set -u

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PROCEDURE="$REPO_ROOT/.claude/primitives/procedures/prompt-context-injector.py"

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

# -----------------------------------------------------------------------
# Test 1: No matches — prompt with only stopwords against empty cwd
# -----------------------------------------------------------------------
OUTPUT=$(uv run "$PROCEDURE" \
  --prompt "the and for that with this" \
  --transcript-path "" \
  --cwd "$TMPDIR" 2>&1)
EXIT_CODE=$?

check "no-matches: exits 0" $([ "$EXIT_CODE" -eq 0 ] && echo 0 || echo 1)
check "no-matches: additionalContext is empty string" \
  $(echo "$OUTPUT" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if d.get('additionalContext','SENTINEL')=='' else 1)" && echo 0 || echo 1)

# -----------------------------------------------------------------------
# Test 2: Filename hit — fixture file, prompt references it
# -----------------------------------------------------------------------
mkdir -p "$TMPDIR/src/components"
cat > "$TMPDIR/src/components/DiscoveryTab.svelte" <<'FIXTURE'
<script>
  // DiscoveryTab component
  let items = [];
</script>

<div class="discovery-tab">
  {#each items as item}
    <p>{item.name}</p>
  {/each}
</div>
FIXTURE

OUTPUT=$(uv run "$PROCEDURE" \
  --prompt "fix the DiscoveryTab component" \
  --transcript-path "" \
  --cwd "$TMPDIR" 2>&1)
EXIT_CODE=$?

check "filename-hit: exits 0" $([ "$EXIT_CODE" -eq 0 ] && echo 0 || echo 1)
check "filename-hit: context contains DiscoveryTab.svelte" \
  $(echo "$OUTPUT" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if 'DiscoveryTab.svelte' in d.get('additionalContext','') else 1)" && echo 0 || echo 1)
check "filename-hit: context contains file content snippet" \
  $(echo "$OUTPUT" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if 'discovery-tab' in d.get('additionalContext','') else 1)" && echo 0 || echo 1)

# -----------------------------------------------------------------------
# Test 3: Transcript windowing — entity only in old messages (beyond last 10)
# -----------------------------------------------------------------------
TRANSCRIPT="$TMPDIR/session.jsonl"
> "$TRANSCRIPT"

# Create a file that only old messages reference
mkdir -p "$TMPDIR/src"
cat > "$TMPDIR/src/OldFeature.ts" <<'FIXTURE'
// OldFeature implementation
export function oldFeatureFunction() {}
FIXTURE

# Write 15 messages: OldFeature appears only in the first 5 (outside the 10-message window)
for i in $(seq 1 5); do
  echo '{"role":"user","content":"Tell me about OldFeature implementation"}' >> "$TRANSCRIPT"
done
for i in $(seq 6 15); do
  echo '{"role":"user","content":"something completely unrelated here"}' >> "$TRANSCRIPT"
done

OUTPUT=$(uv run "$PROCEDURE" \
  --prompt "what should I do next" \
  --transcript-path "$TRANSCRIPT" \
  --cwd "$TMPDIR" 2>&1)
EXIT_CODE=$?

check "transcript-window: exits 0" $([ "$EXIT_CODE" -eq 0 ] && echo 0 || echo 1)
check "transcript-window: OldFeature NOT in context (outside 10-msg window)" \
  $(echo "$OUTPUT" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if 'OldFeature' not in d.get('additionalContext','') else 1)" && echo 0 || echo 1)

# -----------------------------------------------------------------------
# Test 4: Cap at 5 files — 10 matching files, output has at most 5 snippets
# -----------------------------------------------------------------------
mkdir -p "$TMPDIR/src/widgets"
for i in $(seq 1 10); do
  echo "// Widget${i} component" > "$TMPDIR/src/widgets/Widget${i}.ts"
  echo "export class Widget${i} {}" >> "$TMPDIR/src/widgets/Widget${i}.ts"
done

OUTPUT=$(uv run "$PROCEDURE" \
  --prompt "review all Widget components" \
  --transcript-path "" \
  --cwd "$TMPDIR" 2>&1)
EXIT_CODE=$?

# Count how many "### src/widgets/Widget" headers appear
SNIPPET_COUNT=$(echo "$OUTPUT" | python3 -c "
import json, sys
d = json.load(sys.stdin)
ctx = d.get('additionalContext', '')
count = ctx.count('Widget')
# Count distinct file headers (### src/)
import re
headers = re.findall(r'### src/', ctx)
print(len(headers))
")

check "cap-5: exits 0" $([ "$EXIT_CODE" -eq 0 ] && echo 0 || echo 1)
check "cap-5: at most 5 file snippets returned" \
  $([ "${SNIPPET_COUNT:-0}" -le 5 ] && echo 0 || echo 1)

# -----------------------------------------------------------------------
# Test 5: Malformed transcript — garbage JSON lines → exits 0, best-effort context
# -----------------------------------------------------------------------
BAD_TRANSCRIPT="$TMPDIR/bad_session.jsonl"
cat > "$BAD_TRANSCRIPT" <<'EOF'
{this is not valid json at all
{"role":"user","content":"fix the DiscoveryTab please"}
another garbage line }{
{"role": "assistant", "content": "Sure, let me look at that."}
truncated: {"role":
EOF

OUTPUT=$(uv run "$PROCEDURE" \
  --prompt "fix the DiscoveryTab" \
  --transcript-path "$BAD_TRANSCRIPT" \
  --cwd "$TMPDIR" 2>&1)
EXIT_CODE=$?

check "malformed-transcript: exits 0 (no crash)" $([ "$EXIT_CODE" -eq 0 ] && echo 0 || echo 1)
check "malformed-transcript: additionalContext key present" \
  $(echo "$OUTPUT" | python3 -c "import json,sys; d=json.load(sys.stdin); exit(0 if 'additionalContext' in d else 1)" && echo 0 || echo 1)

# -----------------------------------------------------------------------
# Summary
# -----------------------------------------------------------------------
echo ""
echo "Results: $pass passed, $fail failed"

if [ ${#failures[@]} -gt 0 ]; then
  echo "Failed tests:"
  for f in "${failures[@]}"; do
    echo "  - $f"
  done
  exit 1
fi

exit 0
