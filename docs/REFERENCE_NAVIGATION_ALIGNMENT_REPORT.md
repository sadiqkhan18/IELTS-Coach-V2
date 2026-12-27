# Reference navigation and page style alignment

Baseline: `56800db`

## Navigation

The fixed 250px sidebar now has exactly six permanent destinations:

1. Dashboard
2. Speaking
3. Reading
4. Writing
5. Listening
6. Digital Library

The expandable More menu now has exactly six entries, in the supplied reference order:

1. Mock test → `/mock-exam`
2. Phoneme practice → `/phonemes`
3. Pronunciation lab → `/pronunciation`
4. Study plan and early warning → `/learning-plan`
5. History → `/history`
6. Grammar & Vocabulary → `/grammar-vocabulary`

AI Tutor remains available through the floating Ask Tutor button. Profile, theme switching, and sign-out remain in the compact account area. The sidebar and main content retain independent scrolling behavior.

## Consolidation and compatibility

- `/grammar-vocabulary` provides internal Grammar and Vocabulary tabs while preserving the existing activity components and API calls.
- `/history` combines real assessment sessions and authenticated mistake evidence, including review actions and source links.
- `/learning-plan` retains the existing adaptive plan and fixed-cutoff early-warning report with timezone and score-availability safeguards.
- `/phonemes` is a new evidence-safe practice catalogue page. Personal rankings show `Not enough evidence` unless the existing gates permit them; general cards use the existing catalogue and browser playback.
- `/pronunciation` now presents the Weakest-phoneme practice evidence table, general practice cards, recording workflow, and Speech Analytics link.
- `/grammar` redirects to `/grammar-vocabulary?tab=grammar`; `/vocabulary` redirects to the vocabulary tab; `/mistakes` redirects to `/history?section=mistakes`.
- Existing Practice Studio, Diagnostic Assessment, Speech Analytics, ML Analytics, Tutor, reader, mock, and module routes remain available through compatible direct routes and existing page actions. They were removed from the visible sidebar only.

No backend API contracts, database records, model artifacts, or the approved HTML file were changed.

## Style alignment

- Secondary pages retain the approved landscape background and centered compact content column.
- Dark mode maps legacy secondary-page white/slate utility surfaces to the approved dark green shell variables, while preserving the light palette.
- The dashboard-specific `.approved-dashboard` rules remain excluded from the secondary-page corrections.
- Pronunciation and library layouts use compact cards, reference-style borders, typography, spacing, and responsive grids. Library covers remain authenticated `PdfCoverThumbnail` previews with portrait proportions.

## Browser evidence

Captured under `docs/reference-alignment/`:

- `dashboard-1920x1080.png`
- `pronunciation-1920x1080.png`
- `pronunciation-dark-1920x1080.png`
- `study-plan-1920x1080.png`
- `history-1920x1080.png`
- `grammar-vocabulary-1920x1080.png`
- `library-1920x1080.png`
- `sidebar-more-1920x1080.png`

An authenticated `example.invalid` verification learner was used only to exercise the protected browser path. It started with no fabricated assessment, mistake, vocabulary, or library records.

Browser verification covered `1920×1080`, `1440×900`, `1366×768`, and `390×844` at 100% zoom for Dashboard, Pronunciation Lab, Study Plan, History, Grammar & Vocabulary, and Digital Library. The run reported zero horizontal-overflow failures and zero console/page errors.

## Tests

- `npm run build` — passed (`tsc --noEmit` and Vite production build).
- Protected browser route verification — passed at all four requested viewports.
- Main dashboard screenshot — captured and visually checked for preserved approved geometry.

Remaining limitation: screenshot comparison is against the supplied approved HTML/reference direction and the repository's existing visual evidence; no separate image attachments were available in the pasted brief beyond the approved HTML and existing project screenshots.
