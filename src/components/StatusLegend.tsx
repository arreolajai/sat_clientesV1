import React from 'react';
import { COMPLIANCE_STATUS_META } from '../data/satCatalog';
import { ComplianceStatus } from '../types/fiscal';

const ORDERED_STATUSES: ComplianceStatus[] = [
  'tiempo',
  'extemporanea',
  'pendiente',
  'vencida',
  'no_aplica',
];

interface StatusLegendProps {
  compact?: boolean;
}

export const StatusLegend: React.FC<StatusLegendProps> = ({ compact = false }) => {
  return (
    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
      {ORDERED_STATUSES.map((status) => {
        const meta = COMPLIANCE_STATUS_META[status];
        return (
          <span
            key={status}
            className={`inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 ${
              compact ? 'px-2 py-0.5 text-[11px]' : ''
            }`}
          >
            <span className={`h-2.5 w-2.5 rounded-full ${meta.dotColor}`} />
            <span>{compact ? meta.shortLabel : meta.label}</span>
          </span>
        );
      })}
    </div>
  );
};
