from datetime import date, timezone
import hashlib
import json

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from sqlalchemy.exc import IntegrityError

from extensions import db
from models import Apartment, YearTransfer
from services.accounts import (
    today, rollover_snapshot, units_with_accounts, unit_account,
    amount, total, live_carried_accounts,
)

year_end_bp = Blueprint("year_end", __name__, url_prefix="/api/year-end")


def owned_apartment(apartment_id, lock=False):
    query = Apartment.query.filter_by(id=apartment_id, manager_id=int(get_jwt_identity()))
    if lock:
        query = query.with_for_update()
    return query.first()


def valid_year(value):
    try:
        year = int(value)
        if isinstance(value, bool) or str(value) != str(year):
            return None
        return year if 1900 <= year <= today().year else None
    except (ValueError, TypeError):
        return None


def fingerprint(snapshot):
    return hashlib.sha256(
        json.dumps(snapshot, sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
    ).hexdigest()


def transfer_payload(transfer):
    return {
        "id": transfer.id,
        "approved_at": transfer.created_at.replace(tzinfo=timezone.utc).isoformat(),
        "snapshot": transfer.snapshot,
    }


def blocking_reason(apartment_id, year, snapshot):
    if year >= today().year:
        return "Yıl tamamlanmadan devir onaylanamaz. Önizleme yapabilirsiniz."
    previous = YearTransfer.query.filter_by(apartment_id=apartment_id).order_by(YearTransfer.source_year.desc()).first()
    if previous and year != previous.source_year + 1:
        return f"Son devir {previous.source_year} yılına ait. Sıradaki yıl {previous.source_year + 1} olmalıdır."
    if snapshot["unlinked_payments"]:
        return "Kasa kaydı eksik olan önceki dönem tahsilatları var. Önce bunları işletme defteriyle eşleştirin."
    return None


@year_end_bp.get("/apartment/<int:apartment_id>/preview")
@jwt_required()
def preview(apartment_id):
    apartment = owned_apartment(apartment_id)
    if not apartment:
        return jsonify(message="Apartman bulunamadı veya yetkiniz yok."), 404
    year = valid_year(request.args.get("year"))
    if not year:
        return jsonify(message="Geçerli bir yıl seçiniz."), 400
    transfer = YearTransfer.query.filter_by(apartment_id=apartment.id, source_year=year).first()
    if transfer:
        live = live_carried_accounts(apartment.id, year + 1)
        return jsonify(transfer=transfer_payload(transfer), snapshot=transfer.snapshot,
                       live_units=live, can_transfer=False, reason="Bu yıl zaten devredildi.")
    snapshot = rollover_snapshot(apartment, year, min(today(), date(year, 12, 31)))
    reason = blocking_reason(apartment.id, year, snapshot)
    return jsonify(snapshot=snapshot, fingerprint=fingerprint(snapshot),
                   can_transfer=reason is None, reason=reason, transfer=None)


@year_end_bp.post("/apartment/<int:apartment_id>/transfer")
@jwt_required()
def approve(apartment_id):
    apartment = owned_apartment(apartment_id, lock=True)
    if not apartment:
        return jsonify(message="Apartman bulunamadı veya yetkiniz yok."), 404
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify(message="Geçerli bir onay gönderiniz."), 400
    year = valid_year(data.get("year"))
    if not year or data.get("confirmed") is not True:
        return jsonify(message="Yıl ve yönetici onayı zorunludur."), 400
    if YearTransfer.query.filter_by(apartment_id=apartment.id, source_year=year).first():
        return jsonify(message="Bu yıl daha önce devredildi."), 409
    snapshot = rollover_snapshot(apartment, year, min(today(), date(year, 12, 31)))
    reason = blocking_reason(apartment.id, year, snapshot)
    if reason:
        return jsonify(message=reason), 409
    if data.get("fingerprint") != fingerprint(snapshot):
        return jsonify(message="Hesaplar değişti. Önizlemeyi yenileyip tekrar onaylayınız."), 409
    transfer = YearTransfer(apartment_id=apartment.id, source_year=year,
                            approved_by=int(get_jwt_identity()), snapshot=snapshot)
    db.session.add(transfer)
    try:
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify(message="Bu yıl daha önce devredildi."), 409
    return jsonify(message=f"{year + 1} yılı açılış hesapları kaydedildi.",
                   transfer=transfer_payload(transfer)), 201


@year_end_bp.get("/apartment/<int:apartment_id>/people")
@jwt_required()
def people_accounts(apartment_id):
    apartment = owned_apartment(apartment_id)
    if not apartment:
        return jsonify(message="Apartman bulunamadı veya yetkiniz yok."), 404
    year = valid_year(request.args.get("year"))
    if not year:
        return jsonify(message="Geçerli bir yıl seçiniz."), 400
    cutoff = min(today(), date(year, 12, 31))
    people = {}
    units = units_with_accounts(apartment.id)
    for unit in units:
        account = unit_account(unit, year, cutoff)
        for relation in unit.person_relations:
            # Records are unit-based, not personal liability assignments.
            # Only current active links are used; no debts attributed to former occupants.
            if not relation.is_active or not relation.person:
                continue
            person = people.setdefault(relation.person_id, {
                "id": relation.person_id, "name": relation.person.full_name, "units": {},
            })
            entry = person["units"].setdefault(unit.id, {**account, "roles": []})
            if relation.relationship_type not in entry["roles"]:
                entry["roles"].append(relation.relationship_type)
    result = []
    for person in people.values():
        person["units"] = list(person["units"].values())
        person["totals"] = {
            key: amount(total(person["units"], key))
            for key in ("charged", "paid", "remaining", "excess", "current_due_remaining",
                        "old_due_remaining", "previous_debt_remaining")
        }
        result.append(person)
    return jsonify(year=year, cutoff=cutoff.isoformat(),
                   people=sorted(result, key=lambda p: (p["name"].casefold(), p["id"])))
