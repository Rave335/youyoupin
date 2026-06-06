"""支付模块 - 乐观锁+唯一索引

Revision ID: b7701c3d4e5f
Revises: a5510c3bcbc3
Create Date: 2026-06-01
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'b7701c3d4e5f'
down_revision: Union[str, None] = 'a5510c3bcbc3'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # order 表: 乐观锁 version 字段
    op.add_column('order', sa.Column('version', sa.Integer(), nullable=False, server_default='0'))

    # payment 表: 唯一索引 + 新字段
    op.create_unique_constraint('uq_payment_order_id', 'payment', ['order_id'])
    op.add_column('payment', sa.Column('out_trade_no', sa.String(64), nullable=True))
    op.add_column('payment', sa.Column('notify_data', sa.JSON(), nullable=True))
    op.add_column('payment', sa.Column('expires_at', sa.DateTime(), nullable=True))


def downgrade() -> None:
    op.drop_column('payment', 'expires_at')
    op.drop_column('payment', 'notify_data')
    op.drop_column('payment', 'out_trade_no')
    op.drop_constraint('uq_payment_order_id', 'payment', type_='unique')
    op.drop_column('order', 'version')
