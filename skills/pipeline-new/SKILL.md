---
name: pipeline-new
description: Scaffold a new ii pipeline file at .ii/pipelines/<name>.pipeline.yaml and validate it.
argument-hint: <pipeline-name>
allowed-tools:
  - Read
  - Write
  - Bash
---

# pipeline-new

Scaffold a new ii pipeline file and validate it. Delegates authoring guidance to the `authoring-pipelines` skill.

## Instructions

1. The pipeline name is `$ARGUMENTS` (everything the user typed after the skill name). If it's missing or blank, print:
   ```
   usage: /pipeline:new <pipeline-name>
   name must match ^[a-z0-9][a-z0-9-]*$ — lowercase, digits, dashes, no leading dash.
   ```
   and stop.

2. Validate the name locally against `^[a-z0-9][a-z0-9-]*$`. If it fails, print the regex error and stop.

3. Target path: `.ii/pipelines/$ARGUMENTS.pipeline.yaml`.

4. If the target already exists (Read tool on the path succeeds), print:
   ```
   .ii/pipelines/$ARGUMENTS.pipeline.yaml already exists — not overwriting.
   ```
   and stop.

5. Write the file with this minimal scaffold (use the Write tool):

   ```yaml
   name: $ARGUMENTS
   version: 1
   description: "TODO: one sentence describing what this pipeline does."
   steps:
     - id: placeholder
       type: display
       message: "Replace this step. Pipeline $ARGUMENTS scaffolded from pipeline-new."
   ```

6. Validate the new file by running:
   ```bash
   uv run ${CLAUDE_PLUGIN_ROOT}/primitives/procedures/validate-pipeline.py .ii/pipelines/$ARGUMENTS.pipeline.yaml
   ```
   Report the exit code and stdout/stderr. If exit code is non-zero, tell the user the scaffold is broken and flag it as a bug in `pipeline-new`.

7. Summarize for the user:
   - Path of the new file.
   - Validation status (OK / FAIL).
   - Next step: "Use the authoring-pipelines skill to replace the placeholder step and grow the pipeline."

## Notes

- This skill does NOT invoke the runner. Use the `pipeline-run` skill to execute a pipeline.
- It does NOT open any editor or modal; it just writes the file.
- For authoring guidance, defer to the `authoring-pipelines` skill.
