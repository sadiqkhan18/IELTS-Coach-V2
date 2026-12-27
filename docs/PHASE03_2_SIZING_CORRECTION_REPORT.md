# Phase 03.2 — targeted sizing correction

Baseline: `9c966e6`

## Modified files

- `frontend/src/components/PagePrimitives.tsx` — marks non-dashboard `PageFrame` instances with `secondary-page-frame`. The dashboard frame keeps its existing class only.
- `frontend/src/index.css` — adds page-scoped secondary-page compaction and the responsive bookshelf grid. No root font size, zoom, or transform scale was changed.
- `frontend/src/pages/LibraryPage.tsx` — uses the compact grid for both the directory and Continue reading section; reduces card-only spacing and text/button sizing while preserving `PdfCoverThumbnail`.

## CSS values changed

- Secondary page main gap: `22px` effective shell spacing to `18px`.
- Secondary page top padding: capped at `32px` (`clamp(14px, 2.5vw, 32px)`); bottom padding: `48px`.
- Secondary page headings: capped at `2rem` with a `1.65rem` minimum.
- Secondary page header bottom padding: `1.25rem`.
- Secondary-page `mt-8` and `mt-10`: `1.5rem` and `2rem` respectively.
- Secondary-page `gap-6`: `1.25rem`; `p-6`, `p-7`, and `p-8`: `1.375rem`, `1.25rem`, and `1.5rem` respectively.
- Bookshelf columns: `minmax(200px, 1fr)` on desktop, `minmax(155px, 1fr)` on mobile, with `16px`/`12px` gaps.
- Book cards: removed `min-h-[27rem]`, changed padding from `p-4` to `p-3`, title from `text-lg` to `text-base`, and card controls to `2.5rem` minimum height.
- Cover previews remain portrait at `3 / 4`; the PDF reader route and `PdfCoverThumbnail` rendering logic were not changed.

## Verification

- `npm run build` from `frontend`: passed (`tsc --noEmit` and Vite production build).
- `git diff --check`: passed.
- The dashboard rules remain under `.approved-dashboard` and the new secondary rules use `.approved-app:not(.approved-dashboard)`.
- The repository's existing visual evidence remains under `docs/phase03_1/visual-comparison/`. A fresh authenticated before/after capture was not possible in this workspace because no local backend/authenticated browser fixture was running; no auth bypass or database records were introduced for screenshots.
