# ii Pipeline Foundation (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Land the non-runtime foundation for ii pipelines — directory conventions, machine-readable schema, structural validator procedure, authoring skill, and a scaffolding slash command — so that pipelines can be authored and statically validated before the runner (Phase 3) or the UI wiring (Phase 2) exist.

**Architecture:** Phase 1 is declarative + deterministic only. The JSON Schema is the authoritative structural contract derived from the schema spec. A single `uv` Python procedure (`validate-pipeline.py`) validates any `.pipeline.yaml` file against the schema — this is the only executable code in this phase. An authoring skill teaches the model how to write pipelines; a slash command scaffolds blank files. No runner, no hooks, no interpolation, no UI changes.

**Tech Stack:** YAML (pipeline files), JSON Schema draft 2020-12, Python 3.11 via `uv` with PEP 723 deps (`pyyaml`, `jsonschema`), Bash for the test harness, Claude Code skill/command markdown format.

**Input contracts:**
- Schema spec: `docs/superpowers/specs/2026-04-14-ii-pipeline-schema-design.md` — the source of truth for every field.
- Runner spec: `docs/superpowers/specs/2026-04-14-ii-pipeline-runner-design.md` — consulted only to avoid stepping on runner-owned surfaces (`resolve-pipeline-step`, `check-pipeline-narrowing`, `/pipeline:run`). Phase 1 must not create those.

**Out of scope for Phase 1 (tracked for later phases, do not build):**
- `resolve-pipeline-step.py`, `check-pipeline-narrowing.py`, and the narrowing-rule enforcement (Phase 3).
- Any `hooks/pipeline-*.sh` script and `hooks.json` registration (Phase 3).
- `/pipeline:run` command file (Phase 3).
- Composer view reading pipelines from disk, SSE watcher on `.ii/pipelines/`, `feature-scaffold.pipeline.yaml` seed pipeline for UI demo (Phase 2).
- The fixture pipeline created in Phase 1 is for **validator tests only** and lives under `tests/fixtures/`, not `.ii/pipelines/`. Phase 2 creates the UI seed file separately.

---

## File Structure

```
schemas/
  pipeline.schema.json                           # Task 2 — JSON Schema derived from spec

.claude/primitives/procedures/
  validate-pipeline.py                           # Task 4 — uv script, structural validator

tests/
  fixtures/pipelines/
    valid-minimal.pipeline.yaml                  # Task 3 — smallest passing pipeline
    valid-all-step-types.pipeline.yaml           # Task 3 — exercises every step type + context
    invalid-missing-name.pipeline.yaml           # Task 3 — missing top-level required field
    invalid-unknown-step-type.pipeline.yaml      # Task 3 — step.type not in enum
    invalid-duplicate-step-id.pipeline.yaml      # Task 3 — two steps share an id
    invalid-next-target-missing.pipeline.yaml    # Task 3 — next: points to nonexistent id
    invalid-context-on-procedure.pipeline.yaml   # Task 3 — context: block on a procedure step
  procedures/
    test_validate_pipeline.sh                    # Task 4 — bash harness runs procedure over fixtures

skills/authoring-pipelines/
  SKILL.md                                       # Task 5 — six-section authoring skill

commands/pipelines/
  new.md                                         # Task 6 — /pipelines:new scaffold command

.ii/pipelines/
  .gitkeep                                       # Task 1 — directory convention marker
  README.md                                      # Task 1 — one-paragraph explainer

.ii/runs/
  .gitkeep                                       # Task 1 — directory convention marker
  README.md                                      # Task 1 — one-paragraph explainer

docs/
  current-state.md                               # Task 7 — Phase 1 landing note
  planned-features.md                            # Task 7 — tick Phase 1 items
  codebase_docs/pipelines.md                     # Task 7 — new codebase doc for pipeline subsystem
```

**Responsibilities:**
- `schemas/pipeline.schema.json` — single machine-readable contract for pipeline YAML. Every other piece in Phase 1 either tests against it or documents how to satisfy it.
- `validate-pipeline.py` — the only executable artifact. Takes one path, exits 0 on valid, 2 on invalid, 1 on internal error. Does NOT check narrowing (that's Phase 3).
- `tests/fixtures/pipelines/*.pipeline.yaml` — validator test corpus. Drives the TDD loop for the validator.
- `tests/procedures/test_validate_pipeline.sh` — reproducible harness: run once, every fixture must give its expected exit code.
- `skills/authoring-pipelines/SKILL.md` — teaches the model to create new pipeline files following the schema.
- `commands/pipelines/new.md` — user-invokable scaffold. Thin: prompts for a pipeline name, writes a skeleton file to `.ii/pipelines/<name>.pipeline.yaml`, runs the validator on it.
- `.ii/pipelines/` and `.ii/runs/` — directory conventions committed to the repo via `.gitkeep` + a README so consumers (and the Phase 2 composer, Phase 3 runner) have a stable landing spot.

---

## Task 1: Directory Conventions

**Files:**
- Create: `.ii/pipelines/.gitkeep` (empty)
- Create: `.ii/pipelines/README.md`
- Create: `.ii/runs/.gitkeep` (empty)
- Create: `.ii/runs/README.md`

- [ ] **Step 1: Create the `.ii/pipelines/` directory marker**

```bash
mkdir -p /Users/caronex/.claude/dev-plugins/ii/.ii/pipelines
touch /Users/caronex/.claude/dev-plugins/ii/.ii/pipelines/.gitkeep
```

- [ ] **Step 2: Write `.ii/pipelines/README.md`**

File: `/Users/caronex/.claude/dev-plugins/ii/.ii/pipelines/README.md`

```markdown
# .ii/pipelines/

Pipeline definitions for this project, one file per pipeline.

- **File convention:** `<name>.pipeline.yaml` — `<name>` must match the `name:` field inside.
- **Schema:** `schemas/pipeline.schema.json` in the ii plugin repo.
- **Authoring:** use the `authoring-pipelines` skill or `/pipelines:new <name>`.
- **Validation:** `uv run .claude/primitives/procedures/validate-pipeline.py <file>` — exit 0 if valid, exit 2 if invalid.
- **Execution:** handled by `/pipeline:run <name>` (Phase 3 — not yet shipped).

Git tracks this directory. Run state lives under `.ii/runs/`, not here.
```

- [ ] **Step 3: Create the `.ii/runs/` directory marker**

```bash
mkdir -p /Users/caronex/.claude/dev-plugins/ii/.ii/runs
touch /Users/caronex/.claude/dev-plugins/ii/.ii/runs/.gitkeep
```

- [ ] **Step 4: Write `.ii/runs/README.md`**

File: `/Users/caronex/.claude/dev-plugins/ii/.ii/runs/README.md`

```markdown
# .ii/runs/

Per-run state directories written by the pipeline runner (Phase 3).

- **Layout:** `.ii/runs/<session_id>/state.json`, `.ii/runs/<session_id>/events.jsonl`, `.ii/runs/<session_id>/step-outputs/`.
- **Keyed by:** Claude Code session id — parallel runs never collide.
- **Populated by:** `/pipeline:run` (not yet shipped). Phase 1 ships this directory as an empty convention only.
- **Git:** `.gitkeep` is tracked; all `<session_id>/` subdirectories should be git-ignored by the project that uses ii.
```

- [ ] **Step 5: Commit**

```bash
cd /Users/caronex/.claude/dev-plugins/ii
git add .ii/pipelines/.gitkeep .ii/pipelines/README.md .ii/runs/.gitkeep .ii/runs/README.md
git commit -m "feat(pipelines): scaffold .ii/pipelines and .ii/runs directory conventions"
```

---

## Task 2: Pipeline JSON Schema

**Files:**
- Create: `schemas/pipeline.schema.json`

This task transcribes the schema spec (`docs/superpowers/specs/2026-04-14-ii-pipeline-schema-design.md`) into a machine-readable JSON Schema. The schema is the validator's rulebook.

**Scope of the schema (v1):**
- Top-level required fields: `name`, `version`, `steps`.
- Top-level optional: `description`, `maxSteps`.
- Step discriminator: `type` enum of `procedure | subagent | skill | command | input | display`.
- Per-type conditional required fields (see spec §"Step Schema — Type-Specific Fields").
- `context:` block permitted only on `subagent` and `skill` steps; permitted sub-fields `allowed-tools`, `paths`, `mcp` only.
- Common step fields: `id` (required), `name`, `description`, `condition`, `next`, `on_fail`, `maxRetries`.
- `input` step: `kind` enum `text | select`, `key` required, `options` required when `kind: select`.

**Out of schema (checked by the validator procedure in Task 4, not by JSON Schema alone):**
- Unique `id` across the `steps` array (JSON Schema can't express cross-item uniqueness on a nested field easily; handled in Python).
- `next:` / `on_fail:` targets resolving to a real `id` in the same file (cross-reference check; handled in Python).
- Narrowing-rule validation of `context:` against primitive frontmatter — explicitly Phase 3.

- [ ] **Step 1: Write `schemas/pipeline.schema.json`**

File: `/Users/caronex/.claude/dev-plugins/ii/schemas/pipeline.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://github.com/caronex/ii/schemas/pipeline.schema.json",
  "title": "ii Pipeline",
  "description": "Structural schema for .ii/pipelines/<name>.pipeline.yaml files. Derived from docs/superpowers/specs/2026-04-14-ii-pipeline-schema-design.md.",
  "type": "object",
  "required": ["name", "version", "steps"],
  "additionalProperties": false,
  "properties": {
    "name": {
      "type": "string",
      "pattern": "^[a-z0-9][a-z0-9-]*$",
      "description": "Pipeline identifier; must match the filename stem."
    },
    "version": {
      "type": "integer",
      "minimum": 1
    },
    "description": { "type": "string" },
    "maxSteps": {
      "type": "integer",
      "minimum": 1,
      "default": 50
    },
    "steps": {
      "type": "array",
      "minItems": 1,
      "items": { "$ref": "#/$defs/step" }
    }
  },
  "$defs": {
    "step": {
      "type": "object",
      "required": ["id", "type"],
      "additionalProperties": false,
      "properties": {
        "id": {
          "type": "string",
          "pattern": "^[a-z_][a-z0-9_]*$"
        },
        "type": {
          "type": "string",
          "enum": ["procedure", "subagent", "skill", "command", "input", "display"]
        },
        "name": { "type": "string" },
        "description": { "type": "string" },
        "condition": { "type": "string" },
        "next": { "type": "string" },
        "on_fail": { "type": "string" },
        "maxRetries": { "type": "integer", "minimum": 0 },

        "procedure": { "type": "string" },
        "args": { "type": "string" },

        "subagent": { "type": "string" },
        "skill": { "type": "string" },
        "prompt": { "type": "string" },
        "outputs": {
          "type": "array",
          "items": { "type": "string" }
        },
        "context": { "$ref": "#/$defs/contextBlock" },

        "command": { "type": "string" },

        "kind": { "type": "string", "enum": ["text", "select"] },
        "key": { "type": "string" },
        "message": { "type": "string" },
        "options": {
          "type": "array",
          "items": { "type": "string" }
        },
        "default": { "type": "string" }
      },
      "allOf": [
        {
          "if": { "properties": { "type": { "const": "procedure" } }, "required": ["type"] },
          "then": { "required": ["procedure"] }
        },
        {
          "if": { "properties": { "type": { "const": "subagent" } }, "required": ["type"] },
          "then": { "required": ["subagent", "prompt"] }
        },
        {
          "if": { "properties": { "type": { "const": "skill" } }, "required": ["type"] },
          "then": { "required": ["skill", "prompt"] }
        },
        {
          "if": { "properties": { "type": { "const": "command" } }, "required": ["type"] },
          "then": { "required": ["command"] }
        },
        {
          "if": { "properties": { "type": { "const": "input" } }, "required": ["type"] },
          "then": { "required": ["kind", "key", "message"] }
        },
        {
          "if": {
            "properties": { "type": { "const": "input" }, "kind": { "const": "select" } },
            "required": ["type", "kind"]
          },
          "then": { "required": ["options"] }
        },
        {
          "if": { "properties": { "type": { "const": "display" } }, "required": ["type"] },
          "then": { "required": ["message"] }
        },
        {
          "if": {
            "properties": { "type": { "enum": ["procedure", "command", "input", "display"] } },
            "required": ["type"]
          },
          "then": { "not": { "required": ["context"] } }
        }
      ]
    },
    "contextBlock": {
      "type": "object",
      "additionalProperties": false,
      "properties": {
        "allowed-tools": {
          "type": "array",
          "items": { "type": "string" }
        },
        "paths": {
          "type": "array",
          "items": { "type": "string" }
        },
        "mcp": {
          "type": "array",
          "items": { "type": "string" }
        }
      }
    }
  }
}
```

- [ ] **Step 2: Sanity-check the schema is valid JSON**

```bash
python3 -c "import json; json.load(open('/Users/caronex/.claude/dev-plugins/ii/schemas/pipeline.schema.json')); print('ok')"
```

Expected: `ok`

- [ ] **Step 3: Commit**

```bash
cd /Users/caronex/.claude/dev-plugins/ii
git add schemas/pipeline.schema.json
git commit -m "feat(pipelines): add JSON Schema for pipeline YAML files"
```

---

## Task 3: Validator Test Fixtures

**Files:**
- Create: `tests/fixtures/pipelines/valid-minimal.pipeline.yaml`
- Create: `tests/fixtures/pipelines/valid-all-step-types.pipeline.yaml`
- Create: `tests/fixtures/pipelines/invalid-missing-name.pipeline.yaml`
- Create: `tests/fixtures/pipelines/invalid-unknown-step-type.pipeline.yaml`
- Create: `tests/fixtures/pipelines/invalid-duplicate-step-id.pipeline.yaml`
- Create: `tests/fixtures/pipelines/invalid-next-target-missing.pipeline.yaml`
- Create: `tests/fixtures/pipelines/invalid-context-on-procedure.pipeline.yaml`

These fixtures are the TDD corpus for the validator procedure in Task 4. Every file has a naming-convention contract: `valid-*` → exit 0, `invalid-*` → exit 2.

- [ ] **Step 1: Write `valid-minimal.pipeline.yaml` — smallest passing pipeline**

File: `/Users/caronex/.claude/dev-plugins/ii/tests/fixtures/pipelines/valid-minimal.pipeline.yaml`

```yaml
name: minimal
version: 1
steps:
  - id: only_step
    type: display
    message: "Hello from the minimal pipeline."
```

- [ ] **Step 2: Write `valid-all-step-types.pipeline.yaml` — exercises every step type + context block**

File: `/Users/caronex/.claude/dev-plugins/ii/tests/fixtures/pipelines/valid-all-step-types.pipeline.yaml`

```yaml
name: all-step-types
version: 2
description: "Exercises every step type and the context block."
maxSteps: 20
steps:
  - id: ctx
    type: procedure
    procedure: context-builder
    args: "."

  - id: parse
    type: skill
    skill: ticket-parser
    prompt: "Parse ${ARGUMENTS}"
    outputs: [title, priority]

  - id: implement
    type: subagent
    subagent: implementer
    prompt: "Implement ${steps.parse.title}"
    context:
      allowed-tools: [Read, Edit]
      paths: [src/, tests/]
      mcp: []
    outputs: [files_changed]
    maxRetries: 2
    on_fail: error_fixer

  - id: error_fixer
    type: subagent
    subagent: error-fixer
    prompt: "Fix the errors."
    next: implement

  - id: create_spec
    type: command
    command: /spec:create
    args: "${steps.parse.title}"
    condition: '${steps.ctx.exit_code} == "0"'

  - id: confirm
    type: input
    kind: select
    key: action
    message: "Proceed?"
    options: [yes, no]
    default: yes

  - id: done
    type: display
    message: "Pipeline finished."
```

- [ ] **Step 3: Write `invalid-missing-name.pipeline.yaml`**

File: `/Users/caronex/.claude/dev-plugins/ii/tests/fixtures/pipelines/invalid-missing-name.pipeline.yaml`

```yaml
version: 1
steps:
  - id: only_step
    type: display
    message: "No top-level name field."
```

- [ ] **Step 4: Write `invalid-unknown-step-type.pipeline.yaml`**

File: `/Users/caronex/.claude/dev-plugins/ii/tests/fixtures/pipelines/invalid-unknown-step-type.pipeline.yaml`

```yaml
name: bad-type
version: 1
steps:
  - id: bogus
    type: wizard
    prompt: "not a real type"
```

- [ ] **Step 5: Write `invalid-duplicate-step-id.pipeline.yaml`**

File: `/Users/caronex/.claude/dev-plugins/ii/tests/fixtures/pipelines/invalid-duplicate-step-id.pipeline.yaml`

```yaml
name: dup-id
version: 1
steps:
  - id: step_a
    type: display
    message: "first"
  - id: step_a
    type: display
    message: "second — duplicate id"
```

- [ ] **Step 6: Write `invalid-next-target-missing.pipeline.yaml`**

File: `/Users/caronex/.claude/dev-plugins/ii/tests/fixtures/pipelines/invalid-next-target-missing.pipeline.yaml`

```yaml
name: bad-next
version: 1
steps:
  - id: first
    type: display
    message: "jumps to a step that does not exist"
    next: nowhere
  - id: second
    type: display
    message: "unreachable"
```

- [ ] **Step 7: Write `invalid-context-on-procedure.pipeline.yaml`**

File: `/Users/caronex/.claude/dev-plugins/ii/tests/fixtures/pipelines/invalid-context-on-procedure.pipeline.yaml`

```yaml
name: bad-context
version: 1
steps:
  - id: script
    type: procedure
    procedure: lint
    args: "."
    context:
      allowed-tools: [Read]
```

- [ ] **Step 8: Commit**

```bash
cd /Users/caronex/.claude/dev-plugins/ii
git add tests/fixtures/pipelines/
git commit -m "test(pipelines): add validator fixture corpus (valid + invalid cases)"
```

---

## Task 4: `validate-pipeline` Procedure (TDD)

**Files:**
- Create: `tests/procedures/test_validate_pipeline.sh` (written first, fails)
- Create: `.claude/primitives/procedures/validate-pipeline.py` (written second, makes tests pass)

**Procedure contract (see schema spec §"Storage and Discovery"):**
- **Input:** one positional CLI arg — path to a `.pipeline.yaml` file.
- **Output:**
  - Exit 0 + stdout `OK` on success.
  - Exit 2 + stderr with a structured error describing the first violation found on failure.
  - Exit 1 + stderr on internal error (can't read file, malformed YAML, missing schema).
- **Checks (in order):**
  1. File exists and is readable.
  2. Parses as YAML.
  3. Validates against `schemas/pipeline.schema.json` (found via `CLAUDE_PLUGIN_ROOT` env var if set, otherwise relative to the procedure file).
  4. `name:` field matches the file's basename (without `.pipeline.yaml`).
  5. All `id:` values are unique across `steps`.
  6. Every `next:` and `on_fail:` target (except the literal `self`) refers to a real step `id` in the same file.
- **Not checked (Phase 3 concerns):** narrowing rules against primitive frontmatter, `condition:` expression validity beyond schema type, `${...}` reference resolution.

- [ ] **Step 1: Write the bash test harness (failing)**

File: `/Users/caronex/.claude/dev-plugins/ii/tests/procedures/test_validate_pipeline.sh`

```bash
#!/usr/bin/env bash
# Test harness for validate-pipeline.py
# Every fixture under tests/fixtures/pipelines/ named valid-* must exit 0.
# Every fixture named invalid-* must exit 2.
# Any other exit code is a test failure.

set -u

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PROCEDURE="$REPO_ROOT/.claude/primitives/procedures/validate-pipeline.py"
FIXTURE_DIR="$REPO_ROOT/tests/fixtures/pipelines"

pass=0
fail=0
failures=()

for fixture in "$FIXTURE_DIR"/*.pipeline.yaml; do
  base="$(basename "$fixture")"
  case "$base" in
    valid-*)   expected=0 ;;
    invalid-*) expected=2 ;;
    *)         echo "SKIP: $base (unknown prefix)"; continue ;;
  esac

  uv run "$PROCEDURE" "$fixture" >/tmp/validate_pipeline_stdout 2>/tmp/validate_pipeline_stderr
  actual=$?

  if [ "$actual" -eq "$expected" ]; then
    pass=$((pass+1))
    echo "PASS: $base (exit $actual)"
  else
    fail=$((fail+1))
    failures+=("$base: expected exit $expected, got $actual")
    echo "FAIL: $base — expected exit $expected, got $actual"
    echo "  stdout: $(cat /tmp/validate_pipeline_stdout)"
    echo "  stderr: $(cat /tmp/validate_pipeline_stderr)"
  fi
done

echo
echo "Results: $pass passed, $fail failed"
if [ "$fail" -gt 0 ]; then
  echo "Failures:"
  for f in "${failures[@]}"; do
    echo "  - $f"
  done
  exit 1
fi
exit 0
```

- [ ] **Step 2: Make the harness executable and run it to watch it fail**

```bash
chmod +x /Users/caronex/.claude/dev-plugins/ii/tests/procedures/test_validate_pipeline.sh
/Users/caronex/.claude/dev-plugins/ii/tests/procedures/test_validate_pipeline.sh
```

Expected: every fixture fails because `validate-pipeline.py` doesn't exist yet (`uv run` reports the script missing). The harness should print `FAIL: <name> — expected exit N, got <non-zero>`.

- [ ] **Step 3: Write the procedure**

File: `/Users/caronex/.claude/dev-plugins/ii/.claude/primitives/procedures/validate-pipeline.py`

```python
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
    uv run .claude/primitives/procedures/validate-pipeline.py tests/fixtures/pipelines/valid-minimal.pipeline.yaml
    # → prints "OK", exit 0
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator


def die_internal(msg: str) -> None:
    print(f"internal error: {msg}", file=sys.stderr)
    sys.exit(1)


def die_invalid(msg: str) -> None:
    print(f"invalid: {msg}", file=sys.stderr)
    sys.exit(2)


def find_schema() -> Path:
    # 1. $CLAUDE_PLUGIN_ROOT/schemas/pipeline.schema.json
    root_env = os.environ.get("CLAUDE_PLUGIN_ROOT")
    if root_env:
        candidate = Path(root_env) / "schemas" / "pipeline.schema.json"
        if candidate.exists():
            return candidate
    # 2. relative to this file: ../../../schemas/pipeline.schema.json
    here = Path(__file__).resolve()
    candidate = here.parents[3] / "schemas" / "pipeline.schema.json"
    if candidate.exists():
        return candidate
    die_internal(f"could not locate pipeline.schema.json (tried {candidate})")
    raise SystemExit(1)  # unreachable, for type-checkers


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
    errors = sorted(validator.iter_errors(data), key=lambda e: e.path)
    if errors:
        first = errors[0]
        loc = "/".join(str(p) for p in first.absolute_path) or "<root>"
        die_invalid(f"schema violation at {loc}: {first.message}")

    # Cross-reference checks not expressible in JSON Schema:
    steps = data.get("steps", [])
    ids = [s.get("id") for s in steps]

    # 1. Unique ids
    seen: set[str] = set()
    for sid in ids:
        if sid in seen:
            die_invalid(f"duplicate step id: {sid!r}")
        seen.add(sid)

    # 2. next / on_fail references must resolve
    valid_targets = set(ids)
    for step in steps:
        sid = step.get("id")
        nxt = step.get("next")
        if nxt is not None and nxt not in valid_targets:
            die_invalid(f"step {sid!r}: next target {nxt!r} does not exist")
        onf = step.get("on_fail")
        if onf is not None and onf != "self" and onf not in valid_targets:
            die_invalid(f"step {sid!r}: on_fail target {onf!r} does not exist")

    # 3. name matches filename stem
    stem = path.name
    if stem.endswith(".pipeline.yaml"):
        stem = stem[: -len(".pipeline.yaml")]
    elif stem.endswith(".yaml"):
        stem = stem[: -len(".yaml")]
    declared = data.get("name")
    # Fixture files under tests/fixtures/ are allowed to mismatch (their names encode
    # test-case intent like "invalid-missing-name"). Enforce strictly only when the
    # file lives under .ii/pipelines/.
    if ".ii/pipelines" in str(path.resolve()) and declared != stem:
        die_invalid(
            f"name field {declared!r} does not match filename stem {stem!r}"
        )

    print("OK")
    sys.exit(0)


if __name__ == "__main__":
    main()
```

- [ ] **Step 4: Run the harness — all fixtures must pass**

```bash
/Users/caronex/.claude/dev-plugins/ii/tests/procedures/test_validate_pipeline.sh
```

Expected output tail:
```
Results: 7 passed, 0 failed
```
Exit code 0.

If any fixture fails, read the printed stderr, fix either the procedure or the fixture (not both at once), and rerun.

- [ ] **Step 5: Spot-check a valid fixture manually**

```bash
cd /Users/caronex/.claude/dev-plugins/ii
uv run .claude/primitives/procedures/validate-pipeline.py tests/fixtures/pipelines/valid-minimal.pipeline.yaml
```

Expected: stdout `OK`, exit code 0.

- [ ] **Step 6: Spot-check an invalid fixture manually**

```bash
cd /Users/caronex/.claude/dev-plugins/ii
uv run .claude/primitives/procedures/validate-pipeline.py tests/fixtures/pipelines/invalid-duplicate-step-id.pipeline.yaml; echo "exit=$?"
```

Expected: stderr `invalid: duplicate step id: 'step_a'`, `exit=2`.

- [ ] **Step 7: Commit**

```bash
cd /Users/caronex/.claude/dev-plugins/ii
git add tests/procedures/test_validate_pipeline.sh .claude/primitives/procedures/validate-pipeline.py
git commit -m "feat(pipelines): structural validator procedure + harness"
```

---

## Task 5: `authoring-pipelines` Skill

**Files:**
- Create: `skills/authoring-pipelines/SKILL.md`

This skill follows the same six-section shape as the existing `authoring-procedures` (~164 lines): `When to use`, `1. Create`, `2. Test locally`, `3. Verify`, `4. Guide the user to test`, `5. Tune on feedback`. Frontmatter is just `name` + `description`.

- [ ] **Step 1: Write the skill file**

File: `/Users/caronex/.claude/dev-plugins/ii/skills/authoring-pipelines/SKILL.md`

```markdown
---
name: authoring-pipelines
description: Use when the user asks to create, edit, or review an ii pipeline YAML file under .ii/pipelines/. Covers authoring structure, structural validation via validate-pipeline, and the hand-off to the user for running the pipeline.
---

# Authoring ii Pipelines

An ii pipeline is a YAML file at `.ii/pipelines/<name>.pipeline.yaml` that sequences Claude Code primitives (procedures, subagents, skills, commands) plus structural `input` / `display` steps. Pipelines are validated structurally by `validate-pipeline.py` and executed by `/pipeline:run` (Phase 3 runner).

Canonical references — consult these before authoring anything:
- Schema spec: `docs/superpowers/specs/2026-04-14-ii-pipeline-schema-design.md`
- JSON Schema: `schemas/pipeline.schema.json`
- Runner spec (read-only — the runner is not your concern when authoring): `docs/superpowers/specs/2026-04-14-ii-pipeline-runner-design.md`

## When to use

Use this skill when the user wants to:
- Create a new pipeline from scratch (often kicked off by `/pipelines:new <name>`).
- Add, remove, or reorder steps in an existing pipeline.
- Add a `context:` narrowing block to a `subagent` or `skill` step.
- Diagnose a pipeline that `validate-pipeline` rejects.

Do NOT use this skill when the user asks about:
- Executing a pipeline — that's `/pipeline:run` (Phase 3).
- Writing a new primitive (subagent, skill, command, procedure) — those have dedicated `authoring-*` skills.
- UI rendering of pipelines on the Composer canvas — Phase 2 work.

## 1. Create

A pipeline file has three required top-level fields and a `steps:` array. Start from the minimal shape and grow it:

```yaml
name: <stem-matches-filename>
version: 1
description: "One sentence: what does this pipeline do?"
steps:
  - id: first_step
    type: display
    message: "Replace me."
```

### Rules the schema enforces

- `name` must match `^[a-z0-9][a-z0-9-]*$` and equal the filename stem (e.g. `feature-scaffold` → `feature-scaffold.pipeline.yaml`).
- `version` is an integer ≥ 1. Bump in place on edits.
- Every step has a unique `id` matching `^[a-z_][a-z0-9_]*$`.
- `type` is one of: `procedure`, `subagent`, `skill`, `command`, `input`, `display`.
- `context:` blocks are allowed only on `subagent` and `skill` steps, and only with the sub-fields `allowed-tools`, `paths`, `mcp`. Never `model`, `effort`, `hooks`, `memory`.

### Step-type cheat sheet

| Type | Required fields | Outputs model |
|---|---|---|
| `procedure` | `procedure` (name) | auto: `stdout`, `stderr`, `exit_code` |
| `subagent` | `subagent` (name), `prompt` | declared via `outputs: [...]` |
| `skill` | `skill` (name), `prompt` | declared via `outputs: [...]` |
| `command` | `command` (e.g. `/spec:create`) | auto: `stdout` |
| `input` | `kind` (`text`/`select`), `key`, `message` (+ `options` when `kind: select`) | auto: the field named by `key` |
| `display` | `message` | — |

### Variable interpolation

Pipelines use CC-native `${VAR}` with an ii extension `${steps.<id>.<field>}` for step outputs. The runner resolves these at dispatch time; you just write them.

- `$ARGUMENTS`, `$1`, `$2`, `$ARGUMENTS[N]` — pipeline invocation args.
- `${steps.<id>.<field>}` — a prior step's output. If `<field>` is undeclared the reference resolves to empty string; if declared-but-missing the runner fails the step.
- `${II_PIPELINE_DIR}`, `${II_PIPELINE_NAME}`, `${II_PIPELINE_VERSION}`, `${CLAUDE_PROJECT_DIR}`, `${CLAUDE_SESSION_ID}`, `${CLAUDE_PLUGIN_ROOT}` — built-ins.

### Control flow

- Default is linear fall-through. Add `next: <other_id>` to override.
- Add `on_fail: <id>` (or `on_fail: self` for retry) for failure branching.
- `maxRetries: N` applies before `on_fail` fires.
- `condition: '${steps.x.exit_code} == "0"'` — `==` and `!=` only in v1, no `&&`/`||`.
- `maxSteps` on the pipeline (default 50) caps total step executions.

### Primitive → step binding

A step references an *existing* primitive by name. **Author the primitive first**, then reference it. If the primitive needs to exist and doesn't, stop and ask the user to create it (via the relevant `authoring-*` skill) before continuing.

## 2. Test locally

After writing the file, validate it immediately:

```bash
uv run .claude/primitives/procedures/validate-pipeline.py .ii/pipelines/<name>.pipeline.yaml
```

Exit 0 and stdout `OK` → the file is structurally sound.
Exit 2 → read the stderr. It names the field and the violation. Fix in place.
Exit 1 → internal error (YAML parse failure, schema missing). Don't keep authoring; figure out the tooling problem first.

The validator does NOT check:
- whether the referenced primitives exist on disk
- whether `context:` narrowing actually narrows the primitive's frontmatter (that's Phase 3, `check-pipeline-narrowing`)
- whether `${...}` references resolve at runtime

So a file that validates can still fail at run time — this is expected for Phase 1.

## 3. Verify

Before handing back to the user, verify by inspection:

- [ ] File lives at `.ii/pipelines/<name>.pipeline.yaml` and `name:` matches the stem.
- [ ] Every referenced primitive exists. Check `agents/<name>.md` for subagents, `skills/<name>/SKILL.md` for skills, `commands/<path>.md` for commands, `.claude/primitives/procedures/<name>.py` for procedures.
- [ ] Every `${steps.<id>.<field>}` references a step that runs before the reference point (either via linear order or via `next:`/`on_fail:` arrival) and declares the field in its `outputs:` list (or the field is auto-exposed for its type).
- [ ] The pipeline has at least one terminal path — a step with no `next:` that is reachable and is the end of the array or has all downstream steps gated by `condition:`.
- [ ] `validate-pipeline.py` exits 0.

## 4. Guide the user to test

Once the pipeline validates, the user still needs to drive execution. For Phase 1 (pre-runner), the instructions are:

1. Inspect the file: `cat .ii/pipelines/<name>.pipeline.yaml`.
2. Validate: `uv run .claude/primitives/procedures/validate-pipeline.py .ii/pipelines/<name>.pipeline.yaml`.
3. Dry-trace by hand: walk the steps array, resolving `condition:` and `next:` manually, to convince yourself the happy path terminates and the failure branches land somewhere sensible.
4. Phase 3 landing note: `/pipeline:run <name> <args>` will execute the pipeline once the runner is shipped. Don't wire any execution path in Phase 1 — the runner does not exist yet.

## 5. Tune on feedback

Pipelines are tuned by the same evolution loop the vision describes: run → observe → adjust. Until the runner lands, tuning is limited to structural refinement. When the user reports a problem:

- "It didn't validate." → Rerun the validator, read the stderr, fix the one offending field. Don't restructure; one fix per iteration.
- "A referenced primitive doesn't exist." → Stop; route the user to the appropriate `authoring-*` skill to author it first.
- "I want this step to be narrower than the primitive." → Add a `context:` block with the tightest `allowed-tools` / `paths` / `mcp` subset that still lets the step do its job. Never copy the primitive's full allowlist into `context:` — that defeats the purpose.
- "I want to branch on a result." → Use `condition:` on downstream steps or `next:` overrides. Keep expressions to simple `==`/`!=` until v2 lands.
- "I want to loop until success." → Use `on_fail: self` with `maxRetries: N`, or jump backward with `next:` after a gate step. `maxSteps` will still bound the total.

Every tuning pass bumps `version:` by one. Git keeps the history.
```

- [ ] **Step 2: Verify the skill file is well-formed markdown**

```bash
head -5 /Users/caronex/.claude/dev-plugins/ii/skills/authoring-pipelines/SKILL.md
wc -l /Users/caronex/.claude/dev-plugins/ii/skills/authoring-pipelines/SKILL.md
```

Expected: first 5 lines show the YAML frontmatter (`---` … `---`); line count roughly 130–170.

- [ ] **Step 3: Commit**

```bash
cd /Users/caronex/.claude/dev-plugins/ii
git add skills/authoring-pipelines/SKILL.md
git commit -m "feat(pipelines): add authoring-pipelines skill"
```

---

## Task 6: `/pipelines:new` Scaffold Command

**Files:**
- Create: `commands/pipelines/new.md`

This is a user-invokable slash command that scaffolds a blank pipeline file under `.ii/pipelines/<name>.pipeline.yaml` and validates it. Body style matches existing commands (`commands/init.md`, `commands/update-docs.md`): prose instructions with numbered steps, minimal frontmatter.

- [ ] **Step 1: Write the command file**

File: `/Users/caronex/.claude/dev-plugins/ii/commands/pipelines/new.md`

````markdown
---
description: Scaffold a new ii pipeline file at .ii/pipelines/<name>.pipeline.yaml and validate it.
argument-hint: <pipeline-name>
allowed-tools:
  - Read
  - Write
  - Bash
---

# /pipelines:new

Scaffold a new ii pipeline file and validate it. Delegates authoring guidance to the `authoring-pipelines` skill.

## Instructions

1. The first argument is the pipeline name: `$1`. If it's missing, print:
   ```
   usage: /pipelines:new <pipeline-name>
   name must match ^[a-z0-9][a-z0-9-]*$ — lowercase, digits, dashes, no leading dash.
   ```
   and stop.

2. Validate the name locally against `^[a-z0-9][a-z0-9-]*$`. If it fails, print the regex error and stop.

3. Target path: `.ii/pipelines/$1.pipeline.yaml`.

4. If the target already exists (Read tool on the path succeeds), print:
   ```
   .ii/pipelines/$1.pipeline.yaml already exists — not overwriting.
   ```
   and stop.

5. Write the file with this minimal scaffold (use the Write tool):

   ```yaml
   name: $1
   version: 1
   description: "TODO: one sentence describing what this pipeline does."
   steps:
     - id: placeholder
       type: display
       message: "Replace this step. Pipeline $1 scaffolded from /pipelines:new."
   ```

6. Validate the new file by running:
   ```bash
   uv run .claude/primitives/procedures/validate-pipeline.py .ii/pipelines/$1.pipeline.yaml
   ```
   Report the exit code and stdout/stderr. If exit code is non-zero, tell the user the scaffold is broken and flag it as a bug in `/pipelines:new`.

7. Summarize for the user:
   - Path of the new file.
   - Validation status (OK / FAIL).
   - Next step: "Use the authoring-pipelines skill to replace the placeholder step and grow the pipeline."

## Notes

- This command does NOT invoke the runner. The runner is Phase 3.
- It does NOT open any editor or modal; it just writes the file.
- For authoring guidance, defer to the `authoring-pipelines` skill.
````

- [ ] **Step 2: Sanity-check the file renders as valid markdown + frontmatter**

```bash
head -8 /Users/caronex/.claude/dev-plugins/ii/commands/pipelines/new.md
```

Expected: frontmatter block (`---` … `---`) followed by the `# /pipelines:new` heading.

- [ ] **Step 3: Commit**

```bash
cd /Users/caronex/.claude/dev-plugins/ii
git add commands/pipelines/new.md
git commit -m "feat(pipelines): add /pipelines:new scaffolding command"
```

---

## Task 7: Documentation Sync

**Files:**
- Modify: `docs/current-state.md`
- Modify: `docs/planned-features.md`
- Create: `docs/codebase_docs/pipelines.md`

Phase 1 landing must be reflected in the docs so the PM and future sessions can pick up the state. Dispatch `ii:docs-updater` rather than editing directly — it handles frontmatter stamping.

- [ ] **Step 1: Dispatch the docs-updater subagent**

Invoke the `ii:docs-updater` agent via the Agent tool with this prompt:

> Phase 1 of the pipeline iteration has landed. Update `docs/current-state.md` and `docs/planned-features.md` to reflect these new artifacts:
>
> - `schemas/pipeline.schema.json` — machine-readable JSON Schema for pipeline YAML, derived from the schema spec.
> - `.claude/primitives/procedures/validate-pipeline.py` — `uv` structural validator; exit 0 = OK, exit 2 = invalid, exit 1 = internal error. Checks: JSON Schema conformance, unique step ids, `next`/`on_fail` reference resolution, filename/name-field agreement for files under `.ii/pipelines/`. Does NOT check narrowing rules (Phase 3).
> - `tests/fixtures/pipelines/` — seven test fixtures (valid-minimal, valid-all-step-types, five invalid-* cases).
> - `tests/procedures/test_validate_pipeline.sh` — bash harness; `valid-*` fixtures must exit 0, `invalid-*` must exit 2.
> - `skills/authoring-pipelines/SKILL.md` — six-section authoring skill (When / Create / Test / Verify / Guide / Tune).
> - `commands/pipelines/new.md` — `/pipelines:new <name>` scaffolding command.
> - `.ii/pipelines/{.gitkeep,README.md}` and `.ii/runs/{.gitkeep,README.md}` — committed directory conventions.
>
> Phase 2 (UI wire-up) and Phase 3 (runner — `/pipeline:run`, `resolve-pipeline-step`, `check-pipeline-narrowing`, the three hooks) are NOT started. The Composer view still renders mock data. Update "In progress" and "Not started" sections accordingly.
>
> Also create `docs/codebase_docs/pipelines.md` — a new codebase doc covering the pipeline subsystem's surface (JSON Schema location, validator contract, skill, scaffold command, directory conventions, explicit list of what Phase 1 does NOT include). Keep it under 100 lines and index it in `docs/codebase_docs/README.md` if that index exists.
>
> Stamp frontmatter on every file written. Do not touch `docs/vision.md`.

- [ ] **Step 2: Verify the docs updates are sensible**

Spot-check each file:

```bash
head -20 /Users/caronex/.claude/dev-plugins/ii/docs/current-state.md
head -20 /Users/caronex/.claude/dev-plugins/ii/docs/planned-features.md
cat /Users/caronex/.claude/dev-plugins/ii/docs/codebase_docs/pipelines.md
```

Expected: current-state mentions the Phase 1 artifacts; planned-features shows Phase 1 items ticked off or annotated; new `pipelines.md` exists with a clear "what Phase 1 includes / excludes" split.

- [ ] **Step 3: Commit**

```bash
cd /Users/caronex/.claude/dev-plugins/ii
git add docs/current-state.md docs/planned-features.md docs/codebase_docs/pipelines.md
# (and docs/codebase_docs/README.md if the updater touched it)
git commit -m "docs(pipelines): reflect Phase 1 foundation landing"
```

- [ ] **Step 4: Final phase-1 smoke check**

Run the validator harness one last time to confirm nothing broke during docs changes:

```bash
/Users/caronex/.claude/dev-plugins/ii/tests/procedures/test_validate_pipeline.sh
```

Expected: `Results: 7 passed, 0 failed`, exit 0.

---

## Phase 1 Acceptance Checklist

When every task above is complete:

- [ ] `schemas/pipeline.schema.json` exists and is valid JSON Schema draft 2020-12.
- [ ] `validate-pipeline.py` runs via `uv run` and exits 0/1/2 per contract.
- [ ] `tests/procedures/test_validate_pipeline.sh` passes all 7 fixtures.
- [ ] `skills/authoring-pipelines/SKILL.md` follows the six-section template.
- [ ] `/pipelines:new <name>` scaffolds `.ii/pipelines/<name>.pipeline.yaml` and the resulting file passes validation.
- [ ] `.ii/pipelines/` and `.ii/runs/` exist in the repo as committed directory conventions.
- [ ] `docs/current-state.md`, `docs/planned-features.md`, and `docs/codebase_docs/pipelines.md` reflect the Phase 1 landing and clearly mark Phase 2 + Phase 3 as not started.
- [ ] Nothing in Phase 1 touches `/pipeline:run`, the runner procedures, hooks, or the Composer view.
