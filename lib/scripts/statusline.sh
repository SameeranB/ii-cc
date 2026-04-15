#!/usr/bin/env bash
# statusline.sh — composite ii statusline indicator (p10k-inspired)
# Shows: user@host  dir  git  [model]  ctx%  vim  |  ◈ REFINE  ▶ PIPELINE
# Register once in settings.json:
#   "statusLine": {"type": "command", "command": "${CLAUDE_PLUGIN_ROOT}/lib/scripts/statusline.sh"}

input=$(cat)

# --- Colors (ANSI) ---
RESET=$'\033[0m'
RED=$'\033[38;5;160m'
ORANGE=$'\033[38;5;180m'
YELLOW=$'\033[38;5;178m'
GREEN=$'\033[38;5;106m'
CYAN=$'\033[38;5;039m'
MAGENTA=$'\033[38;5;068m'
GREY=$'\033[90m'

# Base info
user=$(whoami)
hostname=$(hostname -s)
dir=$(echo "$input" | jq -r '.workspace.current_dir // empty' 2>/dev/null || true)
model=$(echo "$input" | jq -r '.model.display_name // empty' 2>/dev/null || true)
used=$(echo "$input" | jq -r '.context_window.used_percentage // empty' 2>/dev/null || true)
vim_mode=$(echo "$input" | jq -r '.vim.mode // empty' 2>/dev/null || true)

# Shorten directory: replace $HOME with ~
short_dir="${dir/#$HOME/\~}"

# Git info (non-blocking)
git_part=""
if [[ -n "$dir" ]] && git -C "$dir" rev-parse --git-dir --no-optional-locks > /dev/null 2>&1; then
  branch=$(git -C "$dir" --no-optional-locks symbolic-ref --short HEAD 2>/dev/null \
           || git -C "$dir" --no-optional-locks rev-parse --short HEAD 2>/dev/null)
  git_status=$(git -C "$dir" --no-optional-locks status --porcelain 2>/dev/null)
  staged_count=$(echo "$git_status" | grep -c '^[MADRCU]' 2>/dev/null || true)
  unstaged=$(echo "$git_status" | grep -c '^.[^ ]' 2>/dev/null || true)
  untracked=$(echo "$git_status" | grep -c '^??' 2>/dev/null || true)
  flags=""
  [[ "$staged_count" -gt 0 ]] && flags="${flags}${YELLOW}+${RESET}"
  [[ "$unstaged" -gt 0 ]] && flags="${flags}${RED}!${RESET}"
  [[ "$untracked" -gt 0 ]] && flags="${flags}${GREY}?${RESET}"
  git_part=" ${GREY}on${RESET} ${MAGENTA}${branch}${RESET}${flags}"
fi

# Context window with color thresholds
ctx_part=""
if [ -n "$used" ]; then
  used_int=$(printf '%.0f' "$used")
  if [[ "$used_int" -ge 80 ]]; then ctx_color="$RED"
  elif [[ "$used_int" -ge 50 ]]; then ctx_color="$YELLOW"
  else ctx_color="$GREEN"; fi
  ctx_part=" ${GREY}ctx:${RESET}${ctx_color}${used_int}%${RESET}"
fi

# Vim mode (mirrors p10k vi_mode segment)
vim_part=""
if [[ -n "$vim_mode" ]]; then
  case "$vim_mode" in
    NORMAL)   vim_part=" ${GREEN}[N]${RESET}" ;;
    INSERT)   vim_part=" ${CYAN}[I]${RESET}" ;;
    VISUAL)   vim_part=" ${MAGENTA}[V]${RESET}" ;;
    OVERTYPE) vim_part=" ${ORANGE}[O]${RESET}" ;;
    *)        vim_part=" ${GREY}[${vim_mode}]${RESET}" ;;
  esac
fi

base="${ORANGE}${user}${RESET}${GREY}@${RESET}${ORANGE}${hostname}${RESET}  ${CYAN}${short_dir}${RESET}${git_part}  ${GREY}[${model}]${RESET}${ctx_part}${vim_part}"

printf '%s' "$base"

# ii indicators — optional, all failures silently ignored
{
  ii_root="${dir:-.}"
  indicators=()
  if [[ -f "${ii_root}/.ii/config/refine-mode" ]] 2>/dev/null; then
    indicators+=($'\033[32m◈ REFINE ON\033[0m \033[90m(/ii:refine to turn off)\033[0m')
  else
    indicators+=($'\033[90m◈ REFINE OFF (/ii:refine to turn on)\033[0m')
  fi
  session_id=$(echo "$input" | jq -r '.session_id // empty' 2>/dev/null || true)
  [[ -n "$session_id" && -d "${ii_root}/.ii/runs/${session_id}" ]] 2>/dev/null && \
    indicators+=($'\033[33m▶ PIPELINE\033[0m')
  indicator_str=$(IFS=' · '; printf '%s' "${indicators[*]}")
  printf '  |  %s' "$indicator_str"
} 2>/dev/null || true
