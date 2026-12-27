# Dependency reuse report

`frontend/package.json` was verified against the old project and retains React 19.3.1, React DOM 19.3.1, TypeScript 7.1.2, Vite 8.4.5, Tailwind CSS 4.3.5, React Router DOM 7.18.8, PDF.js/pdfjs-dist `^6.5.438`, Vite React plugin 6.4.0, Tailwind Vite plugin 4.3.5, and Playwright 1.66.1. No new frontend library was introduced.

Backend requirements retain FastAPI, Uvicorn, Pydantic/settings, SQLAlchemy, Alembic, psycopg, JWT, pwdlib, ChromaDB, multipart, httpx, reportlab, and pytest constraints from the existing project. The old Python environment was not copied or modified. Model manifest environments (Python 3.13.18 and package versions) are recorded separately and were not used to change the runtime.

No dependency installation or network download was required for foundation creation. Existing `node_modules` was intentionally not copied.
