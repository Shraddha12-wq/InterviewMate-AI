from flask import Blueprint, jsonify, request
from flask_jwt_extended import create_access_token
from app.extensions import db
from app.models.user import User
from app.utils.decorators import active_user_required, get_current_user
from app.utils.validators import (
    ALLOWED_EXPERIENCE_LEVELS,
    validate_email,
    validate_password,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    target_role = (data.get("target_role") or "Full-Stack Developer").strip()
    experience_level = (data.get("experience_level") or "Junior").strip()

    if len(full_name) < 2 or len(full_name) > 120:
        return jsonify({"error": "Full name must be between 2 and 120 characters."}), 400
    if not validate_email(email):
        return jsonify({"error": "Please enter a valid email address."}), 400
    ok_pw, pw_msg = validate_password(password)
    if not ok_pw:
        return jsonify({"error": pw_msg}), 400
    if experience_level not in ALLOWED_EXPERIENCE_LEVELS:
        return jsonify({"error": "Invalid experience level."}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    user = User(
        full_name=full_name,
        email=email,
        role="student",
        target_role=target_role[:120] or "Full-Stack Developer",
        experience_level=experience_level,
        is_active=True,
    )
    user.set_password(password)
    db.session.add(user)
    db.session.commit()

    token = create_access_token(identity=str(user.id))
    return jsonify({"access_token": token, "user": user.to_dict()}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid email or password."}), 401
    if not user.is_active:
        return jsonify({"error": "Your account has been suspended. Please contact support."}), 403

    token = create_access_token(identity=str(user.id))
    return jsonify({"access_token": token, "user": user.to_dict()}), 200


@auth_bp.get("/me")
@active_user_required
def me():
    user = get_current_user()
    return jsonify({"user": user.to_dict()}), 200


@auth_bp.put("/profile")
@active_user_required
def update_profile():
    user = get_current_user()
    data = request.get_json(silent=True) or {}

    full_name = (data.get("full_name") or user.full_name).strip()
    target_role = (data.get("target_role") or user.target_role).strip()
    experience_level = (data.get("experience_level") or user.experience_level).strip()
    bio = (data.get("bio") if data.get("bio") is not None else user.bio or "").strip()

    if len(full_name) < 2 or len(full_name) > 120:
        return jsonify({"error": "Full name must be between 2 and 120 characters."}), 400
    if experience_level not in ALLOWED_EXPERIENCE_LEVELS:
        return jsonify({"error": "Invalid experience level."}), 400

    user.full_name = full_name
    user.target_role = target_role[:120] or "Full-Stack Developer"
    user.experience_level = experience_level
    user.bio = bio[:2000]
    db.session.commit()

    return jsonify({"user": user.to_dict(), "message": "Profile updated successfully."}), 200


@auth_bp.put("/change-password")
@active_user_required
def change_password():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    current_password = data.get("current_password") or ""
    new_password = data.get("new_password") or ""

    if not user.check_password(current_password):
        return jsonify({"error": "Current password is incorrect."}), 400
    ok_pw, pw_msg = validate_password(new_password)
    if not ok_pw:
        return jsonify({"error": pw_msg}), 400

    user.set_password(new_password)
    db.session.commit()
    return jsonify({"message": "Password changed successfully."}), 200
