import React from "react";

export default function ScoreRing({ score = 0, size = 96, label = "Score" }) {
  const safe = Math.max(0, Math.min(100, Number(score) || 0));
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;

  const color =
    safe >= 80
      ? "text-emerald-500"
      : safe >= 60
      ? "text-brand-600"
      : safe >= 40
      ? "text-amber-500"
      : "text-rose-500";

  return (
    <div className="inline-flex flex-col items-center">
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg className="-rotate-90" width={size} height={size}>
          <circle
            className="text-slate-100"
            strokeWidth={stroke}
            stroke="currentColor"
            fill="transparent"
            r={radius}
            cx={size / 2}
            cy={size / 2}
          />
          <circle
            className={`${color} transition-all duration-700`}
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            stroke="currentColor"
            fill="transparent"
            r={radius}
            cx={size / 2}
            cy={size / 2}
          />
        </svg>
        <div className="absolute flex flex-col items-center">
          <span className="font-display text-xl font-extrabold text-slate-900">
            {Math.round(safe)}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            / 100
          </span>
        </div>
      </div>
      {label && <span className="mt-1.5 text-xs font-semibold text-slate-600">{label}</span>}
    </div>
  );
}
