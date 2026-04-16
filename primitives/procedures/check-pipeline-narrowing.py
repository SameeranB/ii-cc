# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "pyyaml==6.0.2",
# ]
# ///
"""check-pipeline-narrowing — static validator for pipeline context narrowing constraints.

Inputs:
    --pipeline  path to a pipeline YAML file.

Outputs:
    stdout  "OK" on success.
    stderr  human-readable error description on failure.

Exit codes:
    0   valid — all context narrowing constraints are satisfied.
    1   internal error (file not found, YAML parse error, primitive not found).
    2   narrowing violation — context grants capabilities not declared by primitive.

Self-test:
    uv run ${CLAUDE_PLUGIN_ROOT}/primitives/procedures/check-pipeline-narrowing.py --pipeline tests/fixtures/pipelines/narrowing-valid-subset.pipeline.yaml
    # -> prints "OK", exit 0
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Any, NoReturn

import yaml


def die_internal(msg: str) -> NoReturn:
    print(f"internal error: {msg}", file=sys.stderr)
    sys.exit(1)


def die_narrowing_violation(step_id: str, tool: str, primitive_name: str) -> NoReturn:
    print(
        f"narrowing violation: step '{step_id}' context.allowed-tools contains '{tool}' not declared by primitive '{primitive_name}'",
        file=sys.stderr,
    )
    sys.exit(2)


def find_primitive_path(step: dict[str, Any], step_type: str) -> Path:
    """Resolve the path to a primitive file based on step type and reference."""
    if step_type == "subagent":
        subagent_name = step.get("subagent")
        if not subagent_name:
            die_internal(f"step {step.get('id')!r}: subagent step missing 'subagent' field")
        return Path(f"agents/{subagent_name}.md")
    elif step_type == "skill":
        skill_name = step.get("skill")
        if not skill_name:
            die_internal(f"step {step.get('id')!r}: skill step missing 'skill' field")
        # Try the standard path first, then fallback
        primary = Path(f"skills/{skill_name}/SKILL.md")
        fallback = Path(f"skills/{skill_name}.md")
        return primary if primary.exists() else fallback
    else:
        die_internal(f"step {step.get('id')!r}: unexpected step type {step_type!r}")


def parse_frontmatter(content: str) -> dict[str, Any]:
    """Extract and parse YAML frontmatter from a markdown file."""
    lines = content.split("\n")
    if len(lines) < 2 or lines[0] != "---":
        return {}

    # Find closing delimiter
    end_idx = None
    for i in range(1, len(lines)):
        if lines[i] == "---":
            end_idx = i
            break

    if end_idx is None:
        return {}

    frontmatter_str = "\n".join(lines[1:end_idx])
    try:
        return yaml.safe_load(frontmatter_str) or {}
    except yaml.YAMLError as e:
        die_internal(f"yaml parse error in frontmatter: {e}")


def check_pipeline_narrowing(pipeline_path: Path) -> None:
    """Validate that context narrowing constraints are satisfied."""
    if not pipeline_path.exists():
        die_internal(f"file not found: {pipeline_path}")
    if not pipeline_path.is_file():
        die_internal(f"not a file: {pipeline_path}")

    try:
        raw = pipeline_path.read_text()
    except OSError as e:
        die_internal(f"cannot read {pipeline_path}: {e}")

    try:
        data = yaml.safe_load(raw)
    except yaml.YAMLError as e:
        die_internal(f"yaml parse error in {pipeline_path}: {e}")

    if not isinstance(data, dict):
        die_internal("top-level pipeline document must be a mapping")

    steps = data.get("steps", [])
    for step in steps:
        step_id = step.get("id")
        step_type = step.get("type")

        # Only subagent and skill steps can have context blocks
        if step_type not in ("subagent", "skill"):
            continue

        context = step.get("context")
        if context is None:
            continue

        if not isinstance(context, dict):
            die_internal(f"step {step_id!r}: context must be a mapping")

        allowed_tools = context.get("allowed-tools")
        if allowed_tools is None:
            continue

        if not isinstance(allowed_tools, list):
            die_internal(
                f"step {step_id!r}: context.allowed-tools must be a list"
            )

        # Find and read the primitive file
        primitive_path = find_primitive_path(step, step_type)
        if not primitive_path.exists():
            die_internal(f"step {step_id!r}: primitive not found: {primitive_path}")

        try:
            primitive_content = primitive_path.read_text()
        except OSError as e:
            die_internal(
                f"step {step_id!r}: cannot read primitive {primitive_path}: {e}"
            )

        # Parse frontmatter
        frontmatter = parse_frontmatter(primitive_content)

        # Get the primitive's declared allowed-tools
        # Support both "allowed-tools" (spec) and "tools" (legacy agents) fields
        primitive_allowed_tools = frontmatter.get("allowed-tools")
        if primitive_allowed_tools is None:
            primitive_allowed_tools = frontmatter.get("tools")
        if primitive_allowed_tools is None:
            # No restriction declared; allow anything
            continue

        # Convert to list if it's a space-separated string (legacy agent format with "tools: Read, Write, Edit")
        if isinstance(primitive_allowed_tools, str):
            primitive_allowed_tools = [t.strip() for t in primitive_allowed_tools.split(",") if t.strip()]

        if not isinstance(primitive_allowed_tools, list):
            die_internal(
                f"step {step_id!r}: primitive {primitive_path} has malformed allowed-tools frontmatter"
            )

        # Convert to set for membership checking
        primitive_tools_set = set(primitive_allowed_tools)

        # Check that every tool in context.allowed-tools is in the primitive's list
        for tool in allowed_tools:
            if tool not in primitive_tools_set:
                primitive_name = frontmatter.get("name", primitive_path.stem)
                die_narrowing_violation(step_id, tool, primitive_name)


def main() -> None:
    if len(sys.argv) != 3 or sys.argv[1] != "--pipeline":
        print(
            "usage: check-pipeline-narrowing.py --pipeline <path-to-pipeline.yaml>",
            file=sys.stderr,
        )
        sys.exit(2)

    path = Path(sys.argv[2])
    check_pipeline_narrowing(path)
    print("OK")
    sys.exit(0)


if __name__ == "__main__":
    main()
