"""Local Wav2Vec2 embedding worker used by the optional pronunciation runtime.

The worker loads the explicitly configured local checkpoint once, then serves
newline-delimited JSON requests.  It does not download models or accept shell
commands.  The parent process bounds the worker lifetime and request timeout.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def _resample(audio, source_rate: int, target_rate: int):
    if source_rate == target_rate:
        return audio
    from scipy.signal import resample_poly

    from math import gcd

    divisor = gcd(source_rate, target_rate)
    return resample_poly(audio, target_rate // divisor, source_rate // divisor).astype("float32")


def _load(model_path: Path):
    import soundfile as sf
    import torch
    from transformers import Wav2Vec2FeatureExtractor, Wav2Vec2Model

    extractor = Wav2Vec2FeatureExtractor.from_pretrained(str(model_path), local_files_only=True)
    model = Wav2Vec2Model.from_pretrained(str(model_path), local_files_only=True)
    model.eval()
    return sf, torch, extractor, model


def _process(request, sf, torch, extractor, model):
    import numpy as np

    audio, rate = sf.read(str(Path(request["audio_path"])), dtype="float32", always_2d=False)
    if getattr(audio, "ndim", 1) > 1:
        audio = audio.mean(axis=1)
    audio = _resample(audio, int(rate), 16_000)
    duration = len(audio) / 16_000
    inputs = extractor(audio, sampling_rate=16_000, return_tensors="pt")
    with torch.inference_mode():
        output = model(inputs.input_values, attention_mask=inputs.get("attention_mask"), output_hidden_states=True)
    layer = int(request.get("layer", 6))
    hidden = output.hidden_states[layer][0].cpu().numpy()
    frame_seconds = duration / max(len(hidden), 1)
    embeddings = []
    for segment in request.get("segments", []):
        start = max(0.0, float(segment.get("start", 0.0)))
        end = min(duration, float(segment.get("end", 0.0)))
        if end <= start:
            raise ValueError("every segment must have a positive duration")
        first = max(0, int(start / frame_seconds))
        last = min(len(hidden), max(first + 1, int(end / frame_seconds) + 1))
        vector = hidden[first:last].mean(axis=0)
        embeddings.append({
            "start": round(start, 4),
            "end": round(end, 4),
            "embedding": [round(float(value), 8) for value in np.asarray(vector, dtype=np.float32)],
            "frame_count": int(last - first),
        })
    return {"id": request.get("id"), "sampling_rate_hz": 16_000, "layer": layer, "duration_seconds": duration, "segments": embeddings}


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True, type=Path)
    args = parser.parse_args()
    try:
        sf, torch, extractor, model = _load(args.model.resolve())
        print(json.dumps({"ready": True, "hidden_size": int(model.config.hidden_size), "layers": int(model.config.num_hidden_layers)}), flush=True)
        for raw_line in sys.stdin:
            if not raw_line.strip():
                continue
            try:
                request = json.loads(raw_line)
                print(json.dumps(_process(request, sf, torch, extractor, model)), flush=True)
            except Exception as exc:  # keep the worker alive for the next bounded request
                print(json.dumps({"error": str(exc)[:500]}), flush=True)
    except Exception as exc:
        print(json.dumps({"ready": False, "error": str(exc)[:500]}), flush=True)
        raise SystemExit(2)


if __name__ == "__main__":
    main()
