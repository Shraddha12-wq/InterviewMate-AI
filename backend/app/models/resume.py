from datetime import datetime, timezone
from app.extensions import db


class ResumeAnalysis(db.Model):
    __tablename__ = "resume_analyses"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    file_name = db.Column(db.String(255), nullable=False)
    target_role = db.Column(db.String(120), nullable=False)
    job_description = db.Column(db.Text, nullable=True)
    resume_excerpt = db.Column(db.Text, nullable=True)
    ats_score = db.Column(db.Float, nullable=False)
    role_match_score = db.Column(db.Float, nullable=False)
    detected_skills_json = db.Column(db.JSON, nullable=True)
    missing_skills_json = db.Column(db.JSON, nullable=True)
    section_feedback_json = db.Column(db.JSON, nullable=True)
    bullet_improvements_json = db.Column(db.JSON, nullable=True)
    tailored_questions_json = db.Column(db.JSON, nullable=True)
    overall_summary = db.Column(db.Text, nullable=False)
    is_demo_fallback = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    user = db.relationship("User", back_populates="resumes")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "file_name": self.file_name,
            "target_role": self.target_role,
            "job_description": self.job_description or "",
            "resume_excerpt": self.resume_excerpt or "",
            "ats_score": round(self.ats_score, 1),
            "role_match_score": round(self.role_match_score, 1),
            "detected_skills": self.detected_skills_json or [],
            "missing_skills": self.missing_skills_json or [],
            "section_feedback": self.section_feedback_json or [],
            "bullet_improvements": self.bullet_improvements_json or [],
            "tailored_questions": self.tailored_questions_json or [],
            "overall_summary": self.overall_summary,
            "is_demo_fallback": self.is_demo_fallback,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
