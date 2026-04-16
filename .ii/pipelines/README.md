# .ii/pipelines/

Pipeline definitions for this project, one file per pipeline.

- **File convention:** `<name>.pipeline.yaml` — `<name>` must match the `name:` field inside.
- **Schema:** `schemas/pipeline.schema.json` in the ii plugin repo.
- **Authoring:** use the `authoring-pipelines` skill or `/pipelines:new <name>`.
- **Validation:** `uv run ${CLAUDE_PLUGIN_ROOT}/primitives/procedures/validate-pipeline.py <file>` — exit 0 if valid, exit 2 if invalid.
- **Execution:** handled by `/pipeline:run <name>` (Phase 3 — not yet shipped).

Git tracks this directory. Run state lives under `.ii/runs/`, not here.
