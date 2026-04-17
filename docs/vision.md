# Vision — ii: Agentic Engineering Platform

A standalone Electron application that gives engineers a platform to manage their agentic engineering. It wraps Claude Code's CLI as the execution engine while providing the structure, visibility, and control that turns ad-hoc AI sessions into a repeatable engineering system.

**Strategic pivot (2026-04-17):** ii was previously a Claude Code plugin with a SvelteKit dashboard. The job — managing agentic engineering workflows — is distinct enough to warrant separation. ii is now an independent Electron app that uses Claude Code as infrastructure, not a plugin that extends it.

## The Problem

Claude Code is one of the most capable engineering tools ever built, but every session starts from scratch. The primitives that make it powerful — skills, agents, hooks, procedures, modes, commands, Agent.md files, MCP servers — exist as loose files scattered across a project. There is no way to see what you have, compose them intentionally, or run them as a repeatable system. Every engineer rebuilds the same context in their head; every pipeline is oral tradition.

## The Core Idea

**ii is the platform where agentic engineering becomes manageable.** Instead of ad-hoc sessions, you build named pipelines. Instead of scattered config files, you have a library. Instead of hoping the agent figures it out, you encode the successful path — branches, verifications, retry logic — and run it deterministically. Instead of blind LLM calls, you see every agent working in a live terminal and can steer when needed.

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

ii's job is to make these seven types visible, editable, and composable.

### What is deliberately not a primitive

- **Mode** is not a distinct type. A "mode" is a skill or command whose frontmatter reconfigures the session (`model`, `effort`, `allowed-tools`, `paths`, `context: fork`, `ultrathink`). Anything frontmatter can't express — runtime `/model` switches, persisted session state — is a Hook concern, not a new primitive. This keeps the surface small and the authoring layer focused.
- **CLI Tool** is not a distinct type. Any CLI-shaped step is a Procedure that shells out. A single-file `uv` script with PEP 723 deps can wrap any CLI tool cleanly and still satisfies the Procedure contract (declared inputs, documented outputs, exit codes, determinism). If ii itself ever needs internal management CLIs, those live under a `lib/` directory as plugin internals — not as user-facing primitives.

## The Composer

A directed graph where each node is a primitive and each edge is a data or control dependency. A pipeline encodes: the sequence of primitives, the conditional branches for the cases that are not always true, the verification gates between steps, the loop-back edges for retries, and the context flow (which Agent.md files load at what point, what each agent is and is not allowed to see).

**Live execution:** each pipeline step runs in a visible PTY terminal. The canvas animates as steps execute — nodes highlight, edges flow, a run panel tracks token usage per step. Users can watch agents work and steer them when needed. A pipeline is versioned — v1 is a rough path, v7 is hardened.

## The Evolution Loop

```
Run → Observe failure or inefficiency → Identify the cause
  → Add a primitive that handles it → Re-run → Repeat
```

Run 1: 60% success. Run 10 (after hooks and a Spec Writer agent): 85%. Run 30 (after tuning the context-builder procedure): tokens down 40%. Run 50+: stable, runs on commit hooks and webhook triggers.

ii makes this loop explicit: after every run you can see which steps consumed the most tokens, which branches triggered, which verifications failed, how long each agent took — and you can watch each step execute live in its own terminal.

## Context Efficiency as a First-Class Metric

A **context score** per pipeline: the ratio of tokens spent on actual work to tokens spent on context loading, retries, and overhead. Above 80% is well-designed; below 50% needs work. The difference between a pipeline that costs $0.60 and one that costs $0.12 for the same output.

## What This Enables

- **Solo engineer (current):** personal library of primitives and 3–5 hardened pipelines covering common task types.
- **Small team:** shared primitive library encoding team conventions; new engineers onboard through the pipelines.
- **Mature codebase:** project-level development OS. Majority of tickets flow through pipelines. Engineers spend their time on judgment work.

## Technical Architecture

Standalone Electron application. The existing SvelteKit dashboard is ported into the Electron renderer process.

**Runtime model:** ii discovers the Claude Code CLI at its default install location (`~/.claude/local/`) and invokes it as a subprocess. Users can override the path via a settings page. ii does not depend on CC's plugin system — it is not a `.claude-plugin`.

**Reads:** primitive files (`CLAUDE.md`, `.agents/`, hooks config, `.claude/commands/`), session history, MCP configs, token usage — all via filesystem reads against the project directory and the CC data directory.
**Writes:** primitive definitions to `.claude/`, pipeline definitions as YAML/JSON, run logs.
**Execution:** the Electron app orchestrates pipeline runs. Each pipeline step spawns a dedicated `claude` CLI process in a PTY terminal embedded in the app. Users can see agent output in real time and interact (steer) when needed. The app manages step sequencing, branching, verification, and state — replacing the previous hook-driven Haiku runner.
**Primitive configuration:** DSPy-inspired signature system (research in progress). Instead of hand-writing prompt text in markdown frontmatter, primitives are defined as typed signatures (inputs → outputs with constraints). ii generates the actual prompts from these signatures automatically. This makes primitives optimizable and testable at the signature level rather than the prose level. The signature system will be implemented in TypeScript/Node — no Python dependency.
**State:** project-local (`.claude/primitives/`, `.ii/pipelines/`, `.ii/runs/`). The app itself is stateless per-project — reads from and writes to the project directory.
**Discovery:** ii scans the default CC install location for primitive definitions, project configs, and session data. A settings page allows overriding paths for non-standard installations.

## Roadmap

- **Phase 1 — Electron Shell (next):** wrap the existing SvelteKit dashboard in Electron. Add PTY terminal panel. Verify all existing views (Primitives, Composer, Inspector) work in the Electron context. *Goal: standalone app that replaces the dev-server workflow.*
- **Phase 2 — PTY Pipeline Runner:** rewrite pipeline execution so the Electron app orchestrates steps, spawning a `claude` CLI process per step in a PTY terminal. Users watch and steer agents live. Salvage state management and `when:`/`next:`/`on_fail:` logic from the existing `pipeline-advance.py`. *Goal: pipelines run visibly, interactively, deterministically.*
- **Phase 3 — Signature-Based Primitives:** research DSPy signatures, design a TypeScript equivalent. Primitives defined as typed signatures; prompts generated automatically. Signature editor in the Primitive detail views. *Goal: primitives become programmable, not just promptable.*
- **Phase 4 — Live Execution & Observability:** live token tracking per terminal/step, run history from real data, context score, failure capture. *Goal: treat the AI system as production infrastructure with real observability.*
- **Phase 5 — Automated Triggers & Optimisation:** webhooks, git hooks, CI events; background runs with notifications; AI-assisted optimisation suggestions. *Goal: pipelines run without manual invocation.*
- **Phase 6 — Team Sync & Marketplace:** shared primitive libraries, pipeline versioning with diff views, community primitive packages. *Goal: the system compounds.*

## What This Is Not

- **Not a general AI orchestration platform** — goes deep on CC's specific primitives, not a LangChain/CrewAI competitor.
- **Not a no-code tool** — engineers are the users; pipelines are technical artifacts.
- **Not a replacement for Claude Code** — CC is the engine, ii is the control plane.
- **Not a CC plugin** — ii is a standalone app that uses CC as infrastructure. It discovers and invokes CC, not the other way around.
- **Not finished when the pipeline runs** — the product is the pipeline on run 50, after it has been tuned to be more reliable than a human.

## The Bet

Most engineering work is more repetitive than engineers think. The barrier to automating it is not capability — Claude Code is already capable — but **structure**. Engineers do not automate their pipelines because the tooling to define, store, compose, and refine those pipelines does not exist in a form that matches how they actually work. ii is that tooling.

---
*ii — Agentic Engineering Platform. CaronexLabs internal. Status: active development, transitioning from CC plugin to standalone Electron app.*
