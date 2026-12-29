# Complete Band Score Integration Report

## Root cause and correction

The skill graders were already calculating and saving several results, but their response/history contract exposed only a subset of the score record. History therefore could not consistently show assessment type, evidence, scoring method, or a reopen action. The shared persisted-session serializer now exposes those fields from the saved feedback record without creating duplicate assessment tables or fabricating scores.

## Scoring methodology

- Reading complete Academic and General Training mocks use actual answer keys, raw correct answers out of 40, accuracy, unanswered/incorrect counts, and separate track-specific average IELTS conversion guidance. Short practice sets retain clearly labelled practice estimates and answer-level evidence.
- Listening complete mocks use the existing 40-question test, deterministic answer-key grading, raw score, accuracy, section performance, and average IELTS Listening conversion guidance. Exact published cut-offs can vary by test version, so all results remain estimates.
- Writing reuses the existing Groq `openai/gpt-oss-20b` examiner with Ollama fallback, four task-appropriate criteria, provider validation, and persisted task feedback. Task 1/Task 2 are not mislabelled as a complete Writing test; combined mock weighting remains documented.
- Speaking reuses the existing Whisper/Groq pipeline and criterion coaching. Pronunciation remains withheld when evidence is insufficient; transcript-only attempts remain feedback-only where required.

## Persistence and synchronization

Each authenticated `PracticeSession` remains owned by the learner and is transactionally saved before the result is returned. The API exposes assessment id/type, criterion scores, evidence summary, scoring method, score availability, and `/practice/results/{id}`. Dashboard aggregation continues to select the latest eligible persisted score per skill; History loads the same session and links to the same result route. Reopening uses the stored record and does not recalculate it.

## Safeguards

The OULAD, SpeechOcean762, and TF-IDF/Ridge integrations remain research-only and separate from learner band scores. Fixed-cutoff leakage protection, authentication, cloud consent, provider fallbacks, and insufficient-evidence labels remain unchanged. The approved HTML reference was unavailable in this workspace and was not substituted.

## Verification

- Backend health: `/health` returned `status=ok`; `/ready` returned `status=ready` with `database=postgresql`.
- Live authenticated assessment verification used disposable account user 121. Reading session 66 returned 40/40, raw 40, 100% accuracy, band 9.0. Listening session 67 returned 40/40, raw 40, 100% accuracy, band 9.0. The controlled answers came from the project-owned answer keys; no score was hardcoded.
- Live Writing session 60 returned band 5.0 with four criterion scores from the configured local examiner fallback (`local-writing-examiner`). Groq remains consent/configuration dependent.
- Live Speaking session 63 returned `feedback_only`, overall band `null`, and Pronunciation criterion `null` with an explicit insufficient-evidence message because the check used transcript fallback without audio/phoneme correctness evidence.
- Reopened sessions 60, 63, 66, and 67 returned the same persisted scores, criterion metadata, summaries, scoring methods, and result routes. Dashboard after refresh and logout/login showed Reading 9.0, Listening 9.0, Writing 5.0, and Speaking “No scored evidence yet”.
- Screenshots: [`band-score-verification`](band-score-verification/) contains Reading, Listening, Writing, Speaking feedback-only, Dashboard, History, and Dashboard-after-login captures.
- Reading/Listening/Dashboard focused suites: 19 passed. Raw conversion smoke test passed.
- TypeScript check: passed with no diagnostics.
- Vite production build passed using the safe `native` config loader and the repository-level ignored `../dist` output. The build script and frontend start script now avoid Vite's Windows `node_modules/.vite-temp` bundling cache and the protected `frontend/dist/.gitkeep` path without deleting tracked or user data.
- Playwright: 2 existing authenticated regression tests passed; 1 existing Digital Library test failed because it expects the obsolete text `Choose a source and open the page.` while the current approved library renders its real catalogue.
- Full backend collection under the default Python 3.12 failed because optional `reportlab` and `pandas` packages are absent. The project backend Python 3.10 run collected and executed 22 tests before the Windows runner hung in an existing slow/provider-backed path; it was stopped rather than claimed as passed.

## Remaining limitations

IELTS publishes average raw-score guidance and notes that precise section cut-offs vary by test version. Speaking pronunciation and physical microphone/audio behavior remain environment-dependent. The live Writing check used the configured local fallback because Groq was not enabled in the environment. The complete Playwright suite retains the unrelated Digital Library expectation failure described above. The approved `ielts-coach-3d (2).html` reference remains unavailable and was not substituted.
