#!/usr/bin/env bash
# statusline.sh — orchestrator: reads stdin JSON, runs segment scripts, joins output
# Register in settings.json:
#   "statusLine": {"type": "command", "command": "${CLAUDE_PLUGIN_ROOT}/lib/statusline/statusline.sh"}

export II_STATUSLINE_INPUT
II_STATUSLINE_INPUT=$(cat)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DISABLED_FILE="${SCRIPT_DIR}/disabled-segments"

is_disabled() {
  local name="$1"
  [[ -f "$DISABLED_FILE" ]] && grep -qxF "$name" "$DISABLED_FILE" 2>/dev/null
}

outputs=()

# Run built-in segments in glob order
for seg in "${SCRIPT_DIR}"/segments/*.sh; do
  [[ -f "$seg" ]] || continue
  name=$(basename "$seg")
  is_disabled "$name" && continue
  out=$(bash "$seg" 2>/dev/null || true)
  [[ -n "$out" ]] && outputs+=("$out")
done

# Run user segments in glob order (directory may not exist)
if [[ -d "${SCRIPT_DIR}/user-segments" ]]; then
  for seg in "${SCRIPT_DIR}"/user-segments/*.sh; do
    [[ -f "$seg" ]] || continue
    name=$(basename "$seg")
    is_disabled "$name" && continue
    out=$(bash "$seg" 2>/dev/null || true)
    [[ -n "$out" ]] && outputs+=("$out")
  done
fi

# Print each segment on its own line (newlines within a segment produce additional rows)
first=1
for part in "${outputs[@]}"; do
  if [[ "$first" -eq 1 ]]; then
    printf '%s' "$part"
    first=0
  else
    printf '\n%s' "$part"
  fi
done
