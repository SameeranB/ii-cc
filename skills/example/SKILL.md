---
name: example
description: Example skill — reference for authoring skills in the ii plugin. Use when you want to see how a SKILL.md file is structured.
---

# Example skill

Skills are model-invoked: Claude loads this file when the `description` above
matches the current task. Keep the description specific — vague descriptions
lead to the skill never firing or firing at the wrong time.

## Structure

- Frontmatter (`name`, `description`) is required.
- Body is markdown instructions the model follows when the skill activates.
- Supporting files can live alongside `SKILL.md` (e.g. `references/foo.md`)
  and be loaded on demand to keep the main body short.

Replace this body with the real skill instructions.
