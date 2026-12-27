# Pronunciation Audio Report

Lesson playback uses browser `SpeechSynthesisUtterance` with `en-GB` and a slower practice rate. It reads example words and practice sentences rather than IPA symbols. The interface labels this synthetic audio and does not claim validated phonetic-reference quality.

Recording practice uses `getUserMedia` and `MediaRecorder`, provides local playback, stops tracks on stop/unmount, and reports unavailable microphone support. Recording completion is not treated as pronunciation correctness.
