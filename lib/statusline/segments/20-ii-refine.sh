#!/usr/bin/env bash
# 20-ii-refine.sh — ii refine mode indicator
# Receives full stdin JSON via II_STATUSLINE_INPUT env var.

{
  input="${II_STATUSLINE_INPUT:-}"
  # workspace.current_dir is canonical; fall back to top-level cwd
  dir=$(echo "$input" | jq -r '.workspace.current_dir // .cwd // empty' 2>/dev/null || true)
  ii_root="${dir:-.}"
  if [[ -f "${ii_root}/.ii/config/refine-mode" ]]; then
    printf '%s' $'\033[32m◈ REFINE ON\033[0m \033[90m(/ii:refine to turn off)\033[0m'
  else
    printf '%s' $'\033[90m◈ REFINE OFF (/ii:refine to turn on)\033[0m'
  fi
} 2>/dev/null || true
