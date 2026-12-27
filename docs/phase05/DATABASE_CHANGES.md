# Database Changes

No Alembic migration was required. Lesson progress and quiz attempts use the existing `learning_activity_events` table with `phoneme_lesson_progress` and `phoneme_quiz_completed` events. Progress is updated per user and lesson, quiz attempts are keyed by authenticated user, lesson, and attempt identifier, and no learner records were reset.
