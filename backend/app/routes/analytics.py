from collections import defaultdict
from flask import Blueprint, jsonify
from app.models.interview import InterviewAnswer, InterviewSession
from app.models.resume import ResumeAnalysis
from app.utils.decorators import active_user_required, get_current_user

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")


@analytics_bp.get("/student")
@active_user_required
def student_analytics():
    user = get_current_user()

    sessions = (
        InterviewSession.query.filter_by(user_id=user.id)
        .order_by(InterviewSession.started_at.asc())
        .all()
    )
    completed = [s for s in sessions if s.status == "completed" and s.overall_score is not None]
    evaluated_answers = (
        InterviewAnswer.query.join(InterviewSession)
        .filter(InterviewSession.user_id == user.id, InterviewAnswer.score.isnot(None))
        .all()
    )
    resumes = (
        ResumeAnalysis.query.filter_by(user_id=user.id)
        .order_by(ResumeAnalysis.created_at.desc())
        .all()
    )

    avg_score = (
        round(sum(s.overall_score for s in completed) / len(completed), 1)
        if completed
        else 0.0
    )
    latest_ats = round(resumes[0].ats_score, 1) if resumes else 0.0

    # Score progression over time
    score_trend = [
        {
            "id": s.id,
            "date": (s.completed_at or s.started_at).strftime("%b %d"),
            "title": s.title,
            "score": round(s.overall_score, 1),
            "interview_type": s.interview_type,
        }
        for s in completed[-15:]
    ]

    # Category & metric averages (Technical vs HR)
    cat_buckets = defaultdict(list)
    topic_buckets = defaultdict(list)
    for ans in evaluated_answers:
        cat_buckets[ans.category].append(ans)
        topic_buckets[ans.topic].append(ans.score)

    def _avg_metric(items, attr):
        vals = [getattr(i, attr) for i in items if getattr(i, attr) is not None]
        return round(sum(vals) / len(vals), 1) if vals else 0.0

    category_breakdown = []
    for cat in ("Technical", "HR"):
        items = cat_buckets.get(cat, [])
        category_breakdown.append(
            {
                "category": cat,
                "count": len(items),
                "average_score": _avg_metric(items, "score"),
                "clarity": _avg_metric(items, "clarity_score"),
                "accuracy": _avg_metric(items, "accuracy_score"),
                "depth": _avg_metric(items, "depth_score"),
                "communication": _avg_metric(items, "communication_score"),
            }
        )

    topic_mastery = [
        {
            "topic": topic,
            "average_score": round(sum(scores) / len(scores), 1),
            "attempts": len(scores),
        }
        for topic, scores in sorted(
            topic_buckets.items(), key=lambda kv: sum(kv[1]) / len(kv[1]), reverse=True
        )[:8]
    ]

    # Readiness score blends interview average (70%) + resume ATS (30%) when available
    if completed and resumes:
        readiness_score = round(avg_score * 0.7 + latest_ats * 0.3, 1)
    elif completed:
        readiness_score = avg_score
    elif resumes:
        readiness_score = round(latest_ats * 0.75, 1)
    else:
        readiness_score = 0.0

    recent_sessions = [s.to_dict() for s in sorted(sessions, key=lambda x: x.started_at, reverse=True)[:5]]

    return jsonify(
        {
            "kpis": {
                "total_interviews": len(sessions),
                "completed_interviews": len(completed),
                "average_score": avg_score,
                "questions_answered": len(evaluated_answers),
                "resumes_analyzed": len(resumes),
                "latest_ats_score": latest_ats,
                "readiness_score": readiness_score,
            },
            "score_trend": score_trend,
            "category_breakdown": category_breakdown,
            "topic_mastery": topic_mastery,
            "recent_sessions": recent_sessions,
        }
    ), 200
