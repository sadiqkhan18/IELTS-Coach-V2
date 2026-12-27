# AI Tutor verification

The floating Tutor was verified in Chromium against the live V2 frontend: registration, conversation creation, open/close, message entry, send, visible response, and no console errors. A lightweight greeting returned `Hi, Phase! How are you today?`, proving the UI response path without fabricating a provider answer.

The full Tutor page, persisted conversation routes, authentication ownership, deterministic quiz contracts, correction validation, and provider timeout behavior are covered by backend tests and source inspection. The live configured provider status reported Ollama available, but a real non-greeting generation timed out even after a 90-second diagnostic window. The resulting response is now explicitly `provider_unavailable`; retry is available in both Tutor surfaces.

Voice controls remain user initiated. Browser microphone permission was not requested by automation, and no transcription or audio playback success is claimed.
