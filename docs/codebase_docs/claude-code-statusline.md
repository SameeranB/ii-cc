---
last_updated: 2026-04-16T14:00:00Z
last_commit: a59cddc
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

## Pattern: composable segment architecture

> **Note:** The monolithic composite pattern below is superseded by the ii composable statusline primitive (`lib/statusline/`). New indicators should be added as segment files — see the `## ii composable statusline primitive` section below.

When multiple ii features want statusline indicators in a simple single-file setup, the old pattern was:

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
- `lib/statusline/statusline.sh` — orchestrator. Reads stdin once, exports it as `$II_STATUSLINE_INPUT`, then runs each enabled segment as a `bash` subprocess in glob (lexicographic) order, collecting non-empty stdout lines and joining them with `  |  `.
- `lib/statusline/segments/10-base.sh` — base segment: user@host, working dir (shortened to `~`), git branch + staged/unstaged/untracked flags, model display name, context%, vim mode, agent name.
- `lib/statusline/segments/20-ii-refine.sh` — refine-mode indicator (reads `.ii/config/refine-mode` sentinel; shows `◈ REFINE ON` in green or dim `◈ REFINE OFF`).
- `lib/statusline/segments/30-ii-pipeline.sh` — pipeline run indicator (checks `.ii/runs/<session_id>/`; shows `▶ PIPELINE` in yellow when active, nothing otherwise).
- `lib/statusline/segments/40-ii-automations.sh` — automation suggestion count (reads `docs/recommended-automations.md`; shows `◈ N automations` in yellow when ≥ 1 open suggestion exists, nothing otherwise).
- `lib/statusline/user-segments/` — drop zone for project-specific segment scripts. Any `.sh` file placed here is run by the orchestrator after all built-in segments. The directory ships with only a `.gitkeep`.
- `lib/statusline/disabled-segments` — optional plain text file; one segment basename per line (e.g. `20-ii-refine.sh`). The orchestrator skips any segment whose basename appears here.

**How segments read context:** The orchestrator exports `$II_STATUSLINE_INPUT` containing the full raw stdin JSON before running segments. Segments read it from this env var (e.g. `input="${II_STATUSLINE_INPUT:-}"`) and parse fields with `jq`. Segments must not attempt to read from stdin directly — it was already consumed by the orchestrator.

**Authoring a segment:** Create a `bash` script that writes its output to stdout and exits 0. Return nothing (empty stdout) when inactive — the orchestrator skips empty outputs. Use `$II_STATUSLINE_INPUT` for session data. Keep execution under 5ms (no network calls, no `uv run`).

**Installation:** `lib/scripts/install-statusline.sh` writes the `statusLine` entry pointing at the orchestrator into `~/.claude/settings.json` using an absolute path. Safe to run multiple times (idempotent). Called automatically by `ii:init`.

## Statusline Indicator Legend

| Symbol | Color | Meaning | Segment file |
|--------|-------|---------|--------------|
| `◈ REFINE ON` | green | Refine mode is active (reads `.ii/config/refine-mode`) | `20-ii-refine.sh` |
| `◈ REFINE OFF` | dim grey | Refine mode is off | `20-ii-refine.sh` |
| `▶ PIPELINE` | yellow | A pipeline run is active for this session | `30-ii-pipeline.sh` |
| `◈ N automations` | yellow | N open automation suggestions in `docs/recommended-automations.md` | `40-ii-automations.sh` |

## ii integration points

Features that ship statusline indicators should:
1. Add a numbered segment file to `lib/statusline/segments/` (built-in indicator) or document that users drop a script into `lib/statusline/user-segments/` (project-local indicator).
2. Document the sentinel file path or env var the segment checks.
3. Never configure a separate `settings.json` `statusLine` entry — the orchestrator at `lib/statusline/statusline.sh` is the single registered command; all segments flow through it automatically.
