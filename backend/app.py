from flask import Flask, jsonify
from flask_cors import CORS
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from config import Config
from extensions import db, migrate, jwt

from models import (
    User,
    Apartment,
    Unit,
    Resident,
    PreviousPeriodDebt,
    PreviousPeriodDebtPayment,
)

from routes.auth import auth_bp
from routes.apartments import apartments_bp
from routes.units import units_bp
from routes.people import people_bp
from routes.dues import dues_bp
from routes.payments import payments_bp
from routes.previous_period_debts import previous_period_debts_bp
from routes.transactions import transactions_bp
from routes.cash import cash_bp
from routes.decisions import decisions_bp
from routes.meetings import meetings_bp
from routes.year_end import year_end_bp


app = Flask(__name__)

app.config.from_object(Config)


# ---------------------------------------------------------
# CORS
# ---------------------------------------------------------

CORS(
    app,
    resources={
        r"/api/*": {
            "origins": [
                "http://localhost:5173",
                "http://127.0.0.1:5173",
                "https://apartman-yonetim-e3ur.onrender.com",
            ]
        }
    },
    allow_headers=[
        "Content-Type",
        "Authorization"
    ],
    methods=[
        "GET",
        "POST",
        "PUT",
        "DELETE",
        "OPTIONS"
    ]
)


# ---------------------------------------------------------
# DATABASE
# ---------------------------------------------------------

db.init_app(app)
migrate.init_app(app, db)


# ---------------------------------------------------------
# JWT
# ---------------------------------------------------------

jwt.init_app(app)


# ---------------------------------------------------------
# BLUEPRINTS
# ---------------------------------------------------------

app.register_blueprint(auth_bp)
app.register_blueprint(apartments_bp)
app.register_blueprint(units_bp)
app.register_blueprint(people_bp)
app.register_blueprint(dues_bp)
app.register_blueprint(payments_bp)
app.register_blueprint(previous_period_debts_bp)
app.register_blueprint(transactions_bp)
app.register_blueprint(cash_bp)
app.register_blueprint(decisions_bp)
app.register_blueprint(meetings_bp)
app.register_blueprint(year_end_bp)


# ---------------------------------------------------------
# HOME
# ---------------------------------------------------------

@app.route("/")
def home():
    return jsonify({
        "message": "Apartman Yönetim API çalışıyor"
    })


# ---------------------------------------------------------
# HEALTH CHECK
# ---------------------------------------------------------

@app.route("/api/health")
def health():
    try:
        db.session.execute(text("SELECT id FROM year_transfers WHERE 1 = 0"))
    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"status": "unavailable", "database": "not_ready"}), 503
    return jsonify({
        "status": "ok",
        "database": "connected",
        "year_transfer_schema": "ready",
    })


# ---------------------------------------------------------
# LOCAL DEVELOPMENT
# ---------------------------------------------------------

if __name__ == "__main__":
    app.run(
        debug=True,
        port=5000
    )