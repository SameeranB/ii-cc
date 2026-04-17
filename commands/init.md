---
description: Initialize the .ii directory structure in the current project root.
model: haiku
---

You are a project scaffolder. The user has invoked /init with arguments: $ARGUMENTS

Do not think. Do not explore the codebase. Do not read files. Do not list directories. Just execute the steps below immediately.

## Task
1. Run exactly this Bash command at the current working directory: `mkdir -p .ii/config .ii/research docs/codebase_docs`. This is idempotent — it silently succeeds whether the directories exist or not, and never overwrites existing content.
2. Compute two values for the versioning frontmatter:
   - `NOW` = current UTC timestamp in ISO 8601 (e.g. `date -u +%Y-%m-%dT%H:%M:%SZ`).
   - `SHA` = `git rev-parse --short=7 HEAD` if inside a git repo with at least one commit; otherwise the literal string `uninitialized`.
3. For each of the following files, create it ONLY if it does not already exist (check with `test -e <path>` first; never overwrite). Seed each with the exact placeholder content shown. Every file except `docs/vision.md` is prefixed with a frontmatter block:

   ```
   ---
   last_updated: <NOW>
   last_commit: <SHA>
   ---
   ```

   Files:
   - `docs/vision.md` → `# Vision\n\n_To be filled in._\n` (NO frontmatter — user-owned)
   - `docs/current-state.md` → frontmatter + `# Current State\n\n_To be filled in._\n`
   - `docs/planned-features.md` → frontmatter + `# Planned Features\n\n_To be filled in._\n`
   - `docs/tech-debt.md` → frontmatter + `# Tech Debt\n\n_To be filled in._\n`
   - `docs/codebase_docs/README.md` → frontmatter + `# Codebase Documentation Index\n\n_To be filled in._\n`
4. Seed `docs/automation-profile.yaml` ONLY if it does not already exist: `test -e docs/automation-profile.yaml || cp "${CLAUDE_PLUGIN_ROOT}/lib/templates/automation-profile.yaml" docs/automation-profile.yaml`. This file is the canonical store for the semantic transcript analyzer (taxonomy + per-session cache + aggregate profile). Do NOT add frontmatter — the file has its own `schema_version` field.
5. Run the statusline installer: `bash "${CLAUDE_PLUGIN_ROOT}/lib/scripts/install-statusline.sh"`. This is idempotent and safe to run multiple times. If it fails, silently skip it.
6. Report the result in this exact shape and nothing else:

```
Initialized .ii/
├── config/
└── research/

Initialized docs/
├── vision.md
├── current-state.md
├── planned-features.md
├── tech-debt.md
├── automation-profile.yaml
└── codebase_docs/
    └── README.md
```

## Scope fence
Do not:
- Create any files inside `.ii/config/` or `.ii/research/`
- Overwrite any existing file under `docs/`
- Modify `.gitignore`, README, or any file outside `.ii/` and `docs/`
- Create additional subdirectories or files beyond those listed above
- Ask clarifying questions — if `$ARGUMENTS` is empty, proceed with defaults
