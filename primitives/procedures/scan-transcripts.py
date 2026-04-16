"""
Scan recent Claude Code session transcripts for repeated patterns.

Reads the N most-recent JSONL transcript files for a project and extracts:
- Repeated bash command stems
- Repeated multi-step tool sequences
- Repeated skill invocations
- Recurring user message themes

No LLM calls are made. All parsing is local.

Inputs:
  CLI args:
    --project-path PATH  Path to the project to analyze (default: $PWD).
    --sessions N         Number of most-recent sessions to scan (default: 10, cap: 20).
    --output json|text   Output format (default: json).

Outputs:
  stdout — JSON object or human-readable text, per --output.
  stderr — human-readable diagnostics only.

Exit codes:
  0  Success.
  1  Internal error (unexpected failure, transcript directory issues).
  2  Usage error — bad or missing arguments.

Self-test:
  $ uv run ${CLAUDE_PLUGIN_ROOT}/primitives/procedures/scan-transcripts.py --project-path "$PWD" --sessions 5
  # → JSON with keys: project_path, sessions_scanned, bash_patterns, tool_sequences,
  #     skill_invocations, user_message_themes
  # → exit 0

  $ uv run ${CLAUDE_PLUGIN_ROOT}/primitives/procedures/scan-transcripts.py --sessions abc
  # → usage error on stderr, exit 2
"""

# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any


# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

MAX_SESSIONS_CAP = 100
DEFAULT_SESSIONS = 100

# Record types to process (per spec)
PROCESS_TYPES = {"user", "assistant"}
SKIP_TYPES = {"system", "file-history-snapshot", "attachment", "queue-operation"}

# Tool sequence sliding window length
SEQUENCE_WINDOW = 3

# Theme clustering: group by first N stemmed words
THEME_STEM_WORDS = 6


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def encode_project_path(project_path: Path) -> str:
    """
    Encode a project path to the CC transcript directory name format.

    /Users/x/proj → -Users-x-proj
    """
    absolute = str(project_path.resolve())
    # CC encodes both path separators and dots as dashes
    return absolute.replace("/", "-").replace(".", "-")


def resolve_transcript_dir(project_path: Path) -> Path | None:
    """Resolve ~/.claude/projects/<encoded-path>/ for the given project."""
    home = Path.home()
    encoded = encode_project_path(project_path)
    candidate = home / ".claude" / "projects" / encoded
    if candidate.is_dir():
        return candidate
    return None


def find_recent_sessions(transcript_dir: Path, n: int) -> list[Path]:
    """Return the N most-recent .jsonl files by mtime."""
    jsonl_files = list(transcript_dir.glob("*.jsonl"))
    if not jsonl_files:
        return []
    jsonl_files.sort(key=lambda p: p.stat().st_mtime, reverse=True)
    return jsonl_files[:n]


def parse_session(jsonl_path: Path) -> list[dict[str, Any]]:
    """Parse a JSONL transcript file into a list of record dicts."""
    records: list[dict[str, Any]] = []
    try:
        text = jsonl_path.read_text(encoding="utf-8", errors="replace")
    except OSError as e:
        print(f"Warning: cannot read {jsonl_path}: {e}", file=sys.stderr)
        return records

    for line in text.splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
        except json.JSONDecodeError:
            continue
        records.append(obj)

    return records


def session_uuid(jsonl_path: Path) -> str:
    """Derive a session UUID from the filename stem."""
    return jsonl_path.stem


# ---------------------------------------------------------------------------
# Command stem extraction
# ---------------------------------------------------------------------------

_QUOTE_RE = re.compile(r"[\"']")
_WHITESPACE_RE = re.compile(r"\s+")


def normalize_command(cmd: str) -> str:
    """Strip quoting and collapse whitespace."""
    cmd = _QUOTE_RE.sub("", cmd)
    cmd = _WHITESPACE_RE.sub(" ", cmd.strip())
    return cmd


def command_stem(cmd: str) -> str:
    """Return the first 3 tokens of a normalized bash command."""
    normalized = normalize_command(cmd)
    tokens = normalized.split()
    return " ".join(tokens[:3])


def extract_bash_commands(records: list[dict[str, Any]]) -> list[str]:
    """Extract all Bash tool call input strings from assistant records."""
    commands: list[str] = []
    for record in records:
        rec_type = record.get("type", "")
        if rec_type not in PROCESS_TYPES:
            continue
        # Check role for assistant
        msg = record.get("message", {})
        role = msg.get("role", "") or record.get("role", "")
        if role != "assistant":
            continue
        content = msg.get("content", [])
        if not isinstance(content, list):
            continue
        for block in content:
            if not isinstance(block, dict):
                continue
            if block.get("type") != "tool_use":
                continue
            if block.get("name") != "Bash":
                continue
            inp = block.get("input", {})
            if isinstance(inp, dict):
                cmd = inp.get("command", "")
                if cmd:
                    commands.append(cmd)
    return commands


# ---------------------------------------------------------------------------
# Tool sequence extraction
# ---------------------------------------------------------------------------

def extract_tool_sequences(records: list[dict[str, Any]]) -> list[tuple[str, ...]]:
    """
    Extract sliding-window tool sequences (length 3) from each assistant turn.
    Deduped per session (each unique sequence counted once per session).
    """
    seen: set[tuple[str, ...]] = set()
    sequences: list[tuple[str, ...]] = []

    for record in records:
        rec_type = record.get("type", "")
        if rec_type not in PROCESS_TYPES:
            continue
        msg = record.get("message", {})
        role = msg.get("role", "") or record.get("role", "")
        if role != "assistant":
            continue
        content = msg.get("content", [])
        if not isinstance(content, list):
            continue
        # Collect tool names in this turn
        turn_tools: list[str] = []
        for block in content:
            if not isinstance(block, dict):
                continue
            if block.get("type") != "tool_use":
                continue
            name = block.get("name", "")
            if name:
                turn_tools.append(name)
        # Sliding window of length SEQUENCE_WINDOW
        for i in range(len(turn_tools) - SEQUENCE_WINDOW + 1):
            seq = tuple(turn_tools[i : i + SEQUENCE_WINDOW])
            if seq not in seen:
                seen.add(seq)
                sequences.append(seq)

    return sequences


# ---------------------------------------------------------------------------
# Skill invocation extraction
# ---------------------------------------------------------------------------

def extract_skill_invocations(records: list[dict[str, Any]]) -> list[str]:
    """Extract Skill tool call `skill` input field values from assistant records."""
    skills: list[str] = []
    for record in records:
        rec_type = record.get("type", "")
        if rec_type not in PROCESS_TYPES:
            continue
        msg = record.get("message", {})
        role = msg.get("role", "") or record.get("role", "")
        if role != "assistant":
            continue
        content = msg.get("content", [])
        if not isinstance(content, list):
            continue
        for block in content:
            if not isinstance(block, dict):
                continue
            if block.get("type") != "tool_use":
                continue
            if block.get("name") != "Skill":
                continue
            inp = block.get("input", {})
            if isinstance(inp, dict):
                skill_name = inp.get("skill", "")
                if skill_name:
                    skills.append(skill_name)
    return skills


# ---------------------------------------------------------------------------
# User message theme extraction
# ---------------------------------------------------------------------------

_STOPWORDS = {
    "the", "and", "for", "that", "with", "this", "from", "have",
    "when", "what", "where", "which", "there", "here", "your",
    "can", "will", "should", "would", "could", "does", "into",
    "also", "just", "some", "more", "then", "than", "like",
    "about", "want", "need", "make", "sure", "please", "help",
    "how", "why", "use", "run", "add", "get", "set", "put",
    "let", "try", "now", "just", "only", "very", "much",
}


def stem_words(text: str) -> list[str]:
    """Tokenize text to lowercase words, dropping stopwords and short tokens."""
    words = re.findall(r"[a-zA-Z]{3,}", text.lower())
    return [w for w in words if w not in _STOPWORDS]


def theme_key(text: str) -> str:
    """Cluster key = first THEME_STEM_WORDS stemmed words joined."""
    words = stem_words(text)[:THEME_STEM_WORDS]
    return " ".join(words) if words else ""


def extract_user_messages(records: list[dict[str, Any]]) -> list[str]:
    """Extract user message text strings."""
    messages: list[str] = []
    for record in records:
        rec_type = record.get("type", "")
        # User records can appear as type="user" or as message.role="user"
        msg = record.get("message", {})
        role = msg.get("role", "") or record.get("role", "")
        if role != "user" and rec_type != "user":
            continue
        content = msg.get("content", "") or record.get("content", "")
        if isinstance(content, str) and content.strip():
            messages.append(content.strip())
        elif isinstance(content, list):
            for block in content:
                if isinstance(block, dict) and block.get("type") == "text":
                    text = block.get("text", "")
                    if text and text.strip():
                        messages.append(text.strip())
                elif isinstance(block, str) and block.strip():
                    messages.append(block.strip())
    return messages


# ---------------------------------------------------------------------------
# Fingerprint helpers
# ---------------------------------------------------------------------------

def short_hash(s: str) -> str:
    """8-char stable hash of a string."""
    return hashlib.sha256(s.encode()).hexdigest()[:8]


def sequence_fingerprint(seq: tuple[str, ...]) -> str:
    """fingerprint: sequence:<hash>"""
    return f"sequence:{short_hash(':'.join(seq))}"


def theme_fingerprint(key: str) -> str:
    """fingerprint: theme:<hash>"""
    return f"theme:{short_hash(key)}"


# ---------------------------------------------------------------------------
# Aggregation
# ---------------------------------------------------------------------------

def aggregate_bash_patterns(
    per_session_stems: dict[str, list[str]],
) -> list[dict[str, Any]]:
    """
    Aggregate bash command stems across sessions.
    Each stem is counted once per session (deduped within session).
    Returns entries with count ≥ 2.
    """
    stem_sessions: dict[str, set[str]] = defaultdict(set)
    for session_id, stems in per_session_stems.items():
        for stem in set(stems):  # dedup within session
            stem_sessions[stem].add(session_id)

    results = []
    for stem, sessions in sorted(stem_sessions.items(), key=lambda x: -len(x[1])):
        count = len(sessions)
        if count < 2:
            continue
        results.append({
            "command_stem": stem,
            "count": count,
            "sessions": sorted(sessions),
            "fingerprint": f"bash:{stem.replace(' ', '-')[:40]}",
        })
    return results


def aggregate_tool_sequences(
    per_session_seqs: dict[str, list[tuple[str, ...]]],
) -> list[dict[str, Any]]:
    """
    Aggregate tool sequences across sessions.
    Each sequence counted once per session.
    Returns entries with count ≥ 2.
    """
    seq_sessions: dict[tuple[str, ...], set[str]] = defaultdict(set)
    for session_id, seqs in per_session_seqs.items():
        for seq in set(seqs):  # dedup within session
            seq_sessions[seq].add(session_id)

    results = []
    for seq, sessions in sorted(seq_sessions.items(), key=lambda x: -len(x[1])):
        count = len(sessions)
        if count < 2:
            continue
        results.append({
            "sequence": list(seq),
            "count": count,
            "sessions": sorted(sessions),
            "fingerprint": sequence_fingerprint(seq),
        })
    return results


def aggregate_skill_invocations(
    per_session_skills: dict[str, list[str]],
) -> list[dict[str, Any]]:
    """
    Aggregate skill invocations across sessions.
    Returns all skills with count ≥ 1.
    """
    skill_sessions: dict[str, set[str]] = defaultdict(set)
    for session_id, skills in per_session_skills.items():
        for skill in skills:
            skill_sessions[skill].add(session_id)

    results = []
    for skill, sessions in sorted(skill_sessions.items(), key=lambda x: -len(x[1])):
        results.append({
            "skill": skill,
            "count": len(sessions),
            "sessions": sorted(sessions),
            "fingerprint": f"skill:{skill}",
        })
    return results


def aggregate_user_themes(
    per_session_messages: dict[str, list[str]],
) -> list[dict[str, Any]]:
    """
    Cluster user messages by first THEME_STEM_WORDS stemmed words.
    Returns themes with count ≥ 2.
    """
    theme_data: dict[str, dict[str, Any]] = {}

    for session_id, messages in per_session_messages.items():
        for msg in messages:
            key = theme_key(msg)
            if not key:
                continue
            if key not in theme_data:
                theme_data[key] = {
                    "theme": key,
                    "count": 0,
                    "sessions": set(),
                    "example": msg[:200],
                    "fingerprint": theme_fingerprint(key),
                }
            theme_data[key]["count"] += 1
            theme_data[key]["sessions"].add(session_id)

    results = []
    for entry in sorted(theme_data.values(), key=lambda x: -x["count"]):
        if entry["count"] < 2:
            continue
        results.append({
            "theme": entry["theme"],
            "count": entry["count"],
            "sessions": sorted(entry["sessions"]),
            "example": entry["example"],
            "fingerprint": entry["fingerprint"],
        })
    return results


# ---------------------------------------------------------------------------
# Text output formatter
# ---------------------------------------------------------------------------

def format_text(result: dict[str, Any]) -> str:
    lines = [
        f"Project: {result['project_path']}",
        f"Sessions scanned: {result['sessions_scanned']}",
        "",
    ]

    lines.append("=== Bash Patterns ===")
    for p in result["bash_patterns"]:
        lines.append(f"  [{p['count']}x] {p['command_stem']}  (sessions: {', '.join(p['sessions'][:3])}{'...' if len(p['sessions']) > 3 else ''})")
    if not result["bash_patterns"]:
        lines.append("  (none)")

    lines.append("")
    lines.append("=== Tool Sequences ===")
    for s in result["tool_sequences"]:
        seq_str = " → ".join(s["sequence"])
        lines.append(f"  [{s['count']}x] {seq_str}")
    if not result["tool_sequences"]:
        lines.append("  (none)")

    lines.append("")
    lines.append("=== Skill Invocations ===")
    for s in result["skill_invocations"]:
        lines.append(f"  [{s['count']}x] {s['skill']}")
    if not result["skill_invocations"]:
        lines.append("  (none)")

    lines.append("")
    lines.append("=== User Message Themes ===")
    for t in result["user_message_themes"]:
        lines.append(f"  [{t['count']}x] {t['theme']}")
        lines.append(f"       e.g.: {t['example'][:80]}")
    if not result["user_message_themes"]:
        lines.append("  (none)")

    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(
        description="Scan recent CC session transcripts for repeated patterns."
    )
    parser.add_argument(
        "--project-path",
        default=os.environ.get("PWD", "."),
        help="Path to the project to analyze (default: $PWD)",
    )
    parser.add_argument(
        "--sessions",
        type=int,
        default=DEFAULT_SESSIONS,
        help=f"Number of most-recent sessions to scan (default: {DEFAULT_SESSIONS}, cap: {MAX_SESSIONS_CAP})",
    )
    parser.add_argument(
        "--output",
        choices=["json", "text"],
        default="json",
        help="Output format (default: json)",
    )

    try:
        args = parser.parse_args()
    except SystemExit:
        sys.exit(2)

    # Validate --sessions
    if args.sessions < 1:
        print(f"Error: --sessions must be ≥ 1, got {args.sessions}", file=sys.stderr)
        sys.exit(2)
    sessions_n = min(args.sessions, MAX_SESSIONS_CAP)
    if args.sessions > MAX_SESSIONS_CAP:
        print(
            f"Warning: --sessions capped at {MAX_SESSIONS_CAP} (requested {args.sessions})",
            file=sys.stderr,
        )

    project_path = Path(args.project_path).resolve()
    if not project_path.is_dir():
        print(f"Error: project-path does not exist or is not a directory: {project_path}", file=sys.stderr)
        sys.exit(1)

    transcript_dir = resolve_transcript_dir(project_path)
    if transcript_dir is None:
        print(
            f"Warning: no transcript directory found for {project_path}. "
            f"Expected ~/.claude/projects/{encode_project_path(project_path)}/",
            file=sys.stderr,
        )
        # Return valid empty result rather than erroring — the project may be new
        result: dict[str, Any] = {
            "project_path": str(project_path),
            "sessions_scanned": 0,
            "bash_patterns": [],
            "tool_sequences": [],
            "skill_invocations": [],
            "user_message_themes": [],
        }
        if args.output == "json":
            print(json.dumps(result, indent=2))
        else:
            print(format_text(result))
        sys.exit(0)

    session_files = find_recent_sessions(transcript_dir, sessions_n)
    if not session_files:
        print(
            f"Warning: no .jsonl files found in {transcript_dir}",
            file=sys.stderr,
        )

    # Per-session accumulators
    per_session_stems: dict[str, list[str]] = {}
    per_session_seqs: dict[str, list[tuple[str, ...]]] = {}
    per_session_skills: dict[str, list[str]] = {}
    per_session_messages: dict[str, list[str]] = {}

    for jsonl_path in session_files:
        uid = session_uuid(jsonl_path)
        records = parse_session(jsonl_path)

        # Filter to processable record types only
        filtered = [
            r for r in records
            if r.get("type", "") in PROCESS_TYPES
            or r.get("message", {}).get("role", "") in ("user", "assistant")
        ]

        per_session_stems[uid] = [command_stem(c) for c in extract_bash_commands(filtered)]
        per_session_seqs[uid] = extract_tool_sequences(filtered)
        per_session_skills[uid] = extract_skill_invocations(filtered)
        per_session_messages[uid] = extract_user_messages(filtered)

    result = {
        "project_path": str(project_path),
        "sessions_scanned": len(session_files),
        "bash_patterns": aggregate_bash_patterns(per_session_stems),
        "tool_sequences": aggregate_tool_sequences(per_session_seqs),
        "skill_invocations": aggregate_skill_invocations(per_session_skills),
        "user_message_themes": aggregate_user_themes(per_session_messages),
    }

    if args.output == "json":
        print(json.dumps(result, indent=2))
    else:
        print(format_text(result))


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print(f"Internal error: {e}", file=sys.stderr)
        sys.exit(1)
