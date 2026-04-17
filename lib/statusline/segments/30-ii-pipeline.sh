#!/usr/bin/env bash
# 30-ii-pipeline.sh — ii pipeline indicator with Nerd Font icon

{
  input="${II_STATUSLINE_INPUT:-}"
  dir=$(echo "$input" | jq -r '.workspace.current_dir // .cwd // empty' 2>/dev/null || true)
  ii_root="${dir:-.}"
  session_id=$(echo "$input" | jq -r '.session_id // empty' 2>/dev/null || true)
  ICON=$'\xef\x80\x98'   # U+F018  nf-fa-road

  if [[ -n "$session_id" && -d "${ii_root}/.ii/runs/${session_id}" ]]; then
    state_file="${ii_root}/.ii/runs/${session_id}/state.json"
    if [[ -f "$state_file" ]]; then
      status=$(jq -r '.status // ""' "$state_file" 2>/dev/null)
      if [[ "$status" == "running" ]]; then
        pipeline=$(jq -r '.pipeline // "pipeline"' "$state_file" 2>/dev/null)
        step=$(jq -r '.current_step // ""' "$state_file" 2>/dev/null)
        if [[ -n "$step" ]]; then
          printf '%s' $'\033[33m'"${ICON} ${pipeline} › ${step}"$'\033[0m'
        else
          printf '%s' $'\033[33m'"${ICON} ${pipeline}"$'\033[0m'
        fi
      fi
    fi
  fi
} 2>/dev/null || true
