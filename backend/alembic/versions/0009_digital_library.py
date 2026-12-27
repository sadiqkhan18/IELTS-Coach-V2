"""Add the authenticated Digital Library and reader annotations."""

from alembic import op
import sqlalchemy as sa


revision = "0009_digital_library"
down_revision = "0008_vocabulary_builder"
branch_labels = None
depends_on = None


def _index(name: str, table: str, column: str) -> None:
    op.create_index(name, table, [column])


def upgrade() -> None:
    op.create_table(
        "library_books",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("owner_user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=True),
        sa.Column("slug", sa.String(length=180), nullable=False),
        sa.Column("title", sa.String(length=240), nullable=False),
        sa.Column("author", sa.String(length=240), nullable=False, server_default="IELTS-Coach editorial team"),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("category", sa.String(length=80), nullable=False),
        sa.Column("language", sa.String(length=40), nullable=False, server_default="English"),
        sa.Column("difficulty", sa.String(length=40), nullable=True),
        sa.Column("edition", sa.String(length=160), nullable=True),
        sa.Column("source_url", sa.String(length=500), nullable=True),
        sa.Column("license", sa.String(length=240), nullable=False),
        sa.Column("attribution", sa.Text(), nullable=True),
        sa.Column("page_count", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("file_size_bytes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("storage_key", sa.String(length=500), nullable=False),
        sa.Column("is_shared", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("slug", name="uq_library_books_slug"),
    )
    for name, column in (("ix_library_books_owner_user_id", "owner_user_id"), ("ix_library_books_slug", "slug"), ("ix_library_books_category", "category"), ("ix_library_books_is_shared", "is_shared"), ("ix_library_books_created_at", "created_at")):
        _index(name, "library_books", column)

    op.create_table(
        "library_reading_progress",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("book_id", sa.Integer(), sa.ForeignKey("library_books.id", ondelete="CASCADE"), nullable=False),
        sa.Column("last_page", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("zoom_percent", sa.Integer(), nullable=False, server_default="100"),
        sa.Column("reading_status", sa.String(length=24), nullable=False, server_default="not_started"),
        sa.Column("pages_visited", sa.JSON(), nullable=True),
        sa.Column("last_position", sa.JSON(), nullable=True),
        sa.Column("client_sequence", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("last_opened_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "book_id", name="uq_library_progress_user_book"),
    )
    _index("ix_library_reading_progress_user_id", "library_reading_progress", "user_id")
    _index("ix_library_reading_progress_book_id", "library_reading_progress", "book_id")
    _index("ix_library_reading_progress_reading_status", "library_reading_progress", "reading_status")
    _index("ix_library_reading_progress_last_opened_at", "library_reading_progress", "last_opened_at")

    for table, text_column in (("library_bookmarks", "name"), ("library_highlights", "selected_text"), ("library_notes", "content")):
        if table == "library_bookmarks":
            columns = [sa.Column("id", sa.Integer(), primary_key=True), sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("book_id", sa.Integer(), sa.ForeignKey("library_books.id", ondelete="CASCADE"), nullable=False), sa.Column("page_number", sa.Integer(), nullable=False), sa.Column("name", sa.String(length=160), nullable=False, server_default="Bookmark"), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False)]
        elif table == "library_highlights":
            columns = [sa.Column("id", sa.Integer(), primary_key=True), sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("book_id", sa.Integer(), sa.ForeignKey("library_books.id", ondelete="CASCADE"), nullable=False), sa.Column("page_number", sa.Integer(), nullable=False), sa.Column("selected_text", sa.Text(), nullable=False), sa.Column("text_start", sa.Integer(), nullable=True), sa.Column("text_end", sa.Integer(), nullable=True), sa.Column("coordinates", sa.JSON(), nullable=True), sa.Column("color", sa.String(length=20), nullable=False, server_default="amber"), sa.Column("note", sa.Text(), nullable=True), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False)]
        else:
            columns = [sa.Column("id", sa.Integer(), primary_key=True), sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False), sa.Column("book_id", sa.Integer(), sa.ForeignKey("library_books.id", ondelete="CASCADE"), nullable=False), sa.Column("page_number", sa.Integer(), nullable=False), sa.Column("content", sa.Text(), nullable=False), sa.Column("created_at", sa.DateTime(timezone=True), nullable=False), sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False)]
        op.create_table(table, *columns)
        _index(f"ix_{table}_user_id", table, "user_id")
        _index(f"ix_{table}_book_id", table, "book_id")

    op.create_table(
        "library_collections",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "name", name="uq_library_collection_user_name"),
    )
    _index("ix_library_collections_user_id", "library_collections", "user_id")
    op.create_table(
        "library_collection_items",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("collection_id", sa.Integer(), sa.ForeignKey("library_collections.id", ondelete="CASCADE"), nullable=False),
        sa.Column("book_id", sa.Integer(), sa.ForeignKey("library_books.id", ondelete="CASCADE"), nullable=False),
        sa.UniqueConstraint("collection_id", "book_id", name="uq_library_collection_item"),
    )
    _index("ix_library_collection_items_collection_id", "library_collection_items", "collection_id")
    _index("ix_library_collection_items_book_id", "library_collection_items", "book_id")


def downgrade() -> None:
    op.drop_table("library_collection_items")
    op.drop_index("ix_library_collections_user_id", table_name="library_collections")
    op.drop_table("library_collections")
    for table in ("library_notes", "library_highlights", "library_bookmarks"):
        op.drop_index(f"ix_{table}_book_id", table_name=table)
        op.drop_index(f"ix_{table}_user_id", table_name=table)
        op.drop_table(table)
    for name in ("ix_library_reading_progress_last_opened_at", "ix_library_reading_progress_reading_status", "ix_library_reading_progress_book_id", "ix_library_reading_progress_user_id"):
        op.drop_index(name, table_name="library_reading_progress")
    op.drop_table("library_reading_progress")
    for name in ("ix_library_books_created_at", "ix_library_books_is_shared", "ix_library_books_category", "ix_library_books_slug", "ix_library_books_owner_user_id"):
        op.drop_index(name, table_name="library_books")
    op.drop_table("library_books")
