@echo off
title InterviewMate AI

cd /d "C:\Users\Dell\OneDrive\Desktop\AI_Projects\InterviewMate-AI"

echo Starting InterviewMate AI...

start "Backend" cmd /k "cd /d backend && venv\Scripts\activate && python run.py"

timeout /t 5 /nobreak >nul

start "Frontend" cmd /k "cd /d frontend && npm run dev"

timeout /t 5 /nobreak >nul

start http://localhost:5173

echo InterviewMate AI Started!
pause