# Book-Based RAG, LLM, Speech AI and ML Integration Report

Date: 2026-12-29
Repository: `D:\IELTS-COACH-V2`
Approved frontend reference: `ielts-coach-3d (3).html`
Approved reference SHA-256: `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741`

## Outcome

The approved `ielts-coach-3d (3).html` reference was verified with SHA-256 `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741`; the React frontend was not redesigned. Existing Tutor, assessment,
history, dashboard, library, speech, Groq/Ollama, PostgreSQL and research-model
paths remain in place. The implementation adds a shared, cited book-support
layer and a controlled original exercise catalogue without adding proprietary
Cambridge content or replacing live inference with demo data.

## Book inventory and provenance

The shared Digital Library now contains 23 project-owned original booklets:

- 19 previously existing original application booklets were preserved.
- Four original workbooks were added: Academic IELTS Preparation Workbook,
  General Training IELTS Preparation Workbook, Grammar and Sentence Correction
  Workbook, and Vocabulary and Communication Workbook.
- The additions are labelled as original IELTS-Coach content. They are not
  Cambridge books, official IELTS tests, or copied commercial material.
- Each booklet has at least eight structured chapters and a generated readable
  PDF with cover, contents, chapter, revision and study-record pages.

The ingestion command is `scripts/ingest_book_knowledge.py`. It is local,
repeatable and scoped to `storage/library/shared`; it never scans private
uploads, recordings, learner databases, raw datasets or model archives.

## RAG implementation

`backend/app/ai/rag_service.py` provides stable SHA-256 content identity and
idempotent replacement, page-aware chunks, title/page/section citations,
metadata filters, a hybrid lexical/vector ranker, and private-document
isolation. Student-submitted knowledge is forced private and is only
retrievable by its owner. Catalogue content is indexed shared by the controlled
command.

The local embedding is deterministic `hashed_bow_384`; it does not download a
semantic model or alter the trained ML runtime. Lexical overlap prevents a hash
collision from being presented as grounded evidence. The declared `pypdf`
dependency was installed for verification, and all generated PDFs were
ingested from actual page text.

Final reindex result:

```text
books=23 chunks=461 failures=0
documents=23 embedding_model=hashed_bow_384
retrieval_mode=hybrid_lexical_vector
```

An independent metadata check found all 23 document sources under
`shared/<slug>.pdf`. A filtered subject/verb agreement query returned the
Grammar and Sentence Correction Workbook with page 3 citation data.

## Exercise and module integration

`backend/app/services/book_exercise_service.py` exposes 185 structured,
book-linked practice records generated from the same definitions as the
library. `/knowledge/exercises` returns authenticated catalogue records without
answer keys; the detail endpoint is authenticated.

Tutor retrieval and model-backed evaluation continue to use the shared RAG
service. Deterministic Writing, Reading and Listening paths now also persist
and return `rag_sources`, so book support is not lost when Ollama or Groq is
unavailable. Speaking preserves its existing RAG evidence on transcript and
follow-up responses.

## Live verification

After safely restarting only the prior Python listener on port 8001, live
checks returned:

| Check | Actual result |
|---|---|
| `/health` | `status=ok`, service `ielts-coach-api`, version `0.4.0` |
| `/ready` | `status=ready`, `database=postgresql`, Ollama configured |
| Knowledge stats | 23 documents, 461 chunks |
| Filtered knowledge search | Grammar and Sentence Correction Workbook, page 3 |
| Exercise catalogue | Reading exercise linked to Clear Academic Paragraphs |
| Reading submission | 8/8, estimated band 8.5, 3 cited sources |
| Listening mock submission | 7/8, band 8.0, 3 cited sources |
| Speaking text submission | `feedback_only`, no pronunciation score, 6 cited sources |
| Writing submission | 165 words, local coaching estimate 5.5, 3 cited sources |

Reading and Listening values are actual local answer-key estimates, not
official IELTS scores. Speaking text fallback intentionally does not score
pronunciation. Writing is the existing local coaching evaluator and is not an
official examiner result.

## LLM, speech and trained model preservation

- Groq remains `openai/gpt-oss-20b` with `whisper-large-v3-turbo` for
  transcription.
- Ollama remains the fallback provider with `qwen3:4b` and bounded settings.
- Conversation memory, Tutor correction safeguards, voice input, and existing
  request schemas remain intact.
- The three supplied trained artifacts remain at the authorized external model
  location and were not copied into the release. Existing research integration
  tests passed and the models remain behind evidence and research-use gates.
- No model archive was deserialized by book ingestion. Existing sklearn
  compatibility warnings were emitted, but model runtime tests passed.

## Frontend and regression verification

- Approved reference hash preserved.
- `npm run build`: TypeScript and Vite production build passed.
- Historical run: `python -m pytest -q backend/tests`: **189 passed, 3 skipped**. Current rerun: **190 passed, 3 skipped, 19 warnings**.
- `npm run test:e2e`: **6 passed** after replacing one stale Digital Library
  empty-state assertion with the current approved `IELTS-Coach booklets`
  heading. The live PDF search/bookmark and mobile overflow checks still run.
- Existing actual screenshot evidence includes the Assessment Result,
  Dashboard lifecycle and History lifecycle captures in
  `docs/final/manual-testing/evidence/`.

## Remaining limitations

- Hashed local embeddings are deterministic retrieval infrastructure, not a
  downloaded semantic encoder.
- Generated original PDFs are indexed. Arbitrary private student PDFs remain
  permission-isolated but are not automatically added to shared knowledge.
- Physical microphone permission, acoustic pronunciation validation and
  audible speaker checks remain hardware-dependent. `NOT_ENOUGH_EVIDENCE`
  safeguards are preserved.
- Groq live calls still depend on an API key and user cloud consent; no
  credential is committed or claimed by this report.
