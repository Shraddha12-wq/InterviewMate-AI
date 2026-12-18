from collections import Counter, defaultdict
from flask import Blueprint, jsonify, request
from sqlalchemy import or_
from app.extensions import db
from app.models.interview import InterviewAnswer, InterviewSession
from app.models.question import QuestionBank
from app.models.resume import ResumeAnalysis
from app.models.user import User
from app.utils.decorators import admin_required, get_current_user
from app.utils.validators import ALLOWED_CATEGORIES, ALLOWED_DIFFICULTIES

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.get("/overview")
@admin_required
def overview():
    users = User.query.all()
    sessions = InterviewSession.query.order_by(InterviewSession.started_at.asc()).all()
    completed = [s for s in sessions if s.status == "completed" and s.overall_score is not None]
    resumes = ResumeAnalysis.query.all()
    questions_count = QuestionBank.query.count()

    avg_platform_score = (
        round(sum(s.overall_score for s in completed) / len(completed), 1)
        if completed
        else 0.0
    )

    # Score distribution buckets
    buckets = {"0-49": 0, "50-69": 0, "70-84": 0, "85-100": 0}
    for s in completed:
        sc = s.overall_score
        if sc < 50:
            buckets["0-49"] += 1
        elif sc < 70:
            buckets["50-69"] += 1
        elif sc < 85:
            buckets["70-84"] += 1
        else:
            buckets["85-100"] += 1

    # Daily/date session volume
    by_day = defaultdict(int)
    for s in sessions[-60:]:
        by_day[s.started_at.strftime("%b %d")] += 1

    role_counts = Counter(s.target_role for s in sessions)
    top_roles = [{"role": role, "count": cnt} for role, cnt in role_counts.most_common(6)]

    return jsonify(
        {
            "kpis": {
                "total_users": len(users),
                "active_students": sum(1 for u in users if u.role == "student" and u.is_active),
                "total_sessions": len(sessions),
                "completed_sessions": len(completed),
                "avg_platform_score": avg_platform_score,
                "total_resumes": len(resumes),
                "total_questions": questions_count,
                "total_answers_evaluated": InterviewAnswer.query.filter(
                    InterviewAnswer.score.isnot(None)
                ).count(),
            },
            "score_distribution": [
                {"range": rng, "count": cnt} for rng, cnt in buckets.items()
            ],
            "session_volume": [{"date": d, "sessions": c} for d, c in by_day.items()],
            "top_roles": top_roles,
        }
    ), 200


@admin_bp.get("/users")
@admin_required
def list_users():
    search = (request.args.get("search") or "").strip()
    role = (request.args.get("role") or "").strip()

    query = User.query
    if role in {"student", "admin"}:
        query = query.filter(User.role == role)
    if search:
        pattern = f"%{search}%"
        query = query.filter(
            or_(
                User.full_name.ilike(pattern),
                User.email.ilike(pattern),
                User.target_role.ilike(pattern),
            )
        )

    users = query.order_by(User.created_at.desc()).all()
    payload = []
    for u in users:
        completed = [s for s in u.sessions if s.status == "completed" and s.overall_score is not None]
        avg = round(sum(s.overall_score for s in completed) / len(completed), 1) if completed else None
        item = u.to_dict()
        item["sessions_count"] = len(u.sessions)
        item["avg_score"] = avg
        item["resumes_count"] = len(u.resumes)
        payload.append(item)

    return jsonify({"users": payload}), 200


@admin_bp.patch("/users/<int:user_id>")
@admin_required
def update_user(user_id: int):
    current = get_current_user()
    target = User.query.get(user_id)
    if not target:
        return jsonify({"error": "User not found."}), 404

    data = request.get_json(silent=True) or {}
    if "is_active" in data:
        if target.id == current.id and not bool(data["is_active"]):
            return jsonify({"error": "You cannot suspend your own admin account."}), 400
        target.is_active = bool(data["is_active"])

    if "role" in data:
        new_role = data["role"]
        if new_role not in {"student", "admin"}:
            return jsonify({"error": "Role must be student or admin."}), 400
        if target.id == current.id and new_role != "admin":
            return jsonify({"error": "You cannot demote your own admin account."}), 400
        target.role = new_role

    db.session.commit()
    return jsonify({"user": target.to_dict()}), 200


@admin_bp.get("/questions")
@admin_required
def admin_list_questions():
    questions = QuestionBank.query.order_by(QuestionBank.created_at.desc()).limit(200).all()
    return jsonify({"questions": [q.to_dict() for q in questions]}), 200


@admin_bp.post("/questions")
@admin_required
def admin_create_question():
    current = get_current_user()
    data = request.get_json(silent=True) or {}

    title = (data.get("title") or "").strip()
    question_text = (data.get("question_text") or "").strip()
    category = (data.get("category") or "Technical").strip()
    topic = (data.get("topic") or "").strip()
    target_role = (data.get("target_role") or "Software Engineer").strip()
    difficulty = (data.get("difficulty") or "Intermediate").strip()

    if len(title) < 3 or len(question_text) < 10 or not topic:
        return jsonify({"error": "Title, question text, and topic are required."}), 400
    if category not in ALLOWED_CATEGORIES:
        return jsonify({"error": "Category must be Technical or HR."}), 400
    if difficulty not in ALLOWED_DIFFICULTIES:
        return jsonify({"error": "Invalid difficulty level."}), 400

    q = QuestionBank(
        created_by=current.id,
        title=title[:255],
        question_text=question_text,
        category=category,
        topic=topic[:100],
        target_role=target_role[:120],
        difficulty=difficulty,
        hints_json=data.get("hints") or [],
        sample_answer=data.get("sample_answer") or "",
        key_concepts_json=data.get("key_concepts") or [],
        source="curated",
        is_public=bool(data.get("is_public", True)),
    )
    db.session.add(q)
    db.session.commit()
    return jsonify({"question": q.to_dict()}), 201


@admin_bp.put("/questions/<int:question_id>")
@admin_required
def admin_update_question(question_id: int):
    q = QuestionBank.query.get(question_id)
    if not q:
        return jsonify({"error": "Question not found."}), 404

    data = request.get_json(silent=True) or {}
    if isinstance(data.get("title"), str) and len(data["title"].strip()) >= 3:
        q.title = data["title"].strip()[:255]
    if isinstance(data.get("question_text"), str) and len(data["question_text"].strip()) >= 10:
        q.question_text = data["question_text"].strip()
    if data.get("category") in ALLOWED_CATEGORIES:
        q.category = data["category"]
    if isinstance(data.get("topic"), str) and data["topic"].strip():
        q.topic = data["topic"].strip()[:100]
    if isinstance(data.get("target_role"), str) and data["target_role"].strip():
        q.target_role = data["target_role"].strip()[:120]
    if data.get("difficulty") in ALLOWED_DIFFICULTIES:
        q.difficulty = data["difficulty"]
    if "sample_answer" in data:
        q.sample_answer = data["sample_answer"]
    if "hints" in data:
        q.hints_json = data["hints"]
    if "key_concepts" in data:
        q.key_concepts_json = data["key_concepts"]
    if "is_public" in data:
        q.is_public = bool(data["is_public"])

    db.session.commit()
    return jsonify({"question": q.to_dict()}), 200


@admin_bp.delete("/questions/<int:question_id>")
@admin_required
def admin_delete_question(question_id: int):
    q = QuestionBank.query.get(question_id)
    if not q:
        return jsonify({"error": "Question not found."}), 404
    db.session.delete(q)
    db.session.commit()
    return jsonify({"message": "Question deleted."}), 200
