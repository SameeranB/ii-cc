---
last_updated: 2026-04-16T21:00:00Z
last_commit: 602dee2
---

# Hooks Architecture — Pipeline Runtime Layer

Claude Code hooks are the enforcement and observability layer for pipeline execution. The pipeline runner (`/pipeline:run`) stays deliberately simple (Haiku-pinned, checklist body, no clever routing). The 8 runtime concerns below are all hook-implemented — the runner does not know about them.

## 1. Observability (committed architecture)

**Hook:** `PostToolUse` on every `Agent` / tool call  
**What it does:** Emits structured events to `.ii/runs/<session_id>/events.jsonl`. The dashboard tails this log in real time — node highlights, token counters, run history are all driven by hook output, not by runner log lines.  
**Why it matters:** This is the highest-leverage hook use in the system. Observability-first means no silent failures: every step transition, branch trigger, and error is in the event stream.

## 2. Step Config Injection

**Hook:** `PreToolUse` on the `Agent` tool  
**What it does:** Intercepts every subagent spawn and injects the YAML step config (allowed tools, context documents, persona) into the prompt before the agent launches. The runner does not translate YAML into prompts — the hook does it.  
**Why it matters:** Directly serves "Context is the most expensive resource" — each agent gets exactly what it needs, nothing more. Config lives in the YAML, not scattered across agent calls.

## 3. Path / Tool Access Restrictions per Step

**Hook:** `PreToolUse` (blocking, active even in `bypassPermissions` mode)  
**What it does:** Enforces which files and tools each pipeline step can touch. A step scoped to write to `src/` cannot accidentally touch `.env`.  
**Why it matters:** Converts the `context:` narrowing block in the pipeline YAML from advisory to a hard guarantee. `bypassPermissions` does not bypass this — hook blocks are enforced regardless.

## 4. Verification Gates

**Hook:** `PostToolUse` → shells out to a procedure  
**What it does:** Between steps, runs a verification script (procedure). Blocks the pipeline from advancing if the script returns non-zero. The gate condition is encoded in the hook config, not in the runner.  
**Why it matters:** Implements "verification gates between steps" without the runner needing to know about them. The runner sees a blocked tool call; the hook owns the gate logic.

## 5. Context Score Tracking

**Hook:** `PreToolUse` + `PostToolUse` (token capture from transcript)  
**What it does:** Captures token counts per step from the session transcript. Feeds the context score metric (ratio of work tokens to overhead tokens) without any instrumentation in the runner.  
**Why it matters:** Every pipeline run automatically produces the data needed for the evolution loop (Run → Observe → Tune → Harden). Zero runner changes required.

## 6. Session Lifecycle for Run Bookkeeping

**Hooks:** `SessionStart`, `SubagentStart`, `SubagentStop`, `SessionEnd`  
**What they do:**
- `SessionStart` — registers a new pipeline run in `.ii/runs/`, writes the run ID
- `SubagentStart` / `SubagentStop` — per-node start/end timestamps
- `SessionEnd` — closes the run record, writes final token totals

**Why it matters:** The dashboard gets a complete, structured run history without the runner writing a single log line. Run bookkeeping is infrastructure, not business logic.

## 7. Retry Logic

**Hook:** `PostToolUseFailure` on the `Agent` tool  
**What it does:** Detects a failed step and either:
- Blocks and surfaces the failure to the runner to decide, or
- Automatically re-runs with `additionalContext` added (e.g. the error message)

**Why it matters:** Implements "loop-back edges for retries" at the infrastructure level rather than baking retry logic into every pipeline. `maxRetries` in the YAML is enforced here, not by the runner.

## 8. Pipeline State Machine Enforcement

**Hook:** `PreToolUse` (dependency check → block)  
**What it does:** Enforces step ordering — if a step tries to run before its dependency step is marked complete in the state file (`.ii/runs/<session_id>/state.json`), the hook blocks it.  
**Why it matters:** Makes the DAG structure in the pipeline YAML a hard constraint, not just a description. Step B cannot run before Step A completes, even if the runner doesn't check.

---

## Prompt Enricher — Refine Mode Context Injection (landed 2026-04-16)

**Hook:** `UserPromptSubmit` (no matcher — fires on every prompt submit)  
**Script:** `hooks/prompt-enricher.sh`  
**What it does:** Before the user's message reaches the model, checks whether `.ii/config/refine-mode` exists in the project's `cwd`. If Refine Mode is off the hook exits 0 and is transparent. When active, it passes the prompt and transcript path to `$CLAUDE_PLUGIN_ROOT/primitives/procedures/prompt-context-injector.py` (via `uv run`) and returns the procedure's `additionalContext` blob wrapped in `hookSpecificOutput`. This injects relevant codebase context for entities named in the prompt without the user having to manually reference files.  
**Failure mode:** Any error in the script or procedure causes a silent `exit 0` — the hook never blocks a user message.  
**Registered in `hooks.json`:** Under the `UserPromptSubmit` key with no matcher field (runs unconditionally, but the script's own guard makes it a no-op when Refine Mode is off).

---

## Summary: What the runner does vs. what hooks do

| Concern | Runner | Hook |
|---|---|---|
| Orchestration sequence | ✓ (checklist body) | |
| Observability / event log | | ✓ PostToolUse |
| Step config injection | | ✓ PreToolUse (Agent) |
| Path / tool enforcement | | ✓ PreToolUse (blocking) |
| Verification gates | | ✓ PostToolUse → procedure |
| Context score tracking | | ✓ Pre+PostToolUse |
| Run bookkeeping | | ✓ Session lifecycle hooks |
| Retry logic | | ✓ PostToolUseFailure |
| DAG ordering enforcement | | ✓ PreToolUse (state check) |
| Prompt context enrichment (Refine) | | ✓ UserPromptSubmit |

The runner stays dumb by design. Hooks are where the intelligence lives.
