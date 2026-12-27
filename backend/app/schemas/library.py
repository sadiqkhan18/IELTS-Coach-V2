"""Authenticated Digital Library contracts."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class LibraryProgressRead(BaseModel):
    last_page: int
    zoom_percent: int
    reading_status: str
    pages_visited: list[int]
    progress_percent: float
    last_position: dict[str, object] | None = None
    last_opened_at: datetime | None = None


class LibraryBookRead(BaseModel):
    id: int
    slug: str
    title: str
    author: str
    description: str
    category: str
    language: str
    difficulty: str | None
    edition: str | None
    source_url: str | None
    license: str
    attribution: str | None
    page_count: int
    file_size_bytes: int
    is_shared: bool
    owner_user_id: int | None
    progress: LibraryProgressRead | None = None


class LibraryBookDetail(LibraryBookRead):
    bookmarks: list["BookmarkRead"] = Field(default_factory=list)
    highlights: list["HighlightRead"] = Field(default_factory=list)
    notes: list["NoteRead"] = Field(default_factory=list)


class ProgressUpdate(BaseModel):
    page_number: int = Field(ge=1)
    zoom_percent: int = Field(default=100, ge=50, le=250)
    reading_status: Literal["not_started", "reading", "completed"] = "reading"
    client_sequence: int = Field(default=0, ge=0)
    last_position: dict[str, object] | None = None


class BookmarkCreate(BaseModel):
    page_number: int = Field(ge=1)
    name: str = Field(default="Bookmark", min_length=1, max_length=160)


class BookmarkRead(BaseModel):
    id: int
    book_id: int
    page_number: int
    name: str
    created_at: datetime


class HighlightCreate(BaseModel):
    page_number: int = Field(ge=1)
    selected_text: str = Field(min_length=1, max_length=5_000)
    text_start: int | None = Field(default=None, ge=0)
    text_end: int | None = Field(default=None, ge=0)
    coordinates: dict[str, object] | None = None
    color: Literal["amber", "teal", "sky", "rose"] = "amber"
    note: str | None = Field(default=None, max_length=2_000)


class HighlightRead(BaseModel):
    id: int
    book_id: int
    page_number: int
    selected_text: str
    text_start: int | None
    text_end: int | None
    coordinates: dict[str, object] | None
    color: str
    note: str | None
    created_at: datetime


class NoteCreate(BaseModel):
    page_number: int = Field(ge=1)
    content: str = Field(min_length=1, max_length=5_000)


class NoteRead(BaseModel):
    id: int
    book_id: int
    page_number: int
    content: str
    created_at: datetime
    updated_at: datetime


class LibraryVocabularyCreate(BaseModel):
    word: str = Field(min_length=1, max_length=160)
    page_number: int = Field(ge=1)
    source_context: str = Field(default="", max_length=2_000)


class UploadBookMetadata(BaseModel):
    title: str = Field(min_length=1, max_length=240)
    author: str = Field(default="Student upload", max_length=240)
    category: str = Field(default="Personal upload", max_length=80)
    description: str = Field(default="Private student-uploaded PDF.", max_length=2_000)
    rights_confirmed: bool = False


class CollectionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)


class CollectionAddBook(BaseModel):
    book_id: int


class CollectionRead(BaseModel):
    id: int
    name: str
    book_ids: list[int]


LibraryBookDetail.model_rebuild()
