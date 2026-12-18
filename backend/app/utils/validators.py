import io
import re
from typing import Tuple
from docx import Document
from pypdf import PdfReader

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
ALLOWED_CATEGORIES = {"Technical", "HR"}
ALLOWED_INTERVIEW_TYPES = {"Technical", "HR", "Mixed"}
ALLOWED_DIFFICULTIES = {"Beginner", "Intermediate", "Advanced"}
ALLOWED_EXPERIENCE_LEVELS = {"Fresher", "Junior", "Mid-Level", "Senior"}
ALLOWED_RESUME_EXTENSIONS = {"pdf", "docx", "txt"}


def validate_email(email: str) -> bool:
    return bool(email and EMAIL_REGEX.match(email.strip()))


def validate_password(password: str) -> Tuple[bool, str]:
    if not password or len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if not re.search(r"[A-Za-z]", password):
        return False, "Password must contain at least one letter."
    if not re.search(r"\d", password):
        return False, "Password must contain at least one number."
    return True, ""


def extract_resume_text(file_bytes: bytes, filename: str) -> Tuple[str, str]:
    """Extract plain text and determine MIME type from PDF, DOCX, or TXT upload."""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext not in ALLOWED_RESUME_EXTENSIONS:
        raise ValueError("Unsupported file type. Upload a PDF, DOCX, or TXT resume.")

    if ext == "txt":
        text = file_bytes.decode("utf-8", errors="ignore").strip()
        return text, "text/plain"

    if ext == "pdf":
        reader = PdfReader(io.BytesIO(file_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        text = "\n".join(pages).strip()
        return text, "application/pdf"

    # docx
    doc = Document(io.BytesIO(file_bytes))
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                paragraphs.append(row_text)
    text = "\n".join(paragraphs).strip()
    return text, "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
