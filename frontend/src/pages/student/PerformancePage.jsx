import React, { useEffect, useState } from "react";
import { Award, BarChart3, CheckCircle2, Target, TrendingUp } from "lucide-react";
import { Alert, Card, LoadingSpinner, StatCard } from "../../components/common";
import {
  CategoryComparisonChart,
  ScoreTrendChart,
  TopicMasteryChart,
} from "../../components/charts/PerformanceCharts";
import api, { getErrorMessage } from "../../services/api";

export default function PerformancePage() {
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
        if (mounted) setError(getErrorMessage(err, "Could not load performance analytics."));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) return <LoadingSpinner label="Crunching your performance metrics..." />;

  const kpis = data?.kpis || {};
  const breakdown = data?.category_breakdown || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900">
          Performance Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Visualize your interview score progression, Technical vs. HR dimensions, and topic mastery.
        </p>
      </div>

      {error && <Alert type="error">{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Readiness Index"
          value={`${kpis.readiness_score ?? 0}%`}
          hint="Combined interview + ATS"
          icon={Target}
          tone="brand"
        />
        <StatCard
          label="Interview Average"
          value={`${kpis.average_score ?? 0}%`}
          hint={`${kpis.completed_interviews ?? 0} completed rounds`}
          icon={TrendingUp}
          tone="emerald"
        />
        <StatCard
          label="Answers Evaluated"
          value={kpis.questions_answered ?? 0}
          hint="Across Technical & HR"
          icon={CheckCircle2}
          tone="sky"
        />
        <StatCard
          label="Resume ATS Score"
          value={kpis.latest_ats_score ? `${kpis.latest_ats_score}%` : "N/A"}
          hint="Latest resume audit"
          icon={Award}
          tone="violet"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Score Progression Over Time"
          subtitle="Track consistency across completed sessions"
        >
          <ScoreTrendChart data={data?.score_trend || []} />
        </Card>

        <Card
          title="Technical vs. HR Rubric Breakdown"
          subtitle="Accuracy, Clarity, Depth, and Communication comparison"
        >
          <CategoryComparisonChart data={breakdown} />
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card
          className="lg:col-span-7"
          title="Topic Mastery Leaderboard"
          subtitle="Average score across practiced subjects"
        >
          <TopicMasteryChart data={data?.topic_mastery || []} />
        </Card>

        <Card
          className="lg:col-span-5"
          title="Dimension Summary"
          subtitle="Category averages and practice volume"
        >
          <div className="space-y-4">
            {breakdown.map((b) => (
              <div key={b.category} className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-brand-600" />
                    <span className="text-sm font-bold text-slate-900">{b.category}</span>
                  </div>
                  <span className="text-sm font-extrabold text-brand-700">{b.average_score}%</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{b.count} question(s) evaluated</p>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div>Accuracy: <strong>{b.accuracy}%</strong></div>
                  <div>Clarity: <strong>{b.clarity}%</strong></div>
                  <div>Depth: <strong>{b.depth}%</strong></div>
                  <div>Comm.: <strong>{b.communication}%</strong></div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
