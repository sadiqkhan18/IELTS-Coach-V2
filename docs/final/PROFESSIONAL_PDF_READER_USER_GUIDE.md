# Professional PDF Reader User Guide

## Open a book

1. Sign in and open **Digital Library**.
2. Choose **Read now** on a shared booklet or an authorized private PDF.
3. Confirm the book title, author, license, page count, and current chapter in the reader header.

## Navigate and choose a view

- Use **Previous**, **Next**, the page field, keyboard Arrow/Page keys, **Home**, or **End** to move through the PDF.
- Use the **Book map** for the table of contents, current thumbnail, page index, and saved bookmarks.
- Select **Single page**, **Continuous**, or **Two-page book** from Reading mode. The reader stores the selected mode for that book.
- Use **Fit page**, **Fit width**, zoom, or Rotate for the current view. **Full screen** expands the reader canvas.
- Use **Reading focus** to temporarily hide the floating navigation dock and Tutor launcher. Use **Exit reading focus** to restore them.

## Search and study tools

- Enter a word or phrase in **Search inside this book** and select **Search PDF**.
- When multiple pages match, use **Previous match** and **Next match**.
- Select text in the rendered PDF to open Meaning, Listen, Save to vocabulary, Ask Tutor, Highlight, Urdu help, and Reading Aloud actions.
- Add a page note, choose a highlight color, or create a named bookmark from the Reading desk.

## Progress and restore

Visited pages update the progress indicator. Page, zoom, reading status, mode, chapter, and the server-side last position are saved for the authenticated owner. Select **Restore position** to return to the last saved page when the current page differs. Reopening the book or refreshing the browser restores the saved state when the API is available.

## Large PDFs and rights

The reader renders the active page and a bounded adjacent-page window rather than creating canvases for the whole document. This keeps memory use bounded for large PDFs while the page map remains available. Scanned pages may have no selectable text layer; use the page controls and manual dictionary entry in that case.

Only upload a PDF when you have the right to store and process it. The application records actual page counts, extraction failures, checksum, provenance, and owner scope. It does not create missing pages or claim OCR text that was not extracted.

The current installation has 23 project-owned IELTS-Coach booklets and no owner-authorized full-length 500+ page books. Do not treat the booklet section as a commercial full-book collection.
