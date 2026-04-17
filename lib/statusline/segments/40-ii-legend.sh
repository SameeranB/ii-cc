#!/usr/bin/env bash
# 40-ii-legend.sh — ii command legend formatted as a two-row table with columns
# Requires a Nerd Font v3 patched font in your terminal.

{
  GREY=$'\033[90m'
  CYAN=$'\033[38;5;039m'
  RESET=$'\033[0m'

  # Nerd Font icons — hex-encoded UTF-8 for bash 3.2 compatibility
  ICON_PM=$(printf '\xef\x83\xa7')      # U+F0E7  nf-fa-bolt
  ICON_DASH=$(printf '\xef\x84\x88')    # U+F108  nf-fa-desktop
  ICON_SKILL=$(printf '\xef\x84\xa1')   # U+F121  nf-fa-code
  ICON_PIPE=$(printf '\xef\x80\x98')    # U+F018  nf-fa-road
  ICON_IMPL=$(printf '\xef\x92\x89')    # U+F489  nf-oct-terminal
  ICON_AUTO=$(printf '\xef\x83\xab')    # U+F0EB  nf-fa-lightbulb_o

  SEP="${GREY}  |  ${RESET}"

  # cell <icon> <command> <cmd_width> <label> <label_width>
  # Nerd Font icons render 2 cols wide but count as 1 char — subtract 1 from cmd padding
  cell() {
    local icon="$1" cmd="$2" cmd_w="$3" label="$4" lbl_w="$5"
    local cmd_pad=$(( cmd_w - ${#cmd} - 1 ))
    local lbl_pad=$(( lbl_w - ${#label} ))
    [[ $cmd_pad -lt 0 ]] && cmd_pad=0
    [[ $lbl_pad -lt 0 ]] && lbl_pad=0
    printf '%s %s%-*s %s%-*s' \
      "${GREY}${icon}${RESET}" \
      "${CYAN}${cmd}${RESET}"   "$cmd_pad" "" \
      "${GREY}${label}${RESET}" "$lbl_pad" ""
  }

  c1=$(cell "$ICON_PM"    "/pm"              17 "Project Manager"  16)
  c2=$(cell "$ICON_DASH"  "/ii:dashboard"    17 "Dashboard"        16)
  c3=$(cell "$ICON_SKILL" "/ii:authoring-*"  17 "Author Primitive" 16)
  c4=$(cell "$ICON_PIPE"  "/ii:pipelines:*"  17 "Pipelines"        16)
  c5=$(cell "$ICON_IMPL"  "/ii:implement"    17 "Implement"        16)
  c6=$(cell "$ICON_AUTO"  "/ii:automation-manager" 17 "Automations"  16)

  printf '\n%s%s%s%s%s\n%s%s%s%s%s' \
    "$c1" "$SEP" "$c2" "$SEP" "$c3" \
    "$c4" "$SEP" "$c5" "$SEP" "$c6"
} 2>/dev/null || true
