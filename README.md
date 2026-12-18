# InterviewMate AI

**InterviewMate AI** is a full-stack, AI-powered interview preparation platform built with **React.js**, **Tailwind CSS**, **Python Flask**, **MySQL**, and the **Google Gemini API** (`google-genai` SDK).

It empowers students and job seekers to prepare for **Technical** and **HR / Behavioral** interviews through AI-generated questions, timed mock interview rooms, rubric-based answer evaluations, ATS resume analysis, performance analytics charts, and an administrative management portal.

---

## Core Features

1. **Secure User Registration & Login**
   - JWT authentication (`Flask-JWT-Extended`), salted password hashing (`Werkzeug`), input validation, and role-based access control (`student` & `admin`).
2. **Student Dashboard**
   - Personalized interview readiness ring, KPI summary cards, score trend & category breakdown charts, quick-launch actions, and recent interview history.
3. **AI-Generated Interview Questions & Curated Question Bank**
   - Generate Technical, HR, or Mixed interview questions using Google Gemini (`gemini-4-hydrogen`) structured JSON outputs, reveal hints & model answers, bookmark questions, or convert them directly into a mock interview.
4. **Technical & HR Interview Prep Hub**
   - Structured topic drills for React, Python/Flask, MySQL, and System Design alongside an interactive **STAR Method Builder** for HR behavioral storytelling.
5. **Mock Interview Simulator**
   - Configure role, difficulty, question count, and pacing timer; optionally dictate answers via browser Web Speech API; receive instant question-by-question AI evaluations and a final coaching summary.
6. **AI-Based Answer Evaluation**
   - Multi-dimensional scoring (Overall, Accuracy, Clarity, Depth, Communication), specific strengths, actionable improvements, exemplary model answer rewrites, and realistic follow-up questions.
7. **AI Resume Analyzer & ATS Optimizer**
   - Upload **PDF**, **DOCX**, or **TXT** resumes (or paste text) with an optional job description to receive ATS & role-match scores, detected vs. missing keywords, section feedback, bullet point rewrites, and resume-tailored interview questions.
8. **Performance Tracking with Interactive Charts**
   - Recharts visualizations for score progression over time, Technical vs. HR dimension comparison, and topic mastery leaderboards.
9. **Interview History**
   - Searchable, filterable session archive with expandable evaluation scorecards.
10. **Admin Dashboard**
    - Role-protected console with platform KPIs, score distribution & volume charts, user management (suspend/activate/role toggle), and curated question bank CRUD.
11. **Responsive Mobile & Desktop UI**
    - Collapsible mobile navigation drawer, sticky header, and responsive Tailwind CSS grid layouts.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 18, Vite, React Router v6, Tailwind CSS, Recharts, Lucide Icons, Axios |
| **Backend** | Python, Flask, Flask-JWT-Extended, Flask-SQLAlchemy, Flask-CORS, Pydantic |
| **Database** | MySQL 8.0 (`PyMySQL` + normalized InnoDB schema) |
| **AI Engine** | Google Gemini API (`google-genai` >= 3.8.0, Interactions API with `gemini-4-hydrogen`) |
| **Resume Parsing** | `pypdf`, `python-docx`, and native Gemini inline document analysis |

---

## Project Structure

```text
InterviewMate-AI/
├── .env.example
├── .gitignore
├── README.md
├── database/
│   ├── schema.sql               # MySQL 8.0 DDL (users, question_bank, sessions, answers, resumes, bookmarks)
│   └── seed.sql                 # Sample curated Technical & HR questions
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── run.py
│   ├── app/
│   │   ├── __init__.py          # Flask app factory & CLI commands (init-db, seed-db)
│   │   ├── config.py
│   │   ├── extensions.py
│   │   ├── models/              # SQLAlchemy ORM models
│   │   ├── routes/              # auth, questions, interviews, resumes, analytics, admin, health
│   │   ├── services/            # Gemini Interactions API + structured Pydantic schemas
│   │   └── utils/               # Validators, RBAC decorators, seed helpers
│   └── tests/                   # Pytest API test suite
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── tailwind.config.js
    └── src/
        ├── components/          # Reusable UI (Button, Card, Modal, ScoreRing, Charts, Layout)
        ├── context/             # AuthContext
        ├── pages/               # Landing, Auth, Student & Admin pages
        └── services/            # Axios API client
```

---

## Setup & Installation

### 1. Prerequisites
- **Python 3.10+**
- **Node.js 18+** and **npm**
- **MySQL Server 8.0+**
- **Google Gemini API Key** ([Google AI Studio](https://aistudio.google.com/))

### 2. Configure MySQL Database

Log into MySQL and execute the schema and curated question seed:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

### 3. Backend Setup

```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS/Linux:
# source venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` with your real credentials (never commit `.env`):
- `SECRET_KEY` and `JWT_SECRET_KEY` (long random strings)
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`
- `GEMINI_API_KEY` (your Google Gemini API key)

Initialize tables and optional demo accounts:

```bash
flask --app run init-db
flask --app run seed-db
python run.py
```

The Flask API will run at `http://localhost:5000`.

> **Note:** If you want to test the UI offline without a MySQL server or Gemini API key, you can set `USE_SQLITE_FALLBACK=true` and `ENABLE_DEMO_AI_FALLBACK=true` in `backend/.env` for local development only.

### 4. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The React app will run at `http://localhost:5173`.

---

## Running Automated Tests

Run the backend pytest suite (uses isolated in-memory SQLite testing config):

```bash
cd backend
pytest -v
```

Build the production frontend bundle:

```bash
cd frontend
npm run build
```

---

## Security Practices

- Passwords are hashed using `Werkzeug` salted hashing (`generate_password_hash` / `check_password_hash`) and never stored or returned in plaintext.
- Public registration strictly enforces `role = "student"` and ignores client-supplied role fields.
- All protected endpoints require valid JWT Bearer tokens, and admin endpoints verify `role == "admin"` and active account status.
- `.env` files, virtual environments, database files, and uploaded documents are excluded via `.gitignore`.
- API keys (`GEMINI_API_KEY`) live strictly on the Flask backend and are never exposed to the React client.
