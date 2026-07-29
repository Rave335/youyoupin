"""add user avatar

Revision ID: e281c9f4a8d2
Revises: 5e8802c1d6f7
Create Date: 2026-07-22 00:00:00.000000
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "e281c9f4a8d2"
down_revision: Union[str, None] = "5e8802c1d6f7"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("user", sa.Column("avatar_url", sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column("user", "avatar_url")
