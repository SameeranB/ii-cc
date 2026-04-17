#!/usr/bin/env bash
# 20-ii-refine.sh — ii refine mode indicator with Nerd Font icon

{
  input="${II_STATUSLINE_INPUT:-}"
  dir=$(echo "$input" | jq -r '.workspace.current_dir // .cwd // empty' 2>/dev/null || true)
  ii_root="${dir:-.}"
  ICON=$'\xee\xad\xa9'   # U+EB69  nf-cod-filter

  if [[ -f "${ii_root}/.ii/config/refine-mode" ]]; then
    printf '%s' $'\033[32m'"${ICON}"' REFINE ON'$'\033[0m'' '$'\033[90m''(/ii:refine to turn off)'$'\033[0m'
  else
    printf '%s' $'\033[90m'"${ICON}"' REFINE OFF (/ii:refine to turn on)'$'\033[0m'
  fi
} 2>/dev/null || true
