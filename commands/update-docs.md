---
name: update-docs
description: Write this session's outcomes back into docs/ — updates current-state, codebase_docs, planned-features, and tech-debt based on the conversation so far.
---

Dispatch the `docs-updater` subagent to capture what happened in this conversation. The subagent reads the conversation context, determines what was built or changed, and updates `docs/` accordingly. It does not explore the codebase or run git — the conversation is its only scope signal.

Use the Agent tool to dispatch `docs-updater` with this brief:

> The user just ran /update-docs. Read the preceding conversation — everything discussed, built, decided, or deferred — and update docs/ to reflect the session's outcomes. Follow your system prompt exactly.

After the subagent reports back, summarize to the user in ≤ 3 bullets:
- Which files changed and why (one line each)
- Anything the subagent chose not to write and why

No diff dumps. No full file contents. Just the three bullets.
