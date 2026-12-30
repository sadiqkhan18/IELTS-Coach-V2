"""Fail CI when a release contains common secrets, private files, or oversized files."""

from __future__ import annotations

import re
import subprocess
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
TOKEN_PATTERNS = re.compile(
    rb"gsk_[A-Za-z0-9_-]{32,}|sk-[A-Za-z0-9_-]{32,}|ghp_[A-Za-z0-9]{36}|"
    rb"github_pat_[A-Za-z0-9_]{60,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{20,}"
)
FORBIDDEN = re.compile(
    r"(^|/)(\.env$|.*\.pem$|.*\.key$|node_modules/|\.venv/|venv/|__pycache__/|"
    r"\.test-runtime/|\.vite-cache/|storage/(speaking_recordings|mfa_runtime|chroma)/|"
    r"storage/library/(?!\.gitkeep$)|.*\.(webm|wav|mp3|sqlite|db)$)",
    re.IGNORECASE,
)


def run(*args: str) -> str:
    return subprocess.check_output(args, cwd=ROOT, text=True, stderr=subprocess.STDOUT)


def tracked_paths() -> list[str]:
    raw = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT)
    return [item.decode("utf-8") for item in raw.split(b"\0") if item]


def main() -> None:
    failures: list[str] = []
    for name in tracked_paths():
        if FORBIDDEN.search(name):
            failures.append(f"forbidden tracked path: {name}")
            continue
        path = ROOT / name
        if path.stat().st_size > 100 * 1024 * 1024:
            failures.append(f"file exceeds GitHub single-file limit: {name}")
            continue
        data = path.read_bytes()
        if b"\0" not in data and TOKEN_PATTERNS.search(data):
            failures.append(f"possible credential pattern in: {name}")

    history_paths = run("git", "log", "--all", "--name-only", "--pretty=format:").splitlines()
    for name in {item.strip() for item in history_paths if item.strip()}:
        if re.search(r"(^|/)(\.env$|.*\.pem$|.*\.key$|.*credentials.*|.*secret.*|.*token.*|.*password.*)", name, re.I):
            failures.append(f"credential-like path in reachable history: {name}")

    if failures:
        raise SystemExit("\n".join(failures))
    print(f"Release safety scan passed for {len(tracked_paths())} tracked paths.")


if __name__ == "__main__":
    main()
