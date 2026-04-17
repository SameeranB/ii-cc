#!/usr/bin/env bash
# 40-ii-automations.sh — open automation suggestion count indicator

{
  input="${II_STATUSLINE_INPUT:-}"
  dir=$(echo "$input" | jq -r '.workspace.current_dir // .cwd // empty' 2>/dev/null || true)
  ii_root="${dir:-.}"
  suggestions_file="${ii_root}/docs/recommended-automations.md"

  [[ -f "$suggestions_file" ]] || exit 0

  # Count ### [ entries under ## Open Suggestions section only.
  # Use awk: enter counting mode on "## Open Suggestions", exit on next ## heading.
  count=$(awk '
    /^## Open Suggestions/ { in_section=1; next }
    in_section && /^## / { exit }
    in_section && /^### \[/ { count++ }
    END { print count+0 }
  ' "$suggestions_file")

  [[ "$count" -ge 1 ]] && printf '%s' $'\033[33m'"◈ ${count} automations"$'\033[0m'
} 2>/dev/null || true
