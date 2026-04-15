---
last_updated: 2026-04-15T00:00:00Z
last_commit: 4a4496f
---

# Claude Code Statusline

Reference for using the Claude Code statusline feature in ii hooks, commands, and primitives.

## What it is

A configurable status bar rendered below the Claude Code input prompt. Runs a shell command and displays its stdout. Updates after each assistant message, permission mode change, and vim mode toggle.

## Configuration

Add to `settings.json` (user-level or project-level):

```json
{
  "statusLine": {
    "type": "command",
    "command": "/path/to/statusline.sh",
    "padding": 2,
    "refreshInterval": 5
  }
}
```

| Field | Required | Description |
|-------|----------|-------------|
| `type` | yes | Must be `"command"` |
| `command` | yes | Shell command or script path. Supports env vars. |
| `padding` | no | Extra horizontal padding in characters (default: 0) |
| `refreshInterval` | no | Also re-run every N seconds (minimum: 1). Without this, only event-driven. |

`${CLAUDE_PLUGIN_ROOT}` expands correctly in the `command` field, making plugin-shipped statusline scripts portable:

```json
"command": "${CLAUDE_PLUGIN_ROOT}/hooks/statusline.sh"
```

## Input

The statusline command receives a JSON object on **stdin** with ~30 fields including:

```json
{
  "model": { "display_name": "claude-sonnet-4-6" },
  "workspace": "/path/to/project",
  "cost": { "session_total_usd": 0.042 },
  "context_window": { "used": 12400, "total": 200000 },
  "permission_mode": "default"
}
```

Discard stdin with `cat > /dev/null` if you don't need it.

## Output

Plain text to **stdout** — CC displays exactly what you print.

- Multiple `echo` calls → multiple rows
- Empty output → nothing shown (clean statusline)
- ANSI escape codes supported for color:
  - `\033[32m` green, `\033[33m` yellow, `\033[31m` red, `\033[0m` reset
- OSC 8 hyperlinks supported (iTerm2, Kitty, WezTerm)

## Update triggers

Runs automatically after:
- Each assistant message
- Permission mode change
- Vim mode toggle

**Debounced at 300ms** — rapid changes are batched into one execution.

With `refreshInterval` set, also runs on that timer during idle periods. Useful for external state (e.g., checking a file that changes outside CC).

## Pattern: file-sentinel toggle indicator

A common pattern in ii — a feature writes a sentinel file to signal its state; the statusline reads it:

```bash
#!/usr/bin/env bash
cat > /dev/null  # discard stdin

if [[ -f ".ii/config/refine-mode" ]]; then
  printf '\033[32m◈ REFINE\033[0m'
fi
# Outputs nothing when off
```

Sentinel file conventions used in ii:
- `.ii/config/<feature-name>` — project-scoped toggle (checked against `cwd`)
- `/tmp/<feature>-<session_id>` — session-scoped (cleared on SessionEnd)

## Pattern: composite statusline

When multiple ii features want statusline indicators, compose them in one script:

```bash
#!/usr/bin/env bash
input=$(cat)
parts=()

# Refine mode indicator
[[ -f ".ii/config/refine-mode" ]] && parts+=('\033[32m◈ REFINE\033[0m')

# Active pipeline run indicator
session_id=$(echo "$input" | jq -r '.session_id // empty')
[[ -n "$session_id" && -d ".ii/runs/${session_id}" ]] && parts+=('\033[33m▶ PIPELINE\033[0m')

# Print joined with separator
if [[ ${#parts[@]} -gt 0 ]]; then
  printf '%s' "$(IFS=' · '; echo "${parts[*]}")"
fi
```

## Limitations

- Cannot be set programmatically from a hook or command — requires manual `settings.json` edit (or `/update-config` skill invocation)
- `refreshInterval` minimum is 1 second — not suitable for sub-second polling
- No length limit documented, but keep output short (one line, <60 chars) to avoid layout issues

## ii composable statusline primitive (`lib/statusline/`)

ii ships `lib/statusline/` as a composable primitive — a structured replacement for a single monolithic statusline script. Landed 2026-04-16.

**Structure:**
- `lib/statusline/statusline.sh` — orchestrator. Reads stdin once, exports it as `$II_STATUSLINE_INPUT`, then sources each enabled segment in lexicographic order and collects their output.
- `lib/statusline/10-base.sh` — base segment: user, working dir, model, context percentage.
- `lib/statusline/20-ii-refine.sh` — refine-mode indicator (reads `.ii/config/refine-mode` sentinel).
- `lib/statusline/30-ii-pipeline.sh` — pipeline run indicator (checks `.ii/runs/<session_id>/`).
- `lib/statusline/user-segments/` — drop zone for project-specific segment scripts. Any `.sh` file placed here is sourced by the orchestrator after the built-in segments.
- `lib/statusline/disabled-segments` — plain text file; one filename per line. The orchestrator skips any segment whose basename appears here.

**How segments read context:** The orchestrator exports `$II_STATUSLINE_INPUT` containing the raw stdin JSON before sourcing segments. Segments parse it with `jq` rather than re-reading stdin.

**Installation:** `scripts/install-statusline.sh` symlinks the orchestrator into the consuming project's path and prints the `settings.json` snippet. Called automatically by `ii:init`.

## ii integration points

Features that ship statusline indicators should:
1. Provide a ready-to-paste `settings.json` snippet in their toggle command output
2. Document the sentinel file path they check
3. Prefer the composite pattern (`statusline.sh`) over per-feature scripts so users only configure one command
