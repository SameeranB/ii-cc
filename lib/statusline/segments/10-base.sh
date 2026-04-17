#!/usr/bin/env bash
# 10-base.sh — base info segment with Nerd Font icons and progress bar
# Receives full stdin JSON via II_STATUSLINE_INPUT env var.
# Requires a Nerd Font v3 patched font in your terminal.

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

# --- Nerd Font icons (v3) — hex-encoded UTF-8 for bash 3.2 compatibility ---
ICON_FOLDER=$'\xee\x97\xbf'    # U+E5FF  nf-custom-folder
ICON_BRANCH=$'\xee\x82\xa0'    # U+E0A0  nf-pl-branch
ICON_MODEL=$'\xef\x84\xb5'     # U+F135  nf-fa-rocket
ICON_VIM=$'\xee\x98\xab'       # U+E62B  nf-custom-vim
ICON_AGENT=$'\xef\x91\x84'     # U+F444  nf-fa-user_secret
ICON_WORKTREE=$'\xee\xae\x9d'  # U+EB9D  nf-cod-git_compare

# workspace.current_dir is canonical; fall back to top-level cwd
dir=$(echo "$input" | jq -r '.workspace.current_dir // .cwd // empty' 2>/dev/null || true)
model=$(echo "$input" | jq -r '.model.display_name // empty' 2>/dev/null || true)
used=$(echo "$input" | jq -r '.context_window.used_percentage // empty' 2>/dev/null || true)
vim_mode=$(echo "$input" | jq -r '.vim.mode // empty' 2>/dev/null || true)
worktree=$(echo "$input" | jq -r '.workspace.git_worktree // empty' 2>/dev/null || true)
exceeds=$(echo "$input" | jq -r '.exceeds_200k_tokens // false' 2>/dev/null || true)
agent_name=$(echo "$input" | jq -r '.agent.name // empty' 2>/dev/null || true)

# Directory name only
short_dir=$(basename "${dir:-.}")

# --- Git info (non-blocking) ---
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
  [[ "$unstaged" -gt 0 ]]     && flags="${flags}${RED}!${RESET}"
  [[ "$untracked" -gt 0 ]]    && flags="${flags}${GREY}?${RESET}"
  git_part="    ${GREY}${ICON_BRANCH}${RESET} ${MAGENTA}${branch}${RESET}${flags}"
fi

# --- Worktree ---
worktree_part=""
[[ -n "$worktree" ]] && worktree_part=" ${GREY}${ICON_WORKTREE} ${worktree}${RESET}"

# --- Context progress bar (8 blocks wide) ---
ctx_part=""
if [[ -n "$used" ]]; then
  used_int=$(printf '%.0f' "$used")
  if   [[ "$exceeds" == "true" || "$used_int" -ge 80 ]]; then bar_color="$RED"
  elif [[ "$used_int" -ge 50 ]]; then bar_color="$YELLOW"
  else bar_color="$GREEN"; fi

  total_blocks=8
  filled=$(( used_int * total_blocks / 100 ))
  empty=$(( total_blocks - filled ))
  bar=""
  for (( i=0; i<filled; i++ )); do bar="${bar}█"; done
  for (( i=0; i<empty;  i++ )); do bar="${bar}░"; done

  overflow=""
  [[ "$exceeds" == "true" ]] && overflow="${RED}!${RESET}"
  ctx_part="    ${bar_color}${bar}${RESET}${GREY} ${used_int}%${RESET}${overflow}"
fi

# --- Vim mode ---
vim_part=""
if [[ -n "$vim_mode" ]]; then
  case "$vim_mode" in
    NORMAL)   vim_part=" ${GREEN}${ICON_VIM} N${RESET}" ;;
    INSERT)   vim_part=" ${CYAN}${ICON_VIM} I${RESET}" ;;
    VISUAL)   vim_part=" ${MAGENTA}${ICON_VIM} V${RESET}" ;;
    OVERTYPE) vim_part=" ${ORANGE}${ICON_VIM} O${RESET}" ;;
    *)        vim_part=" ${GREY}${ICON_VIM} ${vim_mode}${RESET}" ;;
  esac
fi

# --- Agent ---
agent_part=""
[[ -n "$agent_name" ]] && agent_part=" ${YELLOW}${ICON_AGENT} ${agent_name}${RESET}"

# --- Row 2: refine + pipeline indicators ---
ICON_REFINE=$'\xee\xad\xa9'  # U+EB69  nf-cod-filter
ICON_PIPE=$'\xef\x80\x98'    # U+F018  nf-fa-road
ii_root="${dir:-.}"
session_id=$(echo "$input" | jq -r '.session_id // empty' 2>/dev/null || true)

if [[ -f "${ii_root}/.ii/config/refine-mode" ]] 2>/dev/null; then
  refine_row="${GREEN}${ICON_REFINE} REFINE ON${RESET} ${GREY}(/ii:refine to turn off)${RESET}"
else
  refine_row="${GREY}${ICON_REFINE} REFINE OFF (/ii:refine to turn on)${RESET}"
fi
if [[ -n "$session_id" && -d "${ii_root}/.ii/runs/${session_id}" ]] 2>/dev/null; then
  refine_row="${refine_row}  |  ${YELLOW}${ICON_PIPE} PIPELINE${RESET}"
fi

printf '%s\n%s' \
  "${CYAN}${ICON_FOLDER} ${short_dir}${RESET}${git_part}${worktree_part}    ${GREY}${ICON_MODEL} ${model}${RESET}${ctx_part}${vim_part}${agent_part}" \
  "${refine_row}"
