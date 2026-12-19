"""Single-source account calculations. One balance per original debt."""
from datetime import date, datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

from sqlalchemy.orm import selectinload

from models import Unit, UnitPerson, Due, PreviousPeriodDebt, Transaction, Payment

ZERO = Decimal("0.00")
CENT = Decimal("0.01")


def today():
    return datetime.now(ZoneInfo("Europe/Istanbul")).date()


def money(value):
    return Decimal(str(value or 0)).quantize(CENT)


def amount(value):
    # Exact fixed-point representation for snapshots and JSON.
    return str(money(value))


def total(rows, key):
    return sum((money(row[key]) for row in rows), ZERO)


def units_with_accounts(apartment_id):
    return (
        Unit.query.filter_by(apartment_id=apartment_id)
        .options(
            selectinload(Unit.dues).selectinload(Due.payments),
            selectinload(Unit.previous_period_debts).selectinload(PreviousPeriodDebt.payments),
            selectinload(Unit.person_relations).selectinload(UnitPerson.person),
        )
        .order_by(Unit.block_name, Unit.unit_number, Unit.id)
        .all()
    )


def debt_line(kind, record, period, cutoff):
    payments = sorted(
        (p for p in record.payments if p.payment_date <= cutoff),
        key=lambda p: (p.payment_date, p.id),
    )
    charged = money(record.amount)
    paid = sum((money(p.amount) for p in payments), ZERO)
    return {
        "kind": kind,
        "id": record.id,
        "period": period,
        "description": getattr(record, "description", None),
        "charged": amount(charged),
        "paid": amount(paid),
        "remaining": amount(max(charged - paid, ZERO)),
        # A voluntary payment to an exempt unit is not a credit.
        "excess": amount(max(paid - charged, ZERO) if charged > ZERO else ZERO),
        "payments": [
            {"id": p.id, "date": p.payment_date.isoformat(), "amount": amount(p.amount)}
            for p in payments
        ],
    }


def unit_account(unit, year, cutoff, *, prior_only=False):
    lines = [
        debt_line("due", due, f"{due.month:02d}/{due.year}", cutoff)
        for due in sorted(unit.dues, key=lambda d: (d.year, d.month, d.id))
        if (due.year, due.month) <= (year, 12)
        and (due.year, due.month) <= (cutoff.year, cutoff.month)
        and (not prior_only or due.year < year)
    ]
    # The manual debt model has no effective date; recorded date is the
    # only defensible historical cutoff. Its free-text period is not parsed.
    debt_cutoff = min(cutoff, date(year - 1, 12, 31)) if prior_only else cutoff
    lines.extend(
        debt_line("previous_debt", debt, debt.period or "Önceki dönem", cutoff)
        for debt in sorted(unit.previous_period_debts, key=lambda d: d.id)
        if debt.created_at and debt.created_at.date() <= debt_cutoff
    )
    active_people = sorted(
        {rel.person.full_name for rel in unit.person_relations if rel.is_active and rel.person}
    )
    current_prefix = f"/{year}"
    current = [r for r in lines if r["kind"] == "due" and r["period"].endswith(current_prefix)]
    old = [r for r in lines if r["kind"] == "due" and not r["period"].endswith(current_prefix)]
    past = [r for r in lines if r["kind"] == "previous_debt"]
    return {
        "unit_id": unit.id,
        "unit_number": unit.unit_number,
        "block_name": unit.block_name,
        "people": active_people,
        "current_due_remaining": amount(total(current, "remaining")),
        "old_due_remaining": amount(total(old, "remaining")),
        "previous_debt_remaining": amount(total(past, "remaining")),
        "remaining": amount(total(lines, "remaining")),
        "excess": amount(total(lines, "excess")),
        "charged": amount(total(lines, "charged")),
        "paid": amount(total(lines, "paid")),
        "lines": lines,
    }


def cash_summary(apartment, cutoff):
    """Compute cash using real payment dates; no opening transaction."""
    payments = (
        Payment.query.join(Due).join(Unit)
        .filter(Unit.apartment_id == apartment.id, Payment.payment_date <= cutoff)
        .all()
    )
    transactions = Transaction.query.filter(
        Transaction.apartment_id == apartment.id,
        Transaction.transaction_date <= cutoff,
    ).all()
    dues_income = sum((money(p.amount) for p in payments), ZERO)
    other_income = sum((money(t.amount) for t in transactions if t.transaction_type == "income"), ZERO)
    expense = sum((money(t.amount) for t in transactions if t.transaction_type == "expense"), ZERO)
    return {
        "initial_cash": amount(apartment.opening_cash_balance),
        "dues_income": amount(dues_income),
        "other_income": amount(other_income),
        "expenses": amount(expense),
        "cash_balance": amount(money(apartment.opening_cash_balance) + dues_income + other_income - expense),
    }


def rollover_snapshot(apartment, year, cutoff):
    units = units_with_accounts(apartment.id)
    accounts = [unit_account(unit, year, cutoff) for unit in units]
    # Match the existing cash ledger, and flag unlinked legacy debt receipts
    # so they can be reconciled before an opening balance is approved.
    unlinked = sum(
        1 for unit in units for debt in unit.previous_period_debts for p in debt.payments
        if p.payment_date <= cutoff and not p.transaction_id
    )
    keys = ("current_due_remaining", "old_due_remaining", "previous_debt_remaining", "remaining", "excess")
    return {
        "source_year": year,
        "target_year": year + 1,
        "cutoff": cutoff.isoformat(),
        "cash": cash_summary(apartment, cutoff),
        "totals": {key: amount(total(accounts, key)) for key in keys},
        "units": accounts,
        "unlinked_payments": unlinked,
    }


def live_carried_accounts(apartment_id, target_year):
    return [
        unit_account(unit, target_year, today(), prior_only=True)
        for unit in units_with_accounts(apartment_id)
    ]
