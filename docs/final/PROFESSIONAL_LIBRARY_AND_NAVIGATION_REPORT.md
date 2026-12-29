# Professional Library and Navigation Report

Date: 2026-12-29
Baseline: `ffaa286 feat: upgrade navigation reading and library workflows`

## Authoritative visual references

The approved Study Desk archive was verified at SHA-256 `D2BEA7B8D92EC77C08729852AFC2BA769A3BA6E5EA0288CF79B2B9687341F5B0`.

The approved frontend reference `ielts-coach-3d (3).html` was independently verified at SHA-256 `0747CF11713B3DA24CCF8F5CC69A54C8AAF971AF87C505945409B27EDBFDC741`. Neither reference was replaced, edited, substituted, or used as a source of demo data. The existing React routes, tokens, animations, API contracts, database records, Groq/Ollama paths, and research-model safeguards remain the implementation source.

## Implemented navigation and workspace improvements

- The floating dock has a discoverable show/hide handle, pointer and keyboard reveal behavior, route-derived active state, safe-area spacing, and deterministic More-menu dismissal.
- Reading setup and passage selection use compact accessible panels. Long passage and question areas retain independent scrolling and the existing answers, timer, flags, evidence, read-aloud, scoring, and History behavior.
- Digital Library keeps search visible, places filters and Add PDF behind compact disclosures, separates the verified full-length section from the original IELTS-Coach booklet catalogue, and preserves authenticated ownership and upload-rights confirmation.
- The library reader provides a sticky toolbar, book-map collapse, outline navigation, current-page thumbnail, page navigation, page search with previous/next matches, bookmarks, notes, highlights, dictionary/Tutor actions, fit page, fit width, rotation, fullscreen, reading focus, and restore position.

## Reader behavior and persistence

The reader supports Single page, Continuous, and Two-page book modes. Single mode renders the selected page; Continuous renders a small three-page window; Two-page book pairs adjacent pages on wide screens and stacks them on narrow screens. The current page canvas and the thumbnail are the only page canvases created for the sidebar; the reader does not render an entire large PDF at once.

The existing authenticated progress endpoint persists page, zoom, reading status, mode, chapter, and a monotonic client sequence. The URL page parameter and browser storage restore the current page/mode, while the server progress record restores the last saved position. Bookmarks, notes, highlights, and vocabulary actions remain attached to the authenticated book and page.

## Full-length collection status

The requested collection target was four genuine, rights-cleared PDFs of at least 500 pages each (at least 2,000 new pages total). The inspected workspace contains 23 project-owned IELTS-Coach booklets and no complete authorized 500+ page PDFs, EPUBs, or MOBIs. The booklet source inventory is retained as-is; it is not relabelled as a full-length collection.

Full-length books imported: **0**.
New full-book RAG documents: **0**.
New pages added toward the 2,000-page target: **0**.

The missing owner-provided inputs are four complete authorized PDFs, each with title, author, subject/difficulty metadata, license or redistribution provenance, and any required OCR permission. Commercial or otherwise unlicensed files were not downloaded, padded, fabricated, or indexed. Once supplied, the existing page-aware ingestion path validates the PDF, records actual page counts and extraction failures, creates provenance metadata, and preserves private ownership isolation.

## Verification

| Check | Verified result |
| --- | --- |
| Backend | `/health` returned 200 `status=ok`; `/ready` returned 200 `status=ready`, `database=postgresql` |
| Backend tests | `192 passed, 3 skipped, 19 warnings` |
| TypeScript/Vite | `npm run build` passed; 86 modules transformed; native Vite config loader used |
| Browser regression | `8 passed` in 1.3 minutes, including live reader mode, thumbnail, progress, restore, navigation, Reading, Library, Speaking, and Read-Aloud checks |
| Visual matrix | Reading and Library captures passed at 1920×1080, 1440×900, 1366×768, and 390×844 in light mode plus 1440×900 dark mode |
| Actual evidence | Assessment Result, Dashboard, and History screenshots were captured from the authenticated live scenario under `docs/final/manual-testing/evidence/navigation-upgrade-*` |

The Windows EPERM was reproduced for Node directory creation in the managed sandbox, including Playwright output and Vite-related temporary paths. The production build already uses Vite's `--configLoader native` path and passed without a `.vite-temp` dependency. Playwright passed when run with the required elevated filesystem access; no broad cache deletion, database deletion, or tracked-file overwrite was used.

## Remaining blockers

The four authorized full-length PDFs and their provenance metadata remain owner-supplied blockers. Physical microphone/STT, speaker playback, MFA resources, compatible pronunciation alignment resources, and live provider availability remain the previously documented environment gates. This report does not claim those checks or a full-book import as successful.
