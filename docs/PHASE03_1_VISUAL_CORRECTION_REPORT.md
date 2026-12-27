# Phase 03.1 — exact approved frontend visual correction

## Status

Complete. The active React dashboard was corrected against the approved HTML without changing backend behavior, database records, model safeguards, or the approved HTML file.

## Root causes found

1. The dashboard was rendered inside a generic `PageFrame` with a 1100px active main cap and large utility spacing, while the approved desktop dashboard uses a full-width main region with `clamp(8px, 1.5vh, 18px)` spacing.
2. The approved sage tokens (`--bg`, `--card`, `--deep`, `--accent`, `--gold`) were not mapped to the active `--shell-*` tokens, so recommendation and primary controls inherited the older shell colors.
3. The dashboard summary cards used a vertical utility layout instead of the approved inline stat layout.
4. The TutorDrawer launcher retained the older AI badge and larger shell styling instead of the approved dark-green pill.
5. The desktop theme control was not in the dashboard header, and the sidebar subtitle/theme placement differed from the approved sage theme.
6. Mobile SVG scene overflow added a 3px horizontal scrollbar at 390px.

## Corrected values

- Main desktop region: `max-width: none`, `padding: clamp(8px,1.5vh,18px) clamp(16px,2vw,32px) 64px`.
- Sidebar: 250px, approved white sage theme, approved navigation order: Dashboard, Speaking, Reading, Writing, Listening, Digital Library.
- Heading: Lora, 34px at 1440×900, 40.8px line height.
- Summary: four equal columns; measured 71px high at 1440×900, with inline stat values matching the approved strip.
- Practice row: `2.3fr / 1fr`, measured 437px high at 1440×900, with dark `#133b2c` recommendation card.
- Skill row: four columns with compact responsive card sizing.
- Target input: 80px wide; Save Target uses approved green accent styling.
- Tutor launcher: dark green pill, 100×45px measured at 1440×900, no oversized AI badge.
- Mobile: app overflow clipped at the visual scene boundary; required 390px viewport has no horizontal overflow.

## Modified components

- `frontend/src/components/ApprovedAppShell.tsx`
- `frontend/src/components/PagePrimitives.tsx`
- `frontend/src/pages/DashboardCompactPage.tsx`
- `frontend/src/index.css`

API data mapping, target-band persistence, authentication, protected routes, Tutor functionality, and database integration were preserved.

## Visual evidence

Saved under `docs/phase03_1/visual-comparison/`:

- `original-dashboard.png`
- `before-correction.png`
- `after-correction.png`
- `desktop-comparison.png`
- `laptop-comparison.png`
- `mobile-comparison.png`
- `computed-styles.json`

The live dashboard uses real learner data, so empty skill evidence and the live recommendation copy legitimately differ from the approved HTML’s sample values. Layout, colors, typography, controls, card geometry, and animation system were corrected against the reference.

## Verification

- Approved HTML SHA-256 unchanged: `31C06B748351AA5A9F3427116B6DA75BC3FBBB8C8ADBE91A082A8A52229FB496`.
- TypeScript and Vite production build: passed.
- Browser screenshots: passed at 1920×1080, 1440×900, 1366×768, 1280×720, and 390×844 through the Phase 03/03.1 evidence set.
- Final visual capture: passed; zero browser console errors.
- Mobile overflow: passed.
- Target-band save interaction: passed.
- Theme interaction: passed.
- AI Tutor open/close interaction: passed.
- More menu and Phoneme Practice navigation: passed.
- Backend compatibility: live V2 API remained healthy on port 8001; no database records were changed for visual correction.

Phase 04 was not started.
