# Approved frontend design mapping

Reference: `ielts-coach-3d (1).html`, SHA-256 `31c06b748351aa5a9f3427116b6da75bc3fbbb8c8adbe91a082a8a52229fb496`, 66,794 bytes. It is preserved byte-for-byte.

The approved design records these implementation targets for Phase 02+: white sidebar; green/gold palette; scenic animated landscape; Lora headings; Inter body; compact dashboard; target-band controls; rhythm chart; skill cards; dark mode; 3D hover and entrance effects; count-up, bar, progress, ripple, navigation, book-cover and PDF-reader animations.

Its permanent navigation contract is Dashboard, Speaking, Reading, Writing, Listening, Digital Library, plus a collapsible More menu containing Mock Exam, Phoneme Practice, Pronunciation Lab, Study Plan/Early Warning, Assessment History, Grammar, Vocabulary, Mistake Notebook and other existing functions. AI Tutor remains a compact non-blocking floating popup.

The demo's sample data and simulated interactions are not backend evidence. Its inner-page CSS zoom workaround is documented for replacement with responsive sizing at normal 100% browser zoom. Its dynamically loaded older PDF.js runtime must be replaced by the installed `pdfjs-dist` package already defined in the V2 frontend package.
