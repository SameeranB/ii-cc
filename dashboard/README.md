# ii Dashboard

A SvelteKit browser dashboard for the [ii](https://github.com/caronex/ii) Claude Code plugin.
Reads all Claude Code primitives (commands, agents, skills, hooks, MCP servers, procedures, Agent.md)
from the current project and all enabled plugins, grouped by type with live file-watching.

## One-time install

```bash
npm install --prefix dashboard
```

## Scripts

| Command | Description |
|---|---|
| `npm run dev --prefix dashboard` | Start dev server at http://localhost:5173 |
| `npm run build --prefix dashboard` | Build for production (output: `dashboard/build/`) |
| `npm run preview --prefix dashboard` | Preview the production build |

## Environment variables

| Variable | Default | Description |
|---|---|---|
| `II_PROJECT_ROOT` | `$PWD` at launch | Project root to read project-scope primitives from |

## Using the slash command

From any project that has the ii plugin loaded:

```
/ii:dashboard
```

This checks if the server is already running and starts it if not, passing the current directory
as `II_PROJECT_ROOT`. The server stays pinned to that project until restarted.

## What it shows

- **Project scope** — `.claude/commands`, `.claude/agents`, `.claude/skills`, `.claude/settings.json` hooks, `.mcp.json` MCP servers, `CLAUDE.md`/`AGENTS.md`.
- **User scope** — same layout under `~/.claude/`.
- **Dev plugins** — every plugin under `~/.claude/dev-plugins/`, always included.
- **Installed plugins** — plugins under `~/.claude/plugins/cache/` that are enabled in the merged `enabledPlugins` settings.

Live updates via Server-Sent Events — file changes appear instantly without reload.

## Stack

SvelteKit + adapter-node, Tailwind CSS v4, daisyUI v5, chokidar, gray-matter.
