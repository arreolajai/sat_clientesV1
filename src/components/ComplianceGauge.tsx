import React from 'react';
import { StatusCounts } from '../utils/complianceMetrics';

interface ComplianceGaugeProps {
  percent: number;
  counts?: StatusCounts;
  size?: number;
  label?: string;
}

export const ComplianceGauge: React.FC<ComplianceGaugeProps> = ({
  percent,
  counts,
  size = 156,
  label = 'Cumplimiento anual',
}) => {
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const ringColor =
    clamped >= 90
      ? '#10b981'
      : clamped >= 75
        ? '#f59e0b'
        : '#ef4444';

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90 transform">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="currentColor"
            strokeWidth={strokeWidth}
            fill="transparent"
            className="text-slate-200 dark:text-slate-800"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={ringColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {clamped.toFixed(1)}%
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {label}
          </span>
        </div>
      </div>

      {counts && (
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-slate-600 dark:text-slate-300">En tiempo:</span>
            <strong className="text-slate-900 dark:text-white">{counts.tiempo}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span className="text-slate-600 dark:text-slate-300">Extemp.:</span>
            <strong className="text-slate-900 dark:text-white">{counts.extemporanea}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-blue-500" />
            <span className="text-slate-600 dark:text-slate-300">Pendiente:</span>
            <strong className="text-slate-900 dark:text-white">{counts.pendiente}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            <span className="text-slate-600 dark:text-slate-300">Vencida:</span>
            <strong className="text-slate-900 dark:text-white">{counts.vencida}</strong>
          </div>
        </div>
      )}
    </div>
  );
};
