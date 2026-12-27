# Component mapping

| Approved HTML concept | React implementation |
| --- | --- |
| `.wrap` / fixed sidebar | `ApprovedAppShell` and `.approved-wrap` |
| `main_` primary navigation | `primary` items in `ApprovedAppShell` |
| More / `#ml` menu | `more`, `expanded`, `.approved-more` |
| SVG `.scene` landscape | Inline SVG in `ApprovedAppShell` |
| `#main` content outlet | React Router `<Outlet />` |
| `#tutor` floating action | Existing `TutorDrawer` |
| Dashboard demo view | Existing API-backed `DashboardCompactPage` route |
| Speaking | `SpeakingVoiceExaminerRedesignPage` |
| Listening | `AdvancedListeningWorkspacePage` |
| Reading | `AdvancedReadingWorkspacePage` |
| Writing | `WritingWorkspaceRedesignPage` |
| Digital Library | `LibraryPage` / `LibraryReaderPage` |
| Phoneme Practice | `PronunciationLabRedesignPage` |
| Grammar/Vocabulary | Existing `GrammarPracticePage` / `VocabularyBuilderPage` |
