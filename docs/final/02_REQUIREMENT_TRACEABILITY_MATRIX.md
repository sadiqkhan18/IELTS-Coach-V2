# Requirement Traceability Matrix

Statuses are deliberately conservative: `IMPLEMENTED`, `PARTIALLY_IMPLEMENTED`, `RESEARCH_ONLY`, or `ENVIRONMENT_BLOCKED`.

| Proposal requirement | Implementation location | Verification evidence | Status | Limitation |
|---|---|---|---|---|
| Four-skill IELTS practice | `frontend/src/pages/*Workspace*`, skill routers | Live routes and backend suite | IMPLEMENTED | Coaching estimates are not official IELTS results |
| Speaking examiner, cue cards, timers | `SpeakingVoiceExaminerRedesignPage`, `speaking` router | Route capture, speaking tests | IMPLEMENTED | Physical microphone remains manual |
| Writing correction and coaching | `WritingWorkspaceRedesignPage`, `/writing/evaluate` | Build and regression tests | IMPLEMENTED | AI/provider availability can vary |
| Reading comprehension and read-aloud | `AdvancedReadingWorkspacePage`, `AdvancedReadAloudCoachPage` | Reading tests and live route | IMPLEMENTED | Speech evidence is transcript/alignment evidence |
| Listening mocks and answer review | `AdvancedListeningWorkspacePage`, modules router | Live route and scoring tests | IMPLEMENTED | Browser synthesis is labelled synthetic |
| AI personal Tutor | `TutorDrawer`, `AITutorRedesignPage`, tutor service | Real Ollama response, route capture | IMPLEMENTED | Groq optional; latency depends on local model |
| Urdu-aware coaching | Tutor and vocabulary content contracts | Existing focused tests and UI | PARTIALLY_IMPLEMENTED | Not every AI response is guaranteed bilingual |
| Dictionary, flashcards, spaced review | vocabulary router and builder page | Vocabulary regression tests | IMPLEMENTED | Missing dictionary entries remain unavailable, not fabricated |
| Library PDFs, bookmarks, notes, highlights | library router, PDF.js reader | Authenticated PDF and browser capture | IMPLEMENTED | Private uploads require user-provided rights |
| Dashboard progress | dashboard router and approved dashboard | Live dashboard capture and API tests | IMPLEMENTED | Empty states are honest for new accounts |
| ML band/pronunciation assessment | `backend/app/services/phase06_model_service.py`, `/ml/research/*` | Three real inferences | RESEARCH_ONLY | Research gates prevent production learner scores |
| Personalized recommendations | learning plan and adaptive services | API and browser route checks | PARTIALLY_IMPLEMENTED | Research rankings are not presented as personal weaknesses |
| Weakest phoneme list | Pronunciation catalogue and Phoneme Academy links | Phase 06/07 regression evidence | PARTIALLY_IMPLEMENTED | General dataset-based priorities, not validated individual weaknesses |
| Fixed-cutoff early warning | `learning-support` service/report | Cutoff tests and report | IMPLEMENTED | OULAD classifier remains research-only |
| Colab model training evidence | `docs/PHASE06_COMPLETION_REPORT.md`, model manifests | Hashes/manifests/actual inference | RESEARCH_ONLY | Training is not repeated in V2 |
| Secure account ownership | `get_current_user`, scoped SQL queries | Backend security tests | IMPLEMENTED | Requires configured secret in local `.env` |

## Source proposal audit

The authorized proposal was found at `D:\dataset\IELTS-Coach_Project_Proposal_Sadiq_Ullah.pdf`. It was not modified. Its requested scope, technology direction, research datasets, and teacher additions were compared with the current implementation. This matrix records the result without treating proposed future research as production functionality.
