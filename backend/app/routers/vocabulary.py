"""Protected Vocabulary Builder: catalogue, owned notebook, reviews, and quizzes."""

from datetime import datetime, timezone
import random

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.user import User
from app.models.vocabulary import StudentVocabulary, VocabularyQuizAttempt, VocabularyReview
from app.schemas.vocabulary import (
    VocabularyCatalogEntry, VocabularyCatalogResponse, VocabularyDueResponse,
    VocabularyNotebookCreate, VocabularyNotebookRead, VocabularyNotebookUpdate,
    VocabularyQuizAnswerRequest, VocabularyQuizQuestion, VocabularyQuizRead,
    VocabularyQuizRequest, VocabularyQuizResult, VocabularyReviewRead,
    VocabularyReviewRequest, VocabularySummary,
)
from app.services.security import get_current_user
from app.services.vocabulary_catalog import CATALOG, CATALOG_LICENSE, CATALOG_SOURCE, REVIEWED_CATALOG, get_vocabulary_catalog, lookup_word
from app.services.vocabulary_scheduler import is_due, schedule_review

router = APIRouter(prefix="/vocabulary", tags=["vocabulary"])


def _read(record: StudentVocabulary) -> VocabularyNotebookRead:
    return VocabularyNotebookRead(id=record.id, word=record.word, sense_key=record.sense_key, personal_meaning=record.personal_meaning, personal_example=record.personal_example, tags=record.tags, source_module=record.source_module, source_reference=record.source_reference, source_context=record.source_context, review_state=record.review_state, review_count=record.review_count, success_count=record.success_count, incorrect_count=record.incorrect_count, interval_days=record.interval_days, saved_at=record.saved_at, last_reviewed_at=record.last_reviewed_at, next_due_at=record.next_due_at, dictionary=lookup_word(record.word))


def _owned(db: Session, user_id: int, vocabulary_id: int) -> StudentVocabulary:
    record = db.scalar(select(StudentVocabulary).where(StudentVocabulary.id == vocabulary_id, StudentVocabulary.user_id == user_id))
    if record is None:
        raise HTTPException(status_code=404, detail="Vocabulary entry not found")
    return record


@router.get("/catalog", response_model=VocabularyCatalogResponse)
def catalog(query: str = Query(default="", max_length=120), topic: str = Query(default="", max_length=80), limit: int = Query(default=100, ge=1, le=100), _: User = Depends(get_current_user)) -> VocabularyCatalogResponse:
    entries = get_vocabulary_catalog(query, topic, limit)
    return VocabularyCatalogResponse(entries=[VocabularyCatalogEntry.model_validate(entry) for entry in entries], total=len(REVIEWED_CATALOG), source=f"{CATALOG_SOURCE}; {len(REVIEWED_CATALOG)} entries reviewed for quiz use", license=CATALOG_LICENSE)


@router.get("/dictionary/{word}", response_model=VocabularyCatalogEntry)
def dictionary(word: str, _: User = Depends(get_current_user)) -> VocabularyCatalogEntry:
    entry = lookup_word(word)
    if entry is None:
        raise HTTPException(status_code=404, detail="This word is not in the local reviewed starter catalogue")
    return VocabularyCatalogEntry.model_validate(entry)


@router.get("/notebook", response_model=list[VocabularyNotebookRead])
def notebook(query: str = Query(default="", max_length=120), source: str = Query(default="", max_length=40), state: str = Query(default="", max_length=20), limit: int = Query(default=50, ge=1, le=100), offset: int = Query(default=0, ge=0), db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> list[VocabularyNotebookRead]:
    statement = select(StudentVocabulary).where(StudentVocabulary.user_id == current_user.id)
    if query:
        statement = statement.where(or_(StudentVocabulary.word.ilike(f"%{query}%"), StudentVocabulary.source_context.ilike(f"%{query}%")))
    if source:
        statement = statement.where(StudentVocabulary.source_module == source)
    if state:
        statement = statement.where(StudentVocabulary.review_state == state)
    records = db.scalars(statement.order_by(StudentVocabulary.saved_at.desc()).offset(offset).limit(limit)).all()
    return [_read(record) for record in records]


@router.post("/notebook", response_model=VocabularyNotebookRead, status_code=201)
def save_to_notebook(payload: VocabularyNotebookCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> VocabularyNotebookRead:
    word = " ".join(payload.word.split())
    key = word.casefold()
    record = db.scalar(select(StudentVocabulary).where(StudentVocabulary.user_id == current_user.id, StudentVocabulary.word_key == key, StudentVocabulary.sense_key == payload.sense_key))
    if record is not None:
        if payload.source_context and payload.source_context not in (record.source_context or ""):
            record.source_context = f"{record.source_context}\n{payload.source_context}"[:2_000] if record.source_context else payload.source_context
        db.commit()
        db.refresh(record)
        return _read(record)
    record = StudentVocabulary(user_id=current_user.id, word_key=key, word=word, sense_key=payload.sense_key, personal_meaning=payload.personal_meaning, personal_example=payload.personal_example, tags=payload.tags, source_module=payload.source_module, source_reference=payload.source_reference, source_context=payload.source_context)
    db.add(record)
    db.commit()
    db.refresh(record)
    return _read(record)


@router.patch("/notebook/{vocabulary_id}", response_model=VocabularyNotebookRead)
def update_notebook(vocabulary_id: int, payload: VocabularyNotebookUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> VocabularyNotebookRead:
    record = _owned(db, current_user.id, vocabulary_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(record, field, value)
    db.commit()
    db.refresh(record)
    return _read(record)


@router.delete("/notebook/{vocabulary_id}", status_code=204)
def delete_notebook(vocabulary_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> Response:
    record = _owned(db, current_user.id, vocabulary_id)
    db.delete(record)
    db.commit()
    return Response(status_code=204)


@router.get("/review/due", response_model=VocabularyDueResponse)
def due_reviews(limit: int = Query(default=20, ge=1, le=100), db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> VocabularyDueResponse:
    records = db.scalars(select(StudentVocabulary).where(StudentVocabulary.user_id == current_user.id).order_by(StudentVocabulary.next_due_at.asc().nullsfirst(), StudentVocabulary.saved_at.asc()).limit(200)).all()
    due = [record for record in records if is_due(record.next_due_at)][:limit]
    return VocabularyDueResponse(entries=[_read(record) for record in due], total_due=len(due))


@router.post("/notebook/{vocabulary_id}/review", response_model=VocabularyReviewRead)
def review(vocabulary_id: int, payload: VocabularyReviewRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> VocabularyReviewRead:
    record = _owned(db, current_user.id, vocabulary_id)
    prior = db.scalar(select(VocabularyReview).where(VocabularyReview.user_id == current_user.id, VocabularyReview.client_review_id == payload.client_review_id))
    if prior is not None:
        return VocabularyReviewRead.model_validate(prior, from_attributes=True)
    now = datetime.now(timezone.utc)
    plan = schedule_review(payload.response, record.review_count, record.interval_days, record.success_count, record.incorrect_count, now)
    correct = payload.response != "again"
    record.review_count += 1
    record.success_count += int(correct)
    record.incorrect_count += int(not correct)
    record.review_state = str(plan["review_state"])
    record.interval_days = int(plan["interval_days"])
    record.last_reviewed_at = now
    record.next_due_at = plan["next_due_at"]
    item = VocabularyReview(user_id=current_user.id, vocabulary_id=record.id, client_review_id=payload.client_review_id, response=payload.response, was_correct=correct, reviewed_at=now, next_due_at=record.next_due_at)
    db.add(item)
    db.commit()
    db.refresh(item)
    return VocabularyReviewRead.model_validate(item, from_attributes=True)


@router.get("/summary", response_model=VocabularySummary)
def summary(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> VocabularySummary:
    records = db.scalars(select(StudentVocabulary).where(StudentVocabulary.user_id == current_user.id)).all()
    reviews = db.scalars(select(VocabularyReview).where(VocabularyReview.user_id == current_user.id)).all()
    today = datetime.now(timezone.utc).date()
    correct = sum(review.was_correct for review in reviews)
    return VocabularySummary(total_saved=len(records), new_count=sum(record.review_state == "new" for record in records), learning_count=sum(record.review_state in {"learning", "reviewing"} for record in records), due_count=sum(is_due(record.next_due_at) for record in records), mastered_count=sum(record.review_state == "mastered" for record in records), reviewed_count=len(reviews), accuracy=round(correct / len(reviews) * 100, 1) if reviews else None, saved_today=sum(record.saved_at.date() == today for record in records))


@router.post("/quiz", response_model=VocabularyQuizRead, status_code=201)
def create_quiz(payload: VocabularyQuizRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> VocabularyQuizRead:
    saved = db.scalars(select(StudentVocabulary).where(StudentVocabulary.user_id == current_user.id).order_by(StudentVocabulary.id.asc()).limit(100)).all()
    saved_candidates = [lookup_word(record.word) for record in saved]
    candidates = [entry for entry in saved_candidates if entry and (payload.topic == "all" or payload.topic.casefold() in str(entry.get("category", "")).casefold())]
    if len(candidates) < 4:
        candidates = [entry.as_dict() for entry in REVIEWED_CATALOG if payload.topic == "all" or payload.topic.casefold() in entry.category.casefold()]
    if len(candidates) < 4:
        raise HTTPException(status_code=422, detail="There are not enough reviewed words for a four-option quiz yet")
    random.shuffle(candidates)
    candidates = candidates[:min(payload.length, len(candidates))]
    questions, answer_key = [], {}
    for index, entry in enumerate(candidates):
        question_id = f"q{index + 1}"
        correct = str(entry["definition"])
        distractors = [str(other["definition"]) for other in candidates if other["word"] != entry["word"]][:3]
        options = list(dict.fromkeys([correct, *distractors]))
        random.shuffle(options)
        questions.append({"id": question_id, "word": str(entry["word"]), "prompt": f"Choose the meaning of {entry['word']}", "options": options})
        answer_key[question_id] = correct
    attempt = VocabularyQuizAttempt(user_id=current_user.id, topic=payload.topic, quiz_kind=payload.quiz_kind, total=len(questions), answers={"answer_key": answer_key, "submitted": {}})
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return VocabularyQuizRead(id=attempt.id, topic=attempt.topic, quiz_kind=attempt.quiz_kind, questions=[VocabularyQuizQuestion.model_validate(question) for question in questions])


@router.post("/quiz/{quiz_id}/answer", response_model=VocabularyQuizResult)
def answer_quiz(quiz_id: int, payload: VocabularyQuizAnswerRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)) -> VocabularyQuizResult:
    attempt = db.scalar(select(VocabularyQuizAttempt).where(VocabularyQuizAttempt.id == quiz_id, VocabularyQuizAttempt.user_id == current_user.id))
    if attempt is None:
        raise HTTPException(status_code=404, detail="Vocabulary quiz not found")
    data = attempt.answers or {}
    key = data.get("answer_key", {})
    results = [{"question_id": question_id, "correct": selected == expected, "selected": selected} for question_id, expected in key.items() for selected in [payload.answers.get(question_id, "")]]
    attempt.score = sum(bool(item["correct"]) for item in results)
    data["submitted"] = payload.answers
    attempt.answers = data
    db.commit()
    return VocabularyQuizResult(id=attempt.id, score=attempt.score, total=attempt.total, results=results)
