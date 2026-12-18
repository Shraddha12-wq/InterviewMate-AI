from datetime import datetime, timezone
from app.extensions import db


class InterviewSession(db.Model):
    __tablename__ = "interview_sessions"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = db.Column(db.String(180), nullable=False)
    target_role = db.Column(db.String(120), nullable=False)
    interview_type = db.Column(db.String(30), nullable=False)  # Technical | HR | Mixed
    difficulty = db.Column(db.String(30), nullable=False, default="Intermediate")
    topic = db.Column(db.String(120), nullable=True)
    mode = db.Column(db.String(30), nullable=False, default="mock")  # mock | practice
    status = db.Column(db.String(30), nullable=False, default="in_progress", index=True)
    total_questions = db.Column(db.Integer, nullable=False, default=0)
    answered_questions = db.Column(db.Integer, nullable=False, default=0)
    overall_score = db.Column(db.Float, nullable=True)
    duration_seconds = db.Column(db.Integer, nullable=False, default=0)
    summary_feedback = db.Column(db.Text, nullable=True)
    started_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc), index=True)
    completed_at = db.Column(db.DateTime, nullable=True)

    user = db.relationship("User", back_populates="sessions")
    answers = db.relationship(
        "InterviewAnswer",
        back_populates="session",
        cascade="all, delete-orphan",
        order_by="InterviewAnswer.question_index",
    )

    def to_dict(self, include_answers: bool = False) -> dict:
        data = {
            "id": self.id,
            "user_id": self.user_id,
            "title": self.title,
            "target_role": self.target_role,
            "interview_type": self.interview_type,
            "difficulty": self.difficulty,
            "topic": self.topic or "",
            "mode": self.mode,
            "status": self.status,
            "total_questions": self.total_questions,
            "answered_questions": self.answered_questions,
            "overall_score": round(self.overall_score, 1) if self.overall_score is not None else None,
            "duration_seconds": self.duration_seconds,
            "summary_feedback": self.summary_feedback or "",
            "started_at": self.started_at.isoformat() if self.started_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
        }
        if include_answers:
            data["answers"] = [a.to_dict() for a in self.answers]
        return data


class InterviewAnswer(db.Model):
    __tablename__ = "interview_answers"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    session_id = db.Column(db.Integer, db.ForeignKey("interview_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    question_index = db.Column(db.Integer, nullable=False, default=0)
    question_text = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(30), nullable=False)
    topic = db.Column(db.String(100), nullable=False)
    difficulty = db.Column(db.String(30), nullable=False, default="Intermediate")
    user_answer = db.Column(db.Text, nullable=True)
    score = db.Column(db.Float, nullable=True)
    clarity_score = db.Column(db.Float, nullable=True)
    accuracy_score = db.Column(db.Float, nullable=True)
    depth_score = db.Column(db.Float, nullable=True)
    communication_score = db.Column(db.Float, nullable=True)
    strengths_json = db.Column(db.JSON, nullable=True)
    improvements_json = db.Column(db.JSON, nullable=True)
    model_answer = db.Column(db.Text, nullable=True)
    follow_up_question = db.Column(db.Text, nullable=True)
    time_spent_seconds = db.Column(db.Integer, nullable=False, default=0)
    is_demo_fallback = db.Column(db.Boolean, nullable=False, default=False)
    evaluated_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    session = db.relationship("InterviewSession", back_populates="answers")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "session_id": self.session_id,
            "question_index": self.question_index,
            "question_text": self.question_text,
            "category": self.category,
            "topic": self.topic,
            "difficulty": self.difficulty,
            "user_answer": self.user_answer or "",
            "score": round(self.score, 1) if self.score is not None else None,
            "clarity_score": round(self.clarity_score, 1) if self.clarity_score is not None else None,
            "accuracy_score": round(self.accuracy_score, 1) if self.accuracy_score is not None else None,
            "depth_score": round(self.depth_score, 1) if self.depth_score is not None else None,
            "communication_score": round(self.communication_score, 1) if self.communication_score is not None else None,
            "strengths": self.strengths_json or [],
            "improvements": self.improvements_json or [],
            "model_answer": self.model_answer or "",
            "follow_up_question": self.follow_up_question or "",
            "time_spent_seconds": self.time_spent_seconds,
            "is_demo_fallback": self.is_demo_fallback,
            "evaluated_at": self.evaluated_at.isoformat() if self.evaluated_at else None,
        }
