#!/usr/bin/env python3
"""Validate docs/spec and guard against features disappearing silently.

Usage:
    python3 scripts/check_spec.py               # validate format only
    python3 scripts/check_spec.py --base main   # also compare against a git ref

Errors (exit 1):
  - malformed rows, unknown status symbols, a warning status with no note
  - duplicate IDs
  - with --base: an ID that existed on the base ref and is gone now (move it to the
    "Removed" table instead), or a removed ID brought back into use

Everything else (new IDs, status changes, removals) is printed for the reviewer.
"""
from __future__ import annotations

import argparse
import re
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path

SPEC_DIR = "docs/spec"
CLIENTS = ("API", "Web", "Expo", "Android")
ID_RE = re.compile(r"^[A-Z][A-Z0-9]*-\d{2,3}$")
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
STATUS = {"✅": "done", "⚠️": "deviates", "⚠": "deviates", "❌": "missing", "—": "n/a", "-": "n/a"}
RANK = {"done": 3, "deviates": 2, "missing": 1, "n/a": 0}


@dataclass
class Row:
    id: str
    file: str
    line: int
    removed: bool
    statuses: dict[str, str] = field(default_factory=dict)


@dataclass
class Spec:
    rows: dict[str, Row] = field(default_factory=dict)
    errors: list[str] = field(default_factory=list)


def split_cells(line: str) -> list[str]:
    body = line.strip()
    if body.startswith("|"):
        body = body[1:]
    if body.endswith("|"):
        body = body[:-1]
    return [c.strip().replace("\0", "|") for c in body.replace("\\|", "\0").split("|")]


def parse(files: dict[str, str]) -> Spec:
    spec = Spec()
    for name, text in sorted(files.items()):
        header: list[str] | None = None
        for lineno, line in enumerate(text.splitlines(), start=1):
            where = f"{name}:{lineno}"
            if not line.lstrip().startswith("|"):
                header = None
                continue
            cells = split_cells(line)
            if cells and cells[0] == "ID":
                header = cells
                continue
            if header is None or all(re.fullmatch(r":?-{3,}:?", c) for c in cells):
                continue
            if "API" not in header and "Removed" not in header:
                continue  # some other table, e.g. a legend

            rid = cells[0].strip("`")
            if not ID_RE.match(rid):
                spec.errors.append(f"{where}: '{cells[0]}' is not a valid ID (expected e.g. TRP-07)")
                continue
            if len(cells) != len(header):
                spec.errors.append(f"{where}: {rid} has {len(cells)} cells, header has {len(header)}")
                continue
            if rid in spec.rows:
                first = spec.rows[rid]
                spec.errors.append(f"{where}: duplicate ID {rid} (first at {first.file}:{first.line})")
                continue

            col = dict(zip(header, cells))
            removed = "Removed" in header
            row = Row(rid, name, lineno, removed)
            if not col.get("Requirement"):
                spec.errors.append(f"{where}: {rid} has an empty Requirement")
            if removed:
                if not DATE_RE.match(col.get("Removed", "")):
                    spec.errors.append(f"{where}: {rid} Removed date must be YYYY-MM-DD")
                if not col.get("Reason"):
                    spec.errors.append(f"{where}: {rid} needs a Reason for its removal")
            else:
                for client in CLIENTS:
                    raw = col.get(client, "")
                    if raw not in STATUS:
                        spec.errors.append(
                            f"{where}: {rid} {client} status '{raw}' must be one of ✅ ⚠️ ❌ —"
                        )
                        continue
                    row.statuses[client] = STATUS[raw]
                if "deviates" in row.statuses.values() and not col.get("Notes"):
                    spec.errors.append(f"{where}: {rid} is marked ⚠️ but Notes does not say why")
            spec.rows[rid] = row
    return spec


def read_worktree(root: Path) -> dict[str, str]:
    spec_dir = root / SPEC_DIR
    return {
        p.name: p.read_text(encoding="utf-8")
        for p in sorted(spec_dir.glob("*.md"))
        if p.name != "README.md"
    }


def read_ref(root: Path, ref: str) -> dict[str, str]:
    def git(*args: str) -> str:
        return subprocess.run(
            ["git", *args], cwd=root, check=True, capture_output=True, text=True
        ).stdout

    try:
        git("rev-parse", "--verify", f"{ref}^{{commit}}")
    except subprocess.CalledProcessError:
        sys.exit(f"error: git ref '{ref}' not found (fetch it, e.g. git fetch origin {ref})")
    names = git("ls-tree", "--name-only", f"{ref}:{SPEC_DIR}") if _has_dir(git, ref) else ""
    return {
        n: git("show", f"{ref}:{SPEC_DIR}/{n}")
        for n in names.split()
        if n.endswith(".md") and n != "README.md"
    }


def _has_dir(git, ref: str) -> bool:
    try:
        git("cat-file", "-e", f"{ref}:{SPEC_DIR}")
        return True
    except subprocess.CalledProcessError:
        return False


def compare(base: Spec, head: Spec) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    notes: list[str] = []
    for rid, old in sorted(base.rows.items()):
        new = head.rows.get(rid)
        if new is None:
            errors.append(
                f"{rid} ({old.file}) was deleted. Removing a feature must be deliberate: move the "
                f"row to the '## Removed' table with a date and reason instead."
            )
        elif old.removed and not new.removed:
            errors.append(f"{rid} was removed earlier and is active again. IDs are never reused; add a new ID.")
        elif new.removed and not old.removed:
            notes.append(f"REMOVED   {rid} ({new.file})")
        elif not new.removed:
            for client in CLIENTS:
                a, b = old.statuses.get(client), new.statuses.get(client)
                if a and b and a != b:
                    tag = "REGRESSED" if RANK[b] < RANK[a] else "CHANGED  "
                    notes.append(f"{tag} {rid} {client}: {a} -> {b}")
    for rid in sorted(set(head.rows) - set(base.rows)):
        notes.append(f"ADDED     {rid} ({head.rows[rid].file})")
    return errors, notes


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--base", help="git ref to compare against, e.g. origin/main")
    args = parser.parse_args()

    root = Path(__file__).resolve().parent.parent
    head = parse(read_worktree(root))
    errors = list(head.errors)
    notes: list[str] = []

    if args.base:
        base = parse(read_ref(root, args.base))
        cmp_errors, notes = compare(base, head)
        errors += cmp_errors

    active = [r for r in head.rows.values() if not r.removed]
    gaps = sum(1 for r in active for s in r.statuses.values() if s in ("deviates", "missing"))
    print(f"spec: {len(active)} active requirements, {len(head.rows) - len(active)} removed, "
          f"{gaps} client gaps (⚠️/❌)")
    if notes:
        print(f"\nChanges against {args.base}:")
        for n in notes:
            print(f"  {n}")
    if errors:
        print(f"\n{len(errors)} error(s):", file=sys.stderr)
        for e in errors:
            print(f"  {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
