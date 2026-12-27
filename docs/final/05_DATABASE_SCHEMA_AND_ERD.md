# Database Schema and ERD

## Current database

Read-only SQLAlchemy introspection against the configured PostgreSQL instance found 20 tables. Current Alembic revision: **`0010_grammar_activity (head)`**. No private rows, password hashes, tokens, or learner records are exported here.

## Tables and ownership

| Table | Primary key | Main ownership / relationship |
|---|---|---|
| `users` | `id` | Account root; email unique |
| `student_preferences` | `id` | `user_id -> users` |
| `practice_sessions` | `id` | `user_id -> users`; skill activity/results |
| `grammar_practice_sessions` | `id` | `user_id -> users`; grammar attempts |
| `diagnostic_assessments` | `id` | `user_id -> users` |
| `learning_activity_events` | `id` | `user_id -> users`, optional `session_id -> practice_sessions` |
| `tutor_conversations` | `id` | `user_id -> users` |
| `tutor_messages` | `id` | `conversation_id -> tutor_conversations` |
| `student_vocabulary` | `id` | `user_id -> users`; notebook entries |
| `vocabulary_reviews` | `id` | `user_id -> users`, `vocabulary_id -> student_vocabulary` |
| `vocabulary_quiz_attempts` | `id` | `user_id -> users` |
| `cloud_ai_usage` | `id` | `user_id -> users`; dated quota records |
| `library_books` | `id` | Shared book or private owner; unique slug |
| `library_reading_progress` | `id` | `user_id -> users`, `book_id -> library_books` |
| `library_bookmarks` | `id` | `user_id -> users`, `book_id -> library_books` |
| `library_notes` | `id` | `user_id -> users`, `book_id -> library_books` |
| `library_highlights` | `id` | `user_id -> users`, `book_id -> library_books` |
| `library_collections` | `id` | `user_id -> users` |
| `library_collection_items` | `id` | `collection_id -> library_collections`, `book_id -> library_books` |
| `alembic_version` | `version_num` | Migration state |

## Important constraints and indexes

The schema includes unique constraints for library slugs, collection names per user, collection/book pairs, user/book progress, vocabulary word/sense, client vocabulary review IDs, and cloud AI usage per user/date. Ownership indexes support user-scoped histories, progress, conversations, library annotations, vocabulary, and activity events. Timestamp columns support created/updated/last-opened/due-time reporting.

## ERD

See editable `diagrams/07_erd.mmd`. The diagram intentionally models only actual introspected tables and foreign-key relationships.
