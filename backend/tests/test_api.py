import io


def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "ok"
    assert data["database_connected"] is True


def test_register_validation_and_role_security(client):
    # Invalid email
    res = client.post(
        "/api/auth/register",
        json={"full_name": "Jane Doe", "email": "not-an-email", "password": "Password1"},
    )
    assert res.status_code == 400

    # Weak password
    res = client.post(
        "/api/auth/register",
        json={"full_name": "Jane Doe", "email": "jane@example.com", "password": "short"},
    )
    assert res.status_code == 400

    # Valid registration — attempts to escalate role='admin' must be ignored
    res = client.post(
        "/api/auth/register",
        json={
            "full_name": "Jane Doe",
            "email": "jane@example.com",
            "password": "StrongPassword1",
            "target_role": "Backend Engineer",
            "experience_level": "Mid-Level",
            "role": "admin",
        },
    )
    assert res.status_code == 201
    payload = res.get_json()
    assert payload["user"]["role"] == "student"
    assert "access_token" in payload

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Jane Duplicate",
            "email": "jane@example.com",
            "password": "StrongPassword1",
        },
    )
    assert dup.status_code == 409


def test_profile_and_password_change(client, student_headers):
    res = client.put(
        "/api/auth/profile",
        headers=student_headers,
        json={"target_role": "Staff Backend Engineer", "experience_level": "Senior"},
    )
    assert res.status_code == 200
    assert res.get_json()["user"]["target_role"] == "Staff Backend Engineer"

    pw_res = client.put(
        "/api/auth/change-password",
        headers=student_headers,
        json={"current_password": "StudentPass123!", "new_password": "NewStudentPass99!"},
    )
    assert pw_res.status_code == 200


def test_question_bank_and_ai_generation(client, student_headers):
    bank = client.get("/api/questions", headers=student_headers)
    assert bank.status_code == 200
    questions = bank.get_json()["questions"]
    assert len(questions) >= 5

    # Toggle bookmark on and off
    qid = questions[0]["id"]
    bm = client.post(f"/api/questions/{qid}/bookmark", headers=student_headers)
    assert bm.status_code == 201
    assert bm.get_json()["is_bookmarked"] is True

    bm_off = client.post(f"/api/questions/{qid}/bookmark", headers=student_headers)
    assert bm_off.status_code == 200
    assert bm_off.get_json()["is_bookmarked"] is False

    # AI Question generation (uses TestingConfig fallback)
    gen = client.post(
        "/api/questions/generate",
        headers=student_headers,
        json={
            "target_role": "Full-Stack Developer",
            "category": "Technical",
            "difficulty": "Intermediate",
            "topic": "Flask & MySQL",
            "count": 3,
            "save_to_bank": True,
        },
    )
    assert gen.status_code == 200
    assert len(gen.get_json()["questions"]) == 3


def test_mock_interview_full_lifecycle(client, student_headers):
    create_res = client.post(
        "/api/interviews/sessions",
        headers=student_headers,
        json={
            "target_role": "Backend Engineer",
            "interview_type": "Mixed",
            "difficulty": "Intermediate",
            "topic": "APIs",
            "question_count": 2,
            "source": "ai",
        },
    )
    assert create_res.status_code == 201
    session = create_res.get_json()["session"]
    assert session["total_questions"] == 2
    first_answer_id = session["answers"][0]["id"]

    # Submit answer
    ans_res = client.post(
        f"/api/interviews/sessions/{session['id']}/answer",
        headers=student_headers,
        json={
            "answer_id": first_answer_id,
            "user_answer": "I design REST APIs with idempotency keys, proper HTTP status codes, and indexed MySQL queries reducing p95 latency by 30%.",
            "time_spent_seconds": 90,
        },
    )
    assert ans_res.status_code == 200
    evaluated = ans_res.get_json()["answer"]
    assert evaluated["score"] > 0
    assert len(evaluated["strengths"]) >= 1

    # Complete session
    comp_res = client.post(
        f"/api/interviews/sessions/{session['id']}/complete",
        headers=student_headers,
        json={"duration_seconds": 180},
    )
    assert comp_res.status_code == 200
    completed = comp_res.get_json()["session"]
    assert completed["status"] == "completed"
    assert completed["overall_score"] > 0

    # Verify analytics reflect session
    ana = client.get("/api/analytics/student", headers=student_headers)
    assert ana.status_code == 200
    assert ana.get_json()["kpis"]["completed_interviews"] >= 1


def test_resume_analyzer_multipart_and_json(client, student_headers):
    # JSON text analysis
    res = client.post(
        "/api/resumes/analyze",
        headers=student_headers,
        json={
            "target_role": "Full-Stack Developer",
            "resume_text": "Experienced Python Flask and React.js engineer. Built MySQL REST APIs serving 10,000 daily users with Docker and Git.",
            "job_description": "Looking for Python, React, MySQL, and CI/CD experience.",
        },
    )
    assert res.status_code == 201
    analysis = res.get_json()["analysis"]
    assert analysis["ats_score"] > 0
    assert "Python" in analysis["detected_skills"]

    # Multipart TXT upload
    txt_bytes = io.BytesIO(
        b"Senior Backend Engineer skilled in Python, Flask, MySQL, Docker, AWS, and automated testing."
    )
    up_res = client.post(
        "/api/resumes/analyze",
        headers=student_headers,
        data={
            "target_role": "Backend Engineer",
            "file": (txt_bytes, "resume.txt"),
        },
        content_type="multipart/form-data",
    )
    assert up_res.status_code == 201

    list_res = client.get("/api/resumes", headers=student_headers)
    assert list_res.status_code == 200
    assert len(list_res.get_json()["analyses"]) >= 2


def test_admin_rbac_and_management(client, student_headers, admin_headers):
    # Student must be blocked from admin endpoints
    forbidden = client.get("/api/admin/overview", headers=student_headers)
    assert forbidden.status_code == 403

    # Admin overview
    ov = client.get("/api/admin/overview", headers=admin_headers)
    assert ov.status_code == 200
    assert ov.get_json()["kpis"]["total_users"] >= 2

    # Admin create and delete question
    created = client.post(
        "/api/admin/questions",
        headers=admin_headers,
        json={
            "title": "Database Sharding Strategies",
            "question_text": "Compare range-based sharding vs consistent hashing in distributed MySQL clusters.",
            "category": "Technical",
            "topic": "Distributed Systems",
            "target_role": "Senior Backend Engineer",
            "difficulty": "Advanced",
        },
    )
    assert created.status_code == 201
    qid = created.get_json()["question"]["id"]

    deleted = client.delete(f"/api/admin/questions/{qid}", headers=admin_headers)
    assert deleted.status_code == 200


def test_gemini_error_sanitization_redacts_api_keys(app):
    from app.services.gemini_service import _sanitize_error

    with app.app_context():
        app.config["GEMINI_API_KEY"] = "AIzaSyTestSecretKey1234567890ABCDEFG"
        leaked = RuntimeError(
            "HTTP 403 failed with key=AIzaSyTestSecretKey1234567890ABCDEFG and header x-goog-api-key: SecretTokenXYZ"
        )
        sanitized = _sanitize_error(leaked)
        assert "AIzaSyTestSecretKey1234567890ABCDEFG" not in sanitized
        assert "SecretTokenXYZ" not in sanitized
        assert "[REDACTED]" in sanitized

