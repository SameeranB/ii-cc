# ii

TODO: describe the ii plugin.

## Install (local dev)

```bash
cc --plugin-dir /Users/caronex/.claude/dev-plugins/ii
```

## Components

- `commands/` — slash commands invoked by the user (`/name`)
- `agents/` — subagents dispatched via the Agent tool
- `skills/` — model-invoked skills (auto-matched by description)
- `hooks/hooks.json` — event-driven shell commands
- `scripts/` — helper scripts referenced from commands/hooks
- `.mcp.json` — MCP server definitions (create at plugin root when needed)
