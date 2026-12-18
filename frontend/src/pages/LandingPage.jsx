import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  FileSearch,
  MessageSquareCode,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const FEATURES = [
  {
    icon: Sparkles,
    title: "AI Question Generator",
    desc: "Generate tailored Technical and HR questions calibrated to your target role, stack, and experience level.",
  },
  {
    icon: BrainCircuit,
    title: "Timed Mock Interviews",
    desc: "Simulate real interview rounds with live timers, optional voice dictation, and multi-question sessions.",
  },
  {
    icon: CheckCircle2,
    title: "Rubric Answer Evaluation",
    desc: "Receive instant Gemini AI scoring across accuracy, clarity, depth, and communication with model rewrites.",
  },
  {
    icon: FileSearch,
    title: "ATS Resume Analyzer",
    desc: "Upload PDF or DOCX resumes to uncover keyword gaps, bullet upgrades, and resume-specific interview questions.",
  },
  {
    icon: BarChart3,
    title: "Performance Analytics",
    desc: "Track score progression, Technical vs. HR balance, and topic mastery with interactive charts.",
  },
  {
    icon: ShieldCheck,
    title: "Role-Based Admin Portal",
    desc: "Manage curated question banks, monitor platform readiness metrics, and oversee student accounts.",
  },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-md shadow-brand-600/25">
              <MessageSquareCode className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-extrabold text-slate-900">
              InterviewMate <span className="text-brand-600">AI</span>
            </span>
          </Link>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"
              >
                Go to Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-brand-600/20 hover:bg-brand-700"
                >
                  Get Started Free
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-b from-brand-50/60 via-white to-white py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3.5 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-200/70">
              <Sparkles className="h-3.5 w-3.5" />
              Powered by Google Gemini AI
            </span>
            <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Master Technical &amp; HR Interviews with{" "}
              <span className="bg-gradient-to-r from-brand-600 to-violet-600 bg-clip-text text-transparent">
                Real-Time AI Coaching
              </span>
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
              Practice role-specific mock interviews, receive structured rubric evaluations, optimize
              your resume for ATS screening, and track your readiness score over time.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                to={isAuthenticated ? "/dashboard" : "/register"}
                className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand-600/25 transition hover:bg-brand-700"
              >
                {isAuthenticated ? "Open Student Dashboard" : "Start Practicing Now"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              >
                Sign In to Account
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Everything You Need to Land Your Next Offer
          </h2>
          <p className="mt-3 text-sm text-slate-600">
            Built for students, career switchers, and software professionals preparing for
            competitive interviews.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md"
              >
                <div className="inline-flex rounded-xl bg-brand-50 p-3 text-brand-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-slate-100 bg-slate-50 py-8 text-center text-xs text-slate-500">
        InterviewMate AI &mdash; React, Tailwind CSS, Python Flask, MySQL &amp; Google Gemini API
      </footer>
    </div>
  );
}
