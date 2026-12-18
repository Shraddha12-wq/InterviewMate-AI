import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookOpen, BrainCircuit, CheckCircle2, Code2, Sparkles, Users } from "lucide-react";
import { Alert, Badge, Button, Card, ScoreRing } from "../../components/common";
import { useAuth } from "../../context/AuthContext";
import api, { getErrorMessage } from "../../services/api";

const TECHNICAL_TRACKS = [
  {
    topic: "React.js & Frontend Architecture",
    difficulty: "Intermediate",
    prompt: "Explain how React reconciliation works, when to use useMemo/useCallback, and how to prevent unnecessary re-renders in large dashboards.",
    checklist: ["Virtual DOM & Fiber diffing", "Memoization trade-offs", "State colocation & code splitting"],
  },
  {
    topic: "Python, Flask & REST API Design",
    difficulty: "Intermediate",
    prompt: "How do you design idempotent REST APIs in Python Flask with proper status codes, JWT validation, and SQLAlchemy transaction safety?",
    checklist: ["Idempotency keys & HTTP verbs", "Auth middleware & error handling", "Connection pooling & query optimization"],
  },
  {
    topic: "MySQL Indexing & Transactions",
    difficulty: "Intermediate",
    prompt: "Explain ACID properties, isolation levels in MySQL InnoDB, and how composite B-Tree indexes optimize WHERE + ORDER BY queries.",
    checklist: ["ACID & MVCC", "Leftmost prefix index rule", "Deadlock mitigation"],
  },
  {
    topic: "System Design & Scalability",
    difficulty: "Advanced",
    prompt: "Design a URL shortener or rate-limited API service capable of 10,000 RPS with high availability and low p99 latency.",
    checklist: ["Caching strategy (Redis)", "Database sharding/partitioning", "Backpressure & rate limiting"],
  },
];

const HR_TRACKS = [
  {
    topic: "Conflict Resolution (STAR)",
    difficulty: "Intermediate",
    prompt: "Tell me about a time you disagreed with a teammate or product manager on an approach. How did you handle it and what was the outcome?",
    checklist: ["Situation & stakes", "Objective data & empathy", "Measurable final result"],
  },
  {
    topic: "Ownership & Production Failure",
    difficulty: "Beginner",
    prompt: "Describe a mistake or bug you introduced. How did you recover quickly and prevent it from happening again?",
    checklist: ["Direct accountability", "Calm incident response", "Systemic CI/test prevention"],
  },
  {
    topic: "Leadership Without Authority",
    difficulty: "Intermediate",
    prompt: "Share an example where you stepped up to align a cross-functional team or mentor peers during a critical sprint.",
    checklist: ["Proactive initiative", "Clear communication", "Team-wide impact"],
  },
  {
    topic: "Career Motivation & Culture Fit",
    difficulty: "Beginner",
    prompt: "Why are you targeting this role, what engineering culture helps you thrive, and where do you want to grow over the next year?",
    checklist: ["Role alignment", "Growth mindset", "Concrete company/stack interest"],
  },
];

export default function PrepHubPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState("Technical"); // Technical | HR
  const [selectedItem, setSelectedItem] = useState(TECHNICAL_TRACKS[0]);
  const [starBuilder, setStarBuilder] = useState({
    situation: "",
    task: "",
    action: "",
    result: "",
  });
  const [answerText, setAnswerText] = useState("");
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState(null);
  const [error, setError] = useState("");

  const tracks = mode === "Technical" ? TECHNICAL_TRACKS : HR_TRACKS;

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setSelectedItem(nextMode === "Technical" ? TECHNICAL_TRACKS[0] : HR_TRACKS[0]);
    setEvaluation(null);
    setAnswerText("");
    setError("");
  };

  const assembleStar = () => {
    const parts = [
      starBuilder.situation && `Situation: ${starBuilder.situation.trim()}`,
      starBuilder.task && `Task: ${starBuilder.task.trim()}`,
      starBuilder.action && `Action: ${starBuilder.action.trim()}`,
      starBuilder.result && `Result: ${starBuilder.result.trim()}`,
    ].filter(Boolean);
    setAnswerText(parts.join("\n\n"));
  };

  const handleEvaluate = async (e) => {
    e.preventDefault();
    setError("");
    if (answerText.trim().length < 10) {
      setError("Please write a response (at least 10 characters) for AI evaluation.");
      return;
    }
    setEvaluating(true);
    try {
      const res = await api.post("/interviews/evaluate-single", {
        question_text: selectedItem.prompt,
        user_answer: answerText.trim(),
        category: mode,
        topic: selectedItem.topic,
        difficulty: selectedItem.difficulty,
        target_role: user?.target_role || "Full-Stack Developer",
        save_history: true,
      });
      setEvaluation(res.data.evaluation);
    } catch (err) {
      setError(getErrorMessage(err, "Evaluation failed."));
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            Technical &amp; HR Interview Prep Hub
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Master core engineering concepts and behavioral STAR storytelling with guided drills.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => switchMode("Technical")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              mode === "Technical" ? "bg-brand-600 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Code2 className="h-4 w-4" />
            Technical Track
          </button>
          <button
            type="button"
            onClick={() => switchMode("HR")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              mode === "HR" ? "bg-violet-600 text-white" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Users className="h-4 w-4" />
            HR &amp; Behavioral Track
          </button>
        </div>
      </div>

      {error && (
        <Alert type="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Topic Selector */}
        <div className="space-y-3 lg:col-span-4">
          {tracks.map((item) => {
            const active = selectedItem.topic === item.topic;
            return (
              <button
                key={item.topic}
                type="button"
                onClick={() => {
                  setSelectedItem(item);
                  setEvaluation(null);
                  setError("");
                }}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  active
                    ? "border-brand-500 bg-brand-50/50 ring-2 ring-brand-500/15"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge>{mode}</Badge>
                  <Badge>{item.difficulty}</Badge>
                </div>
                <p className="mt-2 text-sm font-bold text-slate-900">{item.topic}</p>
                <p className="mt-1 line-clamp-2 text-xs text-slate-500">{item.prompt}</p>
              </button>
            );
          })}

          <Card className="bg-slate-900 text-white">
            <div className="flex items-center gap-2 text-brand-300">
              <BrainCircuit className="h-4 w-4" />
              <span className="text-xs font-bold uppercase tracking-wider">Ready for a Full Round?</span>
            </div>
            <p className="mt-2 text-xs text-slate-300">
              Launch a timed {mode} Mock Interview with 5 AI questions calibrated to {user?.target_role}.
            </p>
            <Button
              className="mt-4 w-full"
              variant="outline"
              onClick={() => navigate(`/mock-interview?type=${mode}`)}
            >
              Launch {mode} Mock Interview
            </Button>
          </Card>
        </div>

        {/* Right Practice Workspace */}
        <div className="space-y-6 lg:col-span-8">
          <Card
            title={selectedItem.topic}
            subtitle="Structured topic drill with instant Gemini rubric scoring"
            action={<Badge>{selectedItem.difficulty}</Badge>}
          >
            <div className="rounded-xl bg-slate-50 p-4 text-sm font-medium leading-relaxed text-slate-800">
              {selectedItem.prompt}
            </div>

            <div className="mt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Key Points Interviewers Look For
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {selectedItem.checklist.map((pt) => (
                  <span
                    key={pt}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    {pt}
                  </span>
                ))}
              </div>
            </div>

            {mode === "HR" && (
              <div className="mt-5 rounded-2xl border border-violet-100 bg-violet-50/40 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-violet-800">
                    <BookOpen className="mr-1.5 inline h-3.5 w-3.5" />
                    Optional STAR Method Builder
                  </p>
                  <Button size="sm" variant="outline" onClick={assembleStar}>
                    Insert into Answer
                  </Button>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {["situation", "task", "action", "result"].map((part) => (
                    <input
                      key={part}
                      value={starBuilder[part]}
                      onChange={(e) =>
                        setStarBuilder((prev) => ({ ...prev, [part]: e.target.value }))
                      }
                      placeholder={`${part.charAt(0).toUpperCase() + part.slice(1)}...`}
                      className="input-base text-xs"
                    />
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleEvaluate} className="mt-5 space-y-3">
              <label className="label-base">Your Practice Response</label>
              <textarea
                rows={6}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Type your structured response here..."
                className="input-base"
              />
              <div className="flex justify-end">
                <Button type="submit" loading={evaluating} icon={Sparkles}>
                  Evaluate My Answer
                </Button>
              </div>
            </form>
          </Card>

          {evaluation && (
            <Card title="AI Evaluation Scorecard" subtitle="Saved automatically to your Interview History">
              <div className="flex flex-wrap items-center gap-6">
                <ScoreRing score={evaluation.score} size={96} label="Overall Score" />
                <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ["Accuracy", evaluation.accuracy_score],
                    ["Clarity", evaluation.clarity_score],
                    ["Depth", evaluation.depth_score],
                    ["Communication", evaluation.communication_score],
                  ].map(([lbl, val]) => (
                    <div key={lbl} className="rounded-xl bg-slate-50 p-3">
                      <p className="text-[11px] font-semibold uppercase text-slate-500">{lbl}</p>
                      <p className="mt-1 text-lg font-extrabold text-slate-900">{val}%</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-emerald-50/70 p-4">
                  <p className="text-xs font-bold uppercase text-emerald-800">Strengths</p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-emerald-950">
                    {evaluation.strengths?.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-amber-50/70 p-4">
                  <p className="text-xs font-bold uppercase text-amber-800">Improvements</p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-amber-950">
                    {evaluation.improvements?.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-brand-50/60 p-4 text-xs leading-relaxed text-slate-800">
                <p className="font-bold text-brand-900">Model Answer Rewrite</p>
                <p className="mt-1">{evaluation.model_answer}</p>
                {evaluation.follow_up_question && (
                  <p className="mt-2.5 font-semibold text-brand-800">
                    Follow-up Question: {evaluation.follow_up_question}
                  </p>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
