# Bottom Navbar Integration Report

Date: 2026-12-29
Implementation commit: `feat: integrate exact supplied animated bottom navbar`

## Authoritative source

The supplied source file `D:\IELTS-COACH-V2\bottom-navbar.html` was kept unchanged and verified at SHA-256 `96AC4AE612DC252FCB49087EAA44ED1993E95923E0D014ABB96A9F19EB08B901`.

Only the authenticated floating dock was replaced. Home, Sign In, Sign Up, all authenticated page components, API contracts, PostgreSQL/SQLAlchemy behavior, RAG, Groq/Whisper, Ollama fallback, trained model artifacts, assessment history, band-score persistence, and the PDF reader remain outside the navigation change.

## React integration

`frontend/src/components/BottomNavbar.tsx` reproduces the supplied `#dk`, `#dk-glide`, `#dk-menu`, and `#dk-tab` structure with the original SVG path data and reference CSS values for dimensions, spacing, colors, shadows, rounded corners, hover lift, popup transition, glide movement, 450ms hide delay, reveal tab, safe-area/mobile rules, and reduced-motion behavior.

The standalone hash links are adapted to React Router `NavLink`s:

- Dashboard → `/dashboard`
- Speaking → `/speaking`
- Reading → `/reading`, including `/reading/drill`
- Writing → `/writing`, including writing mock routes
- Listening → `/listening`, including listening modules
- Digital Library → `/library`, including both PDF reader routes
- More → the existing mock test, phoneme, pronunciation, study plan, History, and Grammar & Vocabulary routes

Active state comes from `useLocation`/`NavLink`, so refresh, nested routes, and browser navigation preserve the correct highlight. Reading and PDF reader routes highlight their parent item; More submenu routes highlight More. Theme actions use the existing `ielts-coach-approved-theme` preference and `html[data-theme]`; no separate theme state was introduced.

The More popup retains the six supplied learning entries and adds the existing Theme, Profile and Preferences, and Sign out controls using the supplied popup styling. Outside pointer-down, Escape, route changes, item selection, repeated More activation, and dock collapse close it. The dock cleans up timers and listeners on unmount. The hidden state uses the reference’s `visibility:hidden` and `pointer-events:none`, so the collapsed dock cannot intercept page clicks.

## Visual comparison evidence

The dedicated browser test captured the `#dk` element from the unchanged standalone reference and the integrated React `#dk` at identical viewport sizes and color schemes:

| Viewport | Reference light/dark | Integrated light/dark |
| --- | --- | --- |
| 1920×1080 | [light](manual-testing/evidence/bottom-navbar-reference-1920x1080-light.png) · [dark](manual-testing/evidence/bottom-navbar-reference-1920x1080-dark.png) | [light](manual-testing/evidence/bottom-navbar-integrated-1920x1080-light.png) · [dark](manual-testing/evidence/bottom-navbar-integrated-1920x1080-dark.png) |
| 1440×900 | [light](manual-testing/evidence/bottom-navbar-reference-1440x900-light.png) · [dark](manual-testing/evidence/bottom-navbar-reference-1440x900-dark.png) | [light](manual-testing/evidence/bottom-navbar-integrated-1440x900-light.png) · [dark](manual-testing/evidence/bottom-navbar-integrated-1440x900-dark.png) |
| 1366×768 | [light](manual-testing/evidence/bottom-navbar-reference-1366x768-light.png) · [dark](manual-testing/evidence/bottom-navbar-reference-1366x768-dark.png) | [light](manual-testing/evidence/bottom-navbar-integrated-1366x768-light.png) · [dark](manual-testing/evidence/bottom-navbar-integrated-1366x768-dark.png) |
| 390×844 | [light](manual-testing/evidence/bottom-navbar-reference-390x844-light.png) · [dark](manual-testing/evidence/bottom-navbar-reference-390x844-dark.png) | [light](manual-testing/evidence/bottom-navbar-integrated-390x844-light.png) · [dark](manual-testing/evidence/bottom-navbar-integrated-390x844-dark.png) |

The integrated captures show the navbar in the existing authenticated Study Desk shell. The only necessary visual differences are the app’s existing theme preference overriding the standalone `prefers-color-scheme` media query and the three required account controls in the More popup. The six supplied learning entries, icon geometry, indicator, popup, responsive sizing, and motion values are unchanged.

## Verification

| Check | Result |
| --- | --- |
| Reference integrity | Supplied `bottom-navbar.html` hash matched exactly; file was not edited |
| TypeScript/Vite | `npm run build` passed; 87 modules transformed |
| Playwright | `9 passed` including the dedicated visual/functional navbar test and all existing authenticated regressions |
| Viewports | 1920×1080, 1440×900, 1366×768, and 390×844 in light and dark themes |
| Auto-hide/reveal | Initial 2-second hide, reveal tab, manual show, keyboard-safe focus behavior, and reduced-motion CSS passed live regression; the React pointer-leave handler retains the supplied 450ms delay |
| More popup | Route close, Escape, outside click, repeated activation, six learning links, Theme, Profile and Preferences, and Sign out present |
| Routing | Nested Reading, PDF reader/Library, More routes, refresh-compatible active state, and React Router navigation verified |
| Duplicate/obstruction checks | Exactly one `#dk` and one `#dk-tab`; no horizontal overflow; Read-Aloud lower action regression passed with the dock present |

No backend or model changes were needed for this dock-only replacement. The supplied HTML remains the authoritative standalone reference and has not been copied into the application as executable DOM/JavaScript; its behavior was adapted into React state and router events.
