import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Mic,
  MicOff,
  Play,
  Send,
  Sparkles,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  LoadingSpinner,
  ScoreRing,
} from "../../components/common";
import { useAuth } from "../../context/AuthContext";
import api, { getErrorMessage } from "../../services/api";

export default function MockInterviewPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const sessionIdParam = searchParams.get("session");
  const typeParam = searchParams.get("type");

  // Setup state
  const [targetRole, setTargetRole] = useState(user?.target_role || "Full-Stack Developer");
  const [interviewType, setInterviewType] = useState(
    ["Technical", "HR", "Mixed"].includes(typeParam) ? typeParam : "Mixed"
  );
  const [difficulty, setDifficulty] = useState("Intermediate");
  const [topic, setTopic] = useState("");
  const [questionCount, setQuestionCount] = useState(4);
  const [source, setSource] = useState("ai");
  const [perQuestionLimitSec, setPerQuestionLimitSec] = useState(180);

  // Active session state
  const [session, setSession] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answerDraft, setAnswerDraft] = useState("");
  const [elapsedSec, setElapsedSec] = useState(0);
  const [questionStartSec, setQuestionStartSec] = useState(0);

  // Status
  const [loading, setLoading] = useState(Boolean(sessionIdParam));
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState("");

  // Optional browser speech-to-text dictation
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const speechSupported =
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    if (!sessionIdParam) {
      setSession(null);
      setError("");
      setLoading(false);
      return;
    }
    let mounted = true;
    setLoading(true);
    api
      .get(`/interviews/sessions/${sessionIdParam}`)
      .then((res) => {
        if (!mounted) return;
        const loaded = res.data.session;
        setSession(loaded);
        const firstUnanswered = (loaded.answers || []).findIndex((a) => !a.user_answer);
        const nextIdx = firstUnanswered >= 0 ? firstUnanswered : 0;
        setCurrentIndex(nextIdx);
        setAnswerDraft(loaded.answers?.[nextIdx]?.user_answer || "");
      })
      .catch((err) => {
        if (mounted) setError(getErrorMessage(err, "Could not load interview session."));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [sessionIdParam]);

  // Session live timer
  useEffect(() => {
    if (!session || session.status === "completed") return;
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [session]);

  const formatDuration = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleStartSession = async (e) => {
    e.preventDefault();
    setError("");
    if (!targetRole.trim()) {
      setError("Target role is required.");
      return;
    }
    setStarting(true);
    try {
      const res = await api.post("/interviews/sessions", {
        target_role: targetRole.trim(),
        interview_type: interviewType,
        difficulty,
        topic: topic.trim(),
        question_count: Number(questionCount),
        source,
      });
      const created = res.data.session;
      setSession(created);
      setCurrentIndex(0);
      setAnswerDraft("");
      setElapsedSec(0);
      setQuestionStartSec(0);
      setSearchParams({ session: String(created.id) });
    } catch (err) {
      setError(getErrorMessage(err, "Failed to start mock interview session."));
    } finally {
      setStarting(false);
    }
  };

  const goToQuestion = (idx) => {
    if (!session?.answers?.[idx]) return;
    setCurrentIndex(idx);
    setAnswerDraft(session.answers[idx].user_answer || "");
    setQuestionStartSec(elapsedSec);
    setError("");
  };

  const toggleSpeech = () => {
    if (!speechSupported) return;
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = "en-US";
    rec.continuous = true;
    rec.interimResults = false;
    rec.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript + " ";
      }
      setAnswerDraft((prev) => `${prev ? `${prev.trim()} ` : ""}${transcript.trim()}`);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  const handleSubmitAnswer = async (e) => {
    e.preventDefault();
    const currentQ = session?.answers?.[currentIndex];
    if (!currentQ) return;

    if (answerDraft.trim().length < 5) {
      setError("Please write at least 5 characters before submitting your answer.");
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
    }

    setSubmitting(true);
    setError("");
    try {
      const timeSpent = Math.max(5, elapsedSec - questionStartSec);
      const res = await api.post(`/interviews/sessions/${session.id}/answer`, {
        answer_id: currentQ.id,
        user_answer: answerDraft.trim(),
        time_spent_seconds: timeSpent,
      });

      const updatedAns = res.data.answer;
      setSession((prev) => ({
        ...prev,
        ...res.data.session,
        answers: prev.answers.map((a) => (a.id === updatedAns.id ? updatedAns : a)),
      }));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to evaluate answer."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteSession = async () => {
    if (!session) return;
    setCompleting(true);
    setError("");
    try {
      const res = await api.post(`/interviews/sessions/${session.id}/complete`, {
        duration_seconds: elapsedSec,
      });
      setSession(res.data.session);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to complete interview session."));
    } finally {
      setCompleting(false);
    }
  };

  const resetToNew = () => {
    setSession(null);
    setSearchParams({});
    setElapsedSec(0);
    setAnswerDraft("");
    setError("");
  };

  if (loading) return <LoadingSpinner label="Loading mock interview room..." />;

  // 1. Setup Screen
  if (!session) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Mock Interview Simulator
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure a realistic Technical, HR, or Mixed interview round with real-time AI scoring.
          </p>
        </div>

        {error && (
          <Alert type="error" onClose={() => setError("")}>
            {error}
          </Alert>
        )}

        <Card title="Interview Setup" subtitle="Customize your simulation parameters">
          <form onSubmit={handleStartSession} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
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
                <label className="label-base">Focus Topic (Optional)</label>
                <input
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. System Design, React, Leadership"
                  className="input-base"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="label-base">Interview Type</label>
                <select
                  value={interviewType}
                  onChange={(e) => setInterviewType(e.target.value)}
                  className="input-base"
                >
                  <option value="Technical">Technical</option>
                  <option value="HR">HR / Behavioral</option>
                  <option value="Mixed">Mixed (Technical + HR)</option>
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
                <label className="label-base">Questions (1–8)</label>
                <select
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="input-base"
                >
                  {[2, 3, 4, 5, 6, 8].map((n) => (
                    <option key={n} value={n}>
                      {n} Questions
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label-base">Question Source</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  className="input-base"
                >
                  <option value="ai">Fresh AI-Generated Questions (Gemini)</option>
                  <option value="bank">Curated Question Bank</option>
                </select>
              </div>
              <div>
                <label className="label-base">Target Pace per Question</label>
                <select
                  value={perQuestionLimitSec}
                  onChange={(e) => setPerQuestionLimitSec(Number(e.target.value))}
                  className="input-base"
                >
                  <option value={0}>Untimed</option>
                  <option value={120}>2 Minutes / Question</option>
                  <option value={180}>3 Minutes / Question</option>
                  <option value={300}>5 Minutes / Question</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <Button type="submit" size="lg" loading={starting} icon={Play}>
                Start Mock Interview
              </Button>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  // 2. Final Scorecard View
  if (session.status === "completed") {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Badge tone="emerald">Completed</Badge>
              <Badge>{session.interview_type}</Badge>
              <Badge>{session.difficulty}</Badge>
            </div>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
              {session.title}
            </h1>
          </div>
          <div className="flex gap-3">
            <Link
              to="/performance"
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              View Analytics
            </Link>
            <Button onClick={resetToNew} icon={BrainCircuit}>
              New Mock Interview
            </Button>
          </div>
        </div>

        <Card>
          <div className="flex flex-col items-center gap-6 sm:flex-row">
            <ScoreRing score={session.overall_score || 0} size={112} label="Final Score" />
            <div className="flex-1 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Award className="h-4 w-4 text-brand-600" />
                AI Interview Summary Feedback
              </div>
              <p className="text-sm leading-relaxed text-slate-600">{session.summary_feedback}</p>
              <p className="text-xs text-slate-400">
                Answered {session.answered_questions} of {session.total_questions} questions &bull;
                Duration {formatDuration(session.duration_seconds || 0)}
              </p>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Question-by-Question Breakdown
          </h2>
          {(session.answers || []).map((ans, idx) => (
            <Card key={ans.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-700">
                    Q{idx + 1}
                  </span>
                  <Badge>{ans.category}</Badge>
                  <Badge tone="slate">{ans.topic}</Badge>
                </div>
                <span className="rounded-xl bg-brand-50 px-3 py-1 text-sm font-extrabold text-brand-700">
                  {ans.score !== null ? `${ans.score}%` : "Skipped"}
                </span>
              </div>
              <p className="mt-3 text-sm font-bold text-slate-900">{ans.question_text}</p>
              {ans.user_answer && (
                <div className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                  <p className="font-bold text-slate-900">Your Answer:</p>
                  <p className="mt-1 whitespace-pre-wrap">{ans.user_answer}</p>
                </div>
              )}
              {ans.model_answer && (
                <div className="mt-3 rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-950">
                  <p className="font-bold">Model Answer:</p>
                  <p className="mt-1">{ans.model_answer}</p>
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // 3. Active Interview Room
  const answers = session.answers || [];
  const currentQ = answers[currentIndex];
  const questionElapsed = Math.max(0, elapsedSec - questionStartSec);
  const paceExceeded = perQuestionLimitSec > 0 && questionElapsed > perQuestionLimitSec;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{session.interview_type}</Badge>
            <Badge>{session.difficulty}</Badge>
            <span className="text-xs font-semibold text-slate-500">
              Question {currentIndex + 1} of {answers.length}
            </span>
          </div>
          <h1 className="mt-1 font-display text-xl font-extrabold text-slate-900 sm:text-2xl">
            {session.title}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold ${
              paceExceeded ? "bg-rose-50 text-rose-700" : "bg-white text-slate-700 ring-1 ring-slate-200"
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{formatDuration(elapsedSec)}</span>
          </div>
          <Button
            variant="success"
            loading={completing}
            onClick={handleCompleteSession}
            icon={CheckCircle2}
          >
            Finish Interview
          </Button>
        </div>
      </div>

      {/* Progress Dots */}
      <div className="flex flex-wrap gap-2">
        {answers.map((a, i) => {
          const answered = a.score !== null;
          const active = i === currentIndex;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => goToQuestion(i)}
              className={`flex h-9 min-w-[2.5rem] items-center justify-center rounded-xl px-3 text-xs font-bold transition ${
                active
                  ? "bg-brand-600 text-white shadow-sm"
                  : answered
                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              Q{i + 1}
              {answered ? ` (${Math.round(a.score)}%)` : ""}
            </button>
          );
        })}
      </div>

      {error && (
        <Alert type="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      {currentQ && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge>{currentQ.category}</Badge>
                  <Badge tone="slate">{currentQ.topic}</Badge>
                </div>
                {speechSupported && (
                  <Button
                    size="sm"
                    variant={listening ? "danger" : "outline"}
                    icon={listening ? MicOff : Mic}
                    onClick={toggleSpeech}
                  >
                    {listening ? "Stop Dictation" : "Voice Dictation"}
                  </Button>
                )}
              </div>

              <h2 className="mt-4 font-display text-lg font-bold leading-snug text-slate-900">
                {currentQ.question_text}
              </h2>

              <form onSubmit={handleSubmitAnswer} className="mt-5 space-y-4">
                <div>
                  <label className="label-base">Your Response</label>
                  <textarea
                    rows={8}
                    value={answerDraft}
                    onChange={(e) => setAnswerDraft(e.target.value)}
                    placeholder={
                      currentQ.category === "HR"
                        ? "Structure using STAR: Situation, Task, Action, and measurable Result..."
                        : "Explain your architecture, edge cases, complexity, or code trade-offs..."
                    }
                    className="input-base"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentIndex === 0}
                      icon={ArrowLeft}
                      onClick={() => goToQuestion(currentIndex - 1)}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={currentIndex >= answers.length - 1}
                      onClick={() => goToQuestion(currentIndex + 1)}
                    >
                      Next
                      <ArrowRight className="ml-1 h-4 w-4" />
                    </Button>
                  </div>

                  <Button type="submit" loading={submitting} icon={Send}>
                    {currentQ.score !== null ? "Re-submit & Evaluate" : "Submit Answer"}
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          <div className="lg:col-span-5">
            <Card
              title="Live AI Evaluation"
              subtitle="Instant Gemini rubric breakdown after submitting"
            >
              {submitting ? (
                <LoadingSpinner label="Evaluating your response..." />
              ) : currentQ.score === null ? (
                <div className="py-10 text-center">
                  <Sparkles className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-700">
                    Submit your answer to receive feedback
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    You&apos;ll see your overall score, strengths, gaps, and a model rewrite.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <ScoreRing score={currentQ.score} size={86} label="Question Score" />
                    <div className="grid flex-1 grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg bg-slate-50 p-2.5">
                        <span className="text-slate-500">Accuracy</span>
                        <p className="font-bold text-slate-900">{currentQ.accuracy_score}%</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2.5">
                        <span className="text-slate-500">Clarity</span>
                        <p className="font-bold text-slate-900">{currentQ.clarity_score}%</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2.5">
                        <span className="text-slate-500">Depth</span>
                        <p className="font-bold text-slate-900">{currentQ.depth_score}%</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-2.5">
                        <span className="text-slate-500">Comm.</span>
                        <p className="font-bold text-slate-900">{currentQ.communication_score}%</p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-emerald-50/70 p-3 text-xs text-emerald-950">
                    <p className="font-bold">Strengths</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      {currentQ.strengths?.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-amber-50/70 p-3 text-xs text-amber-950">
                    <p className="font-bold">Improvements</p>
                    <ul className="mt-1 list-disc space-y-1 pl-4">
                      {currentQ.improvements?.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-brand-50/60 p-3 text-xs leading-relaxed text-slate-800">
                    <p className="font-bold text-brand-900">Model Answer</p>
                    <p className="mt-1">{currentQ.model_answer}</p>
                    {currentQ.follow_up_question && (
                      <p className="mt-2 font-semibold text-brand-800">
                        Follow-up: {currentQ.follow_up_question}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
