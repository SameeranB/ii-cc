#!/usr/bin/env bash
# Test harness for validate-pipeline.py
# Every fixture under tests/fixtures/pipelines/ named valid-* must exit 0.
# Every fixture named invalid-* must exit 2.
# Any other exit code is a test failure.

set -u

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PROCEDURE="$REPO_ROOT/.claude/primitives/procedures/validate-pipeline.py"
FIXTURE_DIR="$REPO_ROOT/tests/fixtures/pipelines"

pass=0
fail=0
failures=()

for fixture in "$FIXTURE_DIR"/*.pipeline.yaml; do
  base="$(basename "$fixture")"
  case "$base" in
    valid-*)   expected=0 ;;
    invalid-*) expected=2 ;;
    *)         echo "SKIP: $base (unknown prefix)"; continue ;;
  esac

  uv run "$PROCEDURE" "$fixture" >/tmp/validate_pipeline_stdout 2>/tmp/validate_pipeline_stderr
  actual=$?

  if [ "$actual" -eq "$expected" ]; then
    pass=$((pass+1))
    echo "PASS: $base (exit $actual)"
  else
    fail=$((fail+1))
    failures+=("$base: expected exit $expected, got $actual")
    echo "FAIL: $base — expected exit $expected, got $actual"
    echo "  stdout: $(cat /tmp/validate_pipeline_stdout)"
    echo "  stderr: $(cat /tmp/validate_pipeline_stderr)"
  fi
done

echo
echo "Results: $pass passed, $fail failed"
if [ "$fail" -gt 0 ]; then
  echo "Failures:"
  for f in "${failures[@]}"; do
    echo "  - $f"
  done
  exit 1
fi
exit 0
