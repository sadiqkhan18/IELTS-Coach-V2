"""Build the sanitized Phase 08 source release from an explicit allowlist."""
from __future__ import annotations

from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "release" / "IELTS-Coach-V2-Sadiq-Ullah-34.zip"


def add_file(zf: zipfile.ZipFile, path: Path) -> None:
    if path.exists() and path.is_file():
        zf.write(path, path.relative_to(ROOT).as_posix())


def add_tree(zf: zipfile.ZipFile, root: Path, allowed_suffixes: set[str] | None = None) -> None:
    if not root.exists():
        return
    for path in root.rglob('*'):
        if not path.is_file():
            continue
        if any(part in {'node_modules', 'dist', '__pycache__', '.pytest_cache', 'test-results', 'playwright-report'} for part in path.parts):
            continue
        if allowed_suffixes is not None and path.suffix.lower() not in allowed_suffixes:
            continue
        add_file(zf, path)


def build() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    if OUT.exists():
        OUT.unlink()
    with zipfile.ZipFile(OUT, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for relative in [
            'README.md', 'AGENTS.md', '.gitignore', '.env.example', 'PROJECT_PROGRESS.md',
            'alembic.ini', 'ielts-coach-3d (3).html',
            'backend/.env.example', 'backend/requirements.txt', 'backend/requirements-ml.txt', 'backend/requirements-speech.txt',
            'frontend/package.json', 'frontend/package-lock.json', 'frontend/playwright.config.ts',
            'frontend/tsconfig.json', 'frontend/tsconfig.app.json', 'frontend/tsconfig.node.json', 'frontend/vite.config.ts', 'frontend/index.html',
        ]:
            add_file(zf, ROOT / relative)
        add_tree(zf, ROOT / 'backend/app')
        add_tree(zf, ROOT / 'backend/alembic')
        add_tree(zf, ROOT / 'backend/tests', {'.py'})
        add_tree(zf, ROOT / 'frontend/src')
        add_tree(zf, ROOT / 'frontend/public')
        add_tree(zf, ROOT / 'frontend/e2e')
        add_tree(zf, ROOT / 'scripts', {'.py', '.ps1', '.mjs'})
        add_tree(zf, ROOT / 'docs', {'.md', '.json', '.mmd', '.png', '.pdf'})
        add_tree(zf, ROOT / 'storage/library/shared', {'.pdf'})
        add_tree(zf, ROOT / 'storage/models', {'.md', '.json', '.txt'})
    print(f'{OUT} ({OUT.stat().st_size} bytes)')


if __name__ == '__main__':
    build()
