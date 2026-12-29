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

- Reading and Listening focused suites: 17 passed.
- Dashboard intelligence suite: 2 passed.
- TypeScript check: passed with no diagnostics.
- The full Vite command was blocked by an `EPERM` write to the generated `.vite-temp` cache; no TypeScript error was reported.
- Existing provider-backed Speaking tests can remain running after their passing cases on this Windows runner; no provider success is claimed without actual evidence.

## Remaining limitations

IELTS publishes average raw-score guidance and notes that precise section cut-offs vary by test version. Speaking pronunciation and physical microphone/audio behavior remain environment-dependent. The release archive must be regenerated after this verified change.
