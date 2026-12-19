"""Record year-end opening balances without duplicating debts or cash."""

from alembic import op
import sqlalchemy as sa

revision = "d5e6f7a8b9c0"
down_revision = "c4d5e6f7a8b9"
branch_labels = None
depends_on = None


def upgrade():
    if not op.get_context().as_sql:
        bind = op.get_bind()
        if bind.dialect.name == "postgresql":
            bind.execute(sa.text("SELECT pg_advisory_xact_lock(2026121901)"))
        # A GitHub-triggered Render deploy may have created this table
        # during Gunicorn startup. In that case only advance the revision.
        if sa.inspect(bind).has_table("year_transfers"):
            expected = {"id", "apartment_id", "source_year", "approved_by", "created_at", "snapshot"}
            actual = {column["name"] for column in sa.inspect(bind).get_columns("year_transfers")}
            if actual != expected:
                raise RuntimeError("Existing year_transfers table has an unexpected schema")
            return
    op.create_table(
        "year_transfers",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("apartment_id", sa.Integer(), sa.ForeignKey("apartments.id", ondelete="CASCADE"), nullable=False),
        sa.Column("source_year", sa.Integer(), nullable=False),
        sa.Column("approved_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("snapshot", sa.JSON(), nullable=False),
        sa.UniqueConstraint("apartment_id", "source_year", name="uq_transfer_apartment_year"),
    )


def downgrade():
    op.drop_table("year_transfers")
