# .ii/runs/

Per-run state directories written by the pipeline runner (Phase 3).

- **Layout:** `.ii/runs/<session_id>/state.json`, `.ii/runs/<session_id>/events.jsonl`, `.ii/runs/<session_id>/step-outputs/`.
- **Keyed by:** Claude Code session id — parallel runs never collide.
- **Populated by:** `/pipeline:run` (not yet shipped). Phase 1 ships this directory as an empty convention only.
- **Git:** `.gitkeep` is tracked; all `<session_id>/` subdirectories should be git-ignored by the project that uses ii.
