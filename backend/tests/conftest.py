import pytest
from app import create_app
from app.config import TestingConfig
from app.extensions import db
from app.utils.seed import seed_demo_accounts


@pytest.fixture()
def app():
    application = create_app(TestingConfig)
    with application.app_context():
        db.create_all()
        seed_demo_accounts()
        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


def _auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def student_headers(client):
    res = client.post(
        "/api/auth/login",
        json={"email": "alex.student@interviewmate.ai", "password": "StudentPass123!"},
    )
    assert res.status_code == 200
    return _auth_header(res.get_json()["access_token"])


@pytest.fixture()
def admin_headers(client):
    res = client.post(
        "/api/auth/login",
        json={"email": "admin@interviewmate.ai", "password": "AdminPass123!"},
    )
    assert res.status_code == 200
    return _auth_header(res.get_json()["access_token"])
