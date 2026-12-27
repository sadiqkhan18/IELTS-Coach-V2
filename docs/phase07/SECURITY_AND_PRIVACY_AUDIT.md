# Security and privacy audit

Authenticated ownership checks remain in place for Tutor conversations, library records, notes, bookmarks, highlights, recordings, practice sessions, vocabulary, history, and research routes. The Tutor context is built from the authenticated user ID and retrieved learning text is labelled untrusted in the provider prompt. Provider errors do not expose keys, URLs, database strings, or raw exceptions.

The approved HTML fingerprint remained `31C06B748351AA5A9F3427116B6DA75BC3FBBB8C8ADBE91A082A8A52229FB496`. No secrets, private recordings, learner database, raw datasets, model archives, or `node_modules` were staged. The previous project was treated as read-only; its Git status was already dirty and no writes were made there.
