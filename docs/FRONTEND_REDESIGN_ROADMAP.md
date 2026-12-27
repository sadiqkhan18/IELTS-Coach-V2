# Frontend redesign roadmap

The V2 checkout already contains the approved redesign implementation. This
roadmap records the phase gates used to verify it without activating optional
AI or speech models.

| Phase | Scope | Status | Verification gate |
| --- | --- | --- | --- |
| 01 | Shared shell, navigation, tokens, primitives | Complete | Protected route tree and shared shell present |
| 02 | Dashboard and learning plan | Complete | Dashboard and plan routes use existing API services |
| 03 | Writing workspaces | Complete | Separate drafts, revision-safe annotations, minimums, mock flow |
| 04 | Reading and Read-Aloud Coach | Complete | Reading workspace and drill routes preserve evidence states |
| 05 | Speaking examiner | Complete | Voice, text, and mock routes preserve recorder/fallback states |
| 06 | Listening examination | Complete | Listening workspace and module routes preserve playback/results |
| 07 | AI Personal Tutor | Complete | Tutor route preserves conversations, context, and provenance |
| 08 | Supporting learning pages | Complete | Practice, diagnostic, pronunciation, speech, and preferences routes |
| 09 | Mock examination hub | Complete | Hub links only to implemented mock flows |
| 10 | History, analytics, vocabulary, library | Complete | Existing persisted-data routes remain discoverable |
| 11 | Professional frontend redesign | Complete | Shared responsive shell and specialist surfaces are integrated |
| 12 | Final acceptance | Approval-gated | Requires live-account, audio, microphone, and backend acceptance scope |

## Safe verification policy

- Check port 8000 before any backend startup; do not start Uvicorn for frontend-only checks.
- Run memory-intensive tests sequentially and monitor memory before speech inference.
- Do not load, deserialize, or activate research models during frontend phases.
- Keep temporary build output and dependencies ignored; never commit them.
