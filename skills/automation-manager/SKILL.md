---
name: automation-manager
description: >
  Use when the user asks "what should I automate next", "find automation
  opportunities", "scan my sessions", "what patterns keep recurring",
  "suggest automations", "what should I turn into a skill", "what keeps
  repeating in my sessions", "analyze my CC sessions for patterns", or
  "show me open automation suggestions". Surfaces repeated patterns from
  recent Claude Code transcripts and cross-references them against the
  project's primitive inventory to recommend new primitives or pipelines.
user-invocable: true
model: sonnet
effort: medium
allowed-tools: [Read, Write, Edit, Glob, Grep, Bash, Agent]
---

# Automation Manager

# Why these settings
# model: sonnet — cross-referencing scan output against primitive inventory requires
#   structured reasoning; haiku under-reasons about the relationship between patterns
#   and primitives.
# effort: medium — the work is interpretive but concrete; extended thinking adds no value.
# context is NOT forked — the skill must hold the scan output and primitive inventory
#   in the same context to cross-reference them, and it needs to dispatch authoring
#   subagents with confirmation turns in the same conversation.
# allowed-tools includes Agent — the skill dispatches authoring subagents on approval.

Analyzes recent Claude Code session transcripts to surface patterns that warrant
automation, then helps the user address them by dispatching the appropriate
authoring subagent. Operates in Discovery mode (showing scan findings) and
Feedback mode (acting on user-described friction).

## When to use
- User asks what to automate, wants session pattern analysis, or wants to see
  open automation suggestions
- User describes friction ("this keeps failing", "I always have to do X before Y")
  and wants a concrete primitive proposed

## When NOT to use
- General Claude Code settings or configuration questions — use `update-config`
- Creating a specific primitive the user already has in mind — use the relevant
  `authoring-*` skill directly
- Exploration or codebase research questions — no need for automation-manager

---

## Startup Routine

On every invocation, before engaging the user:

1. Read `docs/recommended-automations.md` frontmatter (`last_updated`, `last_commit`).
2. Compute staleness:
   ```bash
   git rev-list --count <last_commit>..HEAD
   ```
   If `last_commit` is missing or `uninitialized`, count is effectively infinite.
3. Decide whether to re-scan:
   - `last_commit` is missing or `uninitialized` → **scan required**
   - ≥10 commits behind HEAD → **scan required**
   - `last_updated` is >7 days ago → **scan required**
   - Otherwise → skip scan, work from existing `recommended-automations.md`
4. If scan required:
   - **Announce to the user:** "Running a fresh scan in the background, will incorporate results shortly."
   - **Dispatch a background Agent** to run the scan. The agent must:
     1. Run `uv run ${CLAUDE_PLUGIN_ROOT}/primitives/procedures/scan-transcripts.py --project-path "$PWD" --sessions 100 --output json`
     2. Run `uv run ${CLAUDE_PLUGIN_ROOT}/primitives/procedures/list-primitives.py .`
     3. Cross-reference: for each pattern in scan output, check if it matches a known primitive's documented purpose. Mark matched patterns as "already covered" (suppressed).
     4. For each un-suppressed pattern, append a new `### [TYPE] <title>` entry under `## Open Suggestions` in `docs/recommended-automations.md`, using the format from the spec. Skip entries whose `Fingerprint` already exists in the file.
     5. Update frontmatter: `last_updated` = now (ISO 8601), `last_commit` = `git rev-parse HEAD`.
   - Wait for the agent to complete, then incorporate its output before the first response.
5. While scan runs (or if skipped): load `docs/recommended-automations.md` and the list-primitives output into context.

---

## Operating Modes

The skill operates in two modes. The user can switch freely between them by describing patterns or asking for suggestions.

### Mode 1 — Discovery (pattern-driven)

Present open suggestions from `docs/recommended-automations.md`:

1. Read all `### [TYPE]` entries under `## Open Suggestions`.
2. For each entry, present:
   - The proposed primitive type and name
   - The evidence (pattern count, sessions)
   - Why this warrants a new primitive vs. extending an existing one
3. Ask the user to prioritize: "Which of these would you like to address first?"
4. No action taken until the user selects one and confirms.

### Mode 2 — Feedback (user-driven)

User describes friction. The skill:

1. Identifies which existing primitive or pipeline is relevant (or notes nothing covers it).
   - Check `list-primitives.py` output for existing coverage.
   - Apply **suppression rules** (see below).
2. Proposes a **specific, scoped change** — not a vague suggestion. Examples:
   - "Add a retry branch after node 3 in `feature-scaffold.pipeline.yaml`"
   - "Update the `when_to_use` field in `skills/tdd/SKILL.md` to include phrase X"
   - "Create a new Procedure at `.claude/primitives/procedures/port-check.py`"
3. **Ask for confirmation** before doing anything:
   > "I'll dispatch the authoring-procedures subagent to create `port-check.py`. Proceed?"
4. On approval only: **dispatch the appropriate authoring subagent** via Agent tool with a precise task brief. Do not author the primitive from this skill — always hand off.
   - Procedure → `ii:authoring-procedures`
   - Skill → `ii:authoring-skills`
   - Hook → `ii:authoring-hooks`
   - Pipeline → `ii:authoring-pipelines`
   - Command → `ii:authoring-commands`
5. After subagent completes: verify the change looks correct, then update the relevant entry in `docs/recommended-automations.md`:
   - Move entry from `## Open Suggestions` to `## Addressed`
   - Change `- **Status:** suggested` to `- **Status:** addressed`
   - Add `- **Addressed in:** <file> — <brief description>`

---

## Suppression Rules (both modes)

Before surfacing any pattern as a suggestion, check:

- Pattern matches a known Skill's trigger phrases → already covered, **skip**
- Bash command stem matches a known Procedure's documented purpose → already covered, **skip**
- Tool sequence matches a known Pipeline's node sequence → already covered, **skip**
- Partial overlap → flag as "extend existing" rather than "create new"; surface which primitive to extend

Use the `list-primitives.py` output to check known primitives.

---

## What this skill does NOT do

- Access transcripts from other projects
- Make changes without user confirmation
- Run authoring subagents unsupervised — always one confirmation turn before dispatch
- Implement primitives itself — always delegates to the appropriate `authoring-*` skill
- Implement the dashboard "Optimisations" tab — that is a deferred Phase 2 concern

---

## Worked Example — Discovery Mode

```
User: what should I automate next?

[Startup routine: check staleness, dispatch scan if needed]

Skill: I found 3 open automation suggestions:

1. [SKILL] Auto-commit after verified changes
   Pattern: `git add -p && git commit` in 6 of last 10 sessions
   Proposed: Skill `commit-verified` — stage, test, commit only on green

2. [PROCEDURE] Port availability check
   Pattern: `lsof -i :PORT` appears in 4 sessions before `npm run dev`
   Proposed: Procedure `check-port.py` — checks port, returns 0 if clear

3. [PIPELINE] Feature scaffold pipeline
   Pattern: Read → Edit → Bash (test) → Edit → Bash (commit) across 5 sessions
   Proposed: Formalize as pipeline with verification gate

Which would you like to address first?
```

## Worked Example — Feedback Mode

```
User: I always forget to check if the port is free before starting the dev server

Skill: That matches pattern #2 above. I'd create a Procedure:
  `.claude/primitives/procedures/check-port.py`
  — checks if a port is in use, exits 0 if clear, exits 1 with a message if occupied.

Shall I dispatch ii:authoring-procedures to build this?

User: yes

[Skill dispatches Agent with ii:authoring-procedures and precise task brief]
[After completion:]

Skill: Done. check-port.py is at `.claude/primitives/procedures/check-port.py`.
I've marked the suggestion as addressed in docs/recommended-automations.md.
```
