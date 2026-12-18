import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bookmark,
  BrainCircuit,
  CheckCircle2,
  Eye,
  EyeOff,
  Lightbulb,
  Search,
  Send,
  Sparkles,
} from "lucide-react";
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
import { useAuth } from "../../context/AuthContext";
import api, { getErrorMessage } from "../../services/api";

export default function QuestionGeneratorPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState("generator"); // generator | bank
  const [targetRole, setTargetRole] = useState(user?.target_role || "Full-Stack Developer");
  const [category, setCategory] = useState("Technical");
  const [difficulty, setDifficulty] = useState("Intermediate");
  const [topic, setTopic] = useState("React & REST APIs");
  const [count, setCount] = useState(4);
  const [saveToBank, setSaveToBank] = useState(false);

  const [generatedQuestions, setGeneratedQuestions] = useState([]);
  const [isDemoFallback, setIsDemoFallback] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [bankQuestions, setBankQuestions] = useState([]);
  const [loadingBank, setLoadingBank] = useState(false);
  const [bankSearch, setBankSearch] = useState("");
  const [bankCategory, setBankCategory] = useState("");
  const [bankDifficulty, setBankDifficulty] = useState("");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  const [revealedHints, setRevealedHints] = useState({});
  const [revealedAnswers, setRevealedAnswers] = useState({});
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Quick Practice Evaluation Modal
  const [practiceQuestion, setPracticeQuestion] = useState(null);
  const [practiceAnswer, setPracticeAnswer] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [evalResult, setEvalResult] = useState(null);

  const fetchBank = async () => {
    setLoadingBank(true);
    try {
      const res = await api.get("/questions", {
        params: {
          search: bankSearch || undefined,
          category: bankCategory || undefined,
          difficulty: bankDifficulty || undefined,
          bookmarked_only: bookmarkedOnly ? "true" : undefined,
        },
      });
      setBankQuestions(res.data.questions || []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load question bank."));
    } finally {
      setLoadingBank(false);
    }
  };

  useEffect(() => {
    if (activeTab === "bank") {
      fetchBank();
    }
  }, [activeTab, bankCategory, bankDifficulty, bookmarkedOnly]);

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    if (!targetRole.trim()) {
      setError("Please specify a target role.");
      return;
    }

    setGenerating(true);
    try {
      const res = await api.post("/questions/generate", {
        target_role: targetRole.trim(),
        category,
        difficulty,
        topic: topic.trim(),
        count: Number(count),
        save_to_bank: saveToBank,
      });
      setGeneratedQuestions(res.data.questions || []);
      setIsDemoFallback(Boolean(res.data.is_demo_fallback));
      setRevealedHints({});
      setRevealedAnswers({});
      if (saveToBank) {
        setSuccessMsg("Generated questions were also saved to your Question Bank.");
      }
    } catch (err) {
      setError(getErrorMessage(err, "Failed to generate questions."));
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveQuestion = async (q) => {
    try {
      await api.post("/questions", { ...q, target_role: targetRole });
      setSuccessMsg(`Saved "${q.title}" to your bookmarked Question Bank.`);
    } catch (err) {
      setError(getErrorMessage(err, "Could not save question."));
    }
  };

  const handleToggleBookmark = async (id) => {
    try {
      const res = await api.post(`/questions/${id}/bookmark`);
      setBankQuestions((prev) =>
        prev.map((q) => (q.id === id ? { ...q, is_bookmarked: res.data.is_bookmarked } : q))
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to update bookmark."));
    }
  };

  const handleStartMockFromGenerated = async () => {
    if (!generatedQuestions.length) return;
    setGenerating(true);
    setError("");
    try {
      const res = await api.post("/interviews/sessions", {
        target_role: targetRole.trim(),
        interview_type: category,
        difficulty,
        topic: topic.trim(),
        source: "custom",
        questions: generatedQuestions,
      });
      navigate(`/mock-interview?session=${res.data.session.id}`);
    } catch (err) {
      setError(getErrorMessage(err, "Could not start mock interview."));
    } finally {
      setGenerating(false);
    }
  };

  const openPracticeModal = (q) => {
    setPracticeQuestion(q);
    setPracticeAnswer("");
    setEvalResult(null);
    setError("");
  };

  const handleEvaluatePractice = async (e) => {
    e.preventDefault();
    if (practiceAnswer.trim().length < 5) {
      setError("Please write at least a short answer before submitting.");
      return;
    }
    setEvaluating(true);
    setError("");
    try {
      const res = await api.post("/interviews/evaluate-single", {
        question_text: practiceQuestion.question_text,
        user_answer: practiceAnswer.trim(),
        category: practiceQuestion.category || "Technical",
        topic: practiceQuestion.topic || topic,
        difficulty: practiceQuestion.difficulty || difficulty,
        target_role: practiceQuestion.target_role || targetRole,
        save_history: true,
      });
      setEvalResult(res.data.evaluation);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to evaluate answer."));
    } finally {
      setEvaluating(false);
    }
  };

  const renderQuestionCard = (q, idx, isBank = false) => {
    const key = isBank ? `b-${q.id}` : `g-${idx}`;
    const showHint = Boolean(revealedHints[key]);
    const showAns = Boolean(revealedAnswers[key]);

    return (
      <Card key={key} className="transition hover:border-slate-300">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{q.category}</Badge>
              <Badge>{q.difficulty}</Badge>
              <Badge tone="slate">{q.topic}</Badge>
            </div>
            <h3 className="mt-2.5 text-base font-bold text-slate-900">{q.title}</h3>
          </div>
          {isBank ? (
            <button
              type="button"
              onClick={() => handleToggleBookmark(q.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                q.is_bookmarked
                  ? "border-brand-200 bg-brand-50 text-brand-700"
                  : "border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Bookmark className="mr-1 inline h-3.5 w-3.5" />
              {q.is_bookmarked ? "Bookmarked" : "Bookmark"}
            </button>
          ) : (
            <Button size="sm" variant="outline" icon={Bookmark} onClick={() => handleSaveQuestion(q)}>
              Save
            </Button>
          )}
        </div>

        <p className="mt-3 text-sm leading-relaxed text-slate-700">{q.question_text}</p>

        {q.key_concepts?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {q.key_concepts.map((c) => (
              <span
                key={c}
                className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
              >
                {c}
              </span>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
          <Button size="sm" icon={Send} onClick={() => openPracticeModal(q)}>
            Answer &amp; Get AI Score
          </Button>
          {q.hints?.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              icon={Lightbulb}
              onClick={() => setRevealedHints((p) => ({ ...p, [key]: !p[key] }))}
            >
              {showHint ? "Hide Hints" : "Show Hints"}
            </Button>
          )}
          {q.sample_answer && (
            <Button
              size="sm"
              variant="ghost"
              icon={showAns ? EyeOff : Eye}
              onClick={() => setRevealedAnswers((p) => ({ ...p, [key]: !p[key] }))}
            >
              {showAns ? "Hide Sample Answer" : "Reveal Sample Answer"}
            </Button>
          )}
        </div>

        {showHint && q.hints?.length > 0 && (
          <div className="mt-3 rounded-xl bg-amber-50/70 p-3 text-xs text-amber-900">
            <p className="font-bold">Interviewer Hints:</p>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              {q.hints.map((h, i) => (
                <li key={i}>{h}</li>
              ))}
            </ul>
          </div>
        )}

        {showAns && q.sample_answer && (
          <div className="mt-3 rounded-xl bg-emerald-50/70 p-3 text-xs leading-relaxed text-emerald-950">
            <p className="font-bold">Model Answer Outline:</p>
            <p className="mt-1">{q.sample_answer}</p>
          </div>
        )}
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            AI Question Generator &amp; Bank
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Generate fresh Technical &amp; HR questions with Gemini AI or practice curated prompts.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab("generator")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "generator"
                ? "bg-brand-600 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            AI Generator
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("bank")}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "bank"
                ? "bg-brand-600 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Question Bank
          </button>
        </div>
      </div>

      {error && (
        <Alert type="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {successMsg && (
        <Alert type="success" onClose={() => setSuccessMsg("")}>
          {successMsg}
        </Alert>
      )}
      {isDemoFallback && activeTab === "generator" && (
        <Alert type="warning" title="Demo Fallback Active">
          Gemini API key is not configured, so sample demo questions are displayed. Add{" "}
          <code>GEMINI_API_KEY</code> to <code>backend/.env</code> for live AI generation.
        </Alert>
      )}

      {activeTab === "generator" ? (
        <div className="space-y-6">
          <Card title="Configure Question Generation" subtitle="Tailor questions to your upcoming round">
            <form onSubmit={handleGenerate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="label-base">Target Role</label>
                <input
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  placeholder="e.g. Backend Engineer"
                  className="input-base"
                />
              </div>
              <div>
                <label className="label-base">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="input-base"
                >
                  <option value="Technical">Technical</option>
                  <option value="HR">HR / Behavioral</option>
                  <option value="Mixed">Mixed (Both)</option>
                </select>
              </div>
              <div>
                <label className="label-base">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                  className="input-base"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div>
                <label className="label-base">Topic / Stack</label>
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="React, SQL, Leadership..."
                  className="input-base"
                />
              </div>
              <div>
                <label className="label-base">Count (1–10)</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={count}
                  onChange={(e) => setCount(e.target.value)}
                  className="input-base"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2 lg:col-span-5">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                  <input
                    type="checkbox"
                    checked={saveToBank}
                    onChange={(e) => setSaveToBank(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                  Auto-save generated questions to my personal Question Bank
                </label>

                <div className="flex flex-wrap gap-3">
                  {generatedQuestions.length > 0 && (
                    <Button
                      variant="secondary"
                      icon={BrainCircuit}
                      onClick={handleStartMockFromGenerated}
                      disabled={generating}
                    >
                      Start Mock Interview with These
                    </Button>
                  )}
                  <Button type="submit" loading={generating} icon={Sparkles}>
                    Generate Questions
                  </Button>
                </div>
              </div>
            </form>
          </Card>

          {generating ? (
            <LoadingSpinner label="Gemini AI is crafting tailored interview questions..." />
          ) : generatedQuestions.length === 0 ? (
            <EmptyState
              icon={Sparkles}
              title="Ready to generate interview questions"
              description="Choose your role, category (Technical or HR), and topic above, then click Generate Questions."
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {generatedQuestions.map((q, idx) => renderQuestionCard(q, idx, false))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <Card>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  value={bankSearch}
                  onChange={(e) => setBankSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && fetchBank()}
                  placeholder="Search topic, title, role..."
                  className="input-base pl-10"
                />
              </div>
              <select
                value={bankCategory}
                onChange={(e) => setBankCategory(e.target.value)}
                className="input-base"
              >
                <option value="">All Categories</option>
                <option value="Technical">Technical</option>
                <option value="HR">HR / Behavioral</option>
              </select>
              <select
                value={bankDifficulty}
                onChange={(e) => setBankDifficulty(e.target.value)}
                className="input-base"
              >
                <option value="">All Difficulties</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600">
                  <input
                    type="checkbox"
                    checked={bookmarkedOnly}
                    onChange={(e) => setBookmarkedOnly(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-brand-600"
                  />
                  Bookmarked Only
                </label>
                <Button size="sm" variant="outline" onClick={fetchBank}>
                  Search
                </Button>
              </div>
            </div>
          </Card>

          {loadingBank ? (
            <LoadingSpinner label="Loading Question Bank..." />
          ) : bankQuestions.length === 0 ? (
            <EmptyState
              icon={Search}
              title="No matching questions"
              description="Try clearing filters or generate new AI questions for this topic."
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {bankQuestions.map((q, idx) => renderQuestionCard(q, idx, true))}
            </div>
          )}
        </div>
      )}

      {/* Quick Practice Answer & AI Evaluation Modal */}
      <Modal
        isOpen={Boolean(practiceQuestion)}
        onClose={() => setPracticeQuestion(null)}
        title={practiceQuestion?.title || "Practice Question"}
        subtitle={`${practiceQuestion?.category || ""} • ${practiceQuestion?.difficulty || ""} • ${
          practiceQuestion?.topic || ""
        }`}
        size="xl"
      >
        {practiceQuestion && (
          <div className="space-y-5">
            <div className="rounded-xl bg-slate-50 p-4 text-sm font-medium text-slate-800">
              {practiceQuestion.question_text}
            </div>

            <form onSubmit={handleEvaluatePractice} className="space-y-3">
              <label className="label-base">Your Answer</label>
              <textarea
                rows={5}
                value={practiceAnswer}
                onChange={(e) => setPracticeAnswer(e.target.value)}
                placeholder="Write your response as you would explain it in an interview..."
                className="input-base"
              />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPracticeQuestion(null)}>
                  Close
                </Button>
                <Button type="submit" loading={evaluating} icon={CheckCircle2}>
                  Evaluate with AI
                </Button>
              </div>
            </form>

            {evalResult && (
              <div className="space-y-4 border-t border-slate-100 pt-5">
                <div className="flex flex-wrap items-center gap-6 rounded-2xl bg-slate-50 p-4">
                  <ScoreRing score={evalResult.score} size={90} label="Overall Score" />
                  <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      ["Accuracy", evalResult.accuracy_score],
                      ["Clarity", evalResult.clarity_score],
                      ["Depth", evalResult.depth_score],
                      ["Communication", evalResult.communication_score],
                    ].map(([lbl, val]) => (
                      <div key={lbl} className="rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                        <p className="text-[11px] font-semibold uppercase text-slate-500">{lbl}</p>
                        <p className="mt-1 text-lg font-extrabold text-slate-900">{val}%</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl bg-emerald-50/70 p-4">
                    <h4 className="text-xs font-bold uppercase text-emerald-800">Strengths</h4>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-emerald-950">
                      {evalResult.strengths?.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl bg-amber-50/70 p-4">
                    <h4 className="text-xs font-bold uppercase text-amber-800">
                      Areas to Improve
                    </h4>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-amber-950">
                      {evalResult.improvements?.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-xl bg-brand-50/60 p-4 text-xs leading-relaxed text-slate-800">
                  <p className="font-bold text-brand-900">Suggested Model Answer</p>
                  <p className="mt-1">{evalResult.model_answer}</p>
                  {evalResult.follow_up_question && (
                    <p className="mt-3 font-semibold text-brand-800">
                      Likely Follow-up: {evalResult.follow_up_question}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
