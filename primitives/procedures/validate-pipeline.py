# /// script
# requires-python = ">=3.11"
# dependencies = [
#   "pyyaml==6.0.2",
#   "jsonschema==4.23.0",
# ]
# ///
"""validate-pipeline — structural validator for .ii/pipelines/<name>.pipeline.yaml files.

Inputs:
    argv[1]  path to a pipeline YAML file.

Outputs:
    stdout  "OK" on success.
    stderr  human-readable error description on failure.

Exit codes:
    0   valid — file matches schema and all cross-references resolve.
    1   internal error (file not found, YAML parse error, schema not found).
    2   validation error (structural or cross-reference).

Self-test:
    uv run ${CLAUDE_PLUGIN_ROOT}/primitives/procedures/validate-pipeline.py tests/fixtures/pipelines/valid-minimal.pipeline.yaml
    # -> prints "OK", exit 0
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import NoReturn

import yaml
from jsonschema import Draft202012Validator


def die_internal(msg: str) -> NoReturn:
    print(f"internal error: {msg}", file=sys.stderr)
    sys.exit(1)


def die_invalid(msg: str) -> NoReturn:
    print(f"invalid: {msg}", file=sys.stderr)
    sys.exit(2)


def walk_when(
    expr: object,
    step_id: str,
    prior_ids: set[str],
    input_step_ids: set[str],
) -> None:
    if not isinstance(expr, dict):
        return
    if "all" in expr and isinstance(expr["all"], list):
        for sub in expr["all"]:
            walk_when(sub, step_id, prior_ids, input_step_ids)
        return
    if "any" in expr and isinstance(expr["any"], list):
        for sub in expr["any"]:
            walk_when(sub, step_id, prior_ids, input_step_ids)
        return
    if "not" in expr:
        walk_when(expr["not"], step_id, prior_ids, input_step_ids)
        return
    if "step" in expr:
        target = expr["step"]
        if target not in prior_ids:
            die_invalid(
                f"step {step_id!r}: when references unknown or forward step {target!r}"
            )
        if "answer" in expr and target not in input_step_ids:
            die_invalid(
                f"step {step_id!r}: when.answer references non-input step {target!r}"
            )


def find_schema() -> Path:
    root_env = os.environ.get("CLAUDE_PLUGIN_ROOT")
    if root_env:
        candidate = Path(root_env) / "schemas" / "pipeline.schema.json"
        if candidate.exists():
            return candidate
    here = Path(__file__).resolve()
    candidate = here.parents[2] / "schemas" / "pipeline.schema.json"
    if candidate.exists():
        return candidate
    die_internal(f"could not locate pipeline.schema.json (tried {candidate})")


def main() -> None:
    if len(sys.argv) != 2:
        print("usage: validate-pipeline.py <path-to-pipeline.yaml>", file=sys.stderr)
        sys.exit(2)

    path = Path(sys.argv[1])
    if not path.exists():
        die_internal(f"file not found: {path}")
    if not path.is_file():
        die_internal(f"not a file: {path}")

    try:
        raw = path.read_text()
    except OSError as e:
        die_internal(f"cannot read {path}: {e}")

    try:
        data = yaml.safe_load(raw)
    except yaml.YAMLError as e:
        die_internal(f"yaml parse error in {path}: {e}")

    if not isinstance(data, dict):
        die_invalid("top-level pipeline document must be a mapping")

    schema_path = find_schema()
    try:
        schema = json.loads(schema_path.read_text())
    except (OSError, json.JSONDecodeError) as e:
        die_internal(f"cannot load schema {schema_path}: {e}")

    validator = Draft202012Validator(schema)
    errors = sorted(validator.iter_errors(data), key=lambda e: list(e.absolute_path))
    if errors:
        first = errors[0]
        loc = "/".join(str(p) for p in first.absolute_path) or "<root>"
        die_invalid(f"schema violation at {loc}: {first.message}")

    steps = data.get("steps", [])
    ids = [s.get("id") for s in steps]

    seen: set[str] = set()
    for sid in ids:
        if sid in seen:
            die_invalid(f"duplicate step id: {sid!r}")
        seen.add(sid)

    valid_targets = set(ids)
    for step in steps:
        sid = step.get("id")
        nxt = step.get("next")
        if nxt is not None and nxt not in valid_targets:
            die_invalid(f"step {sid!r}: next target {nxt!r} does not exist")
        onf = step.get("on_fail")
        if onf is not None and onf != "self" and onf not in valid_targets:
            die_invalid(f"step {sid!r}: on_fail target {onf!r} does not exist")

    input_step_ids = {s.get("id") for s in steps if s.get("type") == "input"}
    prior_ids: set[str] = set()
    for step in steps:
        sid = step.get("id")
        expr = step.get("when")
        if expr is not None:
            walk_when(expr, sid, prior_ids, input_step_ids)
        prior_ids.add(sid)

    stem = path.name
    if stem.endswith(".pipeline.yaml"):
        stem = stem[: -len(".pipeline.yaml")]
    elif stem.endswith(".yaml"):
        stem = stem[: -len(".yaml")]
    declared = data.get("name")
    if ".ii/pipelines" in str(path.resolve()) and declared != stem:
        die_invalid(
            f"name field {declared!r} does not match filename stem {stem!r}"
        )

    print("OK")
    sys.exit(0)


if __name__ == "__main__":
    main()
