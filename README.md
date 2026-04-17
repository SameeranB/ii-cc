# ii

An agentic engineering toolkit for Claude Code. ii gives structure to CC's primitives -- skills, agents, hooks, commands, procedures, MCP servers -- and makes them visible, editable, and composable.

## Install

```
/plugin marketplace add caronexlabs/ii
/plugin install ii@caronexlabs-ii
```

## Quick start

Run `/ii:init` in any project to scaffold the `.ii/` directory structure.

## What's included

### Primitive-authoring skills

Eight model-invoked skills, one per primitive type. Each covers the full lifecycle: create, test, verify, and iterate.

| Skill | Primitive |
|---|---|
| `authoring-skills` | Skills |
| `authoring-commands` | Slash commands |
| `authoring-hooks` | Event-driven hooks |
| `authoring-subagents` | Subagents |
| `authoring-procedures` | Procedures |
| `authoring-mcp-servers` | MCP servers |
| `authoring-pipelines` | Pipelines |
| `authoring-statusline` | Statusline segments |

### Refine mode

Toggle with `/ii:refine`. Automatically injects relevant codebase context into every prompt so Claude works with full project awareness.

### Composable statusline system

Define custom statusline segments that surface project state directly in the Claude Code interface.

### Pipeline runner

Haiku-orchestrated, hook-driven pipelines defined as declarative YAML. Create with `/ii:pipeline-new`, execute with `/ii:pipeline-run`.

### PM workflow

`/ii:pm` acts as a project manager -- maintains project documentation, tracks decisions, and keeps scope aligned.

### SvelteKit dashboard

`/ii:dashboard` opens a browser-based UI with a primitives library, composer, and pipeline viewer.

### Automation manager

`/ii:automation-manager` discovers repeat patterns in your workflow and suggests what to automate next.

## Key commands

| Command | Description |
|---|---|
| `/ii:init` | Scaffold `.ii/` directory in the current project |
| `/ii:refine` | Toggle codebase context injection |
| `/ii:pm` | Project manager workflow |
| `/ii:dashboard` | Open the primitives dashboard |
| `/ii:improve-skill` | Improve the most recently used skill |
| `/ii:pipeline-run` | Execute a pipeline |
| `/ii:automation-manager` | Find automation opportunities |

## Project structure

```
commands/       Slash commands invoked by the user
skills/         Model-invoked skills (auto-matched by description)
agents/         Subagents dispatched via the Agent tool
hooks/          Event-driven shell commands
procedures/     Step-by-step procedures
scripts/        Helper scripts referenced from commands/hooks
dashboard/      SvelteKit dashboard app
```

## License

MIT
