#!/usr/bin/env bash
# 10-base.sh — base info segment: user@host  dir  git  [model]  ctx%  vim
# Receives full stdin JSON via II_STATUSLINE_INPUT env var.

input="${II_STATUSLINE_INPUT:-}"

# --- Colors (ANSI) ---
RESET=$'\033[0m'
RED=$'\033[38;5;160m'
ORANGE=$'\033[38;5;180m'
YELLOW=$'\033[38;5;178m'
GREEN=$'\033[38;5;106m'
CYAN=$'\033[38;5;039m'
MAGENTA=$'\033[38;5;068m'
GREY=$'\033[90m'

user=$(whoami)
hostname=$(hostname -s)
# workspace.current_dir is canonical; fall back to top-level cwd
dir=$(echo "$input" | jq -r '.workspace.current_dir // .cwd // empty' 2>/dev/null || true)
model=$(echo "$input" | jq -r '.model.display_name // empty' 2>/dev/null || true)
used=$(echo "$input" | jq -r '.context_window.used_percentage // empty' 2>/dev/null || true)
vim_mode=$(echo "$input" | jq -r '.vim.mode // empty' 2>/dev/null || true)
worktree=$(echo "$input" | jq -r '.workspace.git_worktree // empty' 2>/dev/null || true)
exceeds=$(echo "$input" | jq -r '.exceeds_200k_tokens // false' 2>/dev/null || true)
agent_name=$(echo "$input" | jq -r '.agent.name // empty' 2>/dev/null || true)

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

# Worktree indicator
worktree_part=""
[[ -n "$worktree" ]] && worktree_part=" ${GREY}[wt:${worktree}]${RESET}"

# Context window with color thresholds; warn if exceeding 200k
ctx_part=""
if [[ -n "$used" ]]; then
  used_int=$(printf '%.0f' "$used")
  if [[ "$exceeds" == "true" || "$used_int" -ge 80 ]]; then ctx_color="$RED"
  elif [[ "$used_int" -ge 50 ]]; then ctx_color="$YELLOW"
  else ctx_color="$GREEN"; fi
  ctx_part=" ${GREY}ctx:${RESET}${ctx_color}${used_int}%${RESET}"
  [[ "$exceeds" == "true" ]] && ctx_part="${ctx_part}${RED}!${RESET}"
fi

# Vim mode (mirrors p10k vi_mode segment; documented values: NORMAL, INSERT)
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

# Agent indicator
agent_part=""
[[ -n "$agent_name" ]] && agent_part=" ${YELLOW}@${agent_name}${RESET}"

printf '%s' "${ORANGE}${user}${RESET}${GREY}@${RESET}${ORANGE}${hostname}${RESET}  ${CYAN}${short_dir}${RESET}${git_part}${worktree_part}  ${GREY}[${model}]${RESET}${ctx_part}${vim_part}${agent_part}"
