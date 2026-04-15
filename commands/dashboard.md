---
name: dashboard
description: Open the ii primitive library dashboard in the browser (reads primitives from the current project + user + enabled plugins).
---

## Task

Open the ii primitive library dashboard. The dashboard reads all Claude Code primitives across every scope — project, user, dev plugins, and enabled installed plugins — and renders them grouped by type with live file-watching.

1. Resolve the plugin root. Run this Bash command and capture the output as `PLUGIN_ROOT`:

   ```bash
   # CLAUDE_PLUGIN_ROOT is set by the ii plugin loader; fall back to the known dev-plugins path
   PLUGIN_ROOT="${CLAUDE_PLUGIN_ROOT:-$HOME/.claude/dev-plugins/ii}"
   echo "$PLUGIN_ROOT"
   ```

   If the path printed does not contain a `dashboard/` directory, stop and tell the user the plugin root could not be found.

2. Install dependencies if not already installed:

   ```bash
   if [ ! -d "${PLUGIN_ROOT}/dashboard/node_modules" ]; then
     echo "Installing dashboard dependencies (first run)…"
     npm install --prefix "${PLUGIN_ROOT}/dashboard"
   fi
   ```

3. Check if the server is already running:

   ```bash
   curl -sf http://localhost:11011 >/dev/null 2>&1 && echo "running" || echo "not running"
   ```

4. If the server is **running**, register the current project:

   ```bash
   curl -sf -X POST http://localhost:11011/api/projects \
     -H 'Content-Type: application/json' \
     -d "{\"root\": \"$PWD\"}" >/dev/null
   echo "Project registered: $PWD"
   ```

5. If the server is **not** running, start it as a detached background process:

   ```bash
   PROJECT_ROOT="$PWD"
   nohup env II_PROJECT_ROOT="$PROJECT_ROOT" npm run dev --prefix "${PLUGIN_ROOT}/dashboard" > /tmp/ii-dashboard.log 2>&1 &
   sleep 2
   curl -sf http://localhost:11011 >/dev/null 2>&1 && echo "started ok" || echo "still starting — check /tmp/ii-dashboard.log"
   ```

6. Print the URL and stop:

   ```
   Dashboard: http://localhost:11011
   ```

## Scope fence

- Do **not** open the browser automatically.
- Do **not** wait for the server process to exit or tail the log.
- Multiple projects can connect to the same running server; use the project selector in the ActivityBar to switch between them.
