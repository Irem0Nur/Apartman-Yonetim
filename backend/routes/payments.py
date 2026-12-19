from datetime import date, datetime
from decimal import Decimal

from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity

from extensions import db
from services.accounts import today, unit_account, units_with_accounts, money, ZERO
from models import (
    Payment,
    Due,
    Unit,
    Apartment,
    PreviousPeriodDebt,
    PreviousPeriodDebtPayment,
)


payments_bp = Blueprint(
    "payments",
    __name__,
    url_prefix="/api/payments"
)


def get_owned_due(due_id, user_id):
    return (
        Due.query
        .join(Unit, Due.unit_id == Unit.id)
        .join(Apartment, Unit.apartment_id == Apartment.id)
        .filter(
            Due.id == due_id,
            Apartment.manager_id == user_id
        )
        .first()
    )


def get_owners(unit):
    owners = []

    for relation in unit.person_relations:
        if (
            relation.is_active
            and relation.relationship_type == "owner"
            and relation.person
        ):
            owners.append(relation.person.full_name)

    return owners


def payment_to_dict(payment):
    due = payment.due
    unit = due.unit

    return {
        "id": payment.id,
        "due_id": payment.due_id,
        "amount": float(payment.amount),
        "payment_date": payment.payment_date.isoformat(),
        "payment_method": payment.payment_method,
        "description": payment.description,
        "created_at": (
            payment.created_at.isoformat()
            if payment.created_at
            else None
        ),

        "year": due.year,
        "month": due.month,

        "unit_id": unit.id,
        "unit_number": unit.unit_number,
        "block_name": unit.block_name,

        "owners": get_owners(unit),
    }


@payments_bp.route("/apartment/<int:apartment_id>", methods=["GET"])
@jwt_required()
def get_apartment_payments(apartment_id):
    user_id = int(get_jwt_identity())

    apartment = Apartment.query.filter_by(
        id=apartment_id,
        manager_id=user_id
    ).first()

    if not apartment:
        return jsonify({
            "message": "Apartman bulunamadı veya yetkiniz yok."
        }), 404

    query = (
        Payment.query
        .join(Due, Payment.due_id == Due.id)
        .join(Unit, Due.unit_id == Unit.id)
        .filter(Unit.apartment_id == apartment_id)
    )

    year = request.args.get("year", type=int)
    month = request.args.get("month", type=int)

    if year:
        query = query.filter(db.extract('year', Payment.payment_date) == year)

    if month:
        query = query.filter(db.extract('month', Payment.payment_date) == month)

    payments = (
        query
        .order_by(
            Payment.payment_date.desc(),
            Payment.id.desc()
        )
        .all()
    )

    return jsonify([
        payment_to_dict(payment)
        for payment in payments
    ]), 200


@payments_bp.route("/yearly-report/<int:apartment_id>", methods=["GET"])
@jwt_required()
def yearly_payment_report(apartment_id):
    user_id = int(get_jwt_identity())

    apartment = Apartment.query.filter_by(
        id=apartment_id,
        manager_id=user_id
    ).first()

    if not apartment:
        return jsonify({
            "message": "Apartman bulunamadı veya yetkiniz yok."
        }), 404

    year = request.args.get("year", type=int)

    if not year or not 1900 <= year <= 9999:
        return jsonify({"message": "Geçerli bir yıl bilgisi zorunludur."}), 400

    # Tahakkuk bakiyesi tahakkuk dönemine, tahsilat ise gerçek ödeme
    # tarihine göre hesaplanır. Bir ödeme hangi yıla ait olursa olsun,
    # sadece yapıldığı yıl/ayda bir kez tahsilat olarak gösterilir.
    cutoff = min(today(), date(year, 12, 31))
    report = []
    totals = {key: ZERO for key in ("required", "paid", "remaining", "carried_remaining",
                                    "overall_remaining", "debt_paid")}
    for unit in units_with_accounts(apartment_id):
        account = unit_account(unit, year, cutoff)
        monthly_required = {str(month): ZERO for month in range(1, 13)}
        monthly_payments = {str(month): ZERO for month in range(1, 13)}
        required = ZERO
        current_paid = ZERO
        for due in unit.dues:
            if due.year == year and (due.year, due.month) <= (cutoff.year, cutoff.month):
                required += money(due.amount)
                monthly_required[str(due.month)] += money(due.amount)
                current_paid += sum((money(p.amount) for p in due.payments if p.payment_date <= cutoff), ZERO)
            for payment in due.payments:
                if payment.payment_date.year == year and payment.payment_date <= cutoff:
                    monthly_payments[str(payment.payment_date.month)] += money(payment.amount)
        previous_debt_paid = ZERO
        for debt in unit.previous_period_debts:
            for payment in debt.payments:
                if payment.payment_date.year == year and payment.payment_date <= cutoff:
                    previous_debt_paid += money(payment.amount)
                    monthly_payments[str(payment.payment_date.month)] += money(payment.amount)
        collected = sum(monthly_payments.values(), ZERO)
        current_remaining = money(account["current_due_remaining"])
        carried = money(account["old_due_remaining"]) + money(account["previous_debt_remaining"])
        values = {
            "required": required, "paid": collected, "remaining": current_remaining,
            "carried_remaining": carried, "overall_remaining": current_remaining + carried,
            "debt_paid": previous_debt_paid,
        }
        for key, value in values.items():
            totals[key] += value
        report.append({
            "unit_id": unit.id, "unit_number": unit.unit_number, "block_name": unit.block_name,
            "owners": get_owners(unit),
            "monthly_payments": {key: float(value) for key, value in monthly_payments.items()},
            "monthly_required": {key: float(value) for key, value in monthly_required.items()},
            "total_required": float(required), "total_paid": float(current_paid),
            "debt_paid_in_period": float(previous_debt_paid), "collected_in_year": float(collected),
            "remaining": float(current_remaining), "carried_remaining": float(carried),
            "overall_remaining": float(current_remaining + carried),
        })

    return jsonify({
        "apartment": {"id": apartment.id, "name": apartment.name},
        "year": year, "cutoff": cutoff.isoformat(), "rows": report,
        "totals": {key: float(value) for key, value in totals.items()},
    }), 200


@payments_bp.route("/due/<int:due_id>", methods=["GET"])
@jwt_required()
def get_due_payments(due_id):
    user_id = int(get_jwt_identity())

    due = get_owned_due(due_id, user_id)

    if not due:
        return jsonify({
            "message": "Aidat kaydı bulunamadı veya yetkiniz yok."
        }), 404

    payments = (
        Payment.query
        .filter_by(due_id=due.id)
        .order_by(
            Payment.payment_date.desc(),
            Payment.id.desc()
        )
        .all()
    )

    return jsonify([
        payment_to_dict(payment)
        for payment in payments
    ]), 200


@payments_bp.route("", methods=["POST"])
@jwt_required()
def create_payment():
    user_id = int(get_jwt_identity())
    data = request.get_json() or {}

    due_id = data.get("due_id")
    amount = data.get("amount")

    if not due_id:
        return jsonify({
            "message": "Aidat kaydı seçilmelidir."
        }), 400

    if amount is None:
        return jsonify({
            "message": "Ödeme tutarı zorunludur."
        }), 400

    due = get_owned_due(due_id, user_id)

    if not due:
        return jsonify({
            "message": "Aidat kaydı bulunamadı veya yetkiniz yok."
        }), 404

    try:
        payment_amount = Decimal(str(amount))
    except Exception:
        return jsonify({
            "message": "Geçerli bir ödeme tutarı giriniz."
        }), 400

    if payment_amount <= 0:
        return jsonify({
            "message": "Ödeme tutarı sıfırdan büyük olmalıdır."
        }), 400

    # Girilen tutarın tamamı her zaman seçilen aya (due) işlenir.
    # Önceden, bu ayın kendi bakiyesini aşan fazlalık otomatik
    # olarak aynı yıl içindeki önceki ödenmemiş aylara mahsup
    # ediliyordu; bu, yöneticinin belirli bir aya girdiği tutarın
    # beklenmedik şekilde başka bir aya yazılmasına yol açtığı için
    # kaldırıldı. Aidat tutarından fazla ödeme yapılabilir (örn.
    # Ocak ayı aidatı 700 TL iken 2100 TL girilebilir) ama fazlası
    # da doğrudan seçilen aya işlenir. Önceki dönemden kalan ayrı
    # bir borç varsa, bu "Önceki Dönem Borçları" bölümünden ayrıca
    # kaydedilmelidir.
    payment_date_text = data.get("payment_date")

    if payment_date_text:
        try:
            payment_date = datetime.strptime(
                payment_date_text,
                "%Y-%m-%d"
            ).date()
        except ValueError:
            return jsonify({
                "message": "Ödeme tarihi YYYY-MM-DD formatında olmalıdır."
            }), 400
    else:
        payment_date = datetime.today().date()

    payment_method = data.get("payment_method")
    description = data.get("description")

    payment = Payment(
        due_id=due.id,
        amount=payment_amount,
        payment_date=payment_date,
        payment_method=payment_method,
        description=description,
    )

    db.session.add(payment)
    db.session.commit()

    created_payments = [payment]

    allocations = [{
        "due_id": due.id,
        "year": due.year,
        "month": due.month,
        "amount": float(payment_amount),
    }]

    message = "Ödeme başarıyla kaydedildi."

    return jsonify({
        "message": message,
        "payment": payment_to_dict(created_payments[-1]),
        "payments": [
            payment_to_dict(p) for p in created_payments
        ],
        "allocations": allocations,
    }), 201


@payments_bp.route("/<int:payment_id>", methods=["DELETE"])
@jwt_required()
def delete_payment(payment_id):
    user_id = int(get_jwt_identity())

    payment = (
        Payment.query
        .join(Due, Payment.due_id == Due.id)
        .join(Unit, Due.unit_id == Unit.id)
        .join(Apartment, Unit.apartment_id == Apartment.id)
        .filter(
            Payment.id == payment_id,
            Apartment.manager_id == user_id
        )
        .first()
    )

    if not payment:
        return jsonify({
            "message": "Ödeme bulunamadı veya yetkiniz yok."
        }), 404

    db.session.delete(payment)
    db.session.commit()

    return jsonify({
        "message": "Ödeme başarıyla silindi."
    }), 200