from datetime import datetime, timezone
from app.extensions import db


class QuestionBank(db.Model):
    __tablename__ = "question_bank"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    created_by = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    title = db.Column(db.String(255), nullable=False)
    question_text = db.Column(db.Text, nullable=False)
    category = db.Column(db.String(30), nullable=False, index=True)  # Technical | HR
    topic = db.Column(db.String(100), nullable=False, index=True)
    target_role = db.Column(db.String(120), nullable=False, default="Software Engineer")
    difficulty = db.Column(db.String(30), nullable=False, default="Intermediate", index=True)
    hints_json = db.Column(db.JSON, nullable=True)
    sample_answer = db.Column(db.Text, nullable=True)
    key_concepts_json = db.Column(db.JSON, nullable=True)
    source = db.Column(db.String(30), nullable=False, default="curated")
    is_public = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    def to_dict(self, is_bookmarked: bool = False) -> dict:
        return {
            "id": self.id,
            "created_by": self.created_by,
            "title": self.title,
            "question_text": self.question_text,
            "category": self.category,
            "topic": self.topic,
            "target_role": self.target_role,
            "difficulty": self.difficulty,
            "hints": self.hints_json or [],
            "sample_answer": self.sample_answer or "",
            "key_concepts": self.key_concepts_json or [],
            "source": self.source,
            "is_public": self.is_public,
            "is_bookmarked": is_bookmarked,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class BookmarkedQuestion(db.Model):
    __tablename__ = "bookmarked_questions"
    __table_args__ = (db.UniqueConstraint("user_id", "question_id", name="uq_user_question"),)

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    question_id = db.Column(db.Integer, db.ForeignKey("question_bank.id", ondelete="CASCADE"), nullable=False)
    notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=lambda: datetime.now(timezone.utc))

    user = db.relationship("User", back_populates="bookmarks")
    question = db.relationship("QuestionBank")
