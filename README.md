# ii

Authoring and tuning toolkit for Claude Code plugin primitives. Provides one model-invoked skill per primitive — each teaches Claude how to create, test, verify, guide the user through reproducible testing, and tune that primitive on feedback.

## Install (local dev)

```bash
cc --plugin-dir /Users/caronex/.claude/dev-plugins/ii
```

Edits under this directory are picked up on the next `cc` session — restart to reload.

## Skills

| Skill | Use when |
|---|---|
| `authoring-commands` | Creating or tuning a slash command under `commands/` |
| `authoring-subagents` | Creating or tuning a subagent under `agents/` |
| `authoring-skills` | Creating or tuning a skill under `skills/` |
| `authoring-hooks` | Creating or tuning a hook in `hooks/hooks.json` |
| `authoring-mcp-servers` | Creating or tuning an MCP server in `.mcp.json` |

Each skill covers the full lifecycle: write the primitive, run it under `--plugin-dir`, verify positive and negative triggers, hand the user a reproducible test script, and iterate through a primitive-specific failure taxonomy when an edge case is reported.

## Components

- `commands/` — slash commands invoked by the user (`/name`)
- `agents/` — subagents dispatched via the Agent tool
- `skills/` — model-invoked skills (auto-matched by description)
- `hooks/hooks.json` — event-driven shell commands
- `scripts/` — helper scripts referenced from commands/hooks
- `.mcp.json` — MCP server definitions (create at plugin root when needed)
