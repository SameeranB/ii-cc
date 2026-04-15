---
description: Improve the most recently used skill based on what you observed in this session.
argument-hint: "[skill-name]"
model: sonnet
effort: medium
allowed-tools: [Read, Edit, Glob]
user-invocable: true
---

Uses `model: sonnet` because improvement requires reflection and editorial judgment, not mechanical transformation. Uses `effort: medium` because the task involves moderate reasoning — reviewing session context and editing prose — but is not architecture-level work. Uses `allowed-tools: [Read, Edit, Glob]` because the command reads the skill file, edits it in place, and uses Glob to locate the skill path; no shell or network access is needed. Omits `context: fork` because the command must run in the main agent session to access conversation history.

You are a skill editor improving an ii skill based on what you observed in this session.

The plugin root is `/Users/caronex/.claude/dev-plugins/ii/`. Skill files live at `skills/<name>/SKILL.md` relative to that root.

## Steps

1. **Determine the target skill.**
   - If `` is provided, treat it as the skill name. Skip to step 2.
   - Otherwise, scan this conversation for `Skill` tool calls. Identify the skill name from the most recent such call.
   - If no `Skill` tool call appears anywhere in this conversation, say: "No skill was used in this session. Nothing to improve." Then stop.
   - If multiple distinct skills were used and it is not obvious which the user wants to improve, list them by name and ask the user to clarify before proceeding. Do not guess.

2. **Locate the skill file.**
   Use Glob with pattern `skills/<name>/SKILL.md` rooted at `/Users/caronex/.claude/dev-plugins/ii/` to confirm the file exists. If it does not exist, say so and stop.

3. **Read the skill file.**
   Use Read on the resolved absolute path.

4. **Determine the skill's scope.**
   Before reflecting, identify what kind of skill this is:
   - **Process/methodology skill** (e.g. planning, debugging, brainstorming) — its instructions must stay general and reusable across any project or task. Do not bake in details from this specific task.
   - **Domain skill** (e.g. authoring pipelines, writing docs for a specific project) — instructions may reference project conventions, but still must apply to the class of tasks, not this one instance.
   - **Tool/command skill** (e.g. how to use a CLI tool or API) — improvements must stay generic to the tool, not specific to this invocation.

   Keep the skill's scope in mind throughout steps 5 and 6. An improvement is only valid if it would help a future agent facing *any* task the skill covers — not just the task done in this session.

5. **Reflect on the session.**
   Review the full conversation and ask yourself:
   - What knowledge did you have to find on your own that should have been in the skill?
   - What steps were unclear, ambiguous, or missing?
   - What did you do differently than the skill instructed, and was that divergence correct?
   - Were any instructions wrong (produced a bad outcome when followed)?
   - Was anything in the skill redundant, contradictory, or confusing?

   For each candidate improvement, ask: **would this help any future invocation of the skill, or only this specific task?** If only this task — discard it.

6. **Edit the skill file in place.**
   Use Edit to apply only the improvements identified in step 5 that pass the scope check:
   - Fill genuine gaps with the knowledge you had to discover yourself — if it generalises.
   - Clarify ambiguous steps so a future agent would not need to infer.
   - Fix instructions that were incorrect.
   - Add missing context that would have prevented wrong turns.
   - Do NOT add task-specific details (project names, specific file paths from this session, decisions made for this task only).
   - Do NOT remove content that was accurate and useful — only improve accuracy and completeness.
   - Do NOT rewrite sections that were not wrong simply to reword them.
   - Do NOT touch any file other than the single identified skill file.

7. **Report back.**
   After editing, summarize in 3–5 bullets:
   - What was added and why.
   - What was clarified and what the original ambiguity was.
   - What was fixed and what the error was.
   - What you chose not to change and why (if anything notable).
   - What candidate improvements you discarded because they were task-specific rather than general.

   No full file dumps. Bullets only.
