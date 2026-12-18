import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  BookOpen,
  BrainCircuit,
  CheckCircle2,
  FileSearch,
  History,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import {
  Alert,
  Badge,
  Card,
  EmptyState,
  LoadingSpinner,
  ScoreRing,
  StatCard,
} from "../../components/common";
import {
  CategoryComparisonChart,
  ScoreTrendChart,
} from "../../components/charts/PerformanceCharts";
import { useAuth } from "../../context/AuthContext";
import api, { getErrorMessage } from "../../services/api";

export default function StudentDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    api
      .get("/analytics/student")
      .then((res) => {
        if (mounted) setData(res.data);
      })
      .catch((err) => {
        if (mounted) setError(getErrorMessage(err, "Failed to load dashboard metrics."));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Loading your interview dashboard..." />;

  const kpis = data?.kpis || {};
  const recentSessions = data?.recent_sessions || [];

  return (
    <div className="space-y-6">
      {error && <Alert type="error">{error}</Alert>}

      {/* Hero Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-brand-950 to-brand-900 p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-brand-200">
              <Sparkles className="h-3.5 w-3.5" />
              {user?.target_role} &bull; {user?.experience_level}
            </span>
            <h1 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">
              Welcome back, {user?.full_name?.split(" ")[0] || "Candidate"}!
            </h1>
            <p className="mt-2 text-sm text-slate-300">
              Sharpen your Technical and HR answers with AI-powered rubric scoring, resume
              optimization, and realistic mock rounds.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                to="/mock-interview"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-brand-50"
              >
                <BrainCircuit className="h-4 w-4 text-brand-600" />
                Start Mock Interview
              </Link>
              <Link
                to="/resume-analyzer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                <FileSearch className="h-4 w-4" />
                Analyze Resume
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-center rounded-2xl bg-white/95 px-6 py-4 text-slate-900 shadow-md">
            <ScoreRing score={kpis.readiness_score || 0} size={108} label="Interview Readiness" />
          </div>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Mock Interviews"
          value={kpis.completed_interviews ?? 0}
          hint={`${kpis.total_interviews ?? 0} total sessions started`}
          icon={BrainCircuit}
          tone="brand"
        />
        <StatCard
          label="Average Score"
          value={`${kpis.average_score ?? 0}%`}
          hint="Across completed sessions"
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          label="Questions Answered"
          value={kpis.questions_answered ?? 0}
          hint="Evaluated by AI rubric"
          icon={CheckCircle2}
          tone="sky"
        />
        <StatCard
          label="Latest Resume ATS"
          value={kpis.latest_ats_score ? `${kpis.latest_ats_score}%` : "N/A"}
          hint={`${kpis.resumes_analyzed ?? 0} resume(s) analyzed`}
          icon={Award}
          tone="violet"
        />
      </div>

      {/* Quick Launchpad */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            to: "/questions",
            icon: Sparkles,
            title: "Generate Questions",
            desc: "AI-tailored Technical & HR prompts",
            color: "text-brand-600 bg-brand-50",
          },
          {
            to: "/prep-hub",
            icon: BookOpen,
            title: "Technical & HR Prep",
            desc: "STAR builder & topic drills",
            color: "text-violet-600 bg-violet-50",
          },
          {
            to: "/resume-analyzer",
            icon: FileSearch,
            title: "Resume Analyzer",
            desc: "ATS score & bullet rewrites",
            color: "text-emerald-600 bg-emerald-50",
          },
          {
            to: "/performance",
            icon: TrendingUp,
            title: "Deep Analytics",
            desc: "Track topic mastery over time",
            color: "text-sky-600 bg-sky-50",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="group flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-brand-300 hover:shadow-md"
            >
              <div className="flex items-center gap-3.5">
                <div className={`rounded-xl p-2.5 ${item.color}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.desc}</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
            </Link>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Score Progression" subtitle="Your interview performance trend over recent sessions">
          <ScoreTrendChart data={data?.score_trend || []} />
        </Card>
        <Card
          title="Technical vs. HR Breakdown"
          subtitle="Average rubric scores across evaluated answers"
        >
          <CategoryComparisonChart data={data?.category_breakdown || []} />
        </Card>
      </div>

      {/* Recent Interviews */}
      <Card
        title="Recent Interview Sessions"
        subtitle="Jump back into an active session or review AI feedback"
        action={
          <Link
            to="/history"
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:text-brand-700"
          >
            View All History
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        {recentSessions.length === 0 ? (
          <EmptyState
            icon={History}
            title="No interview sessions yet"
            description="Launch your first AI mock interview or quick practice round to track your progress."
            action={
              <Link
                to="/mock-interview"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
              >
                Start First Mock Interview
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {recentSessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-bold text-slate-900">{s.title}</p>
                    <Badge>{s.interview_type}</Badge>
                    <Badge>{s.difficulty}</Badge>
                    <Badge>{s.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {s.answered_questions}/{s.total_questions} answered &bull;{" "}
                    {s.started_at ? new Date(s.started_at).toLocaleDateString() : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {s.overall_score !== null && (
                    <span className="rounded-xl bg-slate-100 px-3 py-1 text-sm font-extrabold text-slate-900">
                      {s.overall_score}%
                    </span>
                  )}
                  <Link
                    to={s.status === "in_progress" ? `/mock-interview?session=${s.id}` : `/history?session=${s.id}`}
                    className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {s.status === "in_progress" ? "Resume" : "View Report"}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
