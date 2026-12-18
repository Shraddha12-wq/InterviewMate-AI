import React, { useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  FileSearch,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  LoadingSpinner,
  Modal,
  StatCard,
} from "../../components/common";
import {
  AdminDistributionChart,
  AdminVolumeChart,
} from "../../components/charts/PerformanceCharts";
import { useAuth } from "../../context/AuthContext";
import api, { getErrorMessage } from "../../services/api";

const EMPTY_Q = {
  title: "",
  question_text: "",
  category: "Technical",
  topic: "",
  target_role: "Software Engineer",
  difficulty: "Intermediate",
  sample_answer: "",
  hints_text: "",
};

export default function AdminDashboardPage() {
  const { user: currentUser } = useAuth();

  const [tab, setTab] = useState("overview"); // overview | users | questions
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  // Question Modal
  const [qModalOpen, setQModalOpen] = useState(false);
  const [editingQ, setEditingQ] = useState(null);
  const [qForm, setQForm] = useState(EMPTY_Q);
  const [savingQ, setSavingQ] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    setError("");
    try {
      const [ovRes, uRes, qRes] = await Promise.all([
        api.get("/admin/overview"),
        api.get("/admin/users"),
        api.get("/admin/questions"),
      ]);
      setOverview(ovRes.data);
      setUsers(uRes.data.users || []);
      setQuestions(qRes.data.questions || []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load admin console."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const fetchUsers = async () => {
    try {
      const res = await api.get("/admin/users", { params: { search: userSearch || undefined } });
      setUsers(res.data.users || []);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to filter users."));
    }
  };

  const toggleUserStatus = async (target) => {
    setError("");
    setMsg("");
    try {
      const res = await api.patch(`/admin/users/${target.id}`, {
        is_active: !target.is_active,
      });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, ...res.data.user } : u)));
      setMsg(`Updated account status for ${target.full_name}.`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update user."));
    }
  };

  const toggleUserRole = async (target) => {
    setError("");
    setMsg("");
    const nextRole = target.role === "admin" ? "student" : "admin";
    try {
      const res = await api.patch(`/admin/users/${target.id}`, { role: nextRole });
      setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, ...res.data.user } : u)));
      setMsg(`Changed ${target.full_name}'s role to ${nextRole}.`);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to change user role."));
    }
  };

  const openCreateModal = () => {
    setEditingQ(null);
    setQForm(EMPTY_Q);
    setQModalOpen(true);
  };

  const openEditModal = (q) => {
    setEditingQ(q);
    setQForm({
      title: q.title,
      question_text: q.question_text,
      category: q.category,
      topic: q.topic,
      target_role: q.target_role,
      difficulty: q.difficulty,
      sample_answer: q.sample_answer || "",
      hints_text: (q.hints || []).join("\n"),
    });
    setQModalOpen(true);
  };

  const handleSaveQuestion = async (e) => {
    e.preventDefault();
    setError("");
    if (qForm.title.trim().length < 3 || qForm.question_text.trim().length < 10 || !qForm.topic.trim()) {
      setError("Title, question text (10+ chars), and topic are required.");
      return;
    }

    const payload = {
      title: qForm.title.trim(),
      question_text: qForm.question_text.trim(),
      category: qForm.category,
      topic: qForm.topic.trim(),
      target_role: qForm.target_role.trim(),
      difficulty: qForm.difficulty,
      sample_answer: qForm.sample_answer.trim(),
      hints: qForm.hints_text
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
    };

    setSavingQ(true);
    try {
      if (editingQ) {
        const res = await api.put(`/admin/questions/${editingQ.id}`, payload);
        setQuestions((prev) => prev.map((item) => (item.id === editingQ.id ? res.data.question : item)));
        setMsg("Question updated.");
      } else {
        const res = await api.post("/admin/questions", payload);
        setQuestions((prev) => [res.data.question, ...prev]);
        setMsg("New curated question added.");
      }
      setQModalOpen(false);
    } catch (err) {
      setError(getErrorMessage(err, "Could not save question."));
    } finally {
      setSavingQ(false);
    }
  };

  const handleDeleteQuestion = async (id) => {
    try {
      await api.delete(`/admin/questions/${id}`);
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      setMsg("Question deleted from bank.");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete question."));
    }
  };

  if (loading) return <LoadingSpinner label="Loading Admin Dashboard..." />;

  const kpis = overview?.kpis || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-violet-600" />
            <h1 className="font-display text-2xl font-extrabold text-slate-900">Admin Dashboard</h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Platform analytics, user administration, and curated question bank management.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          {[
            ["overview", "Overview & Charts"],
            ["users", `Users (${users.length})`],
            ["questions", `Question Bank (${questions.length})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                tab === key ? "bg-violet-600 text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <Alert type="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {msg && (
        <Alert type="success" onClose={() => setMsg("")}>
          {msg}
        </Alert>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Users"
          value={kpis.total_users ?? 0}
          hint={`${kpis.active_students ?? 0} active students`}
          icon={Users}
          tone="violet"
        />
        <StatCard
          label="Mock Interviews"
          value={kpis.total_sessions ?? 0}
          hint={`${kpis.completed_sessions ?? 0} completed`}
          icon={Activity}
          tone="brand"
        />
        <StatCard
          label="Platform Avg Score"
          value={`${kpis.avg_platform_score ?? 0}%`}
          hint={`${kpis.total_answers_evaluated ?? 0} answers evaluated`}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          label="Resumes & Questions"
          value={`${kpis.total_resumes ?? 0} / ${kpis.total_questions ?? 0}`}
          hint="Resumes analyzed / Bank items"
          icon={FileSearch}
          tone="sky"
        />
      </div>

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Score Distribution" subtitle="Completed interview scores across the platform">
              <AdminDistributionChart data={overview?.score_distribution || []} />
            </Card>
            <Card title="Interview Session Volume" subtitle="Recent mock interview activity by date">
              <AdminVolumeChart data={overview?.session_volume || []} />
            </Card>
          </div>

          <Card title="Top Practiced Target Roles">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(overview?.top_roles || []).map((r) => (
                <div
                  key={r.role}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3"
                >
                  <span className="text-sm font-semibold text-slate-800">{r.role}</span>
                  <Badge tone="brand">{r.count} sessions</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === "users" && (
        <Card
          title="User Management"
          subtitle="Monitor activity, toggle access, or manage roles"
          action={
            <div className="flex gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && fetchUsers()}
                  placeholder="Search users..."
                  className="input-base py-1.5 pl-9 text-xs"
                />
              </div>
              <Button size="sm" variant="outline" onClick={fetchUsers}>
                Filter
              </Button>
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="pb-3">User</th>
                  <th className="pb-3">Role</th>
                  <th className="pb-3">Target Role</th>
                  <th className="pb-3">Sessions</th>
                  <th className="pb-3">Avg Score</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3">
                      <p className="font-bold text-slate-900">{u.full_name}</p>
                      <p className="text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3">
                      <Badge>{u.role}</Badge>
                    </td>
                    <td className="py-3 text-slate-700">{u.target_role}</td>
                    <td className="py-3 font-semibold text-slate-800">{u.sessions_count ?? 0}</td>
                    <td className="py-3 font-semibold text-slate-800">
                      {u.avg_score !== null && u.avg_score !== undefined ? `${u.avg_score}%` : "—"}
                    </td>
                    <td className="py-3">
                      <Badge tone={u.is_active ? "emerald" : "rose"}>
                        {u.is_active ? "Active" : "Suspended"}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      {u.id !== currentUser?.id ? (
                        <div className="inline-flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => toggleUserRole(u)}>
                            {u.role === "admin" ? "Make Student" : "Make Admin"}
                          </Button>
                          <Button
                            size="sm"
                            variant={u.is_active ? "danger" : "success"}
                            onClick={() => toggleUserStatus(u)}
                          >
                            {u.is_active ? "Suspend" : "Activate"}
                          </Button>
                        </div>
                      ) : (
                        <span className="text-[11px] font-semibold text-slate-400">Current Admin</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "questions" && (
        <Card
          title="Curated Question Bank"
          subtitle="Create, edit, or remove questions available to all students"
          action={
            <Button size="sm" icon={Plus} onClick={openCreateModal}>
              Add Question
            </Button>
          }
        >
          <div className="space-y-3">
            {questions.map((q) => (
              <div
                key={q.id}
                className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-slate-200/80 p-4"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <BookOpen className="h-4 w-4 text-brand-600" />
                    <span className="text-sm font-bold text-slate-900">{q.title}</span>
                    <Badge>{q.category}</Badge>
                    <Badge>{q.difficulty}</Badge>
                    <Badge tone="slate">{q.topic}</Badge>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">{q.question_text}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" icon={Pencil} onClick={() => openEditModal(q)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    icon={Trash2}
                    onClick={() => handleDeleteQuestion(q.id)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Modal
        isOpen={qModalOpen}
        onClose={() => setQModalOpen(false)}
        title={editingQ ? "Edit Curated Question" : "Add Curated Question"}
      >
        <form onSubmit={handleSaveQuestion} className="space-y-4">
          <div>
            <label className="label-base">Title</label>
            <input
              value={qForm.title}
              onChange={(e) => setQForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Microservices Circuit Breaker Pattern"
              className="input-base"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="label-base">Category</label>
              <select
                value={qForm.category}
                onChange={(e) => setQForm((p) => ({ ...p, category: e.target.value }))}
                className="input-base"
              >
                <option value="Technical">Technical</option>
                <option value="HR">HR</option>
              </select>
            </div>
            <div>
              <label className="label-base">Difficulty</label>
              <select
                value={qForm.difficulty}
                onChange={(e) => setQForm((p) => ({ ...p, difficulty: e.target.value }))}
                className="input-base"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="label-base">Topic</label>
              <input
                value={qForm.topic}
                onChange={(e) => setQForm((p) => ({ ...p, topic: e.target.value }))}
                placeholder="System Design"
                className="input-base"
              />
            </div>
          </div>

          <div>
            <label className="label-base">Target Role</label>
            <input
              value={qForm.target_role}
              onChange={(e) => setQForm((p) => ({ ...p, target_role: e.target.value }))}
              className="input-base"
            />
          </div>

          <div>
            <label className="label-base">Question Prompt</label>
            <textarea
              rows={3}
              value={qForm.question_text}
              onChange={(e) => setQForm((p) => ({ ...p, question_text: e.target.value }))}
              className="input-base"
            />
          </div>

          <div>
            <label className="label-base">Hints (one per line)</label>
            <textarea
              rows={2}
              value={qForm.hints_text}
              onChange={(e) => setQForm((p) => ({ ...p, hints_text: e.target.value }))}
              className="input-base text-xs"
            />
          </div>

          <div>
            <label className="label-base">Sample Model Answer</label>
            <textarea
              rows={3}
              value={qForm.sample_answer}
              onChange={(e) => setQForm((p) => ({ ...p, sample_answer: e.target.value }))}
              className="input-base text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setQModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingQ}>
              {editingQ ? "Update Question" : "Create Question"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
