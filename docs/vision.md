# Vision — Claude Code Agentic Dashboard

A companion plugin for Claude Code that turns ephemeral agentic sessions into a permanent, composable engineering system. Engineers use it to build, run, and progressively harden project-specific pipelines — until the repetitive bulk of development becomes deterministic, context-efficient, and runs without them.

## The Problem

Claude Code is one of the most capable engineering tools ever built, but every session starts from scratch. The primitives that make it powerful — skills, agents, hooks, procedures, modes, commands, Agent.md files, MCP servers — exist as loose files scattered across a project. There is no way to see what you have, compose them intentionally, or run them as a repeatable system. Every engineer rebuilds the same context in their head; every pipeline is oral tradition.

## The Core Idea

**The dashboard is where Claude Code's primitives become a product.** Instead of ad-hoc sessions, you build named pipelines. Instead of scattered config files, you have a library. Instead of hoping the agent figures it out, you encode the successful path — branches, verifications, retry logic — and run it deterministically.

**End state:** for any mature codebase on this system, 70–80% of routine engineering work runs as pipelines (feature scaffolding, PR review, test generation, lint-gate-commit). The remaining 20–30% — novel problems, architecture calls, judgment moments — gets *more* human attention, not less, because the noise has been removed.

## Core Philosophy

1. **Primitives first, composition second.** Pipelines reference named primitives. No inline prompts, no hardcoded scripts. Everything is a primitive before it is used.
2. **Pipelines are discovered, not designed.** Run → observe → tune → harden. You do not design a perfect pipeline up front; you encode the successful path after you have seen it work.
3. **Context is the most expensive resource.** Every node has a token footprint. A mature pipeline gives each agent exactly the context it needs — no more.
4. **Determinism is the goal, not capability.** A pipeline that always works adequately beats one that sometimes works brilliantly. Verification, branches, and retries exist to push pipelines toward predictable output.
5. **This is a project-level operating system.** Pipelines encode project-specific knowledge (conventions, file structure, failure modes). That specificity is the value — they are not meant to be portable.

## The Seven Primitive Types

| Type | Role |
|---|---|
| **Agent.md** | Context document scoped to an agent or the project |
| **Agent** | Sub-agent with a defined persona and tool access |
| **Skill** | Reusable prompt pattern with a defined output contract |
| **Procedure** | Deterministic `uv` Python script that runs outside the model — also the home for any CLI-shell-out step (single-file scripts can wrap `git`, `rg`, `gh`, etc.) |
| **MCP Server** | Connected tool server for structured external access |
| **Hook** | `PreToolCall` / `PostToolCall` interceptor — the enforcement layer |
| **Command** | Named slash command invocable within a session |

The dashboard's job is to make these seven types visible, editable, and composable.

### What is deliberately not a primitive

- **Mode** is not a distinct type. A "mode" is a skill or command whose frontmatter reconfigures the session (`model`, `effort`, `allowed-tools`, `paths`, `context: fork`, `ultrathink`). Anything frontmatter can't express — runtime `/model` switches, persisted session state — is a Hook concern, not a new primitive. This keeps the surface small and the authoring layer focused.
- **CLI Tool** is not a distinct type. Any CLI-shaped step is a Procedure that shells out. A single-file `uv` script with PEP 723 deps can wrap any CLI tool cleanly and still satisfies the Procedure contract (declared inputs, documented outputs, exit codes, determinism). If ii itself ever needs internal management CLIs, those live under a `lib/` directory as plugin internals — not as user-facing primitives.

## The Composer

A directed graph where each node is a primitive and each edge is a data or control dependency. A pipeline encodes: the sequence of primitives, the conditional branches for the cases that are not always true, the verification gates between steps, the loop-back edges for retries, and the context flow (which Agent.md files load at what point, what each agent is and is not allowed to see).

**Run simulation:** the canvas animates as the pipeline executes against the Claude Code backend. Nodes highlight, edges flow, a run panel tracks token usage per step. A pipeline is versioned — v1 is a rough path, v7 is hardened.

## The Evolution Loop

```
Run → Observe failure or inefficiency → Identify the cause
  → Add a primitive that handles it → Re-run → Repeat
```

Run 1: 60% success. Run 10 (after hooks and a Spec Writer agent): 85%. Run 30 (after tuning the context-builder procedure): tokens down 40%. Run 50+: stable, runs on commit hooks and webhook triggers.

The dashboard makes this loop explicit: after every run you can see which steps consumed the most tokens, which branches triggered, which verifications failed, how long each agent took.

## Context Efficiency as a First-Class Metric

A **context score** per pipeline: the ratio of tokens spent on actual work to tokens spent on context loading, retries, and overhead. Above 80% is well-designed; below 50% needs work. The difference between a pipeline that costs $0.60 and one that costs $0.12 for the same output.

## What This Enables

- **Solo engineer (current):** personal library of primitives and 3–5 hardened pipelines covering common task types.
- **Small team:** shared primitive library encoding team conventions; new engineers onboard through the pipelines.
- **Mature codebase:** project-level development OS. Majority of tickets flow through pipelines. Engineers spend their time on judgment work.

## Technical Architecture

Runs as a Claude Code plugin with full access to the CC API surface.

**Reads:** primitive files (`CLAUDE.md`, `.agents/`, hooks config, `.claude/commands/`), session history, MCP configs, token usage.
**Writes:** primitive definitions to `.claude/`, pipeline definitions as YAML/JSON, run logs.
**Execution:** pipelines invoke Claude Code via the CLI SDK; each node maps to a CC operation; dashboard orchestrates sequence, branching, exit codes, outputs.
**State:** project-local (`.claude/primitives/`, `.ii/pipelines/`). Dashboard itself is stateless — reads from and writes to the project.
**Observability via hooks (commitment):** every pipeline run is instrumented through Claude Code's own hook system. A `PostToolUse` hook on `SlashCommand` catches each `/pipeline:run` invocation and registers the run. `PreToolUse` / `PostToolUse` hooks on subsequent step dispatches emit per-step start / success / failure events. `SessionEnd` hooks close the run out. The dashboard tails a hook-written event log under `.ii/runs/` and updates the canvas in real time — node highlights, token counters, and run history are all driven by hook output, not by the runner itself. Expanding this instrumentation (richer per-step telemetry, branch and retry visualization, real-time UI sync) is a first-order commitment for Phase 2 and is what turns the Composer from a static diagram into a live operations console.

## Roadmap

- **Phase 1 — Library & Composer (now):** visual primitive library, pipeline canvas, manual run triggering, node inspector, run simulation with animated canvas. *Goal: replace scattered config files with a single visual source of truth.*
- **Phase 2 — Live Execution & Observability:** connect canvas to real CC sessions, live token tracking per node, run history, context score, failure capture. *Goal: make the evolution loop fast.*
- **Phase 3 — Automated Triggers & Optimisation:** Linear webhooks, git hooks, CI events; background runs with notifications; AI-assisted optimisation suggestions. *Goal: pipelines run without manual invocation.*
- **Phase 4 — Team Sync & Marketplace:** shared primitive libraries, pipeline versioning with diff views, community primitive packages. *Goal: the system compounds.*

## What This Is Not

- **Not a general AI orchestration platform** — goes deep on CC's specific primitives, not a LangChain/CrewAI competitor.
- **Not a no-code tool** — engineers are the users; pipelines are technical artifacts.
- **Not a replacement for Claude Code** — CC is the engine, this is the dashboard.
- **Not finished when the pipeline runs** — the product is the pipeline on run 50, after it has been tuned to be more reliable than a human.

## The Bet

Most engineering work is more repetitive than engineers think. The barrier to automating it is not capability — Claude Code is already capable — but **structure**. Engineers do not automate their pipelines because the tooling to define, store, compose, and refine those pipelines does not exist in a form that matches how they actually work. This dashboard is that tooling.

---
*Claude Code Agentic Dashboard — CaronexLabs internal. Status: active development.*
