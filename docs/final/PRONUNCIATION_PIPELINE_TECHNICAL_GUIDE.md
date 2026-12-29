# Pronunciation Pipeline Technical Guide

## Scope

IELTS-Coach V2 separates transcription, alignment, acoustic model inference and pronunciation claims. The system never treats a transcript mismatch or timing boundary as proof of mispronunciation.

## Runtime workflow

```text
Student recording
 -> MediaRecorder Blob or authorized upload
 -> suffix/size/non-empty validation
 -> cloud consent and quota check
 -> Groq Whisper or configured local faster-whisper
 -> transcript, optional word timings and duration
 -> reference/transcript alignment
 -> saved evidence + optional alignment job
 -> supported feedback only
```

## Component roles

### Whisper

Groq `whisper-large-v3-turbo` or a configured local faster-whisper model recognizes speech and can return word timings. It does not measure phoneme correctness. Cloud use requires the existing consent gate; local fallback requires an explicit model path.

### MFA

Montreal Forced Aligner can align known reference text to audio and return word/phone boundaries. Boundaries support segmentation and timing. They do not establish that a phone was pronounced correctly or assign an IELTS pronunciation band. Current host status: executable and assets unavailable.

### Wav2Vec2

The supplied pronunciation model expects a very specific frozen feature contract: `facebook/wav2vec2-base-960h`, pinned revision `22aad52d435eb6dbaf354bdad9b0da84ce7d6156`, layer 6, 16 kHz, 768-dimensional mean pooling within phone boundaries. The current environment lacks `transformers`, `torchaudio` and `soundfile`, and the browser flow does not generate compatible embeddings. No incompatible substitute is installed.

### Random Forest pronunciation estimator

The original SpeechOcean762 Random Forest consumes the precomputed Wav2Vec2 feature vector plus phoneme/duration fields and returns a native research value on a `0–2` scale. The API exposes this only through the authenticated research endpoint. The returned native value is not converted to IELTS band or personal weakness ranking; the evidence field remains `NOT_ENOUGH_EVIDENCE`.

## Read-Aloud and Speaking

Read-Aloud uses the book passage as a reference and highlights matched, missing, substituted, extra, repeated and ordering states. Speaking uses the real examiner workflow, persisted transcript/feedback, and nullable criteria. Both retain recordings and retry states when possible. A complete Speaking band is withheld when a required criterion lacks supported evidence.

## Evidence gates

Personal pronunciation claims require compatible acoustic extraction, appropriate alignment, sufficient repeated observations, calibration width within the configured threshold, and independent validation. The current calibration report has `personalized_research_gate: false`, zero width-eligible holdout intervals, and `NOT_ENOUGH_EVIDENCE`. These gates are intentional and tested.

## Current environment and next verification

FFmpeg is available. Python 3.10 and faster-whisper are installed, but no local Whisper model path is configured. MFA, its dictionary/acoustic assets and the Wav2Vec2 stack are missing. An owner-authorized real recording and a permission-cleared labelled evaluation set are required before end-to-end acoustic validation can be reported.
