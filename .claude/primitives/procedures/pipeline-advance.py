# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "pyyaml==6.0.2",
# ]
# ///
"""pipeline-advance — intelligence layer of the ii pipeline runner.

Two modes:
  --init    Parse pipeline, create run dir, emit todo-init + first dispatch.
  --advance Read state, process tool response, emit next dispatch (or done).

Exit codes:
    0   success
    1   internal error
    2   pipeline parse error / narrowing violation

On non-zero exit, prints to stdout:
    <error>
    <reason>human readable error message</reason>
    </error>
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, NoReturn

import yaml


# ---------------------------------------------------------------------------
# Error helpers
# ---------------------------------------------------------------------------

def die_internal(msg: str) -> NoReturn:
    print(f"<error>\n<reason>{msg}</reason>\n</error>")
    sys.exit(1)


def die_invalid(msg: str) -> NoReturn:
    print(f"<error>\n<reason>{msg}</reason>\n</error>")
    sys.exit(2)


# ---------------------------------------------------------------------------
# Pipeline loading
# ---------------------------------------------------------------------------

def resolve_pipeline_path(name: str) -> Path:
    """Return the pipeline file path, checking project-local first then plugin-packaged."""
    local = Path(f".ii/pipelines/{name}.pipeline.yaml")
    if local.exists():
        return local
    plugin_root = os.environ.get("CLAUDE_PLUGIN_ROOT", "")
    if plugin_root:
        packaged = Path(plugin_root) / "pipelines" / f"{name}.pipeline.yaml"
        if packaged.exists():
            return packaged
    die_internal(f"pipeline not found: '{name}' (checked .ii/pipelines/ and $CLAUDE_PLUGIN_ROOT/pipelines/)")


def load_pipeline(name: str) -> dict[str, Any]:
    path = resolve_pipeline_path(name)
    if not path.exists():
        die_internal(f"pipeline file not found: {path}")
    try:
        data = yaml.safe_load(path.read_text())
    except yaml.YAMLError as e:
        die_invalid(f"yaml parse error in {path}: {e}")
    if not isinstance(data, dict):
        die_invalid("top-level pipeline document must be a mapping")
    return data


# ---------------------------------------------------------------------------
# State helpers
# ---------------------------------------------------------------------------

def state_path(session_id: str) -> Path:
    return Path(f".ii/runs/{session_id}/state.json")


def load_state(session_id: str) -> dict[str, Any]:
    p = state_path(session_id)
    if not p.exists():
        die_internal(f"state file not found: {p}")
    try:
        return json.loads(p.read_text())
    except json.JSONDecodeError as e:
        die_internal(f"cannot parse state.json: {e}")


def save_state(session_id: str, state: dict[str, Any]) -> None:
    p = state_path(session_id)
    p.write_text(json.dumps(state, indent=2))


# ---------------------------------------------------------------------------
# Bridge file
# ---------------------------------------------------------------------------

def write_bridge(session_id: str, step: dict[str, Any]) -> None:
    bridge_path = Path(f"/tmp/pipeline-{session_id}.config.json")
    context = step.get("context")
    if context:
        allowed_tools = context.get("allowed-tools", [])
        raw_paths = context.get("paths", [])
        # Resolve to absolute paths relative to cwd
        cwd = Path.cwd()
        abs_paths = [str((cwd / p).resolve()) for p in raw_paths]
        blob = {
            "step_id": step["id"],
            "allowed_tools": allowed_tools,
            "paths": abs_paths,
        }
    else:
        blob = {}
    bridge_path.write_text(json.dumps(blob))


# ---------------------------------------------------------------------------
# Interpolation
# ---------------------------------------------------------------------------

ENV_VARS = {"CLAUDE_PROJECT_DIR", "CLAUDE_PLUGIN_ROOT", "CLAUDE_PLUGIN_DATA"}


def interpolate(text: str, pipeline: dict[str, Any], state: dict[str, Any]) -> str:
    """Resolve ${VAR} expressions in text."""

    step_state: dict[str, Any] = state.get("state", {})

    def replace(m: re.Match) -> str:
        var = m.group(1)
        if var in ENV_VARS:
            val = os.environ.get(var)
            return val if val is not None else m.group(0)
        if var == "ARGUMENTS":
            return state.get("args", "")
        if var == "II_PIPELINE_NAME":
            return state.get("pipeline", "")
        if var == "II_PIPELINE_VERSION":
            return str(pipeline.get("version", 1))
        if var == "CLAUDE_SESSION_ID":
            return state.get("session_id", "")
        # steps.<id>.field
        steps_m = re.match(r"^steps\.(\w+)\.(exit_code|success|answer)$", var)
        if steps_m:
            step_id = steps_m.group(1)
            field = steps_m.group(2)
            s = step_state.get(step_id, {})
            val = s.get(field, "")
            if val is None:
                return ""
            if isinstance(val, bool):
                return "true" if val else "false"
            return str(val)
        # Unknown var: leave as-is
        return m.group(0)

    return re.sub(r"\$\{([^}]+)\}", replace, text)


# ---------------------------------------------------------------------------
# Dispatch blob construction
# ---------------------------------------------------------------------------

def build_dispatch(
    step: dict[str, Any],
    pipeline: dict[str, Any],
    state: dict[str, Any],
    todo_updates: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    step_type = step["type"]
    interp = lambda s: interpolate(s, pipeline, state)

    if step_type == "procedure":
        proc_name = step["procedure"]
        raw_args = step.get("args", "")
        args_str = interp(raw_args)
        plugin_root = os.environ.get("CLAUDE_PLUGIN_ROOT", "")
        if not plugin_root:
            die_internal("CLAUDE_PLUGIN_ROOT is not set in pipeline-advance environment")
        dispatch = {
            "tool": "Bash",
            "args": {
                "command": f"uv run {plugin_root}/.claude/primitives/procedures/{proc_name}.py {args_str}",
                "description": f"Run procedure {proc_name}",
            },
        }

    elif step_type == "command":
        command = step["command"]
        raw_args = step.get("args", "")
        args_str = interp(raw_args)
        dispatch = {
            "tool": "SlashCommand",
            "args": {
                "command": command,
                "args": args_str,
            },
        }

    elif step_type == "subagent":
        raw_prompt = step.get("prompt", "")
        prompt = interp(raw_prompt)
        dispatch = {
            "tool": "Task",
            "args": {
                "description": f"Subagent: {step['subagent']}",
                "prompt": prompt,
            },
        }

    elif step_type == "skill":
        raw_prompt = step.get("prompt", "")
        prompt = interp(raw_prompt)
        dispatch = {
            "tool": "Skill",
            "args": {
                "skill": step["skill"],
                "args": prompt,
            },
        }

    elif step_type == "input":
        kind = step.get("kind", "text")
        message = interp(step.get("message", ""))
        args: dict[str, Any] = {"question": message}
        if kind == "select":
            args["options"] = step.get("options", [])
        dispatch = {
            "tool": "AskUserQuestion",
            "args": args,
        }

    else:
        die_invalid(f"unknown step type: {step_type!r}")

    dispatch["done"] = False
    if todo_updates is not None:
        dispatch["todo_updates"] = todo_updates
    return dispatch


# ---------------------------------------------------------------------------
# when: evaluation
# ---------------------------------------------------------------------------

def eval_when(expr: Any, step_state: dict[str, Any]) -> bool:
    if not isinstance(expr, dict):
        return True
    if "all" in expr:
        return all(eval_when(sub, step_state) for sub in expr["all"])
    if "any" in expr:
        return any(eval_when(sub, step_state) for sub in expr["any"])
    if "not" in expr:
        return not eval_when(expr["not"], step_state)
    if "step" in expr:
        target_id = expr["step"]
        s = step_state.get(target_id, {})
        if "success" in expr:
            return s.get("success") == expr["success"]
        if "answer" in expr:
            return s.get("answer") == expr["answer"]
    return True


# ---------------------------------------------------------------------------
# Verify procedures
# ---------------------------------------------------------------------------

def run_verify(
    step: dict[str, Any],
    state: dict[str, Any],
    exit_code: int,
) -> list[dict[str, Any]]:
    verify_procs = step.get("verify", [])
    if not verify_procs:
        return []

    results = []
    plugin_root = os.environ.get("CLAUDE_PLUGIN_ROOT", "")
    envelope = {
        "pipeline_name": state["pipeline"],
        "step_id": step["id"],
        "step_type": step["type"],
        "args": step.get("args", step.get("prompt", "")),
        "exit_code": exit_code,
        "stdout_path": "",
        "stderr_path": "",
        "cwd": str(Path.cwd()),
        "started_at": datetime.now(timezone.utc).isoformat(),
        "duration_ms": 0,
    }
    envelope_json = json.dumps(envelope)

    for proc_name in verify_procs:
        if plugin_root:
            proc_path = f"{plugin_root}/.claude/primitives/procedures/{proc_name}.py"
        else:
            proc_path = f".claude/primitives/procedures/{proc_name}.py"

        try:
            result = subprocess.run(
                ["uv", "run", proc_path, envelope_json],
                capture_output=True,
                text=True,
                timeout=30,
            )
            results.append({
                "name": proc_name,
                "exit": result.returncode,
                "reason": result.stderr.strip(),
            })
        except (subprocess.TimeoutExpired, FileNotFoundError) as e:
            results.append({
                "name": proc_name,
                "exit": 1,
                "reason": str(e),
            })

    return results


# ---------------------------------------------------------------------------
# Tool response outcome extraction
# ---------------------------------------------------------------------------

def extract_outcome(
    step: dict[str, Any],
    tool_response: dict[str, Any],
) -> tuple[int, Any, str]:
    """Returns (exit_code, answer, output_text).

    output_text is the flattened textual content of the tool response (used for
    subagent/skill display summaries). For procedure/command/input it is "".
    """
    step_type = step["type"]
    is_error = tool_response.get("is_error", False)

    if is_error:
        return 1, None, ""

    content = tool_response.get("content", "")
    if isinstance(content, list):
        # Claude tool response content is sometimes a list of blocks
        text_parts = []
        for block in content:
            if isinstance(block, dict) and block.get("type") == "text":
                text_parts.append(block.get("text", ""))
            elif isinstance(block, str):
                text_parts.append(block)
        content = "\n".join(text_parts)

    if step_type in ("procedure", "command"):
        # Parse "exit: N" from last line
        exit_code = 0
        if content:
            lines = content.strip().splitlines()
            for line in reversed(lines):
                m = re.search(r"\bexit:\s*(\d+)\b", line)
                if m:
                    exit_code = int(m.group(1))
                    break
        return exit_code, None, ""

    elif step_type in ("subagent", "skill"):
        # Return the response text so display:true steps can summarize it.
        return 0, None, content or ""

    elif step_type == "input":
        # AskUserQuestion tool_response shape (observed in CC session JSONL,
        # field `toolUseResult`): {
        #   "questions": [...],
        #   "answers": {<question_text>: <answer_string>, ...},
        #   "annotations": {<question_text>: {"notes": "..."}, ...}
        # }
        # The `content` string is a human-readable narration ("User has
        # answered your questions: ...") and must NOT be used as the answer.
        # Prefer answers{} directly; fall back conservatively.
        answers = tool_response.get("answers")
        if isinstance(answers, dict) and answers:
            # Single-question case: take the first (and usually only) value.
            vals = [v for v in answers.values() if v is not None and str(v).strip()]
            if vals:
                # If multiple questions, join; otherwise return the single string.
                answer = vals[0] if len(vals) == 1 else " | ".join(str(v) for v in vals)
                return 0, str(answer).strip(), ""
        selected = tool_response.get("selected_option")
        if selected:
            return 0, str(selected).strip(), ""
        # Conservative fallback: only use `content` if it looks like a terse
        # user answer, not a narrative/summary bleed-through from a previous
        # assistant turn. The canonical AskUserQuestion narration begins with
        # "User has answered"; anything else that is long or multi-line is
        # almost certainly not a real answer.
        if isinstance(content, str) and content.strip():
            stripped = content.strip()
            if stripped.startswith("User has answered"):
                # No structured answer available and narration not parseable.
                return 0, None, ""
            if "\n" in stripped or len(stripped) > 200:
                # Looks like bleed-through (assistant summary, subagent output).
                return 0, None, ""
            return 0, stripped, ""
        return 0, None, ""

    return 0, None, ""


# ---------------------------------------------------------------------------
# Next step resolution
# ---------------------------------------------------------------------------

def find_step_by_id(steps: list[dict], step_id: str) -> dict[str, Any] | None:
    for s in steps:
        if s.get("id") == step_id:
            return s
    return None


def linear_next(steps: list[dict], current_id: str) -> str | None:
    for i, s in enumerate(steps):
        if s.get("id") == current_id:
            if i + 1 < len(steps):
                return steps[i + 1]["id"]
            return None
    return None


# ---------------------------------------------------------------------------
# Init mode
# ---------------------------------------------------------------------------

def cmd_init(args: argparse.Namespace) -> None:
    pipeline_name = args.pipeline
    session_id = args.session
    raw_args = args.args or ""

    pipeline = load_pipeline(pipeline_name)
    steps = pipeline.get("steps", [])
    if not steps:
        die_invalid("pipeline has no steps")

    # Create run directories
    run_dir = Path(f".ii/runs/{session_id}")
    (run_dir / "step-outputs").mkdir(parents=True, exist_ok=True)
    (run_dir / "events.jsonl").touch()

    max_steps = pipeline.get("maxSteps", 50)
    first_step = steps[0]

    state: dict[str, Any] = {
        "pipeline": pipeline_name,
        "version": pipeline.get("version", 1),
        "session_id": session_id,
        "args": raw_args,
        "started_at": datetime.now(timezone.utc).isoformat(),
        "completed_at": None,
        "status": "running",
        "current_step": first_step["id"],
        "steps_executed": 0,
        "max_steps": max_steps,
        "state": {},
        "retry_counts": {},
    }
    save_state(session_id, state)

    # Write bridge file
    write_bridge(session_id, first_step)

    # Build todo-init tasks
    tasks = []
    for i, step in enumerate(steps):
        status = "in_progress" if i == 0 else "pending"
        step_type = step.get("type", "unknown")
        tasks.append({
            "id": step["id"],
            "content": f"{step['id']} \u2014 {step_type}",
            "status": status,
        })

    todo_init = {"tasks": tasks}

    # Build first dispatch
    todo_updates = [{"id": first_step["id"], "status": "in_progress"}]
    dispatch = build_dispatch(first_step, pipeline, state, todo_updates)

    # Emit
    print("<todo-init>")
    print(json.dumps(todo_init, indent=2))
    print("</todo-init>")
    print("<dispatch>")
    print(json.dumps(dispatch, indent=2))
    print("</dispatch>")


# ---------------------------------------------------------------------------
# Advance mode
# ---------------------------------------------------------------------------

def cmd_advance(args: argparse.Namespace) -> None:
    session_id = args.session
    tool_response_file = args.tool_response_file

    state = load_state(session_id)
    pipeline = load_pipeline(state["pipeline"])
    steps = pipeline.get("steps", [])

    current_step_id = state["current_step"]
    current_step = find_step_by_id(steps, current_step_id)
    if current_step is None:
        die_internal(f"current step {current_step_id!r} not found in pipeline")

    # Load tool response
    try:
        tool_response = json.loads(Path(tool_response_file).read_text())
    except (OSError, json.JSONDecodeError) as e:
        die_internal(f"cannot read tool response file: {e}")

    # Extract outcome
    exit_code, answer, output_text = extract_outcome(current_step, tool_response)

    # Run verify
    verify_results = run_verify(current_step, state, exit_code)
    all_verify_ok = all(r["exit"] == 0 for r in verify_results)

    # Determine success
    step_type = current_step["type"]
    if step_type == "input":
        success = exit_code == 0
    else:
        success = (exit_code == 0) and all_verify_ok

    # Update step state
    step_result: dict[str, Any] = {
        "exit_code": exit_code,
        "success": success,
        "verify_results": verify_results,
    }
    if answer is not None:
        step_result["answer"] = answer
    if output_text:
        step_result["output"] = output_text

    state["state"][current_step_id] = step_result
    state["steps_executed"] = state.get("steps_executed", 0) + 1

    # Check maxSteps
    if state["steps_executed"] > state["max_steps"]:
        state["completed_at"] = datetime.now(timezone.utc).isoformat()
        state["status"] = "failed"
        save_state(session_id, state)
        emit_done(f"Pipeline {state['pipeline']} failed: cycle_exceeded after {state['steps_executed']} steps.")
        return

    # Handle failure
    if not success:
        retry_counts = state.setdefault("retry_counts", {})
        max_retries = current_step.get("maxRetries", 0)
        current_retries = retry_counts.get(current_step_id, 0)

        if current_retries < max_retries:
            # Retry same step
            retry_counts[current_step_id] = current_retries + 1
            save_state(session_id, state)
            write_bridge(session_id, current_step)
            dispatch = build_dispatch(current_step, pipeline, state, [{"id": current_step_id, "status": "in_progress"}])
            print("<dispatch>")
            print(json.dumps(dispatch, indent=2))
            print("</dispatch>")
            return

        # Retries exhausted
        on_fail = current_step.get("on_fail")
        if on_fail:
            retry_counts.pop(current_step_id, None)
            next_step_id = on_fail
        else:
            # Terminal failure
            state["completed_at"] = datetime.now(timezone.utc).isoformat()
            state["status"] = "failed"
            save_state(session_id, state)
            retries = state["retry_counts"].get(current_step_id, 0)
            emit_done(f"Pipeline {state['pipeline']} failed at step {current_step_id!r} after {retries} retries.")
            return
    else:
        # Success: advance to next step
        retry_counts = state.setdefault("retry_counts", {})
        retry_counts.pop(current_step_id, None)

        explicit_next = current_step.get("next")
        if explicit_next:
            next_step_id = explicit_next
        else:
            next_step_id = linear_next(steps, current_step_id)

    if next_step_id is None:
        # Pipeline complete
        state["completed_at"] = datetime.now(timezone.utc).isoformat()
        state["status"] = "completed"
        save_state(session_id, state)
        total_retries = sum(state.get("retry_counts", {}).values())
        emit_done(f"Pipeline {state['pipeline']} completed. {state['steps_executed']} steps, {total_retries} retries.")
        return

    # Find next step
    next_step = find_step_by_id(steps, next_step_id)
    if next_step is None:
        die_internal(f"next step {next_step_id!r} not found in pipeline")

    # Evaluate when: clause — skip steps that don't match
    while next_step is not None:
        when_expr = next_step.get("when")
        if when_expr is None or eval_when(when_expr, state["state"]):
            break
        # Skip this step
        state["state"][next_step["id"]] = {"success": False, "skipped": True}
        next_step_id = linear_next(steps, next_step["id"])
        if next_step_id is None:
            next_step = None
        else:
            next_step = find_step_by_id(steps, next_step_id)

    if next_step is None:
        # All remaining steps skipped — pipeline done
        state["completed_at"] = datetime.now(timezone.utc).isoformat()
        state["status"] = "completed"
        save_state(session_id, state)
        total_retries = sum(state.get("retry_counts", {}).values())
        emit_done(f"Pipeline {state['pipeline']} completed (remaining steps skipped). {state['steps_executed']} steps, {total_retries} retries.")
        return

    # Update state with next step
    state["current_step"] = next_step["id"]
    save_state(session_id, state)

    # Write bridge for next step
    write_bridge(session_id, next_step)

    # Build dispatch for next step
    todo_updates = [
        {"id": current_step_id, "status": "done" if success else "failed"},
        {"id": next_step["id"], "status": "in_progress"},
    ]
    dispatch = build_dispatch(next_step, pipeline, state, todo_updates)

    # If the completed step had display: true, attach a summarize_previous blob
    if current_step.get("display"):
        summary_info: dict[str, Any] = {
            "step_id": current_step_id,
            "step_type": step_type,
            "success": success,
        }
        step_state = state["state"].get(current_step_id, {})
        if "answer" in step_state:
            summary_info["answer"] = step_state["answer"]
        if "exit_code" in step_state:
            summary_info["exit_code"] = step_state["exit_code"]
        if "output" in step_state:
            summary_info["output"] = step_state["output"]
        dispatch["summarize_previous"] = summary_info

    print("<dispatch>")
    print(json.dumps(dispatch, indent=2))
    print("</dispatch>")


def emit_done(summary: str) -> None:
    blob = {"done": True, "summary": summary}
    print("<dispatch>")
    print(json.dumps(blob, indent=2))
    print("</dispatch>")


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(description="pipeline-advance")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--init", action="store_true")
    mode.add_argument("--advance", action="store_true")

    parser.add_argument("--pipeline", help="Pipeline name (init mode)")
    parser.add_argument("--args", dest="args", default="", help="Raw pipeline args (init mode)")
    parser.add_argument("--session", required=True, help="Session ID")
    parser.add_argument("--tool-name", help="Tool name (advance mode)")
    parser.add_argument("--tool-input-file", help="Path to tool input JSON (advance mode)")
    parser.add_argument("--tool-response-file", help="Path to tool response JSON (advance mode)")

    args = parser.parse_args()

    if args.init:
        if not args.pipeline:
            die_internal("--pipeline is required in init mode")
        cmd_init(args)
    else:
        if not args.tool_response_file:
            die_internal("--tool-response-file is required in advance mode")
        cmd_advance(args)


if __name__ == "__main__":
    main()
