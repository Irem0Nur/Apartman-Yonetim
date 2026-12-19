from datetime import datetime

from extensions import db


class YearTransfer(db.Model):
    """Immutable approval snapshot, not a second debt or cash transaction."""

    __tablename__ = "year_transfers"
    __table_args__ = (
        db.UniqueConstraint("apartment_id", "source_year", name="uq_transfer_apartment_year"),
    )

    id = db.Column(db.Integer, primary_key=True)
    apartment_id = db.Column(db.Integer, db.ForeignKey("apartments.id", ondelete="CASCADE"), nullable=False)
    source_year = db.Column(db.Integer, nullable=False)
    approved_by = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    snapshot = db.Column(db.JSON, nullable=False)
