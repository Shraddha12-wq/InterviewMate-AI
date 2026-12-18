from flask import Blueprint, jsonify, request
from werkzeug.utils import secure_filename
from app.extensions import db
from app.models.resume import ResumeAnalysis
from app.services.gemini_service import (
    GeminiConfigurationError,
    GeminiServiceError,
    analyze_resume,
)
from app.utils.decorators import active_user_required, get_current_user
from app.utils.validators import extract_resume_text

resumes_bp = Blueprint("resumes", __name__, url_prefix="/api/resumes")


@resumes_bp.post("/analyze")
@active_user_required
def analyze():
    user = get_current_user()
    file_bytes = None
    mime_type = None
    file_name = "Pasted Resume"
    resume_text = ""

    if request.content_type and "multipart/form-data" in request.content_type:
        target_role = (request.form.get("target_role") or user.target_role or "Full-Stack Developer").strip()
        job_description = (request.form.get("job_description") or "").strip()
        resume_text = (request.form.get("resume_text") or "").strip()
        uploaded = request.files.get("file")

        if uploaded and uploaded.filename:
            file_name = secure_filename(uploaded.filename) or "resume.pdf"
            file_bytes = uploaded.read()
            if not file_bytes:
                return jsonify({"error": "Uploaded file is empty."}), 400
            try:
                extracted_text, mime_type = extract_resume_text(file_bytes, file_name)
                if extracted_text:
                    resume_text = extracted_text
            except ValueError as exc:
                return jsonify({"error": str(exc)}), 400
            except Exception as exc:
                return jsonify({"error": f"Could not parse resume file: {exc}"}), 400
    else:
        data = request.get_json(silent=True) or {}
        target_role = (data.get("target_role") or user.target_role or "Full-Stack Developer").strip()
        job_description = (data.get("job_description") or "").strip()
        resume_text = (data.get("resume_text") or "").strip()
        file_name = (data.get("file_name") or "Pasted Resume").strip()[:255]

    if not file_bytes and len(resume_text) < 40:
        return jsonify(
            {"error": "Upload a PDF/DOCX/TXT resume or paste at least 40 characters of resume content."}
        ), 400

    try:
        result, is_demo = analyze_resume(
            target_role=target_role,
            job_description=job_description,
            resume_text=resume_text,
            file_bytes=file_bytes,
            mime_type=mime_type,
        )
    except GeminiConfigurationError as exc:
        return jsonify({"error": str(exc)}), 503
    except GeminiServiceError as exc:
        return jsonify({"error": str(exc)}), 502

    record = ResumeAnalysis(
        user_id=user.id,
        file_name=file_name,
        target_role=target_role[:120],
        job_description=job_description[:8000] if job_description else None,
        resume_excerpt=(resume_text[:1200] if resume_text else f"Uploaded document: {file_name}"),
        ats_score=float(result["ats_score"]),
        role_match_score=float(result["role_match_score"]),
        detected_skills_json=result["detected_skills"],
        missing_skills_json=result["missing_skills"],
        section_feedback_json=result["section_feedback"],
        bullet_improvements_json=result["bullet_improvements"],
        tailored_questions_json=result["tailored_questions"],
        overall_summary=result["overall_summary"],
        is_demo_fallback=is_demo,
    )
    db.session.add(record)
    db.session.commit()

    return jsonify({"analysis": record.to_dict()}), 201


@resumes_bp.get("")
@active_user_required
def list_analyses():
    user = get_current_user()
    items = (
        ResumeAnalysis.query.filter_by(user_id=user.id)
        .order_by(ResumeAnalysis.created_at.desc())
        .limit(50)
        .all()
    )
    return jsonify({"analyses": [item.to_dict() for item in items]}), 200


@resumes_bp.get("/<int:analysis_id>")
@active_user_required
def get_analysis(analysis_id: int):
    user = get_current_user()
    record = ResumeAnalysis.query.get(analysis_id)
    if not record:
        return jsonify({"error": "Resume analysis not found."}), 404
    if record.user_id != user.id and user.role != "admin":
        return jsonify({"error": "Access denied."}), 403
    return jsonify({"analysis": record.to_dict()}), 200


@resumes_bp.delete("/<int:analysis_id>")
@active_user_required
def delete_analysis(analysis_id: int):
    user = get_current_user()
    record = ResumeAnalysis.query.get(analysis_id)
    if not record:
        return jsonify({"error": "Resume analysis not found."}), 404
    if record.user_id != user.id and user.role != "admin":
        return jsonify({"error": "Access denied."}), 403
    db.session.delete(record)
    db.session.commit()
    return jsonify({"message": "Resume analysis deleted."}), 200
