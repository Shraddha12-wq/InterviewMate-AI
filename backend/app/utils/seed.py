from datetime import datetime, timedelta, timezone
from app.extensions import db
from app.models.interview import InterviewAnswer, InterviewSession
from app.models.question import QuestionBank
from app.models.resume import ResumeAnalysis
from app.models.user import User

CURATED_QUESTIONS = [
    {
        "title": "React Reconciliation & Virtual DOM",
        "question_text": "Explain how React reconciliation works and why keys matter when rendering dynamic lists.",
        "category": "Technical",
        "topic": "React.js",
        "target_role": "Frontend Developer",
        "difficulty": "Intermediate",
        "hints": [
            "Mention Fiber tree diffing heuristics",
            "Explain why using array indexes as keys breaks component state on reorder",
        ],
        "sample_answer": (
            "React builds an in-memory Fiber tree representing the UI. On state updates, it diffs the new tree "
            "against the previous one in O(n) using two heuristics: different element types produce different trees, "
            "and stable developer-supplied keys let React match list items across renders without losing local state."
        ),
        "key_concepts": ["Virtual DOM", "Fiber", "Reconciliation", "Stable keys"],
    },
    {
        "title": "MySQL B-Tree Indexing & Trade-offs",
        "question_text": "How do B-Tree indexes speed up SQL queries in MySQL, and when can an index hurt performance?",
        "category": "Technical",
        "topic": "MySQL & Databases",
        "target_role": "Backend Engineer",
        "difficulty": "Intermediate",
        "hints": [
            "Discuss O(log n) lookup vs full table scan",
            "Consider write amplification on INSERT/UPDATE/DELETE and low cardinality",
        ],
        "sample_answer": (
            "InnoDB B-Tree indexes store keys in balanced sorted pages so lookups take O(log n). "
            "However, every write must maintain those index trees, slowing heavy write workloads. "
            "Indexes also add overhead without benefit on low-cardinality columns or queries violating leftmost-prefix order."
        ),
        "key_concepts": ["B-Tree", "InnoDB", "Leftmost prefix", "Write amplification"],
    },
    {
        "title": "JWT vs Session Authentication",
        "question_text": "Compare session-based authentication with JWT authentication. How do you mitigate JWT risks?",
        "category": "Technical",
        "topic": "Security & Auth",
        "target_role": "Full-Stack Developer",
        "difficulty": "Intermediate",
        "hints": [
            "Compare server-side state vs stateless verification",
            "Mention short TTLs, HttpOnly cookies, and refresh rotation",
        ],
        "sample_answer": (
            "Sessions keep state server-side and use an opaque cookie ID, making immediate revocation easy. "
            "JWTs are cryptographically signed stateless tokens ideal for distributed APIs. Mitigate risks with short "
            "expiration, strong HMAC/RSA keys, HTTPS, and refresh-token rotation."
        ),
        "key_concepts": ["Stateless auth", "Token expiration", "Revocation", "XSS/CSRF"],
    },
    {
        "title": "Distributed API Rate Limiter",
        "question_text": "Design a distributed rate limiter for an API gateway handling 50,000 requests per second.",
        "category": "Technical",
        "topic": "System Design",
        "target_role": "Senior Software Engineer",
        "difficulty": "Advanced",
        "hints": [
            "Compare Token Bucket vs Sliding Window Counter",
            "Address Redis Lua atomicity and race conditions",
        ],
        "sample_answer": (
            "Use a Token Bucket or Sliding Window Counter stored in sharded Redis clusters. Execute check-and-update "
            "atomically via Redis Lua scripts to avoid race conditions under concurrency, and return HTTP 429 with Retry-After headers."
        ),
        "key_concepts": ["Token Bucket", "Redis Lua", "Atomicity", "HTTP 429"],
    },
    {
        "title": "Python GIL & Async Concurrency",
        "question_text": "What is Python's GIL, and how do you choose between threading, multiprocessing, and asyncio?",
        "category": "Technical",
        "topic": "Python",
        "target_role": "Backend Engineer",
        "difficulty": "Intermediate",
        "hints": [
            "Separate I/O-bound from CPU-bound workloads",
            "Explain CPython reference-counting safety",
        ],
        "sample_answer": (
            "CPython's GIL allows one thread to execute Python bytecode at a time to protect reference counts. "
            "For I/O-bound services (HTTP, DB calls), asyncio or threading excels because the GIL releases during I/O. "
            "For CPU-bound workloads, use multiprocessing across multiple cores."
        ),
        "key_concepts": ["CPython GIL", "I/O-bound", "CPU-bound", "asyncio", "multiprocessing"],
    },
    {
        "title": "Resolving Technical Disagreements",
        "question_text": "Tell me about a time you strongly disagreed with a teammate or stakeholder on a decision. How did you resolve it?",
        "category": "HR",
        "topic": "Conflict Resolution",
        "target_role": "Software Engineer",
        "difficulty": "Intermediate",
        "hints": [
            "Use STAR: Situation, Task, Action, Result",
            "Show objective data, empathy, and shared goals",
        ],
        "sample_answer": (
            "Situation: A PM wanted to skip load-testing a checkout webhook before launch. Task: Protect reliability without delaying release. "
            "Action: I ran a 2-hour benchmark showing a 12% timeout risk and proposed a 10% feature-flagged rollout. "
            "Result: We launched on time, caught a retry bug safely, and hit 99.98% checkout reliability."
        ),
        "key_concepts": ["STAR Method", "Data-driven alignment", "Empathy", "Ownership"],
    },
    {
        "title": "Handling Mistakes & Ownership",
        "question_text": "Describe a production bug or mistake you made. What did you do and what systemic fix did you introduce?",
        "category": "HR",
        "topic": "Ownership & Accountability",
        "target_role": "Software Engineer",
        "difficulty": "Beginner",
        "hints": [
            "Take direct ownership without blaming teammates",
            "Highlight process/CI improvements implemented afterward",
        ],
        "sample_answer": (
            "Situation: A migration I deployed lacked a default value, breaking profile saves for 15 minutes. "
            "Action: I rolled back immediately, notified stakeholders, and added automated migration dry-runs to CI. "
            "Result: Zero migration regressions over the next 12 months."
        ),
        "key_concepts": ["Accountability", "Incident response", "Blameless postmortem"],
    },
    {
        "title": "Prioritizing Competing Deadlines",
        "question_text": "How do you prioritize tasks when multiple urgent deliverables compete for your time?",
        "category": "HR",
        "topic": "Time Management",
        "target_role": "Product & Engineering",
        "difficulty": "Beginner",
        "hints": [
            "Explain impact-vs-urgency evaluation and early stakeholder communication",
        ],
        "sample_answer": (
            "I align with stakeholders on business impact and hard dependencies, sequence unblocking tasks first, "
            "negotiate scope early when capacity is tight, and share concise daily progress updates."
        ),
        "key_concepts": ["Prioritization", "Dependencies", "Stakeholder communication"],
    },
]


def seed_curated_questions() -> None:
    if QuestionBank.query.count() > 0:
        return
    for item in CURATED_QUESTIONS:
        db.session.add(
            QuestionBank(
                title=item["title"],
                question_text=item["question_text"],
                category=item["category"],
                topic=item["topic"],
                target_role=item["target_role"],
                difficulty=item["difficulty"],
                hints_json=item["hints"],
                sample_answer=item["sample_answer"],
                key_concepts_json=item["key_concepts"],
                source="curated",
                is_public=True,
            )
        )
    db.session.commit()


def seed_demo_accounts(
    admin_password: str = "AdminPass123!",
    student_password: str = "StudentPass123!",
) -> None:
    """Seed initial curated questions plus optional local dev demo accounts."""
    seed_curated_questions()

    admin = User.query.filter_by(email="admin@interviewmate.ai").first()
    if not admin:
        admin = User(
            full_name="Platform Admin",
            email="admin@interviewmate.ai",
            role="admin",
            target_role="Engineering Manager",
            experience_level="Senior",
            bio="InterviewMate AI platform administrator.",
            is_active=True,
        )
        admin.set_password(admin_password)
        db.session.add(admin)

    student = User.query.filter_by(email="alex.student@interviewmate.ai").first()
    if not student:
        student = User(
            full_name="Alex Rivera",
            email="alex.student@interviewmate.ai",
            role="student",
            target_role="Full-Stack Developer",
            experience_level="Junior",
            bio="Preparing for Full-Stack Software Engineer roles using Python, React, and MySQL.",
            is_active=True,
        )
        student.set_password(student_password)
        db.session.add(student)
        db.session.flush()

        # Seed realistic sample interview history & resume analysis for charts
        now = datetime.now(timezone.utc)
        sample_sessions = [
            ("React & Frontend Core", "Technical", "React.js", 72.0, 6),
            ("Behavioral Leadership Round", "HR", "Conflict Resolution", 79.0, 4),
            ("Flask & MySQL Backend", "Technical", "MySQL & Databases", 84.5, 2),
            ("Full-Stack System & HR Mix", "Mixed", "System Design", 88.0, 1),
        ]
        for idx, (title, itype, topic, score, days_ago) in enumerate(sample_sessions):
            started = now - timedelta(days=days_ago)
            sess = InterviewSession(
                user_id=student.id,
                title=title,
                target_role="Full-Stack Developer",
                interview_type=itype,
                difficulty="Intermediate",
                topic=topic,
                mode="mock",
                status="completed",
                total_questions=2,
                answered_questions=2,
                overall_score=score,
                duration_seconds=420 + idx * 60,
                summary_feedback=f"Solid {itype} performance on {topic} with clear communication and steady score growth.",
                started_at=started,
                completed_at=started + timedelta(minutes=8),
            )
            db.session.add(sess)
            db.session.flush()

            db.session.add(
                InterviewAnswer(
                    session_id=sess.id,
                    question_index=0,
                    question_text=f"Explain core trade-offs and best practices in {topic}.",
                    category="HR" if itype == "HR" else "Technical",
                    topic=topic,
                    difficulty="Intermediate",
                    user_answer="Outlined key architecture principles, trade-offs, and a real project outcome.",
                    score=score,
                    clarity_score=min(96.0, score + 3),
                    accuracy_score=score - 1,
                    depth_score=score - 2,
                    communication_score=min(95.0, score + 4),
                    strengths_json=["Clear structure", "Practical real-world context"],
                    improvements_json=["Include concrete latency or scale metrics"],
                    model_answer="Frame constraints first, compare two alternatives, and quantify the outcome.",
                    follow_up_question=f"How would your {topic} choice change at 10x scale?",
                    time_spent_seconds=210,
                    is_demo_fallback=False,
                    evaluated_at=started + timedelta(minutes=4),
                )
            )
            db.session.add(
                InterviewAnswer(
                    session_id=sess.id,
                    question_index=1,
                    question_text=f"Describe a challenging edge case you solved involving {topic}.",
                    category="Technical" if itype != "HR" else "HR",
                    topic=topic,
                    difficulty="Intermediate",
                    user_answer="Walked through root-cause analysis, mitigation steps, and regression tests added.",
                    score=score,
                    clarity_score=score + 1,
                    accuracy_score=score + 1,
                    depth_score=score - 1,
                    communication_score=score + 2,
                    strengths_json=["Methodical debugging approach", "Highlighted prevention"],
                    improvements_json=["Quantify time saved or reliability gained"],
                    model_answer="Detail symptoms, diagnostic tooling, fix trade-offs, and preventive guardrails.",
                    follow_up_question="What monitoring alert would catch this earlier?",
                    time_spent_seconds=210,
                    is_demo_fallback=False,
                    evaluated_at=started + timedelta(minutes=8),
                )
            )

        db.session.add(
            ResumeAnalysis(
                user_id=student.id,
                file_name="Alex_Rivera_Resume.pdf",
                target_role="Full-Stack Developer",
                job_description="Seeking Full-Stack Engineer skilled in React, Python Flask, MySQL, and REST APIs.",
                resume_excerpt="Alex Rivera — Full-Stack Developer experienced in React, Tailwind CSS, Python Flask, MySQL...",
                ats_score=82.0,
                role_match_score=85.0,
                detected_skills_json=["React.js", "Tailwind CSS", "Python", "Flask", "MySQL", "REST APIs", "Git"],
                missing_skills_json=["Docker", "CI/CD Pipelines", "Redis Caching", "Automated Load Testing"],
                section_feedback_json=[
                    {"section": "Summary", "status": "Strong", "feedback": "Clear role focus and core stack."},
                    {"section": "Experience", "status": "Needs Polish", "feedback": "Add more latency/throughput metrics."},
                    {"section": "Skills", "status": "Strong", "feedback": "Well grouped by frontend, backend, and database."},
                ],
                bullet_improvements_json=[
                    {
                        "original": "Built backend endpoints in Flask for student dashboard.",
                        "improved": "Engineered 18 RESTful Flask + MySQL endpoints with indexed queries, cutting p95 latency by 34%.",
                    }
                ],
                tailored_questions_json=[
                    "How did you optimize your MySQL queries for the student dashboard?",
                    "Walk through how you structured JWT authentication in your Flask project.",
                    "How do you manage state and API error boundaries in React?",
                    "What would you containerize first if deploying your stack with Docker?",
                ],
                overall_summary="Strong match for Full-Stack roles. Adding deployment/CI keywords and quantified metrics will boost ATS ranking.",
                is_demo_fallback=False,
            )
        )

    db.session.commit()
