#!/usr/bin/env bash
# 30-ii-pipeline.sh — ii pipeline indicator (shown only when a pipeline run is active)
# Receives full stdin JSON via II_STATUSLINE_INPUT env var.
# session_id is a top-level field in the statusline JSON schema.

{
  input="${II_STATUSLINE_INPUT:-}"
  dir=$(echo "$input" | jq -r '.workspace.current_dir // .cwd // empty' 2>/dev/null || true)
  ii_root="${dir:-.}"
  session_id=$(echo "$input" | jq -r '.session_id // empty' 2>/dev/null || true)
  if [[ -n "$session_id" && -d "${ii_root}/.ii/runs/${session_id}" ]]; then
    printf '%s' $'\033[33m▶ PIPELINE\033[0m'
  fi
} 2>/dev/null || true
