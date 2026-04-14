# ii Primitive-Authoring Skills

**Status:** Draft
**Date:** 2026-04-14
**Plugin:** `ii` at `/Users/caronex/.claude/dev-plugins/ii/`

## Goal

Create five model-invoked skills that teach Claude how to author *and tune* each Claude Code plugin primitive. Each skill owns the full lifecycle for one primitive: create it, test it locally, verify it actually fires, guide the user through a reproducible test, and iterate on edge-case feedback until the primitive handles the failing case.

The user's mental model for using these skills: *"I hit an edge case. I know which primitive is wrong. I invoke the matching authoring skill to tune it."*

## Scope

### In scope
- Five new skills under `/Users/caronex/.claude/dev-plugins/ii/skills/`
- Updates to `plugin.json` and `README.md` so the plugin accurately advertises what it provides
- Prompt-engineering guidance embedded *inside* each skill, tuned to the primitive it authors

### Out of scope
- Marketplace publishing / distribution flow
- `plugin.json` authoring mechanics (covered by `planning-claude-code-plugins`)
- Generic prompt-engineering theory unrelated to a specific primitive
- A sixth "meta" skill — each primitive skill is self-contained
- Touching the existing `example` skill (leave as-is)

## Skills to Create

All named `authoring-<primitive>` to emphasize the create+tune lifecycle, not just initial writing:

| Skill | Primitive | Triggers on |
|---|---|---|
| `authoring-commands` | `commands/*.md` | "add a slash command", "my /foo command is wrong", "tune this command" |
| `authoring-subagents` | `agents/*.md` | "create a subagent", "subagent is returning wrong format" |
| `authoring-skills` | `skills/*/SKILL.md` | "write a new skill", "this skill isn't triggering", "skill over-fires" |
| `authoring-hooks` | `hooks/hooks.json` | "add a PreToolUse hook", "hook never fires", "hook fires on the wrong event" |
| `authoring-mcp-servers` | `.mcp.json` | "add an MCP server", "tool isn't being picked", "wrong args passed" |

## Shared Skill Structure

Every skill body has the same six sections so the model knows where to look:

### 1. When to use
Triggers for both authoring (new primitive) and tuning (existing primitive hitting an edge case). Must use imperative "Use when…" phrasing — the description field is effectively a retrieval prompt.

### 2. Create
Minimum file layout, required fields, one complete worked example, and common shape mistakes (e.g., wrong directory, non-kebab-case names, missing frontmatter).

### 3. Test locally
The exact dev loop:
```
cc --plugin-dir /Users/caronex/.claude/dev-plugins/ii
```
What to type or do to fire the primitive, and how to confirm it actually fired — not just that the file loaded. Each skill specifies the observable signal (transcript line, tool call, output string).

### 4. Verify
Primitive-specific checks that it behaves correctly. Always includes:
- **Positive test:** a phrase/action that *should* fire the primitive
- **Negative test:** a similar phrase/action that should *not* fire it

### 5. Guide the user to test
A short script the model hands the user when it can't test itself:
> "Open a fresh `cc` session with `--plugin-dir /Users/caronex/.claude/dev-plugins/ii`. Do {trigger}. Report back: did {observable} happen? Paste the transcript line."

### 6. Tune on feedback
The edge-case loop:
1. **Capture** — user describes the failing case verbatim
2. **Localize** — identify which field/line of the primitive caused the miss, using the primitive-specific failure taxonomy (below)
3. **Diff** — propose one minimal edit
4. **Re-test** — via Section 5's script
5. **Iterate** — one change per iteration; keep a 2-line changelog at the bottom of the primitive file during active tuning, remove once stable

## Per-Primitive Failure Taxonomies & Prompt-Engineering Focus

Each skill embeds a failure table mapping symptom → likely field to adjust.

### authoring-commands
**PE focus:** the command body *is* a prompt to Claude. Clear role, explicit numbered steps, `$ARGUMENTS` handling, one few-shot example.

| Symptom | Likely cause |
|---|---|
| Output is vague/generic | Instructions too broad — add numbered steps |
| Ignores arguments | `$ARGUMENTS` placement wrong or missing |
| Wrong tone/format | Add a few-shot example block |
| Does too much | Command tries to be a workflow — split or add scope limits |

### authoring-subagents
**PE focus:** subagent prompt runs in a *fresh context*. Must be self-contained (no "as we discussed"), declare tool allowlist, specify output contract.

| Symptom | Likely cause |
|---|---|
| Agent asks clarifying questions | Prompt not self-contained — add all required context |
| Returns prose when you want structured data | Missing output contract |
| Uses wrong tool / can't do task | Tool allowlist too restrictive or too broad |
| Burns excessive tokens | No "report in under N words" cap |

### authoring-skills
**PE focus:** the `description` field is the trigger classifier — it's read by the router, not the user. Body uses imperative verbs and checklists.

| Symptom | Likely cause |
|---|---|
| Never triggers | Description too narrow, abstract, or missing "Use when…" |
| Over-triggers | Description too broad — add negative scope ("Do NOT use for…") |
| Triggers but ignored | Body lacks imperative verbs or checklist |
| Triggers but model improvises | Body is too abstract — add a worked example |

Cross-reference: `superpowers:writing-skills` for the full skill-file mechanics.

### authoring-hooks
**PE focus:** matcher regex + shell command exit-code contract. PE applies mainly when the hook script itself invokes Claude.

| Symptom | Likely cause |
|---|---|
| Never fires | Wrong event name or matcher regex too strict |
| Fires too often | Matcher too loose |
| Fires but has no effect | Exit code / stdout contract wrong for the event |
| Blocks legitimate actions | Missing escape hatch or overly broad match |

### authoring-mcp-servers
**PE focus:** tool names and descriptions are prompts the model reads to decide when to call them. Verb-first names, "Use when…" descriptions, parameter docs with concrete examples.

| Symptom | Likely cause |
|---|---|
| Tool never called | Description missing trigger language |
| Wrong args passed | Parameter docs lack concrete examples |
| Silent failures | Errors not surfaced to stderr / tool result |
| Model picks wrong tool | Tool names not distinctive enough |

## Cross-Cutting Content (per skill, not extracted)

Skills must be self-contained, so these appear verbatim in each:
- Absolute paths to `/Users/caronex/.claude/dev-plugins/ii/`
- The `cc --plugin-dir` test command
- The "guide the user to test" script template
- Tuning-loop discipline: one change per iteration, re-test before next
- Cross-links to `planning-claude-code-plugins` (for "which primitive?") and to `superpowers:writing-skills` (in `authoring-skills` only)

## ii Plugin Updates

Required changes to make the skills discoverable and the plugin accurately self-described:

1. **`.claude-plugin/plugin.json`**
   - `description`: `"Authoring and tuning toolkit for Claude Code plugin primitives"`
   - `keywords`: `["claude-code", "plugins", "skills", "authoring"]`
   - `version`: bump to `0.2.0`
2. **`README.md`**
   - Add a "Skills" section listing the five `authoring-*` skills with one-line purposes
   - Document the `cc --plugin-dir /Users/caronex/.claude/dev-plugins/ii` dev loop
3. **Discoverability check** — verify each skill's description actually triggers on its target phrases (this is itself a test case for `authoring-skills`)
4. **No new commands/hooks/agents/MCP** — the plugin stays skills-only for this iteration
5. **Existing `example` skill** — leave untouched

## File Layout After This Change

```
dev-plugins/ii/
├── .claude-plugin/plugin.json           # updated
├── README.md                            # updated
├── docs/superpowers/specs/
│   └── 2026-04-14-ii-primitive-authoring-skills-design.md
└── skills/
    ├── example/                         # untouched
    ├── authoring-commands/SKILL.md      # new
    ├── authoring-subagents/SKILL.md     # new
    ├── authoring-skills/SKILL.md        # new
    ├── authoring-hooks/SKILL.md         # new
    └── authoring-mcp-servers/SKILL.md   # new
```

## Success Criteria

- All five skills load under `cc --plugin-dir …` and trigger on their target phrases
- Each skill's positive/negative test cases pass
- `plugin.json` description and keywords are accurate; `README.md` documents the skills and dev loop
- A user hitting an edge case with any primitive can invoke the matching `authoring-*` skill and walk through the tuning loop end-to-end
- `authoring-skills` is usable to tune the other four skills themselves (dogfood)

## Open Questions

None at spec time. Implementation may surface PE details that warrant refinement per skill.
