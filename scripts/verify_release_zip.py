"""Verify the sanitized release archive and extract it into a disposable workspace."""
from __future__ import annotations

from pathlib import Path
import shutil
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / 'release' / 'IELTS-Coach-V2-Sadiq-Ullah-34.zip'
REQUIRED = (
    'backend/app/main.py', 'backend/alembic', 'frontend/src/App.tsx',
    'docs/final/openapi.json', 'docs/final/IELTS-Coach_V2_Final_Technical_Report.pdf',
    'scripts/start_backend.ps1', 'scripts/start_frontend.ps1',
    'storage/library/shared/english-phonetics-pronunciation-handbook.pdf',
)
FORBIDDEN_PARTS = {'node_modules', 'dist', 'recordings', 'private', '__pycache__', '.venv', 'venv'}
FORBIDDEN_SUFFIXES = {'.env', '.joblib', '.db', '.sqlite', '.wav', '.webm', '.mp3'}


def main() -> None:
    with zipfile.ZipFile(ARCHIVE) as archive:
        names = archive.namelist()
        forbidden = [name for name in names if Path(name).suffix.lower() in FORBIDDEN_SUFFIXES or any(part in FORBIDDEN_PARTS for part in Path(name).parts)]
        missing = [item for item in REQUIRED if not any(name == item or name.startswith(item + '/') for name in names)]
        if forbidden or missing:
            raise SystemExit(f'archive verification failed: forbidden={forbidden[:5]} missing={missing}')
        extract_root = Path(tempfile.mkdtemp(prefix='phase08-release-', dir=ROOT))
        try:
            archive.extractall(extract_root)
            print(f'files={len(names)} bytes={ARCHIVE.stat().st_size} extracted={extract_root.name} status=ok')
        finally:
            shutil.rmtree(extract_root)


if __name__ == '__main__':
    main()
