import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  FileSearch,
  FileText,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingSpinner,
  ScoreRing,
} from "../../components/common";
import { useAuth } from "../../context/AuthContext";
import api, { getErrorMessage } from "../../services/api";

export default function ResumeAnalyzerPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [targetRole, setTargetRole] = useState(user?.target_role || "Full-Stack Developer");
  const [jobDescription, setJobDescription] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);

  const [analyses, setAnalyses] = useState([]);
  const [activeAnalysis, setActiveAnalysis] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    api
      .get("/resumes")
      .then((res) => {
        if (!mounted) return;
        const list = res.data.analyses || [];
        setAnalyses(list);
        if (list.length > 0) setActiveAnalysis(list[0]);
      })
      .catch((err) => {
        if (mounted) setError(getErrorMessage(err, "Failed to load resume history."));
      })
      .finally(() => {
        if (mounted) setLoadingHistory(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!["pdf", "docx", "txt"].includes(ext)) {
      setError("Please select a PDF, DOCX, or TXT file.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("File size must be under 10 MB.");
      return;
    }
    setError("");
    setSelectedFile(file);
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError("");
    if (!targetRole.trim()) {
      setError("Please enter your target role.");
      return;
    }
    if (!selectedFile && resumeText.trim().length < 40) {
      setError("Upload a PDF/DOCX/TXT file or paste at least 40 characters of resume text.");
      return;
    }

    setAnalyzing(true);
    try {
      let res;
      if (selectedFile) {
        const formData = new FormData();
        formData.append("file", selectedFile);
        formData.append("target_role", targetRole.trim());
        formData.append("job_description", jobDescription.trim());
        if (resumeText.trim()) formData.append("resume_text", resumeText.trim());
        res = await api.post("/resumes/analyze", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        res = await api.post("/resumes/analyze", {
          target_role: targetRole.trim(),
          job_description: jobDescription.trim(),
          resume_text: resumeText.trim(),
          file_name: `${targetRole.trim().replace(/\s+/g, "_")}_Resume.txt`,
        });
      }

      const created = res.data.analysis;
      setAnalyses((prev) => [created, ...prev]);
      setActiveAnalysis(created);
      setSelectedFile(null);
    } catch (err) {
      setError(getErrorMessage(err, "Resume analysis failed."));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/resumes/${id}`);
      const next = analyses.filter((a) => a.id !== id);
      setAnalyses(next);
      if (activeAnalysis?.id === id) {
        setActiveAnalysis(next[0] || null);
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to delete analysis."));
    }
  };

  const startMockFromResume = async () => {
    if (!activeAnalysis?.tailored_questions?.length) return;
    setAnalyzing(true);
    try {
      const payloadQuestions = activeAnalysis.tailored_questions.map((qText) => ({
        question_text: qText,
        category: "Technical",
        topic: activeAnalysis.target_role,
        difficulty: "Intermediate",
      }));
      const res = await api.post("/interviews/sessions", {
        title: `Resume Deep-Dive — ${activeAnalysis.target_role}`,
        target_role: activeAnalysis.target_role,
        interview_type: "Mixed",
        difficulty: "Intermediate",
        topic: "Resume Walkthrough",
        source: "custom",
        questions: payloadQuestions,
      });
      navigate(`/mock-interview?session=${res.data.session.id}`);
    } catch (err) {
      setError(getErrorMessage(err, "Could not launch mock interview from resume."));
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          AI Resume Analyzer &amp; ATS Optimizer
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Upload your PDF/DOCX resume or paste text to uncover ATS gaps, impact bullet rewrites,
          and tailored interview questions.
        </p>
      </div>

      {error && (
        <Alert type="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Upload + History */}
        <div className="space-y-6 lg:col-span-5">
          <Card title="Analyze Resume" subtitle="Supports PDF, DOCX, TXT or pasted content">
            <form onSubmit={handleAnalyze} className="space-y-4">
              <div>
                <label className="label-base">Target Role</label>
                <input
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Full-Stack Developer"
                  className="input-base"
                />
              </div>

              <div>
                <label className="label-base">Upload Resume File</label>
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-4 py-6 text-center transition hover:border-brand-400 hover:bg-brand-50/30">
                  <Upload className="h-6 w-6 text-brand-600" />
                  <span className="mt-2 text-xs font-semibold text-slate-700">
                    {selectedFile ? selectedFile.name : "Click to upload PDF, DOCX, or TXT"}
                  </span>
                  <span className="mt-0.5 text-[11px] text-slate-400">Max 10 MB</span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="label-base">Or Paste Resume Text</label>
                <textarea
                  rows={4}
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                  placeholder="Paste your resume summary, experience, and skills here..."
                  className="input-base text-xs"
                />
              </div>

              <div>
                <label className="label-base">Target Job Description (Optional)</label>
                <textarea
                  rows={3}
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste a JD to measure exact keyword alignment..."
                  className="input-base text-xs"
                />
              </div>

              <Button type="submit" loading={analyzing} className="w-full" icon={Sparkles}>
                Analyze Resume with Gemini
              </Button>
            </form>
          </Card>

          <Card title="Past Resume Scans" subtitle="Click any scan to review insights">
            {loadingHistory ? (
              <LoadingSpinner label="Loading scans..." />
            ) : analyses.length === 0 ? (
              <p className="text-xs text-slate-400">No resume analyses saved yet.</p>
            ) : (
              <div className="space-y-2">
                {analyses.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition ${
                      activeAnalysis?.id === item.id
                        ? "border-brand-500 bg-brand-50/50"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveAnalysis(item)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-bold text-slate-900">{item.file_name}</p>
                      <p className="truncate text-[11px] text-slate-500">
                        {item.target_role} &bull; ATS {item.ats_score}%
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete resume analysis"
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Detailed Report */}
        <div className="lg:col-span-7">
          {analyzing ? (
            <Card>
              <LoadingSpinner label="Gemini AI is auditing your resume for ATS & role match..." />
            </Card>
          ) : !activeAnalysis ? (
            <EmptyState
              icon={FileSearch}
              title="No resume report selected"
              description="Upload or paste your resume on the left to generate a full ATS & interview readiness report."
            />
          ) : (
            <div className="space-y-6">
              <Card
                title={activeAnalysis.file_name}
                subtitle={`Target Role: ${activeAnalysis.target_role}`}
                action={
                  activeAnalysis.is_demo_fallback && <Badge tone="amber">Demo Mode</Badge>
                }
              >
                <div className="flex flex-wrap items-center gap-8">
                  <ScoreRing score={activeAnalysis.ats_score} size={96} label="ATS Score" />
                  <ScoreRing
                    score={activeAnalysis.role_match_score}
                    size={96}
                    label="Role Match"
                  />
                  <div className="min-w-[200px] flex-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Executive Summary
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                      {activeAnalysis.overall_summary}
                    </p>
                  </div>
                </div>
              </Card>

              <div className="grid gap-6 sm:grid-cols-2">
                <Card title="Detected Skills">
                  <div className="flex flex-wrap gap-1.5">
                    {(activeAnalysis.detected_skills || []).map((sk) => (
                      <span
                        key={sk}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {sk}
                      </span>
                    ))}
                  </div>
                </Card>

                <Card title="Missing / Recommended Keywords">
                  <div className="flex flex-wrap gap-1.5">
                    {(activeAnalysis.missing_skills || []).map((sk) => (
                      <span
                        key={sk}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        {sk}
                      </span>
                    ))}
                  </div>
                </Card>
              </div>

              <Card title="Section-by-Section Feedback">
                <div className="space-y-3">
                  {(activeAnalysis.section_feedback || []).map((sec, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{sec.section}</span>
                        <Badge>{sec.status}</Badge>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{sec.feedback}</p>
                    </div>
                  ))}
                </div>
              </Card>

              <Card title="Impact Bullet Point Upgrades">
                <div className="space-y-4">
                  {(activeAnalysis.bullet_improvements || []).map((b, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-200/80 p-4 text-xs">
                      <p className="font-bold text-rose-700">Original:</p>
                      <p className="mt-0.5 text-slate-600">{b.original}</p>
                      <p className="mt-2.5 font-bold text-emerald-700">Recommended Rewrite:</p>
                      <p className="mt-0.5 font-medium text-slate-900">{b.improved}</p>
                    </div>
                  ))}
                </div>
              </Card>

              <Card
                title="Tailored Interview Questions From Your Resume"
                action={
                  <Button size="sm" icon={FileText} onClick={startMockFromResume}>
                    Practice as Mock Interview
                  </Button>
                }
              >
                <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
                  {(activeAnalysis.tailored_questions || []).map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
