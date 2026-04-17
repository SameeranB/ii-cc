---
name: authoring-statusline
description: >
  Use when the user wants to add a custom statusline segment, disable or re-enable
  an existing segment, remove a segment, configure the statusline, create a new
  indicator for their Claude Code status bar, or understand what fields are available
  in the statusline JSON input.
  Do not use for: general Claude Code settings changes unrelated to the statusline,
  or debugging the Claude Code UI.
allowed-tools: [Read, Write, Edit, Glob, Grep, Bash]
model: sonnet
effort: low
user-invocable: true
---

# Authoring Statusline Segments

The ii statusline is a composable shell script system. The orchestrator at
`${CLAUDE_PLUGIN_ROOT}/lib/statusline/statusline.sh` reads stdin JSON once,
exports it as `$II_STATUSLINE_INPUT`, runs each segment script, and joins
non-empty outputs with `  |  `.

## Architecture

```
lib/statusline/
  statusline.sh          ← orchestrator (registered in settings.json)
  disabled-segments      ← newline-separated filenames to skip (optional)
  segments/              ← built-in segments, run in glob (numeric) order
    10-base.sh           ← user@host  dir  git  [model]  ctx%  vim
    20-ii-refine.sh      ← ◈ REFINE indicator
    30-ii-pipeline.sh    ← ▶ PIPELINE indicator (active runs only)
  user-segments/         ← user-authored segments, run after built-ins
    *.sh
```

Segments are run in filename glob order — prefix with `NN-` to control position.

## Adding a User Segment

Create a file in `${CLAUDE_PLUGIN_ROOT}/lib/statusline/user-segments/`:

```bash
#!/usr/bin/env bash
# NN-my-segment.sh — description

{
  input="${II_STATUSLINE_INPUT:-}"
  # Extract what you need from $input using jq
  value=$(echo "$input" | jq -r '.some.field // empty' 2>/dev/null || true)
  [[ -n "$value" ]] && printf '%s' "MY LABEL: ${value}"
} 2>/dev/null || true
```

After creating the file, make it executable: `chmod +x path/to/segment.sh`

**Segment contract:**
- Read input from `$II_STATUSLINE_INPUT` (env var set by orchestrator) — never read stdin directly
- Print non-empty output to stdout to appear in the statusline; print nothing to be omitted
- Wrap all logic in `{ ... } 2>/dev/null || true` — segments must be silent on failure
- Use ANSI escapes for color: `$'\033[32m'` green, `$'\033[90m'` grey, `$'\033[0m'` reset
- **Multi-line output**: a single segment can output multiple rows with `printf '%s\n%s' "row1" "row2"` — each `\n` becomes a new statusline row
- **macOS / bash 3.2 compatibility**: avoid `declare -A` (associative arrays) — macOS ships with bash 3.2 which does not support them. Use `grep -qxF` for set membership checks instead

## Modifying a Built-in Segment

Built-in segments live in `${CLAUDE_PLUGIN_ROOT}/lib/statusline/segments/` and can be edited directly to change their output. Edit the file in place — the orchestrator runs the current version on each invocation. Common modifications: removing a field from the output string, changing color thresholds, adding a new field from the JSON input.

Prefer editing over disabling when you want to keep the segment's core purpose but change what it shows.

## Disabling a Built-in Segment

Add the segment filename (basename only) to `lib/statusline/disabled-segments`:

```
# lib/statusline/disabled-segments
20-ii-refine.sh
```

One filename per line. Lines starting with `#` are ignored. The file is optional —
if it doesn't exist, all segments run.

## Re-enabling a Segment

Remove the filename from `lib/statusline/disabled-segments`, or delete the file
entirely if it's empty.

## Removing a User Segment

Delete the file from `user-segments/`. Built-in segments under `segments/` should
be disabled (via `disabled-segments`) rather than deleted, so plugin updates don't
break the directory.

## Available JSON Fields

All fields extracted via `jq -r '.field // empty'`. Use `// empty` or `// "default"`
to guard against nulls.

| Field | Type | Notes |
|---|---|---|
| `.workspace.current_dir` | string | Current working dir (canonical) |
| `.cwd` | string | Fallback for `.workspace.current_dir` |
| `.workspace.git_worktree` | string? | Git worktree name; absent in main tree |
| `.workspace.added_dirs[]` | array | Dirs added via `/add-dir` |
| `.model.display_name` | string | e.g. `"Opus"`, `"Sonnet"` |
| `.model.id` | string | Full model ID |
| `.context_window.used_percentage` | number? | 0–100; null before first API call |
| `.context_window.context_window_size` | number | Usually 200000 |
| `.exceeds_200k_tokens` | bool | True when context overflows 200k |
| `.cost.total_cost_usd` | number | Session cost in USD |
| `.cost.total_lines_added` | number | Lines added this session |
| `.cost.total_lines_removed` | number | Lines removed this session |
| `.rate_limits.five_hour.used_percentage` | number? | Claude.ai Pro/Max only |
| `.rate_limits.five_hour.resets_at` | number? | Unix epoch seconds |
| `.rate_limits.seven_day.used_percentage` | number? | Claude.ai Pro/Max only |
| `.vim.mode` | string? | `"NORMAL"` or `"INSERT"`; absent unless vim mode on |
| `.agent.name` | string? | Agent name; absent unless `--agent` flag used |
| `.session_id` | string | Unique session UUID |
| `.session_name` | string? | Custom name from `--name`; absent if not set |
| `.version` | string | Claude Code version |
| `.worktree.name` | string? | Active worktree name; absent outside worktrees |
| `.worktree.original_cwd` | string? | Dir before entering worktree |

## Worked Example — Cost Segment

```bash
#!/usr/bin/env bash
# 40-cost.sh — show session cost when non-trivial

{
  GREY=$'\033[90m'
  RESET=$'\033[0m'
  input="${II_STATUSLINE_INPUT:-}"
  cost=$(echo "$input" | jq -r '.cost.total_cost_usd // empty' 2>/dev/null || true)
  [[ -z "$cost" ]] && exit 0
  # Only show if cost > $0.001
  show=$(echo "$cost" | awk '{print ($1 > 0.001) ? "yes" : ""}')
  [[ -z "$show" ]] && exit 0
  printf '%s' "${GREY}\$$(printf '%.3f' "$cost")${RESET}"
} 2>/dev/null || true
```

Save to `user-segments/40-cost.sh`, then `chmod +x` it.

## Worked Example — Rate Limit Warning

```bash
#!/usr/bin/env bash
# 50-rate-limit.sh — warn when 5-hour rate limit is high

{
  RED=$'\033[38;5;160m'
  YELLOW=$'\033[38;5;178m'
  RESET=$'\033[0m'
  input="${II_STATUSLINE_INPUT:-}"
  pct=$(echo "$input" | jq -r '.rate_limits.five_hour.used_percentage // empty' 2>/dev/null || true)
  [[ -z "$pct" ]] && exit 0
  pct_int=$(printf '%.0f' "$pct")
  if [[ "$pct_int" -ge 80 ]]; then
    printf '%s' "${RED}rate:${pct_int}%${RESET}"
  elif [[ "$pct_int" -ge 50 ]]; then
    printf '%s' "${YELLOW}rate:${pct_int}%${RESET}"
  fi
} 2>/dev/null || true
```

## Rendering Capabilities

**What works:**
- ANSI 256-color and truecolor (`\033[38;5;NNNm`, `\033[38;2;R;G;Bm`)
- Unicode: block elements `█▓░`, box-drawing `┤├─`, braille `⠿`, emoji
- Nerd Font / Powerline glyphs (`` `` etc.) — font-dependent, works if terminal has the font
- OSC 8 hyperlinks: `\033]8;;URL\a TEXT \033]8;;\a` — supported in iTerm2, Kitty, WezTerm; not Terminal.app
- Multiple rows per segment via `\n` in output

**What does not work:**
- Right-alignment or centering — no positioning API; output is always left-to-right
- Querying terminal width from within a segment script
- Images (sixel, iTerm inline, Kitty image protocol)
- Sub-second refresh — minimum `refreshInterval` is 1 second

**refreshInterval**: add to `settings.json` to poll on a timer (e.g. for a clock segment):
```json
"statusLine": {"type": "command", "command": "...", "refreshInterval": 5}
```

## Testing a Segment

```bash
# Pipe mock JSON directly to test
TEST='{"workspace":{"current_dir":"/your/project"},"model":{"display_name":"Sonnet"},"context_window":{"used_percentage":40},"cost":{"total_cost_usd":0.012}}'
export II_STATUSLINE_INPUT="$TEST"
bash lib/statusline/user-segments/40-cost.sh

# Or test the full orchestrator
echo "$TEST" | bash lib/statusline/statusline.sh | sed 's/\x1b\[[0-9;]*m//g'
```

## Registering the Statusline (if not already done)

```bash
bash "${CLAUDE_PLUGIN_ROOT}/lib/scripts/install-statusline.sh"
```

This writes the `statusLine` key into `~/.claude/settings.json`. Safe to re-run.
