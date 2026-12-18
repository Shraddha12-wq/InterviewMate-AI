from datetime import datetime, timezone
from flask import Blueprint, jsonify, request
from sqlalchemy import or_
from app.extensions import db
from app.models.interview import InterviewAnswer, InterviewSession
from app.models.question import QuestionBank
from app.services.gemini_service import (
    GeminiConfigurationError,
    GeminiServiceError,
    evaluate_answer,
    generate_interview_questions,
    summarize_interview_session,
)
from app.utils.decorators import active_user_required, get_current_user
from app.utils.validators import ALLOWED_CATEGORIES, ALLOWED_DIFFICULTIES, ALLOWED_INTERVIEW_TYPES

interviews_bp = Blueprint("interviews", __name__, url_prefix="/api/interviews")


@interviews_bp.post("/sessions")
@active_user_required
def create_session():
    user = get_current_user()
    data = request.get_json(silent=True) or {}

    target_role = (data.get("target_role") or user.target_role or "Full-Stack Developer").strip()
    interview_type = (data.get("interview_type") or "Technical").strip()
    difficulty = (data.get("difficulty") or "Intermediate").strip()
    topic = (data.get("topic") or "").strip()
    question_source = (data.get("source") or "ai").strip()  # ai | bank | custom
    custom_questions = data.get("questions") or []
    question_count = data.get("question_count", 5)

    if interview_type not in ALLOWED_INTERVIEW_TYPES:
        return jsonify({"error": "Interview type must be Technical, HR, or Mixed."}), 400
    if difficulty not in ALLOWED_DIFFICULTIES:
        return jsonify({"error": "Difficulty must be Beginner, Intermediate, or Advanced."}), 400

    try:
        count_int = max(1, min(int(question_count), 10))
    except (TypeError, ValueError):
        return jsonify({"error": "Question count must be between 1 and 10."}), 400

    questions_payload: list[dict] = []
    if question_source == "custom" and isinstance(custom_questions, list) and custom_questions:
        for item in custom_questions[:10]:
            q_text = (item.get("question_text") or "").strip()
            if not q_text:
                continue
            questions_payload.append(
                {
                    "question_text": q_text,
                    "category": item.get("category") if item.get("category") in ALLOWED_CATEGORIES else "Technical",
                    "topic": item.get("topic") or topic or target_role,
                    "difficulty": item.get("difficulty") if item.get("difficulty") in ALLOWED_DIFFICULTIES else difficulty,
                }
            )
    elif question_source == "bank":
        q_query = QuestionBank.query.filter(QuestionBank.is_public.is_(True))
        if interview_type in ALLOWED_CATEGORIES:
            q_query = q_query.filter(QuestionBank.category == interview_type)
        if topic:
            q_query = q_query.filter(QuestionBank.topic.ilike(f"%{topic}%"))
        bank_items = q_query.limit(count_int).all()
        for b in bank_items:
            questions_payload.append(
                {
                    "question_text": b.question_text,
                    "category": b.category,
                    "topic": b.topic,
                    "difficulty": b.difficulty,
                }
            )

    if not questions_payload:
        try:
            generated, _ = generate_interview_questions(
                target_role=target_role,
                category=interview_type,
                difficulty=difficulty,
                topic=topic,
                count=count_int,
            )
            questions_payload = generated
        except GeminiConfigurationError as exc:
            return jsonify({"error": str(exc)}), 503
        except GeminiServiceError as exc:
            return jsonify({"error": str(exc)}), 502

    title = (data.get("title") or f"{target_role} — {interview_type} Mock Interview").strip()[:180]
    session = InterviewSession(
        user_id=user.id,
        title=title,
        target_role=target_role[:120],
        interview_type=interview_type,
        difficulty=difficulty,
        topic=topic[:120] or None,
        mode="mock",
        status="in_progress",
        total_questions=len(questions_payload),
        answered_questions=0,
    )
    db.session.add(session)
    db.session.flush()

    for idx, q in enumerate(questions_payload):
        q_cat = q.get("category") if q.get("category") in ALLOWED_CATEGORIES else (
            "HR" if interview_type == "HR" else "Technical"
        )
        ans = InterviewAnswer(
            session_id=session.id,
            question_index=idx,
            question_text=q["question_text"],
            category=q_cat,
            topic=(q.get("topic") or topic or target_role)[:100],
            difficulty=q.get("difficulty") if q.get("difficulty") in ALLOWED_DIFFICULTIES else difficulty,
        )
        db.session.add(ans)

    db.session.commit()
    return jsonify({"session": session.to_dict(include_answers=True)}), 201


@interviews_bp.get("/sessions")
@active_user_required
def list_sessions():
    user = get_current_user()
    interview_type = (request.args.get("interview_type") or "").strip()
    status = (request.args.get("status") or "").strip()
    search = (request.args.get("search") or "").strip()

    query = InterviewSession.query.filter_by(user_id=user.id)
    if interview_type in ALLOWED_INTERVIEW_TYPES:
        query = query.filter(InterviewSession.interview_type == interview_type)
    if status in {"in_progress", "completed"}:
        query = query.filter(InterviewSession.status == status)
    if search:
        pattern = f"%{search}%"
        query = query.filter(
            or_(
                InterviewSession.title.ilike(pattern),
                InterviewSession.target_role.ilike(pattern),
                InterviewSession.topic.ilike(pattern),
            )
        )

    sessions = query.order_by(InterviewSession.started_at.desc()).limit(100).all()
    return jsonify({"sessions": [s.to_dict() for s in sessions]}), 200


@interviews_bp.get("/sessions/<int:session_id>")
@active_user_required
def get_session(session_id: int):
    user = get_current_user()
    session = InterviewSession.query.get(session_id)
    if not session:
        return jsonify({"error": "Interview session not found."}), 404
    if session.user_id != user.id and user.role != "admin":
        return jsonify({"error": "Access denied."}), 403
    return jsonify({"session": session.to_dict(include_answers=True)}), 200


@interviews_bp.post("/sessions/<int:session_id>/answer")
@active_user_required
def submit_answer(session_id: int):
    user = get_current_user()
    session = InterviewSession.query.get(session_id)
    if not session:
        return jsonify({"error": "Interview session not found."}), 404
    if session.user_id != user.id:
        return jsonify({"error": "Access denied."}), 403

    data = request.get_json(silent=True) or {}
    answer_id = data.get("answer_id")
    user_answer = (data.get("user_answer") or "").strip()
    try:
        time_spent = max(0, int(data.get("time_spent_seconds") or 0))
    except (TypeError, ValueError):
        time_spent = 0

    if len(user_answer) < 5:
        return jsonify({"error": "Please write a more complete answer (at least 5 characters)."}), 400

    answer = InterviewAnswer.query.filter_by(id=answer_id, session_id=session.id).first()
    if not answer:
        return jsonify({"error": "Question item not found in this session."}), 404

    try:
        evaluation, is_demo = evaluate_answer(
            question_text=answer.question_text,
            category=answer.category,
            topic=answer.topic,
            difficulty=answer.difficulty,
            target_role=session.target_role,
            user_answer=user_answer,
        )
    except GeminiConfigurationError as exc:
        return jsonify({"error": str(exc)}), 503
    except GeminiServiceError as exc:
        return jsonify({"error": str(exc)}), 502

    answer.user_answer = user_answer
    answer.score = float(evaluation["score"])
    answer.clarity_score = float(evaluation["clarity_score"])
    answer.accuracy_score = float(evaluation["accuracy_score"])
    answer.depth_score = float(evaluation["depth_score"])
    answer.communication_score = float(evaluation["communication_score"])
    answer.strengths_json = evaluation["strengths"]
    answer.improvements_json = evaluation["improvements"]
    answer.model_answer = evaluation["model_answer"]
    answer.follow_up_question = evaluation["follow_up_question"]
    answer.time_spent_seconds = time_spent
    answer.is_demo_fallback = is_demo
    answer.evaluated_at = datetime.now(timezone.utc)

    evaluated_answers = [a for a in session.answers if a.score is not None]
    session.answered_questions = len(evaluated_answers)
    if evaluated_answers:
        session.overall_score = sum(a.score for a in evaluated_answers) / len(evaluated_answers)
    session.duration_seconds = sum(a.time_spent_seconds for a in session.answers)

    db.session.commit()
    return jsonify(
        {
            "answer": answer.to_dict(),
            "session": session.to_dict(),
        }
    ), 200


@interviews_bp.post("/sessions/<int:session_id>/complete")
@active_user_required
def complete_session(session_id: int):
    user = get_current_user()
    session = InterviewSession.query.get(session_id)
    if not session:
        return jsonify({"error": "Interview session not found."}), 404
    if session.user_id != user.id:
        return jsonify({"error": "Access denied."}), 403

    data = request.get_json(silent=True) or {}
    if data.get("duration_seconds") is not None:
        try:
            session.duration_seconds = max(session.duration_seconds, int(data["duration_seconds"]))
        except (TypeError, ValueError):
            pass

    evaluated_answers = [a for a in session.answers if a.score is not None]
    session.answered_questions = len(evaluated_answers)
    if evaluated_answers:
        session.overall_score = sum(a.score for a in evaluated_answers) / len(evaluated_answers)
    else:
        session.overall_score = 0.0

    session.summary_feedback = summarize_interview_session(
        target_role=session.target_role,
        interview_type=session.interview_type,
        answers_summary=[
            {
                "question": a.question_text,
                "score": a.score,
                "strengths": a.strengths_json or [],
            }
            for a in evaluated_answers
        ],
    )
    session.status = "completed"
    session.completed_at = datetime.now(timezone.utc)
    db.session.commit()

    return jsonify({"session": session.to_dict(include_answers=True)}), 200


@interviews_bp.delete("/sessions/<int:session_id>")
@active_user_required
def delete_session(session_id: int):
    user = get_current_user()
    session = InterviewSession.query.get(session_id)
    if not session:
        return jsonify({"error": "Interview session not found."}), 404
    if session.user_id != user.id and user.role != "admin":
        return jsonify({"error": "Access denied."}), 403

    db.session.delete(session)
    db.session.commit()
    return jsonify({"message": "Interview session deleted."}), 200


@interviews_bp.post("/evaluate-single")
@active_user_required
def evaluate_single_question():
    """Quick Technical or HR practice evaluation saved as a practice session."""
    user = get_current_user()
    data = request.get_json(silent=True) or {}

    question_text = (data.get("question_text") or "").strip()
    user_answer = (data.get("user_answer") or "").strip()
    category = (data.get("category") or "Technical").strip()
    topic = (data.get("topic") or "General").strip()
    difficulty = (data.get("difficulty") or "Intermediate").strip()
    target_role = (data.get("target_role") or user.target_role or "Full-Stack Developer").strip()
    save_history = bool(data.get("save_history", True))

    if len(question_text) < 8:
        return jsonify({"error": "Question text is required."}), 400
    if len(user_answer) < 5:
        return jsonify({"error": "Please provide an answer (at least 5 characters)."}), 400
    if category not in ALLOWED_CATEGORIES:
        category = "Technical"
    if difficulty not in ALLOWED_DIFFICULTIES:
        difficulty = "Intermediate"

    try:
        evaluation, is_demo = evaluate_answer(
            question_text=question_text,
            category=category,
            topic=topic,
            difficulty=difficulty,
            target_role=target_role,
            user_answer=user_answer,
        )
    except GeminiConfigurationError as exc:
        return jsonify({"error": str(exc)}), 503
    except GeminiServiceError as exc:
        return jsonify({"error": str(exc)}), 502

    try:
        single_duration = max(0, int(data.get("time_spent_seconds") or 60))
    except (TypeError, ValueError):
        single_duration = 60

    session_id = None
    if save_history:
        now = datetime.now(timezone.utc)
        session = InterviewSession(
            user_id=user.id,
            title=f"Quick Practice: {topic[:80]}",
            target_role=target_role[:120],
            interview_type=category,
            difficulty=difficulty,
            topic=topic[:120],
            mode="practice",
            status="completed",
            total_questions=1,
            answered_questions=1,
            overall_score=float(evaluation["score"]),
            duration_seconds=single_duration,
            summary_feedback=f"Single-question {category} practice on {topic} scored {evaluation['score']:.1f}/100.",
            started_at=now,
            completed_at=now,
        )
        db.session.add(session)
        db.session.flush()

        answer = InterviewAnswer(
            session_id=session.id,
            question_index=0,
            question_text=question_text,
            category=category,
            topic=topic[:100],
            difficulty=difficulty,
            user_answer=user_answer,
            score=float(evaluation["score"]),
            clarity_score=float(evaluation["clarity_score"]),
            accuracy_score=float(evaluation["accuracy_score"]),
            depth_score=float(evaluation["depth_score"]),
            communication_score=float(evaluation["communication_score"]),
            strengths_json=evaluation["strengths"],
            improvements_json=evaluation["improvements"],
            model_answer=evaluation["model_answer"],
            follow_up_question=evaluation["follow_up_question"],
            time_spent_seconds=single_duration,
            is_demo_fallback=is_demo,
            evaluated_at=now,
        )
        db.session.add(answer)
        db.session.commit()
        session_id = session.id

    return jsonify(
        {
            "evaluation": evaluation,
            "is_demo_fallback": is_demo,
            "session_id": session_id,
        }
    ), 200
