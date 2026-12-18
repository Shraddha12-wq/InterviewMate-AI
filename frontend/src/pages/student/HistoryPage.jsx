import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Clock, Eye, History, Search, Trash2 } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSpinner,
  Modal,
  ScoreRing,
} from "../../components/common";
import api, { getErrorMessage } from "../../services/api";

export default function HistoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSessionId = searchParams.get("session");

  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [selectedSession, setSelectedSession] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const fetchSessions = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get("/interviews/sessions", {
        params: {
          search: search || undefined,
          interview_type: typeFilter || undefined,
          status: statusFilter || undefined,
        },
      });
      setSessions(res.data.sessions || []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load interview history."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSessions();
  }, [typeFilter, statusFilter]);

  const openReport = async (id) => {
    setLoadingDetail(true);
    try {
      const res = await api.get(`/interviews/sessions/${id}`);
      setSelectedSession(res.data.session);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load session report."));
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (initialSessionId) {
      openReport(initialSessionId);
    }
  }, [initialSessionId]);

  const handleDelete = async (id) => {
    try {
      await api.delete(`/interviews/sessions/${id}`);
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (selectedSession?.id === id) setSelectedSession(null);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete session."));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">Interview History</h1>
        <p className="mt-1 text-sm text-slate-500">
          Review past mock interviews, AI scores, and model answers to track your growth.
        </p>
      </div>

      {error && (
        <Alert type="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      <Card>
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchSessions()}
              placeholder="Search by title, role, or topic..."
              className="input-base pl-10"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="input-base"
          >
            <option value="">All Types</option>
            <option value="Technical">Technical</option>
            <option value="HR">HR</option>
            <option value="Mixed">Mixed</option>
          </select>
          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-base"
            >
              <option value="">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="in_progress">In Progress</option>
            </select>
            <Button variant="outline" onClick={fetchSessions}>
              Go
            </Button>
          </div>
        </div>
      </Card>

      {loading ? (
        <LoadingSpinner label="Loading interview history..." />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={History}
          title="No interview records found"
          description="Start a mock interview or practice drill to build your history."
          action={
            <Link
              to="/mock-interview"
              className="inline-flex rounded-xl bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              Start Mock Interview
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => (
            <Card key={s.id} bodyClassName="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{s.title}</h3>
                    <Badge>{s.interview_type}</Badge>
                    <Badge>{s.difficulty}</Badge>
                    <Badge>{s.status}</Badge>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>{s.target_role}</span>
                    <span>&bull;</span>
                    <span>
                      {s.answered_questions}/{s.total_questions} answered
                    </span>
                    <span>&bull;</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {Math.round((s.duration_seconds || 0) / 60)} min
                    </span>
                    <span>&bull;</span>
                    <span>{s.started_at ? new Date(s.started_at).toLocaleString() : ""}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  {s.overall_score !== null && (
                    <span className="rounded-xl bg-brand-50 px-3 py-1.5 text-sm font-extrabold text-brand-700">
                      {s.overall_score}%
                    </span>
                  )}
                  {s.status === "in_progress" ? (
                    <Link
                      to={`/mock-interview?session=${s.id}`}
                      className="rounded-xl bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                    >
                      Resume
                    </Link>
                  ) : (
                    <Button size="sm" variant="outline" icon={Eye} onClick={() => openReport(s.id)}>
                      Report
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(s.id)}
                    aria-label="Delete session"
                    className="rounded-xl border border-slate-200 p-2 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Detailed Session Report Modal */}
      <Modal
        isOpen={Boolean(selectedSession) || loadingDetail}
        onClose={() => {
          setSelectedSession(null);
          if (searchParams.get("session")) setSearchParams({});
        }}
        title={selectedSession?.title || "Interview Report"}
        subtitle={
          selectedSession
            ? `${selectedSession.target_role} • ${selectedSession.interview_type} • ${selectedSession.difficulty}`
            : ""
        }
        size="xl"
      >
        {loadingDetail ? (
          <LoadingSpinner label="Loading detailed report..." />
        ) : (
          selectedSession && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-6 rounded-2xl bg-slate-50 p-4">
                <ScoreRing score={selectedSession.overall_score || 0} size={90} label="Session Score" />
                <div className="flex-1 text-xs leading-relaxed text-slate-700">
                  <p className="font-bold text-slate-900">Summary Coaching</p>
                  <p className="mt-1">{selectedSession.summary_feedback || "No summary recorded."}</p>
                </div>
              </div>

              {(selectedSession.answers || []).map((ans, idx) => (
                <div key={ans.id} className="rounded-2xl border border-slate-200 p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">Q{idx + 1}</span>
                      <Badge>{ans.category}</Badge>
                      <Badge tone="slate">{ans.topic}</Badge>
                    </div>
                    <span className="font-extrabold text-brand-700">
                      {ans.score !== null ? `${ans.score}%` : "Unanswered"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-bold text-slate-900">{ans.question_text}</p>
                  {ans.user_answer && (
                    <div className="mt-2.5 rounded-xl bg-slate-50 p-3 text-slate-700">
                      <strong>Your Answer:</strong> {ans.user_answer}
                    </div>
                  )}
                  {ans.model_answer && (
                    <div className="mt-2 rounded-xl bg-emerald-50/70 p-3 text-emerald-950">
                      <strong>Model Answer:</strong> {ans.model_answer}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )
        )}
      </Modal>
    </div>
  );
}
