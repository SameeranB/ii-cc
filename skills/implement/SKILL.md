---
name: implement
description: Use when you have a ready implementation prompt to execute — after a PM session produces a planning prompt, when the user says "implement this", "go ahead", "run this plan", or pastes a structured spec with explicit deliverables, constraints, and file targets. Do not use for exploration, planning, or PM discussion.
model: sonnet
effort: medium
context: fork
agent: general-purpose
allowed-tools: [Read, Edit, Write, Bash, Glob, Grep]
user-invocable: true
---

# Implement

# Why these settings
# model: sonnet — implementation work, not architecture; haiku under-reasons about code structure
# context: fork — keeps the PM conversation context clean; intermediate file reads stay in the fork
# effort: medium — most implementation tasks are concrete enough that extended thinking adds no value

Execute a concrete implementation prompt. This skill is the "build" phase of the PM → plan → implement cycle. It runs in an isolated subagent so the planning conversation stays clean.

## When to use
- A PM or planning session has just produced a structured implementation prompt
- User says "implement this", "go ahead", "run the plan", "do it"
- User pastes a spec with explicit deliverables, constraints, and named files

## Do not use for
- Exploration or codebase research — use the Explore agent
- Planning, scoping, or design discussion — use ii-pm or writing-plans
- Vague requests without a clear spec — push back to PM first

## Procedure

1. **Read every file listed in the spec** before writing anything. Understand existing code and conventions.
2. **List the deliverables mentally** — know what "done" looks like before starting.
3. **Implement in spec order** — create or edit files as described. Do not add features, refactor surrounding code, or improve things not mentioned.
4. **Honour all constraints** — "do not touch", "do not change", and scope boundaries are hard limits.
5. **Verify** — after implementation, confirm each deliverable is present and correct. If the spec includes a verification step (diff, test run, output comparison), execute it.
6. **Report concisely** — one line per deliverable: done / blocked / deviated-and-why. No trailing rationale or summaries.

## Rules
- Read before writing. Never edit a file you have not read in this session.
- If the spec is ambiguous, make the minimal assumption and note it in the report.
- Do not update `docs/` unless the spec explicitly instructs it.
- If a deliverable is impossible as written, stop and report — do not invent a workaround.
