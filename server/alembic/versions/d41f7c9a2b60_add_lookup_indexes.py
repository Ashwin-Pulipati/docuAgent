"""add_lookup_indexes

Revision ID: d41f7c9a2b60
Revises: b05bfd4de95e
Create Date: 2026-12-27 15:30:00.000000

"""

from alembic import op

revision = "d41f7c9a2b60"
down_revision = "b05bfd4de95e"
branch_labels = None
depends_on = None

INDEXED_COLUMNS = (
    ("documents", "folder_id"),
    ("chat_threads", "folder_id"),
    ("chat_threads", "document_id"),
    ("chat_threads", "parent_id"),
    ("chat_messages", "thread_id"),
)


def upgrade() -> None:
    for table, column in INDEXED_COLUMNS:
        op.create_index(op.f(f"ix_{table}_{column}"), table, [column])


def downgrade() -> None:
    for table, column in reversed(INDEXED_COLUMNS):
        op.drop_index(op.f(f"ix_{table}_{column}"), table_name=table)
