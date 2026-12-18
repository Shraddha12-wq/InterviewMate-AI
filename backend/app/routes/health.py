from flask import Blueprint, jsonify
from sqlalchemy import text
from app.extensions import db
from app.services.gemini_service import is_gemini_configured

health_bp = Blueprint("health", __name__, url_prefix="/api/health")


@health_bp.get("")
def health_check():
    db_ok = False
    db_error = None
    try:
        db.session.execute(text("SELECT 1"))
        db_ok = True
    except Exception as exc:
        db_error = str(exc)

    return jsonify(
        {
            "status": "ok" if db_ok else "degraded",
            "database_connected": db_ok,
            "database_error": db_error,
            "gemini_configured": is_gemini_configured(),
        }
    ), (200 if db_ok else 503)
