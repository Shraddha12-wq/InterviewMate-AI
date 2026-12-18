import os
from app import create_app
from app.extensions import db
from app.utils.seed import seed_curated_questions, seed_demo_accounts

app = create_app()

if __name__ == "__main__":
    with app.app_context():
        try:
            db.create_all()
            if os.getenv("AUTO_SEED_DEMO", "false").lower() == "true":
                seed_demo_accounts()
            else:
                seed_curated_questions()
        except Exception as exc:
            print(f"[Startup Warning] Could not auto-initialize database: {exc}")

    port = int(os.getenv("PORT", "5000"))
    debug = os.getenv("FLASK_ENV", "development") == "development"
    app.run(host="0.0.0.0", port=port, debug=debug)
