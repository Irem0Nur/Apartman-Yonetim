"""Render starts the backend with gunicorn app:app.

Create only the new additive table before serving traffic, even if the
Render build command doesn't run Alembic. Never modify or migrate existing
financial tables implicitly. The Alembic revision remains safe to apply.
"""
from sqlalchemy import text


def on_starting(server):
    from app import app
    from extensions import db
    from models import YearTransfer

    with app.app_context():
        try:
            with db.engine.begin() as connection:
                if connection.dialect.name == "postgresql":
                    # Serialize concurrent attempts (including the migration).
                    connection.execute(text("SELECT pg_advisory_xact_lock(2026121901)"))
                YearTransfer.__table__.create(bind=connection, checkfirst=True)
            server.log.info("Year-end transfer schema ready")
        finally:
            # Do not share opened database connections with forked workers.
            db.engine.dispose()
