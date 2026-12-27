# Known issues and limitations

- Separate PostgreSQL database `ielts_coach_v2` is configured but not created or migrated. This is intentional isolation.
- A live backend health endpoint was not run without valid V2 database credentials.
- `D:\IELTS-COACH-RESOURCES` was not present during inspection. No additional prepared phoneme catalogue or educational PDF resource was available there.
- Original library files were not copied; the existing library backend and PDF reader source are preserved for later controlled storage setup.
- Research model archives remain external and inactive. The manifests explicitly fail production activation gates.
- The old source contains multiple historical frontend directories outside active `App.tsx` imports; they were excluded.
- Phase 01 does not implement the final 3D React pages, phoneme lessons, library redesign, or backend data migration.
