# MFA and Wav2Vec2 Runtime Report

Date: 2026-12-30  
Scope: IELTS-Coach V2 pronunciation runtime  
Frontend: unchanged

## Verified configuration

| Component | Result |
|---|---|
| MFA environment | `C:\Users\ENVY\miniforge3\envs\ielts-mfa` |
| MFA version | 3.4.5 |
| MFA dictionary | `english_us_arpa`; configured path exists; SHA-256 `E8C6C7B036AE2B7C78D2768B8DC6B1F9359175B842956D00B48C53C9C332E6B0` |
| MFA acoustic model | `english_us_arpa`; configured path exists; SHA-256 `D35CE271DED357D833D2F4B8D1041DC3748B9538567BA13F2C697F4E4126711B` |
| MFA model registration | Dictionary and acoustic model list both returned `english_us_arpa` |
| MFA writable root | `storage/mfa_runtime` (ignored; the protected `Documents\MFA` cache is not modified) |
| Wav2Vec2 Python | `D:\IELTS PROJECT\.venv-pronunciation-research\Scripts\python.exe` |
| Wav2Vec2 checkpoint | Local `facebook/wav2vec2-base` files are present and hash-verified; backbone SHA-256 `3249FE98BFC62FCBC26067F724716A6EC49D12C4728A2AF1DF659013905DFF21` |
| Wav2Vec2 contract | 16 kHz, layer 6, 768 dimensions, mean pooling inside segment boundaries |
| Worker model loading | Verified with the local checkpoint; no network download is used |

The dataset source is the official [OpenSLR SLR101 SpeechOcean762 resource](https://www.openslr.org/101/). OpenSLR describes it as 5,000 English sentences from Mandarin-background non-native speakers, scored independently by five human experts. That domain is disclosed here because it does not validate Pakistani-English learner speech.

## Actual runtime checks

The API returned:

```text
/health: ok
/ready: ready; database: postgresql; Ollama configured: true
/speech/status: MFA configured; Wav2Vec2 live research evidence available
```

The Wav2Vec2 worker processed a permission-cleared WAV recording and returned two real segments with:

```text
sampling_rate_hz: 16000
layer: 6
embedding_dimensions: 768, 768
frame_counts: 8, 11
native research prediction for the first W segment: 1.3004 / 2
```

This is an execution check, not a pronunciation correctness claim. The API keeps `phoneme_correctness_available=false` and does not convert the native value into an IELTS criterion or band.

## MFA live alignment result

The original live probe failed safely with `WinError 5` because MFA attempted to extract the acoustic model into the read-only `Documents\MFA\extracted_models` directory. The implementation now sets `MFA_ROOT_DIR=storage/mfa_runtime`, adds the MFA environment binaries to the child `PATH`, and bounds subprocess execution.

After the cache reroute, MFA reached feature generation without the original permission error. A single known-text alignment was then allowed 180 seconds but did not produce a TextGrid before the timeout. The alignment is therefore **not claimed as a successful live test**. The service returns a bounded `MFAAlignmentTimeout` and the caller keeps the assessment at `NOT_ENOUGH_EVIDENCE`.

The remaining host-specific blocker is the MFA 3.4.5 single-utterance alignment runtime on this Windows machine. The writable-cache fix is committed; the alignment timeout and its exact status remain disclosed.

## Safety and persistence

- Model archives, raw recordings, datasets and MFA/Wav2Vec2 caches are not committed.
- The original Phase 06 pronunciation model remains intact and gated.
- The new versioned research artifact is hash-verified and still has `production_activation=false`.
- No automatic pronunciation error, confidence interval, IELTS band, or official result is emitted from native research predictions.

## Regression evidence

- Backend: `197 passed, 3 skipped, 19 warnings`.
- TypeScript and Vite production build: passed.
- Playwright: `10 passed` after running outside the restricted Windows spawn sandbox.
- The Playwright suite covered the existing Tutor, navigation, Reading/Library, Read-Aloud and Speaking result/lifecycle paths.
