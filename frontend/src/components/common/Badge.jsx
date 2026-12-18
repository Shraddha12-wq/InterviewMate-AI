import React from "react";

const TONES = {
  brand: "bg-brand-50 text-brand-700 ring-brand-200/70",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200/70",
  amber: "bg-amber-50 text-amber-700 ring-amber-200/70",
  rose: "bg-rose-50 text-rose-700 ring-rose-200/70",
  sky: "bg-sky-50 text-sky-700 ring-sky-200/70",
  violet: "bg-violet-50 text-violet-700 ring-violet-200/70",
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
};

const AUTO_TONES = {
  Technical: "brand",
  HR: "violet",
  Mixed: "sky",
  Beginner: "emerald",
  Intermediate: "amber",
  Advanced: "rose",
  completed: "emerald",
  in_progress: "amber",
  Strong: "emerald",
  "Needs Polish": "amber",
  Missing: "rose",
  admin: "violet",
  student: "sky",
};

export default function Badge({ children, tone, className = "" }) {
  const resolved = tone || AUTO_TONES[String(children)] || "slate";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
        TONES[resolved] || TONES.slate
      } ${className}`}
    >
      {children}
    </span>
  );
}
