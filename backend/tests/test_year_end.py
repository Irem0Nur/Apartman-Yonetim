"""Integration tests for manager authorization and exact year-end balances.

Run: python -m unittest discover -s tests -v (from backend/)
"""
import os
from datetime import date, datetime
from decimal import Decimal
import unittest
from unittest.mock import patch

# Never use a configured production database during tests.
os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["JWT_SECRET_KEY"] = "isolated-test-secret-key-1234567890"

from app import app
from extensions import db
from flask_jwt_extended import create_access_token
from models import (
    User, Apartment, Unit, Person, UnitPerson, Due, Payment,
    PreviousPeriodDebt, PreviousPeriodDebtPayment, Transaction, YearTransfer,
)


class YearEndTests(unittest.TestCase):
    def setUp(self):
        self.today = date(2027, 1, 10)
        for target in ("routes.year_end.today", "services.accounts.today", "routes.payments.today"):
            patcher = patch(target, return_value=self.today)
            patcher.start()
            self.addCleanup(patcher.stop)
        self.ctx = app.app_context()
        self.ctx.push()
        self.addCleanup(self.ctx.pop)
        db.create_all()
        self.addCleanup(db.drop_all)
        self.client = app.test_client()

        owner = User(name="Yönetici", email="manager@example.test", password_hash="test")
        outsider = User(name="Diğer", email="other@example.test", password_hash="test")
        db.session.add_all([owner, outsider])
        db.session.flush()
        self.owner = {"Authorization": "Bearer " + create_access_token(identity=str(owner.id))}
        self.outsider = {"Authorization": "Bearer " + create_access_token(identity=str(outsider.id))}
        apt = Apartment(name="Test Sitesi", manager_id=owner.id, opening_cash_balance=Decimal("1000.00"))
        db.session.add(apt)
        db.session.flush()
        self.apt = apt.id
        one = Unit(apartment_id=apt.id, unit_number="1", block_name="A")
        two = Unit(apartment_id=apt.id, unit_number="2", block_name="A")
        db.session.add_all([one, two])
        db.session.flush()
        self.one = one.id
        person = Person(first_name="İrem", last_name="Çelik")
        tenant = Person(first_name="Başka", last_name="Kiracı")
        former = Person(first_name="Eski", last_name="Sakin")
        db.session.add_all([person, tenant, former])
        db.session.flush()
        self.person = person.id
        db.session.add_all([
            UnitPerson(unit_id=one.id, person_id=person.id, relationship_type="owner", is_active=True),
            UnitPerson(unit_id=one.id, person_id=person.id, relationship_type="resident", is_active=True),
            UnitPerson(unit_id=two.id, person_id=person.id, relationship_type="owner", is_active=True),
            UnitPerson(unit_id=one.id, person_id=tenant.id, relationship_type="tenant", is_active=True),
            UnitPerson(unit_id=one.id, person_id=former.id, relationship_type="tenant", is_active=False),
        ])
        dec = Due(unit_id=one.id, year=2026, month=12, amount=Decimal("1000"))
        old = Due(unit_id=one.id, year=2025, month=11, amount=Decimal("200"))
        excess = Due(unit_id=two.id, year=2026, month=1, amount=Decimal("400"))
        new = Due(unit_id=one.id, year=2027, month=1, amount=Decimal("100"))
        db.session.add_all([dec, old, excess, new])
        db.session.flush()
        self.due = dec.id
        db.session.add_all([
            Payment(due_id=dec.id, amount=Decimal("300"), payment_date=date(2026, 12, 15)),
            Payment(due_id=old.id, amount=Decimal("50"), payment_date=date(2026, 2, 10)),
            Payment(due_id=excess.id, amount=Decimal("500"), payment_date=date(2026, 1, 10)),
            Payment(due_id=dec.id, amount=Decimal("250"), payment_date=date(2027, 1, 4)),
        ])
        debt = PreviousPeriodDebt(unit_id=one.id, amount=Decimal("100"), period="Eski borç",
                                  created_at=datetime(2026, 1, 1))
        linked = Transaction(apartment_id=apt.id, transaction_type="income", category="Borç",
                             amount=Decimal("20"), transaction_date=date(2026, 5, 1), source="previous_debt_payment")
        db.session.add_all([
            debt, linked,
            Transaction(apartment_id=apt.id, transaction_type="income", category="Diğer",
                        amount=Decimal("100"), transaction_date=date(2026, 1, 1)),
            Transaction(apartment_id=apt.id, transaction_type="expense", category="Gider",
                        amount=Decimal("200"), transaction_date=date(2026, 6, 1)),
        ])
        db.session.flush()
        self.debt = debt.id
        db.session.add(PreviousPeriodDebtPayment(debt_id=debt.id, amount=Decimal("20"),
                       payment_date=date(2026, 5, 1), transaction_id=linked.id))
        db.session.commit()
        self.base = f"/api/year-end/apartment/{self.apt}"

    def preview(self, year=2026):
        response = self.client.get(f"{self.base}/preview?year={year}", headers=self.owner)
        self.assertEqual(response.status_code, 200, response.json)
        return response.json

    def approve(self, preview, year=2026, headers=None):
        return self.client.post(f"{self.base}/transfer", headers=headers or self.owner,
                                json={"year": year, "fingerprint": preview.get("fingerprint"), "confirmed": True})

    def test_rollover_preserves_original_records_and_actual_cash(self):
        result = self.preview()
        self.assertTrue(result["can_transfer"])
        snap = result["snapshot"]
        self.assertEqual(snap["cash"]["cash_balance"], "1770.00")
        self.assertEqual(snap["totals"]["remaining"], "930.00")
        self.assertEqual(snap["totals"]["excess"], "100.00")
        counts = [model.query.count() for model in (Due, Payment, PreviousPeriodDebt, Transaction, Person)]
        created = self.approve(result)
        self.assertEqual(created.status_code, 201, created.json)
        self.assertEqual([model.query.count() for model in (Due, Payment, PreviousPeriodDebt, Transaction, Person)], counts)
        self.assertEqual(YearTransfer.query.count(), 1)
        self.assertEqual(self.approve(result).status_code, 409)
        approved = self.preview()
        self.assertEqual(approved["snapshot"], snap)
        self.assertEqual(approved["live_units"][0]["remaining"], "680.00")
        cash = self.client.get(f"/api/cash/apartment/{self.apt}?year=2027&month=1", headers=self.owner)
        self.assertEqual(cash.status_code, 200, cash.json)
        self.assertEqual(cash.json["year_opening_balance"], "1770.00")
        self.assertEqual(cash.json["cash_balance"], 2020)
        self.assertEqual(cash.json["period"]["total_income"], 250)
        # Pay the original prior-year due from the new year.
        paid = self.client.post("/api/payments", headers=self.owner,
                                json={"due_id": self.due, "amount": 100, "payment_date": "2027-01-08"})
        self.assertEqual(paid.status_code, 201, paid.json)
        self.assertEqual(self.preview()["snapshot"], snap)
        self.assertEqual(self.preview()["live_units"][0]["remaining"], "580.00")
        cash = self.client.get(f"/api/cash/apartment/{self.apt}?year=2027&month=1", headers=self.owner).json
        self.assertEqual(cash["cash_balance"], 2120)
        self.assertEqual(cash["period"]["total_income"], 350)

    def test_person_accounts_do_not_double_count_unit_relations(self):
        people = self.client.get(f"{self.base}/people?year=2027", headers=self.owner).json["people"]
        person = next(p for p in people if p["id"] == self.person)
        self.assertEqual(len(person["units"]), 2)
        self.assertEqual(person["totals"]["remaining"], "780.00")
        self.assertEqual(person["totals"]["excess"], "100.00")
        self.assertEqual(set(person["units"][0]["roles"]), {"owner", "resident"})
        self.assertNotIn("Eski Sakin", [p["name"] for p in people])
        history = self.client.get(f"{self.base}/people?year=2026", headers=self.owner).json
        self.assertEqual(next(p for p in history["people"] if p["id"] == self.person)["totals"]["remaining"], "930.00")

    def test_actual_payment_date_and_annual_totals(self):
        report = self.client.get(f"/api/payments/yearly-report/{self.apt}?year=2027", headers=self.owner).json
        self.assertEqual(report["totals"]["paid"], 250)
        self.assertEqual(report["totals"]["carried_remaining"], 680)
        self.assertEqual(report["totals"]["overall_remaining"], 780)
        self.assertEqual(report["rows"][0]["monthly_payments"]["1"], 250)
        listing = self.client.get(f"/api/payments/apartment/{self.apt}?year=2027&month=1", headers=self.owner).json
        self.assertEqual(len(listing), 1)
        self.assertEqual(listing[0]["year"], 2026)

    def test_permissions_and_invalid_or_stale_approval(self):
        for path in ("preview?year=2026", "people?year=2026"):
            self.assertIn(self.client.get(f"{self.base}/{path}").status_code, (401, 422))
            self.assertEqual(self.client.get(f"{self.base}/{path}", headers=self.outsider).status_code, 404)
        preview = self.preview()
        self.assertEqual(self.approve(preview, headers=self.outsider).status_code, 404)
        self.assertFalse(self.preview(2027)["can_transfer"])
        self.assertEqual(self.approve(self.preview(2027), 2027).status_code, 409)
        self.assertEqual(self.client.get(f"{self.base}/preview?year=garbage", headers=self.owner).status_code, 400)
        due = db.session.get(Due, self.due)
        due.amount += Decimal("10")
        db.session.commit()
        self.assertEqual(self.approve(preview).status_code, 409)
        self.assertEqual(YearTransfer.query.count(), 0)

    def test_missing_legacy_receipt_blocks_approval(self):
        db.session.add(PreviousPeriodDebtPayment(debt_id=self.debt, amount=Decimal("5"),
                       payment_date=date(2026, 8, 1)))
        db.session.commit()
        preview = self.preview()
        self.assertFalse(preview["can_transfer"])
        self.assertEqual(preview["snapshot"]["unlinked_payments"], 1)
        self.assertEqual(self.approve(preview).status_code, 409)


if __name__ == "__main__":
    unittest.main()
