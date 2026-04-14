#!/usr/bin/env bash
# Example helper script — reference for scripts invoked from commands or hooks.
# Receives hook payload on stdin (JSON) for hook invocations.
# Exit 0 to allow, non-zero to block (for PreToolUse hooks).

set -euo pipefail

# Read stdin if present (hook payload)
payload="$(cat || true)"

# Replace with real logic. This example is a no-op that always allows.
exit 0
