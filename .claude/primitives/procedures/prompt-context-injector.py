# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///
"""prompt-context-injector — codebase context resolver for the Refine Mode hook.

Accepts the user's raw prompt and the session transcript, extracts entity names
(filenames, components, symbols), resolves matching files in the project cwd,
and emits a structured context block for injection via UserPromptSubmit.

CLI:
    uv run prompt-context-injector.py \\
        --prompt "<user's raw message>" \\
        --transcript-path "/path/to/session.jsonl" \\
        --cwd "/project/root"

Exit codes:
    0   success (context may be empty if no matches found)
    1   internal error

Output (stdout):
    {"additionalContext": "<markdown context block or empty string>"}
"""

from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import NamedTuple

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

MAX_FILES = 5
MAX_LINES_PER_FILE = 40
MAX_OUTPUT_BYTES = 8 * 1024  # 8 KB cap

SKIP_DIRS = {
    "node_modules", ".svelte-kit", ".git", "dist", ".venv",
    "__pycache__", ".cache", "build", "out", ".next", ".nuxt",
    "coverage", ".ii",
}

CONTENT_EXTENSIONS = {
    ".ts", ".tsx", ".svelte", ".py", ".md", ".js", ".jsx", ".json",
    ".css", ".scss", ".html", ".vue", ".go", ".rb", ".rs",
}

STOPWORDS = {
    "the", "and", "for", "that", "with", "this", "from", "have",
    "when", "what", "where", "which", "there", "here", "your",
    "can", "will", "should", "would", "could", "does", "into",
    "also", "just", "some", "more", "then", "than", "like",
    "about", "want", "need", "make", "sure", "code", "file",
    "function", "method", "class", "component", "module",
}


# ---------------------------------------------------------------------------
# Error helper
# ---------------------------------------------------------------------------

def die() -> None:
    """Print empty context JSON and exit 1."""
    try:
        print(json.dumps({"additionalContext": ""}))
    except Exception:
        pass
    sys.exit(1)


# ---------------------------------------------------------------------------
# Transcript parsing
# ---------------------------------------------------------------------------

def extract_transcript_text(transcript_path: str, last_n: int = 10) -> str:
    """Extract text from the last N user+assistant messages in the JSONL transcript."""
    if not transcript_path:
        return ""

    path = Path(transcript_path)
    if not path.exists():
        return ""

    messages: list[str] = []
    try:
        lines = path.read_text(encoding="utf-8", errors="replace").splitlines()
    except OSError:
        return ""

    for line in lines:
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError:
            continue

        role = obj.get("role", "")
        if role not in ("user", "assistant"):
            continue

        content = obj.get("content", "")
        if isinstance(content, str):
            messages.append(content)
        elif isinstance(content, list):
            for block in content:
                if isinstance(block, dict) and block.get("type") == "text":
                    text = block.get("text", "")
                    if text:
                        messages.append(text)

    # Return the last N messages joined
    return "\n".join(messages[-last_n:])


# ---------------------------------------------------------------------------
# Entity extraction
# ---------------------------------------------------------------------------

_BACKTICK_RE = re.compile(r"`([^`]+)`")
_PATH_LIKE_RE = re.compile(r"[\w\-]+(?:[./][\w\-]+)+")
_PASCAL_RE = re.compile(r"\b[A-Z][a-z]+(?:[A-Z][a-z]+)+\b")
_CAMEL_RE = re.compile(r"\b[a-z]+(?:[A-Z][a-z]+)+\b")
_EXT_RE = re.compile(r"\b[\w\-]+\.[a-zA-Z]{1,6}\b")


def extract_candidates(text: str) -> list[str]:
    """Extract candidate entity names from free text."""
    candidates: set[str] = set()

    # Backtick-quoted tokens (highest confidence)
    for m in _BACKTICK_RE.finditer(text):
        token = m.group(1).strip()
        # Take only the filename stem if it's a full path
        if "/" in token:
            token = token.rsplit("/", 1)[-1]
        if len(token) >= 3:
            candidates.add(token)

    # Path-like fragments (e.g. src/components/Foo, foo.ts)
    for m in _PATH_LIKE_RE.finditer(text):
        token = m.group(0)
        # Only keep the last component if long path
        if "/" in token:
            candidates.add(token.rsplit("/", 1)[-1])
        candidates.add(token)

    # PascalCase compound words (likely component/class names)
    for m in _PASCAL_RE.finditer(text):
        candidates.add(m.group(0))

    # camelCase words (likely function/variable names)
    for m in _CAMEL_RE.finditer(text):
        token = m.group(0)
        if len(token) >= 5:
            candidates.add(token)

    # Extension-bearing tokens (e.g. "pipeline.yaml", "hooks.json")
    for m in _EXT_RE.finditer(text):
        candidates.add(m.group(0))

    # Plain words from text (lower-confidence, filtered)
    for word in re.findall(r"\b[a-zA-Z][\w\-]{3,}\b", text):
        lower = word.lower()
        if lower not in STOPWORDS and len(word) >= 4:
            candidates.add(word)

    return list(candidates)


# ---------------------------------------------------------------------------
# File resolution
# ---------------------------------------------------------------------------

class FileMatch(NamedTuple):
    path: Path
    score: int  # higher = more relevant


def get_tracked_files(cwd: Path) -> set[Path] | None:
    """Use git ls-files to get the tracked file list (fast .gitignore support)."""
    try:
        result = subprocess.run(
            ["git", "ls-files", "--cached", "--others", "--exclude-standard"],
            cwd=str(cwd),
            capture_output=True,
            text=True,
            timeout=5,
        )
        if result.returncode == 0:
            files: set[Path] = set()
            for line in result.stdout.splitlines():
                p = cwd / line
                if p.suffix in CONTENT_EXTENSIONS:
                    files.add(p)
            return files
    except (OSError, subprocess.TimeoutExpired):
        pass
    return None


def walk_files(cwd: Path) -> list[Path]:
    """Walk cwd respecting skip dirs. Falls back from git ls-files."""
    tracked = get_tracked_files(cwd)
    if tracked is not None:
        return list(tracked)

    result: list[Path] = []
    for p in cwd.rglob("*"):
        if p.is_file() and p.suffix in CONTENT_EXTENSIONS:
            # Skip if any path component is in SKIP_DIRS
            if any(part in SKIP_DIRS for part in p.parts):
                continue
            result.append(p)
    return result


def resolve_files(candidates: list[str], cwd: Path) -> list[FileMatch]:
    """Resolve candidate names to file matches, ranked by confidence."""
    all_files = walk_files(cwd)
    matches: dict[Path, int] = {}

    for candidate in candidates:
        candidate_lower = candidate.lower()
        candidate_stem = Path(candidate).stem.lower() if "." in candidate else candidate_lower

        for file_path in all_files:
            name_lower = file_path.name.lower()
            stem_lower = file_path.stem.lower()
            score = 0

            # Exact filename match (highest)
            if name_lower == candidate_lower:
                score = max(score, 100)
            # Exact stem match
            elif stem_lower == candidate_stem and len(candidate_stem) >= 4:
                score = max(score, 80)
            # Filename contains candidate (substring)
            elif candidate_lower in name_lower and len(candidate_lower) >= 4:
                score = max(score, 60)
            # Candidate contains filename stem (e.g. "DiscoveryTab" in "DiscoveryTab.svelte")
            elif name_lower in candidate_lower and len(name_lower) >= 4:
                score = max(score, 50)

            if score > 0:
                # Prefer shallower paths
                depth_penalty = len(file_path.relative_to(cwd).parts) - 1
                score = max(1, score - depth_penalty)
                existing = matches.get(file_path, 0)
                matches[file_path] = max(existing, score)

    # Content search for high-value candidates not yet matched by name
    name_matched = set(matches.keys())
    high_value = [c for c in candidates if len(c) >= 5 and "." not in c]

    for file_path in all_files:
        if file_path in name_matched:
            continue
        try:
            text = file_path.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue

        for candidate in high_value:
            if re.search(re.escape(candidate), text, re.IGNORECASE):
                existing = matches.get(file_path, 0)
                depth_penalty = len(file_path.relative_to(cwd).parts) - 1
                matches[file_path] = max(existing, max(1, 30 - depth_penalty))
                break

    ranked = sorted(matches.items(), key=lambda x: -x[1])
    return [FileMatch(path=p, score=s) for p, s in ranked]


# ---------------------------------------------------------------------------
# Context formatting
# ---------------------------------------------------------------------------

def format_context(matches: list[FileMatch], cwd: Path) -> str:
    """Format matched files as a markdown context block."""
    if not matches:
        return ""

    parts: list[str] = ["## Prompt Context\n\nReferenced files located:\n"]
    total_bytes = len(parts[0])

    for match in matches[:MAX_FILES]:
        try:
            lines = match.path.read_text(encoding="utf-8", errors="replace").splitlines()
        except OSError:
            continue

        snippet_lines = lines[:MAX_LINES_PER_FILE]
        snippet = "\n".join(snippet_lines)

        try:
            rel = match.path.relative_to(cwd)
        except ValueError:
            rel = match.path

        ext = match.path.suffix.lstrip(".") or "text"
        block = f"\n### {rel}\n```{ext}\n{snippet}\n```\n"

        if total_bytes + len(block) > MAX_OUTPUT_BYTES:
            break

        parts.append(block)
        total_bytes += len(block)

    if len(parts) <= 1:
        return ""

    return "".join(parts)


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(description="Inject codebase context for referenced entities.")
    parser.add_argument("--prompt", required=True, help="The user's raw prompt text")
    parser.add_argument("--transcript-path", default="", help="Path to the session JSONL transcript")
    parser.add_argument("--cwd", required=True, help="The project root directory to search")
    args = parser.parse_args()

    cwd = Path(args.cwd)
    if not cwd.is_dir():
        print(json.dumps({"additionalContext": ""}))
        return

    # Build search text from prompt + recent transcript
    transcript_text = extract_transcript_text(args.transcript_path, last_n=10)
    search_text = args.prompt + "\n" + transcript_text

    # Extract candidate entity names
    candidates = extract_candidates(search_text)
    if not candidates:
        print(json.dumps({"additionalContext": ""}))
        return

    # Resolve to actual files
    matches = resolve_files(candidates, cwd)

    # Format and emit
    context = format_context(matches, cwd)
    print(json.dumps({"additionalContext": context}))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        # Never block the user's prompt on a crash
        try:
            print(json.dumps({"additionalContext": ""}))
        except Exception:
            pass
        sys.exit(1)
