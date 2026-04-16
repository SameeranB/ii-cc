"""
Count and summarise Claude Code primitive files found in a project root.

Inputs:  CLI args: <root — path to project root, defaults to cwd>.
Outputs: stdout — plain-text table of primitive counts grouped by type.
         stderr — human-readable warnings (e.g. missing directories).
Exit codes:
  0  Success — summary printed.
  1  Runtime error — root path does not exist or is not a directory.
  2  Usage error — too many arguments.

Self-test:
  $ uv run list-primitives.py .                  # → table for current project, exit 0
  $ uv run list-primitives.py /nonexistent       # → error on stderr, exit 1
  $ uv run list-primitives.py a b c              # → usage on stderr, exit 2
"""

# /// script
# requires-python = ">=3.11"
# dependencies = ["rich==13.9.4"]
# ///

import sys
from pathlib import Path
from rich.console import Console
from rich.table import Table

console = Console()

PRIMITIVE_TYPES: list[tuple[str, str, list[str]]] = [
    # (type_label, subdir_relative_to_claude, glob_pattern)
    ("command",   "commands",                    ["*.md"]),
    ("agent",     "agents",                      ["*.md"]),
    ("skill",     "skills",                      ["*/SKILL.md"]),
    ("procedure", "primitives/procedures",        ["*.py"]),
    ("hook",      ".",                            ["settings.json"]),
    ("mcp",       "..",                           [".mcp.json"]),
    ("agentmd",   "..",                           ["CLAUDE.md", "AGENTS.md", "Agent.md"]),
]


def count_primitives(root: Path) -> list[tuple[str, int, list[str]]]:
    claude_dir = root / ".claude"
    rows: list[tuple[str, int, list[str]]] = []

    for label, subdir, patterns in PRIMITIVE_TYPES:
        search_root = (claude_dir / subdir).resolve()
        found: list[str] = []
        for pattern in patterns:
            try:
                found.extend(str(p.relative_to(root)) for p in search_root.glob(pattern) if p.is_file())
            except (OSError, ValueError):
                pass
        rows.append((label, len(found), found))

    return rows


def main() -> None:
    if len(sys.argv) > 2:
        print("Usage: list-primitives.py [root]", file=sys.stderr)
        sys.exit(2)

    root = Path(sys.argv[1]) if len(sys.argv) == 2 else Path.cwd()

    if not root.exists() or not root.is_dir():
        print(f"Error: {root} does not exist or is not a directory", file=sys.stderr)
        sys.exit(1)

    rows = count_primitives(root)
    total = sum(count for _, count, _ in rows)

    table = Table(title=f"Primitives in [bold]{root}[/bold]", show_lines=False)
    table.add_column("Type", style="cyan", min_width=12)
    table.add_column("Count", justify="right", style="bold")
    table.add_column("Files", style="dim")

    for label, count, files in rows:
        file_list = ", ".join(files) if files else "—"
        table.add_row(label, str(count) if count else "—", file_list)

    table.add_section()
    table.add_row("[bold]total[/bold]", f"[bold]{total}[/bold]", "")

    console.print(table)


if __name__ == "__main__":
    main()
