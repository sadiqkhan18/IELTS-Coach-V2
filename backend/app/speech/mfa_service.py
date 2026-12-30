"""Safe, optional Montreal Forced Aligner integration.

MFA provides forced boundaries for known text. Those boundaries are useful
evidence for timing and segmentation, but they are not a pronunciation score.
"""

from __future__ import annotations

import ast
import os
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any

from app.config import get_settings


class MFAAlignmentError(RuntimeError):
    """Raised when MFA cannot produce a usable alignment."""


class MFAAlignmentTimeout(MFAAlignmentError):
    """Raised when MFA exceeds its configured timeout."""


class MFAService:
    """Run the installed MFA environment without shell interpolation or downloads."""

    def __init__(self) -> None:
        self.settings = get_settings()

    def _environment_path(self) -> Path | None:
        configured = self.settings.mfa_environment_path.strip()
        if configured:
            return Path(configured)
        executable = Path(self.settings.mfa_executable)
        if executable.is_absolute() and executable.parent.name.lower() == "scripts":
            return executable.parent.parent
        return None

    def _runtime_environment(self) -> dict[str, str]:
        environment = os.environ.copy()
        environment_path = self._environment_path()
        if environment_path:
            runtime_paths = [environment_path / "Library" / "bin", environment_path / "Scripts", environment_path]
            existing_path = environment.get("PATH", "").split(os.pathsep)
            environment["PATH"] = os.pathsep.join([str(path) for path in runtime_paths if path.exists()] + existing_path)
        root_value = self.settings.mfa_root_directory.strip()
        if root_value:
            root = Path(root_value)
            if not root.is_absolute():
                root = Path(__file__).resolve().parents[3] / root
            root.mkdir(parents=True, exist_ok=True)
            environment["MFA_ROOT_DIR"] = str(root.resolve())
        # MFA 3.4.x imports librosa/numba on Windows. In this workspace the
        # package source is read-only to the sandbox, so numba's default
        # source cache cannot be created and make_mfcc can silently yield no
        # features. Route the cache to the writable MFA root instead.
        environment["NUMBA_DISABLE_CACHING"] = "1"
        if root_value:
            numba_cache = root / "numba_cache"
            numba_cache.mkdir(parents=True, exist_ok=True)
            environment["NUMBA_CACHE_DIR"] = str(numba_cache.resolve())
            environment["NUMBA_CACHE_LOCATOR_CLASSES"] = "UserProvidedCacheLocator"
        return environment

    def _resolve_executable(self) -> str | None:
        environment = self._runtime_environment()
        configured = Path(self.settings.mfa_executable)
        if configured.is_file():
            return str(configured)
        return shutil.which(self.settings.mfa_executable, path=environment.get("PATH"))

    def _command(self, arguments: list[str]) -> list[str]:
        executable = self._resolve_executable()
        if not executable:
            raise MFAAlignmentError("MFA executable is not available in the configured environment")
        if Path(executable).suffix.lower() in {".bat", ".cmd"}:
            return [os.environ.get("COMSPEC", "cmd.exe"), "/d", "/c", executable, *arguments]
        return [executable, *arguments]

    def _run(self, arguments: list[str], timeout: int | None = None) -> subprocess.CompletedProcess[str]:
        try:
            return subprocess.run(
                self._command(arguments),
                cwd=str(self._environment_path()) if self._environment_path() else None,
                env=self._runtime_environment(),
                capture_output=True,
                text=True,
                shell=False,
                timeout=timeout or self.settings.mfa_timeout_seconds,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            raise MFAAlignmentTimeout("MFA exceeded its configured execution timeout") from exc
        except OSError as exc:
            raise MFAAlignmentError(f"MFA could not be started: {exc}") from exc

    def _model_argument(self, path_value: str, name_value: str) -> str:
        return path_value.strip() or name_value.strip()

    def _models_configured(self) -> bool:
        return bool(
            self._model_argument(self.settings.mfa_dictionary_path, self.settings.mfa_dictionary_name)
            and self._model_argument(self.settings.mfa_acoustic_model_path, self.settings.mfa_acoustic_model_name)
        )

    def _registered_models_verified(self) -> bool:
        if self.settings.mfa_dictionary_path or self.settings.mfa_acoustic_model_path:
            configured_paths = (self.settings.mfa_dictionary_path, self.settings.mfa_acoustic_model_path)
            return all(not configured_path or Path(configured_path).exists() for configured_path in configured_paths)
        if not self._models_configured() or not self._resolve_executable():
            return False
        for model_type, model_name in (("dictionary", self.settings.mfa_dictionary_name), ("acoustic", self.settings.mfa_acoustic_model_name)):
            try:
                result = self._run(["model", "list", model_type], timeout=min(self.settings.mfa_timeout_seconds, 30))
            except MFAAlignmentError:
                return False
            if result.returncode != 0 or model_name not in result.stdout:
                return False
        return True

    def status(self, *, probe_models: bool = True) -> dict[str, object]:
        """Return capability metadata without loading alignment models.

        The public speech status endpoint is a lightweight health check.  MFA's
        ``model list`` and ``version`` commands can block for a long time when
        an optional conda environment is present but not initialized, so that
        endpoint opts out of command probes.  Explicit callers (such as the
        protected Pronunciation Lab status) retain the more complete probe.
        """
        executable = self._resolve_executable()
        models_configured = self._models_configured()
        models_verified = self._registered_models_verified() if probe_models else bool(
            self.settings.mfa_dictionary_path
            and self.settings.mfa_acoustic_model_path
            and Path(self.settings.mfa_dictionary_path).exists()
            and Path(self.settings.mfa_acoustic_model_path).exists()
        )
        if executable and models_configured and models_verified:
            capability = "phoneme_boundaries_only"
            message = "MFA forced alignment is enabled for known-text exercises. It supplies word and phoneme boundaries only; it does not prove pronunciation correctness or assign a phoneme score."
        elif executable and models_configured:
            capability = "phoneme_ready_not_activated"
            message = "MFA is configured but its registered models could not be verified in this process."
        else:
            capability = "proxy_only"
            message = "MFA is unavailable; Pronunciation Lab will use the Whisper word-alignment proxy."
        version = None
        if executable and probe_models:
            try:
                version_result = self._run(["version"], timeout=min(self.settings.mfa_timeout_seconds, 30))
                if version_result.returncode == 0 and version_result.stdout.strip():
                    version = version_result.stdout.strip().splitlines()[-1]
            except MFAAlignmentError:
                pass
        return {
            "configured": bool(executable and models_configured),
            "resources_configured": models_configured,
            "models_verified": models_verified,
            "executable_available": executable is not None,
            "executable": executable or self.settings.mfa_executable,
            "environment_path": str(self._environment_path()) if self._environment_path() else None,
            "dictionary_path": self.settings.mfa_dictionary_path or None,
            "acoustic_model_path": self.settings.mfa_acoustic_model_path or None,
            "dictionary_name": self.settings.mfa_dictionary_name or None,
            "acoustic_model_name": self.settings.mfa_acoustic_model_name or None,
            "mfa_version": version,
            "phoneme_alignment_available": bool(executable and models_verified),
            "phoneme_correctness_available": False,
            "capability": capability,
            "message": message,
        }

    @staticmethod
    def _parse_textgrid_value(line: str) -> str:
        _, value = line.split("=", 1)
        try:
            return str(ast.literal_eval(value.strip()))
        except (SyntaxError, ValueError):
            return value.strip().strip('"')

    @classmethod
    def parse_textgrid(cls, textgrid_path: Path) -> dict[str, list[dict[str, object]]]:
        """Parse MFA's long TextGrid format without another runtime dependency."""

        if not textgrid_path.is_file():
            raise MFAAlignmentError("MFA completed without producing a TextGrid result")
        tiers: dict[str, list[dict[str, object]]] = {}
        current_tier: str | None = None
        current_interval: dict[str, object] | None = None
        for raw_line in textgrid_path.read_text(encoding="utf-8-sig").splitlines():
            line = raw_line.strip()
            if line.startswith("name ="):
                current_tier = cls._parse_textgrid_value(line)
                tiers.setdefault(current_tier, [])
                current_interval = None
            elif line.startswith("intervals ["):
                if current_tier is None:
                    continue
                current_interval = {"tier": current_tier, "label": "", "start": 0.0, "end": 0.0}
                tiers[current_tier].append(current_interval)
            elif current_interval is not None and line.startswith("xmin ="):
                current_interval["start"] = float(line.split("=", 1)[1].strip())
            elif current_interval is not None and line.startswith("xmax ="):
                current_interval["end"] = float(line.split("=", 1)[1].strip())
            elif current_interval is not None and line.startswith("text ="):
                current_interval["label"] = cls._parse_textgrid_value(line)
        if not tiers:
            raise MFAAlignmentError("MFA produced an empty or unsupported TextGrid")
        return tiers

    @staticmethod
    def _select_tier(tiers: dict[str, list[dict[str, object]]], preferred: tuple[str, ...]) -> list[dict[str, object]]:
        lowered = {name.lower(): intervals for name, intervals in tiers.items()}
        for name in preferred:
            if name in lowered:
                return lowered[name]
        return []

    @classmethod
    def _alignment_evidence(cls, tiers: dict[str, list[dict[str, object]]]) -> dict[str, Any]:
        words = cls._select_tier(tiers, ("words", "word"))
        phones = cls._select_tier(tiers, ("phones", "phone", "phonemes", "phoneme"))

        def clean(item: dict[str, object]) -> dict[str, object]:
            return {"label": str(item.get("label", "")), "start": round(float(item.get("start", 0.0)), 3), "end": round(float(item.get("end", 0.0)), 3), "tier": str(item.get("tier", ""))}

        return {
            "method": "montreal_forced_aligner",
            "alignment_only": True,
            "phoneme_level": bool(phones),
            "phoneme_correctness_available": False,
            "words": [clean(item) for item in words if str(item.get("label", "")).strip()],
            "phonemes": [clean(item) for item in phones if str(item.get("label", "")).strip()],
            "message": "Forced alignment provides timing boundaries only. It is not evidence that each phoneme was pronounced correctly.",
        }

    def align_known_text(self, audio_path: Path, reference_text: str, timeout_seconds: int | None = None) -> dict[str, Any]:
        """Align a known-text recording and return parsed word/phone boundaries."""

        if not audio_path.is_file():
            raise MFAAlignmentError("The recording is not available for MFA alignment")
        if not reference_text.strip():
            raise MFAAlignmentError("Known reference text is required for MFA alignment")
        if not self._resolve_executable() or not self._models_configured():
            raise MFAAlignmentError("MFA executable and registered dictionary/acoustic model are required")
        with tempfile.TemporaryDirectory(prefix="ielts-coach-mfa-") as temporary_directory:
            execution_timeout = timeout_seconds or self.settings.mfa_timeout_seconds
            root = Path(temporary_directory)
            corpus = root / "corpus"
            output = root / "output"
            corpus.mkdir()
            output.mkdir()
            audio_target = corpus / "pronunciation.wav"
            if audio_path.suffix.lower() == ".wav":
                shutil.copy2(audio_path, audio_target)
            else:
                converter = shutil.which("ffmpeg", path=self._runtime_environment().get("PATH"))
                if not converter:
                    raise MFAAlignmentError("A WAV recording or local ffmpeg converter is required for MFA")
                try:
                    converted = subprocess.run([converter, "-y", "-i", str(audio_path), "-ac", "1", "-ar", "16000", str(audio_target)], capture_output=True, text=True, shell=False, timeout=execution_timeout, check=False)
                except subprocess.TimeoutExpired as exc:
                    raise MFAAlignmentTimeout("Audio conversion exceeded its configured timeout") from exc
                if converted.returncode != 0 or not audio_target.is_file():
                    raise MFAAlignmentError("The recording could not be converted to WAV for MFA")
            (corpus / "pronunciation.lab").write_text(reference_text.strip() + "\n", encoding="utf-8")
            dictionary = self._model_argument(self.settings.mfa_dictionary_path, self.settings.mfa_dictionary_name)
            acoustic = self._model_argument(self.settings.mfa_acoustic_model_path, self.settings.mfa_acoustic_model_name)
            result = self._run(["align", str(corpus), dictionary, acoustic, str(output), "--clean", "--overwrite", "--single_speaker", "--num_jobs", "1"], timeout=execution_timeout)
            if result.returncode != 0:
                detail = (result.stderr or result.stdout).strip().splitlines()[-1:] or ["MFA alignment failed"]
                raise MFAAlignmentError(detail[0][:500])
            textgrids = list(output.rglob("*.TextGrid")) + list(output.rglob("*.textgrid"))
            if not textgrids:
                raise MFAAlignmentError("MFA completed without producing a TextGrid result")
            return self._alignment_evidence(self.parse_textgrid(textgrids[0]))

    def fallback_explanation(self) -> dict[str, object]:
        return {
            "method": "whisper_word_alignment_proxy",
            "phoneme_level": False,
            "phoneme_correctness_available": False,
            "capability": "proxy_only",
            "acoustic_evidence_status": "unavailable",
            "assessment_status": "NOT_ENOUGH_EVIDENCE",
            "message": "Whisper transcript and word timing are word-alignment evidence only; no phoneme correctness score is available.",
        }
