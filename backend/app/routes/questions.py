from flask import Blueprint, jsonify, request
from sqlalchemy import or_
from app.extensions import db
from app.models.question import BookmarkedQuestion, QuestionBank
from app.services.gemini_service import (
    GeminiConfigurationError,
    GeminiServiceError,
    generate_interview_questions,
)
from app.utils.decorators import active_user_required, get_current_user
from app.utils.validators import ALLOWED_CATEGORIES, ALLOWED_DIFFICULTIES, ALLOWED_INTERVIEW_TYPES

questions_bp = Blueprint("questions", __name__, url_prefix="/api/questions")


@questions_bp.get("")
@active_user_required
def list_questions():
    user = get_current_user()
    category = (request.args.get("category") or "").strip()
    difficulty = (request.args.get("difficulty") or "").strip()
    topic = (request.args.get("topic") or "").strip()
    search = (request.args.get("search") or "").strip()
    bookmarked_only = request.args.get("bookmarked_only", "false").lower() == "true"

    query = QuestionBank.query.filter(
        or_(QuestionBank.is_public.is_(True), QuestionBank.created_by == user.id)
    )
    if category in ALLOWED_CATEGORIES:
        query = query.filter(QuestionBank.category == category)
    if difficulty in ALLOWED_DIFFICULTIES:
        query = query.filter(QuestionBank.difficulty == difficulty)
    if topic:
        query = query.filter(QuestionBank.topic.ilike(f"%{topic}%"))
    if search:
        pattern = f"%{search}%"
        query = query.filter(
            or_(
                QuestionBank.title.ilike(pattern),
                QuestionBank.question_text.ilike(pattern),
                QuestionBank.topic.ilike(pattern),
                QuestionBank.target_role.ilike(pattern),
            )
        )

    bookmarked_ids = {
        b.question_id for b in BookmarkedQuestion.query.filter_by(user_id=user.id).all()
    }
    if bookmarked_only:
        if not bookmarked_ids:
            return jsonify({"questions": []}), 200
        query = query.filter(QuestionBank.id.in_(bookmarked_ids))

    items = query.order_by(QuestionBank.created_at.desc()).limit(100).all()
    return jsonify(
        {"questions": [q.to_dict(is_bookmarked=(q.id in bookmarked_ids)) for q in items]}
    ), 200


@questions_bp.post("/generate")
@active_user_required
def generate_questions():
    user = get_current_user()
    data = request.get_json(silent=True) or {}

    target_role = (data.get("target_role") or user.target_role or "Full-Stack Developer").strip()
    category = (data.get("category") or "Technical").strip()
    difficulty = (data.get("difficulty") or "Intermediate").strip()
    topic = (data.get("topic") or "").strip()
    count = data.get("count", 5)
    save_to_bank = bool(data.get("save_to_bank", False))

    if category not in ALLOWED_INTERVIEW_TYPES:
        return jsonify({"error": "Category must be Technical, HR, or Mixed."}), 400
    if difficulty not in ALLOWED_DIFFICULTIES:
        return jsonify({"error": "Difficulty must be Beginner, Intermediate, or Advanced."}), 400
    try:
        count_int = int(count)
        if count_int < 1 or count_int > 10:
            raise ValueError()
    except (TypeError, ValueError):
        return jsonify({"error": "Question count must be between 1 and 10."}), 400

    try:
        generated, is_demo = generate_interview_questions(
            target_role=target_role,
            category=category,
            difficulty=difficulty,
            topic=topic,
            count=count_int,
        )
    except GeminiConfigurationError as exc:
        return jsonify({"error": str(exc)}), 503
    except GeminiServiceError as exc:
        return jsonify({"error": str(exc)}), 502

    saved_records = []
    if save_to_bank:
        for item in generated:
            q_cat = item.get("category") if item.get("category") in ALLOWED_CATEGORIES else "Technical"
            q_diff = item.get("difficulty") if item.get("difficulty") in ALLOWED_DIFFICULTIES else difficulty
            qb = QuestionBank(
                created_by=user.id,
                title=item["title"][:255],
                question_text=item["question_text"],
                category=q_cat,
                topic=item.get("topic", topic or target_role)[:100],
                target_role=target_role[:120],
                difficulty=q_diff,
                hints_json=item.get("hints", []),
                sample_answer=item.get("sample_answer", ""),
                key_concepts_json=item.get("key_concepts", []),
                source="ai_generated",
                is_public=False,
            )
            db.session.add(qb)
            saved_records.append(qb)
        db.session.commit()

    return jsonify(
        {
            "questions": [r.to_dict() for r in saved_records] if save_to_bank else generated,
            "is_demo_fallback": is_demo,
        }
    ), 200


@questions_bp.post("")
@active_user_required
def save_question():
    user = get_current_user()
    data = request.get_json(silent=True) or {}

    title = (data.get("title") or "").strip()
    question_text = (data.get("question_text") or "").strip()
    category = (data.get("category") or "Technical").strip()
    topic = (data.get("topic") or "General").strip()
    target_role = (data.get("target_role") or user.target_role).strip()
    difficulty = (data.get("difficulty") or "Intermediate").strip()

    if len(title) < 3 or len(question_text) < 10:
        return jsonify({"error": "Title and question text are required."}), 400
    if category not in ALLOWED_CATEGORIES:
        return jsonify({"error": "Category must be Technical or HR."}), 400
    if difficulty not in ALLOWED_DIFFICULTIES:
        return jsonify({"error": "Invalid difficulty level."}), 400

    qb = QuestionBank(
        created_by=user.id,
        title=title[:255],
        question_text=question_text,
        category=category,
        topic=topic[:100],
        target_role=target_role[:120],
        difficulty=difficulty,
        hints_json=data.get("hints") or [],
        sample_answer=data.get("sample_answer") or "",
        key_concepts_json=data.get("key_concepts") or [],
        source="ai_generated",
        is_public=False,
    )
    db.session.add(qb)
    db.session.commit()

    bookmark = BookmarkedQuestion(user_id=user.id, question_id=qb.id)
    db.session.add(bookmark)
    db.session.commit()
    return jsonify({"question": qb.to_dict(is_bookmarked=True)}), 201


@questions_bp.post("/<int:question_id>/bookmark")
@active_user_required
def toggle_bookmark(question_id: int):
    user = get_current_user()
    question = QuestionBank.query.get(question_id)
    if not question:
        return jsonify({"error": "Question not found."}), 404

    existing = BookmarkedQuestion.query.filter_by(user_id=user.id, question_id=question_id).first()
    if existing:
        db.session.delete(existing)
        db.session.commit()
        return jsonify({"is_bookmarked": False}), 200

    db.session.add(BookmarkedQuestion(user_id=user.id, question_id=question_id))
    db.session.commit()
    return jsonify({"is_bookmarked": True}), 201
