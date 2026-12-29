"""Read-only API contract checks for the deployment surface."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[1]))

from app.main import app
from app.routers.modules import router as modules_router


def test_required_routes_are_registered() -> None:
    paths = app.openapi()["paths"]

    for path in (
        "/health",
        "/ready",
        "/auth/login",
        "/diagnostic/questions",
        "/diagnostic/submit",
        "/users/me/preferences",
        "/dashboard/summary",
        "/dashboard/overview",
        "/speech/analyze",
        "/modules/speaking",
        "/modules/listening/{module_id}/grade",
        "/adaptive/plan",
        "/tracking/events",
        "/ai/status",
        "/ai/quota",
        "/writing/catalog",
        "/writing/mistakes",
        "/writing/vocabulary",
        "/writing/evaluate",
        "/writing/analyze-draft",
        "/writing/mock/evaluate",
        "/reading/passages",
        "/reading/passages/{passage_id}/grade",
        "/reading/passages/{passage_id}/read-aloud",
        "/reading/tests/academic",
        "/reading/tests/general-training",
        "/reading/tests/academic/grade",
        "/reading/tests/general-training/grade",
        "/reading/word-retry",
        "/reading/mistakes",
        "/speaking/evaluate",
        "/speaking/evaluate-text",
        "/speaking/follow-up",
        "/speaking/history",
        "/speaking/history/{session_id}/recording",
        "/speaking/catalog",
        "/speaking/mock/complete",
        "/speaking/mistakes",
        "/modules/listening/mock",
        "/modules/listening/mock/grade",
        "/modules/listening/tests",
        "/modules/listening/tests/{test_id}",
        "/modules/listening/tests/{test_id}/sections/{section_id}/playback-text",
        "/modules/listening/tests/{test_id}/grade",
        "/modules/listening/history",
        "/modules/listening/mistakes",
        "/pronunciation/status",
        "/speech/alignment/{job_id}",
        "/pronunciation/analyze",
        "/pronunciation/history/{session_id}/recording",
        "/ml/status",
        "/ml/predict",
        "/ml/research",
        "/tutor/conversations",
        "/tutor/conversations/{conversation_id}",
        "/tutor/conversations/{conversation_id}/messages",
        "/tutor/summaries/daily",
        "/tutor/summaries/weekly",
        "/tutor/conversations/{conversation_id}/quiz",
        "/tutor/messages/{message_id}/quiz-answer",
        "/tutor/actions/confirm",
        "/vocabulary/catalog",
        "/vocabulary/dictionary/{word}",
        "/vocabulary/notebook",
        "/vocabulary/notebook/{vocabulary_id}",
        "/vocabulary/review/due",
        "/vocabulary/notebook/{vocabulary_id}/review",
        "/vocabulary/summary",
        "/vocabulary/quiz",
        "/vocabulary/quiz/{quiz_id}/answer",
        "/library/books",
        "/library/books/{book_id}",
        "/library/books/{book_id}/ingestion",
        "/library/books/{book_id}/pdf",
        "/library/books/{book_id}/progress",
        "/library/books/upload",
        "/library/books/{book_id}/bookmarks",
        "/library/bookmarks/{bookmark_id}",
        "/library/books/{book_id}/highlights",
        "/library/books/{book_id}/notes",
        "/library/books/{book_id}/save-word",
        "/library/books/{book_id}/assist",
        "/library/collections",
        "/library/collections/{collection_id}/books",
        "/mistakes",
        "/mistakes/{mistake_id}/reviewed",
        "/grammar/topics",
        "/grammar/sessions",
        "/grammar/sessions/{session_id}",
        "/grammar/sessions/{session_id}/submit",
        "/grammar/sessions/{session_id}/retry",
    ):
        assert path in paths


def test_sensitive_routes_require_bearer_authentication() -> None:
    paths = app.openapi()["paths"]

    for path in ("/dashboard/summary", "/dashboard/overview", "/speech/analyze", "/modules/speaking", "/modules/listening/mock", "/modules/listening/mock/grade", "/modules/listening/tests", "/modules/listening/tests/{test_id}", "/modules/listening/tests/{test_id}/sections/{section_id}/playback-text", "/modules/listening/tests/{test_id}/grade", "/modules/listening/history", "/modules/listening/mistakes", "/pronunciation/status", "/speech/alignment/{job_id}", "/pronunciation/analyze", "/pronunciation/history/{session_id}/recording", "/ml/status", "/ml/predict", "/ml/research", "/mistakes", "/mistakes/{mistake_id}/reviewed", "/adaptive/plan", "/tracking/events", "/ai/quota", "/reading/passages", "/reading/passages/{passage_id}/grade", "/reading/passages/{passage_id}/read-aloud", "/reading/read-aloud/{session_id}/recording", "/reading/tests/academic", "/reading/tests/general-training", "/reading/tests/academic/grade", "/reading/tests/general-training/grade", "/reading/word-retry", "/reading/mistakes", "/speaking/evaluate", "/speaking/evaluate-text", "/speaking/follow-up", "/speaking/history", "/speaking/history/{session_id}/recording", "/speaking/catalog", "/speaking/mock/complete", "/speaking/mistakes", "/writing/analyze-draft", "/tutor/conversations", "/tutor/conversations/{conversation_id}", "/tutor/conversations/{conversation_id}/messages", "/tutor/conversations/{conversation_id}/quiz", "/tutor/messages/{message_id}/quiz-answer", "/tutor/actions/confirm", "/vocabulary/catalog", "/vocabulary/dictionary/{word}", "/vocabulary/notebook", "/vocabulary/notebook/{vocabulary_id}", "/vocabulary/review/due", "/vocabulary/notebook/{vocabulary_id}/review", "/vocabulary/summary", "/vocabulary/quiz", "/vocabulary/quiz/{quiz_id}/answer"):
        operations = paths[path]
        assert any("OAuth2PasswordBearer" in str(security) or "bearer" in str(security).lower() for operation in operations.values() for security in operation.get("security", []))


def test_listening_mock_grade_precedes_dynamic_module_grade() -> None:
    routes = [route for route in modules_router.routes if getattr(route, "path", None)]
    mock_index = next(index for index, route in enumerate(routes) if route.path == "/listening/mock/grade")
    dynamic_index = next(index for index, route in enumerate(routes) if route.path == "/listening/{module_id}/grade")

    assert mock_index < dynamic_index


def test_library_routes_require_bearer_authentication() -> None:
    paths = app.openapi()["paths"]
    for path in ("/library/books", "/library/books/{book_id}", "/library/books/{book_id}/ingestion", "/library/books/{book_id}/pdf", "/library/books/{book_id}/progress", "/library/books/upload", "/library/books/{book_id}/bookmarks", "/library/bookmarks/{bookmark_id}", "/library/books/{book_id}/highlights", "/library/books/{book_id}/notes", "/library/books/{book_id}/save-word", "/library/books/{book_id}/assist", "/library/collections", "/library/collections/{collection_id}/books"):
        assert path in paths
        assert any("bearer" in str(security).lower() for operation in paths[path].values() for security in operation.get("security", []))
