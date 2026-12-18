import logging
import re
from typing import List, Optional, Type, TypeVar
from flask import current_app
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

logger = logging.getLogger(__name__)
TModel = TypeVar("TModel", bound=BaseModel)
_KEY_PATTERN = re.compile(
    r"(AIza[0-9A-Za-z_-]{16,}|(x-goog-api-key|api_key|key)\s*[:=]\s*[^\s&\"']+)",
    re.IGNORECASE,
)

FALLBACK_MODELS = (
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
)


class GeminiConfigurationError(Exception):
    """Raised when Gemini API is requested without a valid API key and fallback is off."""


class GeminiServiceError(Exception):
    """Raised when the Gemini API call fails unexpectedly."""


# --- Pydantic Schemas for Structured Outputs ---

class GeneratedQuestionItem(BaseModel):
    title: str = Field(description="Short 3-7 word title for the question.")
    question_text: str = Field(description="Full clear interview question.")
    category: str = Field(description="Either 'Technical' or 'HR'.")
    topic: str = Field(description="Specific subject area, e.g., React.js, System Design, Leadership.")
    difficulty: str = Field(description="One of: Beginner, Intermediate, Advanced.")
    hints: List[str] = Field(description="2 helpful hints for the candidate.")
    sample_answer: str = Field(description="Concise high-scoring model answer.")
    key_concepts: List[str] = Field(description="3-5 key concepts or keywords expected in a strong answer.")


class GeneratedQuestionBatch(BaseModel):
    questions: List[GeneratedQuestionItem]


class AnswerEvaluationResult(BaseModel):
    score: float = Field(ge=0, le=100, description="Overall score from 0 to 100.")
    clarity_score: float = Field(ge=0, le=100, description="Clarity and structure score from 0 to 100.")
    accuracy_score: float = Field(ge=0, le=100, description="Technical/contextual accuracy score from 0 to 100.")
    depth_score: float = Field(ge=0, le=100, description="Depth, examples, and reasoning score from 0 to 100.")
    communication_score: float = Field(ge=0, le=100, description="Professional communication score from 0 to 100.")
    strengths: List[str] = Field(description="2-4 specific strengths in the candidate's response.")
    improvements: List[str] = Field(description="2-4 concrete, actionable improvements.")
    model_answer: str = Field(description="An exemplary improved version of the answer.")
    follow_up_question: str = Field(description="One realistic interviewer follow-up question.")


class SectionFeedbackItem(BaseModel):
    section: str = Field(description="Resume section name, e.g., Summary, Experience, Projects, Skills.")
    status: str = Field(description="One of: Strong, Needs Polish, Missing.")
    feedback: str = Field(description="Specific, actionable feedback for this section.")


class BulletImprovementItem(BaseModel):
    original: str = Field(description="Weak or generic bullet point or area observed in the resume.")
    improved: str = Field(description="Stronger impact-driven rewrite using metrics and action verbs.")


class ResumeAnalysisResult(BaseModel):
    ats_score: float = Field(ge=0, le=100, description="ATS compatibility score from 0 to 100.")
    role_match_score: float = Field(ge=0, le=100, description="Match score against target role/JD from 0 to 100.")
    detected_skills: List[str] = Field(description="Key technical and soft skills found in the resume.")
    missing_skills: List[str] = Field(description="Important skills or keywords missing for the target role.")
    section_feedback: List[SectionFeedbackItem] = Field(description="Critique per resume section.")
    bullet_improvements: List[BulletImprovementItem] = Field(description="2-4 concrete bullet rewrites.")
    tailored_questions: List[str] = Field(description="4 interview questions tailored specifically to this resume.")
    overall_summary: str = Field(description="Executive summary of resume readiness and top priorities.")


class SessionSummaryResult(BaseModel):
    summary_feedback: str = Field(description="3-4 sentence holistic feedback on the full interview session.")


def is_gemini_configured() -> bool:
    key = current_app.config.get("GEMINI_API_KEY", "")
    return bool(key and key != "your_gemini_api_key_here")


def _sanitize_error(exc: Exception) -> str:
    """Redact any API key or credential fragments from exception messages."""
    msg = str(exc) or exc.__class__.__name__
    configured_key = current_app.config.get("GEMINI_API_KEY", "")
    if configured_key:
        msg = msg.replace(configured_key, "[REDACTED]")
    return _KEY_PATTERN.sub("[REDACTED]", msg)


def _get_client() -> genai.Client:
    api_key = current_app.config.get("GEMINI_API_KEY", "")
    if not api_key or api_key == "your_gemini_api_key_here":
        raise GeminiConfigurationError(
            "Gemini API key is not configured. Set GEMINI_API_KEY in backend/.env."
        )
    return genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=25000),
    )


def _candidate_models() -> list[str]:
    primary = current_app.config.get("GEMINI_MODEL", "gemini-3.1-flash-lite")
    ordered = [primary, *FALLBACK_MODELS]
    seen = set()
    return [m for m in ordered if m and not (m in seen or seen.add(m))]


def _generate_structured(
    schema_cls: Type[TModel],
    contents: list | str,
    system_instruction: str,
) -> TModel:
    """Call Gemini generate_content with structured JSON output and model fallback."""
    client = _get_client()
    config = types.GenerateContentConfig(
        response_mime_type="application/json",
        response_schema=schema_cls,
        system_instruction=system_instruction,
        temperature=0.4,
    )
    last_exc: Exception | None = None
    for model_name in _candidate_models():
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=config,
            )
            if not response.text:
                raise GeminiServiceError(f"Gemini ({model_name}) returned an empty response.")
            return schema_cls.model_validate_json(response.text)
        except Exception as exc:
            last_exc = exc
            safe_err = _sanitize_error(exc)
            logger.warning("Gemini model %s failed: %s", model_name, safe_err)
    raise last_exc or GeminiServiceError("All Gemini models failed.")


def _use_demo_fallback() -> bool:
    return bool(current_app.config.get("ENABLE_DEMO_AI_FALLBACK", False))


def generate_interview_questions(
    target_role: str,
    category: str,
    difficulty: str,
    topic: str,
    count: int = 5,
) -> tuple[list[dict], bool]:
    """Generate structured interview questions using Gemini structured outputs."""
    count = max(1, min(int(count), 10))

    if not is_gemini_configured():
        if _use_demo_fallback():
            return _demo_generate_questions(target_role, category, difficulty, topic, count), True
        raise GeminiConfigurationError(
            "Gemini API key is not configured. Add GEMINI_API_KEY to backend/.env."
        )

    category_instruction = (
        "Focus on practical engineering depth, trade-offs, debugging, or architecture."
        if category == "Technical"
        else "Focus on behavioral scenarios, STAR methodology, collaboration, leadership, and ownership."
    )
    if category == "Mixed":
        category_instruction = "Include a balanced mix of 'Technical' and 'HR' questions."

    prompt = (
        f"Generate {count} realistic {difficulty} interview questions for a {target_role} candidate.\n"
        f"Category: {category}. {category_instruction}\n"
        f"Primary topic/focus: {topic or target_role}.\n"
        "Ensure each question has a concise title, full prompt, 2 helpful hints, a high-scoring sample_answer, "
        "and 3-5 key_concepts. Use 'Technical' or 'HR' for each item's category field."
    )

    try:
        parsed = _generate_structured(
            GeneratedQuestionBatch,
            prompt,
            (
                "You are an expert technical and behavioral interviewer at a top technology company. "
                "Produce realistic, non-trivial interview questions calibrated to the requested role and difficulty."
            ),
        )
        return [item.model_dump() for item in parsed.questions], False
    except GeminiConfigurationError:
        raise
    except Exception as exc:
        safe_err = _sanitize_error(exc)
        logger.error("Gemini question generation failed: %s", safe_err)
        if _use_demo_fallback():
            return _demo_generate_questions(target_role, category, difficulty, topic, count), True
        raise GeminiServiceError(f"Failed to generate questions with Gemini AI: {safe_err}") from exc


def evaluate_answer(
    question_text: str,
    category: str,
    topic: str,
    difficulty: str,
    target_role: str,
    user_answer: str,
) -> tuple[dict, bool]:
    """Evaluate a candidate's interview answer using Gemini structured outputs."""

    if not is_gemini_configured():
        if _use_demo_fallback():
            return _demo_evaluate_answer(question_text, category, topic, user_answer), True
        raise GeminiConfigurationError(
            "Gemini API key is not configured. Add GEMINI_API_KEY to backend/.env."
        )

    rubric = (
        "Evaluate technical accuracy, edge-case awareness, trade-offs, clarity, and concrete examples."
        if category == "Technical"
        else "Evaluate STAR structure (Situation, Task, Action, Result), personal ownership, empathy, and measurable outcomes."
    )

    prompt = (
        f"Target Role: {target_role}\n"
        f"Category: {category} | Topic: {topic} | Difficulty: {difficulty}\n"
        f"Interview Question: {question_text}\n\n"
        f"Candidate Answer:\n{user_answer}\n\n"
        f"Rubric: {rubric}\n"
        "Be constructive, specific, and fair. Score honestly (e.g., very short or off-topic answers should score below 45)."
    )

    try:
        parsed = _generate_structured(
            AnswerEvaluationResult,
            prompt,
            (
                "You are a calibrated hiring bar raiser and interview coach. "
                "Provide objective numeric rubric scores (0-100) and actionable, encouraging feedback."
            ),
        )
        return parsed.model_dump(), False
    except GeminiConfigurationError:
        raise
    except Exception as exc:
        safe_err = _sanitize_error(exc)
        logger.error("Gemini answer evaluation failed: %s", safe_err)
        if _use_demo_fallback():
            return _demo_evaluate_answer(question_text, category, topic, user_answer), True
        raise GeminiServiceError(f"Failed to evaluate answer with Gemini AI: {safe_err}") from exc


def analyze_resume(
    target_role: str,
    job_description: str = "",
    resume_text: str = "",
    file_bytes: Optional[bytes] = None,
    mime_type: Optional[str] = None,
) -> tuple[dict, bool]:
    """Analyze a resume (PDF/DOCX inline document or extracted text) using Gemini."""

    if not is_gemini_configured():
        if _use_demo_fallback():
            return _demo_analyze_resume(target_role, job_description, resume_text), True
        raise GeminiConfigurationError(
            "Gemini API key is not configured. Add GEMINI_API_KEY to backend/.env."
        )

    instruction_text = (
        f"Analyze this resume for the target role: {target_role}.\n"
        + (f"Target Job Description:\n{job_description}\n\n" if job_description.strip() else "")
        + "Provide an ATS compatibility score, role match score, detected skills, missing keywords/skills, "
        "section-by-section critique, 2-4 concrete bullet rewrites with quantifiable impact, "
        "4 tailored interview questions grounded in this candidate's resume, and an overall summary."
    )

    content_input: list | str
    if file_bytes and mime_type == "application/pdf":
        content_input = [
            types.Part.from_bytes(data=file_bytes, mime_type="application/pdf"),
            instruction_text,
        ]
    else:
        content_input = f"{instruction_text}\n\nResume Content:\n{resume_text[:25000]}"

    try:
        parsed = _generate_structured(
            ResumeAnalysisResult,
            content_input,
            (
                "You are an experienced technical recruiter and ATS optimization specialist. "
                "Give realistic scores and specific, actionable resume improvements."
            ),
        )
        return parsed.model_dump(), False
    except GeminiConfigurationError:
        raise
    except Exception as exc:
        safe_err = _sanitize_error(exc)
        logger.error("Gemini resume analysis failed: %s", safe_err)
        if _use_demo_fallback():
            return _demo_analyze_resume(target_role, job_description, resume_text), True
        raise GeminiServiceError(f"Failed to analyze resume with Gemini AI: {safe_err}") from exc


def summarize_interview_session(
    target_role: str,
    interview_type: str,
    answers_summary: list[dict],
) -> str:
    """Generate holistic end-of-session coaching summary."""
    if not answers_summary:
        return "Session completed. Practice more questions to unlock personalized trend coaching."

    avg = sum(a.get("score") or 0 for a in answers_summary) / max(len(answers_summary), 1)
    if not is_gemini_configured():
        return (
            f"You completed {len(answers_summary)} {interview_type} interview question(s) for {target_role} "
            f"with an average score of {avg:.1f}/100. Focus on structuring answers with concrete metrics, "
            "explicit trade-offs, and concise closing takeaways."
        )

    digest = "\n".join(
        f"- Q: {item['question'][:120]} | Score: {item.get('score', 0)} | Strengths: {', '.join(item.get('strengths', [])[:2])}"
        for item in answers_summary
    )
    try:
        parsed = _generate_structured(
            SessionSummaryResult,
            (
                f"Role: {target_role} | Type: {interview_type} | Avg Score: {avg:.1f}/100\n"
                f"Question Results:\n{digest}\n\n"
                "Write a 3-sentence coaching summary highlighting readiness and next focus areas."
            ),
            "You are a supportive career coach summarizing a mock interview.",
        )
        return parsed.summary_feedback
    except Exception as exc:
        logger.warning("Gemini session summary fallback used: %s", _sanitize_error(exc))
        return (
            f"Completed {len(answers_summary)} {interview_type} questions for {target_role} "
            f"(Average: {avg:.1f}/100). Review individual question feedback to sharpen weak areas."
        )


# --- Explicit Offline Demo Fallbacks (only active when ENABLE_DEMO_AI_FALLBACK=true) ---

def _demo_generate_questions(
    target_role: str, category: str, difficulty: str, topic: str, count: int
) -> list[dict]:
    topic_label = topic.strip() or ("System Architecture" if category == "Technical" else "Leadership & Ownership")
    tech_templates = [
        (
            f"{topic_label} Design & Trade-offs",
            f"As a {target_role}, how would you design a scalable {topic_label} solution, and what key trade-offs would you evaluate?",
            "Technical",
        ),
        (
            f"Debugging {topic_label} Bottlenecks",
            f"Walk through how you would diagnose and fix a production latency spike related to {topic_label}.",
            "Technical",
        ),
        (
            f"Security & Reliability in {topic_label}",
            f"What common security or reliability pitfalls occur when implementing {topic_label}, and how do you prevent them?",
            "Technical",
        ),
        (
            f"Testing Strategy for {topic_label}",
            f"How do you structure unit, integration, and end-to-end tests for a {topic_label} feature?",
            "Technical",
        ),
        (
            f"Optimizing {topic_label} at Scale",
            f"If traffic to your {topic_label} service grew 10x overnight, what bottlenecks would break first and how would you mitigate them?",
            "Technical",
        ),
    ]
    hr_templates = [
        (
            f"Ownership in {topic_label}",
            f"Tell me about a time as a {target_role} when you took ownership of an ambiguous problem involving {topic_label}.",
            "HR",
        ),
        (
            "Stakeholder Conflict & Alignment",
            "Describe a situation where you disagreed with a teammate or manager on priorities. How did you reach alignment?",
            "HR",
        ),
        (
            "Learning From Production Feedback",
            "Share an example of constructive criticism or a setback you faced and the concrete changes you made afterward.",
            "HR",
        ),
        (
            "Mentorship & Collaboration",
            "Tell me about a time you helped unblock a teammate or elevated your team's engineering practices.",
            "HR",
        ),
        (
            "Navigating Tight Deadlines",
            "Describe how you handled a high-pressure deadline while maintaining code quality and clear communication.",
            "HR",
        ),
    ]

    pool = (
        tech_templates
        if category == "Technical"
        else hr_templates
        if category == "HR"
        else [pair for tup in zip(tech_templates, hr_templates) for pair in tup]
    )

    results = []
    for idx in range(count):
        title, q_text, q_cat = pool[idx % len(pool)]
        results.append(
            {
                "title": title,
                "question_text": q_text,
                "category": q_cat,
                "topic": topic_label,
                "difficulty": difficulty,
                "hints": [
                    "Structure your answer clearly (Problem -> Approach -> Trade-offs/Result)."
                    if q_cat == "Technical"
                    else "Use the STAR framework: Situation, Task, Action, and measurable Result.",
                    "Include at least one concrete example or metric from your experience.",
                ],
                "sample_answer": (
                    f"A strong {difficulty} answer for {target_role} defines clear constraints first, "
                    f"explains the chosen {topic_label} approach with concrete trade-offs, and closes with measurable outcomes."
                ),
                "key_concepts": [topic_label, "Trade-offs", "Clarity", "Measurable Impact"],
            }
        )
    return results


def _demo_evaluate_answer(question_text: str, category: str, topic: str, user_answer: str) -> dict:
    words = len((user_answer or "").split())
    base = min(92, max(38, 42 + words * 1.1))
    has_metrics = any(ch.isdigit() for ch in user_answer)
    if has_metrics:
        base = min(95, base + 6)
    score = round(base, 1)
    return {
        "score": score,
        "clarity_score": round(min(96, score + 2), 1),
        "accuracy_score": round(max(35, score - 2), 1),
        "depth_score": round(max(30, score - 4 if words < 35 else score + 1), 1),
        "communication_score": round(min(95, score + 3), 1),
        "strengths": [
            f"Addressed the core {topic} prompt directly.",
            "Maintained clear professional phrasing." if words >= 25 else "Concise opening point.",
        ],
        "improvements": [
            "Add concrete metrics or real-world examples to substantiate claims."
            if not has_metrics
            else "Elaborate briefly on edge cases or alternative trade-offs.",
            "Use explicit STAR transitions (Situation, Task, Action, Result)."
            if category == "HR"
            else "Explicitly compare time/space or operational trade-offs.",
        ],
        "model_answer": (
            f"To answer '{question_text[:90]}...', start by framing the context and constraints, "
            f"detail the specific {topic} mechanism or actions you personally drove, and quantify the final outcome."
        ),
        "follow_up_question": f"What would you change about your {topic} approach if scale or team size doubled?",
    }


def _demo_analyze_resume(target_role: str, job_description: str, resume_text: str) -> dict:
    lower = (resume_text or "").lower()
    candidate_skills = [
        skill
        for skill in [
            "Python", "React", "JavaScript", "TypeScript", "Flask", "SQL", "MySQL",
            "Docker", "AWS", "REST API", "Git", "Tailwind CSS", "System Design", "Testing",
        ]
        if skill.lower() in lower
    ]
    if not candidate_skills:
        candidate_skills = ["Problem Solving", "Software Development", "Communication"]
    expected = ["Python", "React", "MySQL", "Docker", "System Design", "CI/CD", "Unit Testing"]
    missing = [s for s in expected if s not in candidate_skills][:5]
    has_numbers = any(ch.isdigit() for ch in resume_text)
    ats = 78.0 if has_numbers else 64.0
    match = min(90.0, 55.0 + len(candidate_skills) * 4.5)

    return {
        "ats_score": ats,
        "role_match_score": round(match, 1),
        "detected_skills": candidate_skills,
        "missing_skills": missing,
        "section_feedback": [
            {
                "section": "Professional Summary",
                "status": "Strong" if len(resume_text) > 300 else "Needs Polish",
                "feedback": f"Align your opening 2 lines explicitly around {target_role} impact and core stack.",
            },
            {
                "section": "Experience & Projects",
                "status": "Strong" if has_numbers else "Needs Polish",
                "feedback": "Lead every bullet with a strong action verb and quantify latency, scale, or user impact.",
            },
            {
                "section": "Technical Skills",
                "status": "Needs Polish" if missing else "Strong",
                "feedback": f"Consider highlighting proficiency in {', '.join(missing[:3])} if applicable to your background.",
            },
        ],
        "bullet_improvements": [
            {
                "original": "Worked on backend APIs and database queries for the web application.",
                "improved": "Engineered RESTful Python/Flask APIs backed by indexed MySQL queries, cutting p95 response latency by 38%.",
            },
            {
                "original": "Built frontend UI screens using React and CSS.",
                "improved": "Architected responsive React + Tailwind CSS dashboards used by 1,200+ weekly active users with 99.9% uptime.",
            },
        ],
        "tailored_questions": [
            f"Walk me through the most complex system you built for {target_role} and how you measured its success.",
            f"Which of your listed skills ({', '.join(candidate_skills[:2])}) was hardest to debug in production?",
            "How would you test and deploy a breaking schema change without downtime?",
            "Tell me about a project trade-off where you chose simplicity over premature optimization.",
        ],
        "overall_summary": (
            f"Your resume shows a solid foundation for {target_role}. Boosting quantified achievements "
            f"and incorporating missing keywords ({', '.join(missing[:3])}) will improve ATS screening."
        ),
    }
