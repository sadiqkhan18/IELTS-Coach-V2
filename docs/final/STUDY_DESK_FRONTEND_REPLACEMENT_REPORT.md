# Study Desk public-page replacement report

## Outcome

The supplied Study Desk React package is integrated as the public Home, Sign In and Sign Up experience. The supplied JSX/CSS/illustration sources are copied unchanged under `frontend/src/study-desk/`; only thin route adapters connect the supplied callbacks to the existing FastAPI auth API. Authenticated workspace routes, PostgreSQL persistence, ML services, Groq/Ollama services and the existing application shell were not replaced.

The authoritative archive was verified before integration:

`IELTS-Coach-study-desk.zip` SHA-256: `D2BEA7B8D92EC77C08729852AFC2BA769A3BA6E5EA0288CF79B2B9687341F5B0`

All nine copied supplied source files (`Home.jsx`, `SignUp.jsx`, `SignIn.jsx`, `AuthForm.jsx`, `Background.jsx`, `shared.jsx`, `art.jsx`, `pages.css`, `SignIn.css`) match the extracted archive hashes exactly. The archive and its `Preview.html` were not modified.

## Integration details

- `/` renders the supplied `Home` component.
- `/login` renders the supplied `SignIn` component and maps `{ email, password, remember }` to the existing login endpoint.
- `/register` renders the supplied `SignUp` component and maps `{ name, email, password, targetBand }` to `{ full_name, email, password, target_band: Number(targetBand) }`.
- Successful auth preserves the existing bearer-token flow and routes to `/dashboard`.
- Remember me uses persistent `localStorage` when enabled and `sessionStorage` when disabled; API requests read either store.
- Forgot Password reports the verified deployment limitation truthfully because no password-recovery backend endpoint exists. No fake recovery flow was added.
- The existing Playwright registration helpers were updated only to select the supplied visual target-band button instead of the removed legacy numeric input.

## Verification

| Check | Result |
|---|---|
| Backend `/health` | `200`, `status: ok`, version `0.4.0` |
| Backend `/ready` | `200`, `status: ready`, `database: postgresql`, `ollama_configured: true` |
| Frontend TypeScript + Vite production build | Passed |
| Backend suite: `python -m pytest backend/tests -q` | `190 passed, 3 skipped` in 216.32s |
| Playwright suite: `npm run test:e2e` | `6 passed` in 31.7s |
| Live auth smoke | Registration passed; persistent login passed; session-only login passed; truthful Forgot Password message passed |
| Visual capture | 24 screenshots captured; zero page errors, console errors or horizontal overflow reports |

The visual harness is [study_desk_visual_verification.mjs](../../frontend/scripts/study_desk_visual_verification.mjs), and its machine-readable output is [visual-verification.json](study-desk-frontend-verification/visual-verification.json). It compares the supplied `Preview.html` and integrated routes at 1920×1080, 1440×900, 1366×768 and 390×844 without making an unsupported pixel-perfect claim.

### Screenshot evidence

Each row links to the original supplied Preview followed by the integrated route for Home, Sign In and Sign Up.

| Viewport | Home | Sign In | Sign Up |
|---|---|---|---|
| 1920×1080 | [original](study-desk-frontend-verification/original-home-1920x1080.png) · [integrated](study-desk-frontend-verification/integrated-home-1920x1080.png) | [original](study-desk-frontend-verification/original-sign-in-1920x1080.png) · [integrated](study-desk-frontend-verification/integrated-sign-in-1920x1080.png) | [original](study-desk-frontend-verification/original-sign-up-1920x1080.png) · [integrated](study-desk-frontend-verification/integrated-sign-up-1920x1080.png) |
| 1440×900 | [original](study-desk-frontend-verification/original-home-1440x900.png) · [integrated](study-desk-frontend-verification/integrated-home-1440x900.png) | [original](study-desk-frontend-verification/original-sign-in-1440x900.png) · [integrated](study-desk-frontend-verification/integrated-sign-in-1440x900.png) | [original](study-desk-frontend-verification/original-sign-up-1440x900.png) · [integrated](study-desk-frontend-verification/integrated-sign-up-1440x900.png) |
| 1366×768 | [original](study-desk-frontend-verification/original-home-1366x768.png) · [integrated](study-desk-frontend-verification/integrated-home-1366x768.png) | [original](study-desk-frontend-verification/original-sign-in-1366x768.png) · [integrated](study-desk-frontend-verification/integrated-sign-in-1366x768.png) | [original](study-desk-frontend-verification/original-sign-up-1366x768.png) · [integrated](study-desk-frontend-verification/integrated-sign-up-1366x768.png) |
| 390×844 | [original](study-desk-frontend-verification/original-home-390x844.png) · [integrated](study-desk-frontend-verification/integrated-home-390x844.png) | [original](study-desk-frontend-verification/original-sign-in-390x844.png) · [integrated](study-desk-frontend-verification/integrated-sign-in-390x844.png) | [original](study-desk-frontend-verification/original-sign-up-390x844.png) · [integrated](study-desk-frontend-verification/integrated-sign-up-390x844.png) |

## Remaining limitation

Password recovery remains unavailable because the current backend has no password-reset route or mail-delivery workflow. The integrated UI states that limitation rather than claiming recovery support.
