# Navigation, Reading and Library Upgrade Report

Date: 2026-12-29
Baseline commit: `64daa91`
Approved frontend reference: `ielts-coach-3d (3).html`
Approved reference SHA-256: `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741`

## Scope and design protection

The supplied Home, Sign In and Sign Up Study Desk pages were not changed. The authenticated workspace keeps its existing landscape background, light/dark tokens, typography, cards, Dashboard content, Tutor drawer, API contracts, PostgreSQL ownership rules, ML artifacts, Groq/Ollama routing, and PDF.js integration. No file under `D:\IELTS PROJECT` was modified and no model was retrained.

The authorized changes are limited to the floating navigation lifecycle, compact option selectors, Reading workspace spacing, Digital Library organization, PDF reader controls, and page-scoped responsive rules.

## Confirmed problems and fixes

### Navigation dock

- The existing bottom dock now has an accessible show/hide handle and a smooth collapsed state that leaves the handle discoverable.
- Pointer entry reveals the dock; a short delayed hide is cancelled while the pointer or keyboard focus is inside the dock, or while More is open. Touch devices use explicit controls and retain safe-area spacing.
- The More menu closes on outside pointer-down, Escape, route change, menu navigation, repeat activation, and dock collapse. Event listeners and the hide timer are cleaned up on unmount.
- React Router `NavLink` state remains the source of active selection. Nested Reading, Library and More routes retain the active parent indicator; the active More submenu entry and More trigger use `aria-current="page"`/highlight styling.

### Compact selectors and Reading

`frontend/src/components/CollapsibleOptionPanel.tsx` provides the reusable accessible selector pattern. Reading now exposes compact Reading setup and Passage selection panels while retaining the original mode, track, passage, timer, answers, flags, evidence references, search, text-size controls, read-aloud link, scoring and History behavior. The previous large selector rows remain available through the compact controls but are hidden from duplicate visual presentation.

The Reading desktop panels use viewport-aware bounds (`calc(100dvh - 190px)` for the main workspace and an independent passage scroll region) and responsive one-column behavior below the supported desktop range. Long passage text is scrollable rather than truncated. Reduced-motion preferences disable the new selector/dock transitions.

### Digital Library organization

- Search remains visible as a compact control; category filters are in a collapsible panel.
- Add PDF is collapsed by default and still requires an explicit rights confirmation.
- The catalogue is separated into “Full-length books” and “IELTS-Coach booklets”. Cards use a compact responsive 5/4/3/2/1-column grid and preserve portrait cover proportions, title accessibility, author, genuine page count and Read/Save actions.
- The Full-length section truthfully shows zero verified books because no owner-authorized complete book PDF was present in the workspace. The application does not download, fabricate, pad, or relabel commercial material.

### Focused PDF reader

The reader has a sticky compact toolbar with book-map collapse, optional notes/context disclosure, Fit page, Fit width, Reading focus, Single page/Continuous/Two-page book modes, page navigation, zoom, rotation, search match navigation, bookmarks, fullscreen, current-page thumbnail, outline navigation, progress and restore position. The context panel is closed by default. Reading focus hides the floating dock and Tutor launcher while keeping an exit control in the reader toolbar. The PDF.js implementation renders the selected page and a bounded adjacent-page window rather than hundreds of pages simultaneously. Authenticated range delivery and existing progress/bookmark/note/highlight APIs are unchanged.

## Authorized book inventory and limitation

The current shared catalogue contains 23 original IELTS-Coach learning booklets. They remain separate from published commercial books and are backed by the existing project-owned generated PDF source. The source inventory contains 277 original content pages across the 23 definitions; the existing database records and recorded page counts were preserved.

No complete owner-authorized English/IELTS reference PDF, public-domain edition, or open-licensed 500+ page volume was found in the inspected project/workspace files. Therefore:

- Full-length verified collection imported: **0**.
- New full-book RAG documents: **0**.
- No page count, author, cover, license, or citation is claimed for an unavailable book.
- To populate the collection, the owner must provide each complete PDF together with its license/provenance confirmation, title, author, subject, and difficulty metadata. A commercial PDF without redistribution rights is not an acceptable input.

## PDF ingestion and RAG changes

`backend/app/services/library_ingestion.py` adds a safe page-aware ingestion seam for authenticated PDF uploads:

`complete PDF → pypdf validation/extraction → page/section metadata → existing RAG chunking/indexing → provenance manifest`

Each manifest records:

- SHA-256 content checksum and storage key;
- actual PDF page count;
- extracted page count;
- explicit failed/empty extraction page numbers;
- indexed chunk count;
- title, author, license, category, visibility and owner metadata;
- ingestion version, start/completion timestamps and failure status where applicable.

The document ID is stable per storage key and content checksums make repeated identical ingestion idempotent. Private documents are indexed with private visibility and owner ID, and the existing RAG search ownership filter remains in force. Empty/scanned pages are not replaced with invented text; they are reported. OCR was not silently claimed or introduced because no authorized OCR runtime was available.

`GET /library/books/{book_id}/ingestion` exposes the manifest to the authenticated owner. New private uploads invoke ingestion after storage validation. Existing shared RAG inventory and citations were preserved; no existing document IDs, database records, bookmarks, progress or source records were destructively overwritten.

## Grammar and Vocabulary investigation

The apparent Vocabulary blank area was checked through the authenticated route and the existing tab/quiz flow rather than inferred from a screenshot. The current route renders its actual tab content, and the existing live suite completed vocabulary quiz content and grammar practice. The upgrade does not replace those exercises with placeholder data. Existing truthful loading, empty and API-error states remain the source of user messaging.

## Evidence screenshots

New authenticated captures from the live browser run:

- [Assessment Result](manual-testing/evidence/navigation-upgrade-assessment-result.png)
- [Dashboard](manual-testing/evidence/navigation-upgrade-dashboard.png)
- [History](manual-testing/evidence/navigation-upgrade-history.png)
- Current Reading/Library light and dark captures at 1920×1080, 1440×900, 1366×768 and 390×844 are in [manual-testing/evidence](manual-testing/evidence/).

The captures preserve the approved landscape and green/cream visual identity. The Assessment Result capture contains the actual submitted result from the disposable test learner; it is not a fabricated score fixture.

## Verification

| Check | Result |
|---|---|
| Backend health | `/health` returned `status=ok`, API version `0.4.0` |
| PostgreSQL readiness | `/ready` returned `status=ready`, `database=postgresql` |
| New ingestion/API tests | `6 passed` |
| Full backend suite | `192 passed, 3 skipped, 19 warnings` |
| TypeScript and Vite | `npm run build` passed; 86 modules transformed |
| Full Playwright suite | `8 passed` |
| Current visual matrix | 1920×1080, 1440×900, 1366×768, 390×844; light captures plus dark 1440×900 captures passed with no horizontal-overflow assertion failures |
| Navigation/reader live scenario | Dock auto-hide/reveal, active routes, More dismissal, Reading selectors/submission, Library empty state, reader modes, thumbnail/progress/restore, and reader focus/sidebar controls passed |
| Grammar/Vocabulary live regression | Existing authenticated Grammar practice and Vocabulary quiz passed in the full browser suite |
| Preserved evidence safeguards | Existing Speaking `NOT_ENOUGH_EVIDENCE`, read-aloud uncertainty, research-model separation, Groq/Ollama fallback and trained model artifacts remain covered by the passing backend/browser suites |

## Remaining blockers and honest status

The UI and ingestion changes are verified. Full-length book import is intentionally **not claimed** until the owner supplies complete authorized files. Physical microphone/STT, audible playback, MFA and compatible pronunciation-alignment resources remain the previously documented manual/environment gates. The release remains conditional on those owner-controlled checks; no unsupported scores, books, OCR results or live audio results are presented as successful.
