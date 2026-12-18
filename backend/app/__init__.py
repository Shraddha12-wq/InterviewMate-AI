import os
from flask import Flask, jsonify
from flask_cors import CORS
from app.config import Config
from app.extensions import db, jwt
from app.routes.admin import admin_bp
from app.routes.analytics import analytics_bp
from app.routes.auth import auth_bp
from app.routes.health import health_bp
from app.routes.interviews import interviews_bp
from app.routes.questions import questions_bp
from app.routes.resumes import resumes_bp


def create_app(config_class=Config) -> Flask:
    app = Flask(__name__)
    app.config.from_object(config_class)
    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    db.init_app(app)
    jwt.init_app(app)
    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    # Register API blueprints
    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(questions_bp)
    app.register_blueprint(interviews_bp)
    app.register_blueprint(resumes_bp)
    app.register_blueprint(analytics_bp)
    app.register_blueprint(admin_bp)

    @jwt.unauthorized_loader
    def missing_token(reason):
        return jsonify({"error": "Authentication token required."}), 401

    @jwt.invalid_token_loader
    def invalid_token(reason):
        return jsonify({"error": "Invalid or malformed authentication token."}), 401

    @jwt.expired_token_loader
    def expired_token(jwt_header, jwt_payload):
        return jsonify({"error": "Session expired. Please log in again."}), 401

    @app.errorhandler(413)
    def file_too_large(e):
        return jsonify({"error": "Uploaded file exceeds maximum size limit (10 MB)."}), 413

    @app.cli.command("init-db")
    def init_db_command():
        """Create all database tables."""
        with app.app_context():
            db.create_all()
        print("Database tables initialized.")

    @app.cli.command("seed-db")
    def seed_db_command():
        """Seed curated questions and optional dev demo accounts."""
        from app.utils.seed import seed_demo_accounts

        with app.app_context():
            db.create_all()
            seed_demo_accounts()
        print("Database seeded successfully.")

    return app
