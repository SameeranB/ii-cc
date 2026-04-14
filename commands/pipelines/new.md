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
