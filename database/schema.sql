-- InterviewMate AI - MySQL 8.0 Database Schema
-- Run: mysql -u root -p < database/schema.sql

CREATE DATABASE IF NOT EXISTS interviewmate_ai
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE interviewmate_ai;

-- 1. Users Table (Students & Admins)
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student', 'admin') NOT NULL DEFAULT 'student',
  target_role VARCHAR(120) NOT NULL DEFAULT 'Full-Stack Developer',
  experience_level ENUM('Fresher', 'Junior', 'Mid-Level', 'Senior') NOT NULL DEFAULT 'Junior',
  bio TEXT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role_active (role, is_active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Question Bank (Curated + AI-generated saved questions)
CREATE TABLE IF NOT EXISTS question_bank (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  created_by BIGINT UNSIGNED NULL,
  title VARCHAR(255) NOT NULL,
  question_text TEXT NOT NULL,
  category ENUM('Technical', 'HR') NOT NULL,
  topic VARCHAR(100) NOT NULL,
  target_role VARCHAR(120) NOT NULL DEFAULT 'Software Engineer',
  difficulty ENUM('Beginner', 'Intermediate', 'Advanced') NOT NULL DEFAULT 'Intermediate',
  hints_json JSON NULL,
  sample_answer TEXT NULL,
  key_concepts_json JSON NULL,
  source ENUM('curated', 'ai_generated') NOT NULL DEFAULT 'curated',
  is_public TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_qb_category_diff (category, difficulty),
  KEY idx_qb_role_topic (target_role, topic),
  CONSTRAINT fk_qb_created_by FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Interview Sessions
CREATE TABLE IF NOT EXISTS interview_sessions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  target_role VARCHAR(120) NOT NULL,
  interview_type ENUM('Technical', 'HR', 'Mixed') NOT NULL,
  difficulty ENUM('Beginner', 'Intermediate', 'Advanced') NOT NULL DEFAULT 'Intermediate',
  topic VARCHAR(120) NULL,
  mode ENUM('mock', 'practice') NOT NULL DEFAULT 'mock',
  status ENUM('in_progress', 'completed') NOT NULL DEFAULT 'in_progress',
  total_questions INT UNSIGNED NOT NULL DEFAULT 0,
  answered_questions INT UNSIGNED NOT NULL DEFAULT 0,
  overall_score DECIMAL(5,2) NULL,
  duration_seconds INT UNSIGNED NOT NULL DEFAULT 0,
  summary_feedback TEXT NULL,
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  KEY idx_sessions_user_status (user_id, status),
  KEY idx_sessions_started_at (started_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Interview Answers & AI Evaluations
CREATE TABLE IF NOT EXISTS interview_answers (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  session_id BIGINT UNSIGNED NOT NULL,
  question_index INT UNSIGNED NOT NULL DEFAULT 0,
  question_text TEXT NOT NULL,
  category ENUM('Technical', 'HR') NOT NULL,
  topic VARCHAR(100) NOT NULL,
  difficulty ENUM('Beginner', 'Intermediate', 'Advanced') NOT NULL DEFAULT 'Intermediate',
  user_answer TEXT NULL,
  score DECIMAL(5,2) NULL,
  clarity_score DECIMAL(5,2) NULL,
  accuracy_score DECIMAL(5,2) NULL,
  depth_score DECIMAL(5,2) NULL,
  communication_score DECIMAL(5,2) NULL,
  strengths_json JSON NULL,
  improvements_json JSON NULL,
  model_answer TEXT NULL,
  follow_up_question TEXT NULL,
  time_spent_seconds INT UNSIGNED NOT NULL DEFAULT 0,
  is_demo_fallback TINYINT(1) NOT NULL DEFAULT 0,
  evaluated_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_answers_session_idx (session_id, question_index),
  KEY idx_answers_category (category),
  CONSTRAINT fk_answers_session FOREIGN KEY (session_id) REFERENCES interview_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Resume Analyses
CREATE TABLE IF NOT EXISTS resume_analyses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  target_role VARCHAR(120) NOT NULL,
  job_description TEXT NULL,
  resume_excerpt TEXT NULL,
  ats_score DECIMAL(5,2) NOT NULL,
  role_match_score DECIMAL(5,2) NOT NULL,
  detected_skills_json JSON NULL,
  missing_skills_json JSON NULL,
  section_feedback_json JSON NULL,
  bullet_improvements_json JSON NULL,
  tailored_questions_json JSON NULL,
  overall_summary TEXT NOT NULL,
  is_demo_fallback TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_resume_user_created (user_id, created_at),
  CONSTRAINT fk_resume_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Bookmarked Questions
CREATE TABLE IF NOT EXISTS bookmarked_questions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  question_id BIGINT UNSIGNED NOT NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_question (user_id, question_id),
  CONSTRAINT fk_bookmark_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_bookmark_question FOREIGN KEY (question_id) REFERENCES question_bank(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
