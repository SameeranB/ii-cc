---
name: refine
description: Toggle Refine Mode on/off — injects relevant codebase file context into every prompt when active.
---

## Task

Toggle Refine Mode for the current project.

1. Check whether `.ii/config/refine-mode` exists in the current project directory (use `$PWD`):

   ```bash
   ls "$PWD/.ii/config/refine-mode" 2>/dev/null && echo "ON" || echo "OFF"
   ```

2. Toggle the sentinel file:

   - If **ON** (file exists) → delete it:
     ```bash
     rm "$PWD/.ii/config/refine-mode"
     ```

   - If **OFF** (file absent) → create it:
     ```bash
     mkdir -p "$PWD/.ii/config" && touch "$PWD/.ii/config/refine-mode"
     ```

3. Report the new state to the user:
   - If now ON: `Refine mode ON — codebase context will be injected into every prompt.`
   - If now OFF: `Refine mode OFF.`

4. If turning ON, check whether a `statusLine` key exists in `~/.claude/settings.json` or `$PWD/.claude/settings.json`:

   ```bash
   grep -r '"statusLine"' ~/.claude/settings.json "$PWD/.claude/settings.json" 2>/dev/null | head -1
   ```

   If no `statusLine` is configured, print the following message verbatim so the user can paste it into their settings file once:

   ```
   To show the ◈ REFINE indicator in the Claude Code statusline, add this to ~/.claude/settings.json (under the top-level object):

     "statusLine": {
       "type": "command",
       "command": "${CLAUDE_PLUGIN_ROOT}/lib/scripts/statusline.sh"
     }

   This is a one-time setup. Skip it if you prefer no statusline indicator.
   ```

## Scope fence

- Only read/write `.ii/config/refine-mode` in the **current project** (`$PWD`).
- Do **not** modify any other settings or configuration files.
- Do **not** restart the Claude Code session — the hook reads the sentinel on every prompt, so the change takes effect immediately.
