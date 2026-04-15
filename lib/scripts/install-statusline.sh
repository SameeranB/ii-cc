#!/usr/bin/env bash
# install-statusline.sh — additively update ~/.claude/settings.json with the statusLine
# pointing to this plugin's statusline.sh using an absolute path.
# Safe to run multiple times (idempotent).

set -euo pipefail

PLUGIN_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
STATUSLINE_SCRIPT="${PLUGIN_ROOT}/lib/statusline/statusline.sh"
SETTINGS_FILE="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/settings.json"

if ! command -v jq &>/dev/null; then
  echo "ERROR: jq is required but not found in PATH" >&2
  exit 1
fi

if [[ ! -f "$SETTINGS_FILE" ]]; then
  echo '{}' > "$SETTINGS_FILE"
fi

CURRENT=$(cat "$SETTINGS_FILE")
UPDATED=$(echo "$CURRENT" | jq \
  --arg cmd "$STATUSLINE_SCRIPT" \
  '.statusLine = {"type": "command", "command": $cmd}')

echo "$UPDATED" > "$SETTINGS_FILE"
echo "statusLine set to: $STATUSLINE_SCRIPT"
