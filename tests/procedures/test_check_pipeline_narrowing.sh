#!/bin/bash
# test_check_pipeline_narrowing.sh — tests for check-pipeline-narrowing.py validator

set -euo pipefail

# Resolve the ii plugin root
II_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SCRIPT="${II_ROOT}/.claude/primitives/procedures/check-pipeline-narrowing.py"

# Track test results
TESTS_PASSED=0
TESTS_FAILED=0

test_case() {
    local name="$1"
    local pipeline="$2"
    local expected_exit="$3"
    local expected_output_pattern="$4"

    echo -n "Test: $name ... "

    # Run the script and capture output + exit code
    cd "$II_ROOT"
    output=""
    exit_code=0
    output=$(python3 "$SCRIPT" --pipeline "$pipeline" 2>&1) || exit_code=$?

    # Check exit code
    if [[ $exit_code -ne $expected_exit ]]; then
        echo "FAILED"
        echo "  Expected exit code: $expected_exit, got: $exit_code"
        echo "  Output: $output"
        ((TESTS_FAILED++))
        return 0
    fi

    # Check output pattern if specified
    if [[ -n "$expected_output_pattern" ]]; then
        if ! echo "$output" | grep -q "$expected_output_pattern"; then
            echo "FAILED"
            echo "  Expected output matching: $expected_output_pattern"
            echo "  Got: $output"
            ((TESTS_FAILED++))
            return 0
        fi
    fi

    echo "PASSED"
    ((TESTS_PASSED++))
    return 0
}

# Test 1: Pipeline with no context blocks should pass
test_case \
    "no context blocks" \
    "tests/fixtures/pipelines/narrowing-no-context.pipeline.yaml" \
    0 \
    "OK"

# Test 2: Pipeline whose context.allowed-tools is a valid subset should pass
test_case \
    "valid subset of allowed-tools" \
    "tests/fixtures/pipelines/narrowing-valid-subset.pipeline.yaml" \
    0 \
    "OK"

# Test 3: Pipeline that adds a tool not in the primitive should exit 2
test_case \
    "tool not in primitive allowed-tools" \
    "tests/fixtures/pipelines/narrowing-invalid-tool.pipeline.yaml" \
    2 \
    "narrowing violation"

# Test 4: Pipeline where the primitive has no allowed-tools frontmatter should pass
test_case \
    "primitive with no allowed-tools restriction" \
    "tests/fixtures/pipelines/narrowing-no-allowed-tools.pipeline.yaml" \
    0 \
    "OK"

# Test 5: Non-existent pipeline should exit 1 (internal error)
test_case \
    "non-existent pipeline file" \
    "tests/fixtures/pipelines/does-not-exist.pipeline.yaml" \
    1 \
    "internal error"

# Summary
echo ""
echo "================================"
echo "Tests passed: $TESTS_PASSED"
echo "Tests failed: $TESTS_FAILED"
echo "================================"

if [[ $TESTS_FAILED -gt 0 ]]; then
    exit 1
else
    exit 0
fi
