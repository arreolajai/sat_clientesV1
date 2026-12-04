import React, { useMemo } from 'react';
import { CalendarCheck2, FileSpreadsheet, X } from 'lucide-react';
import {
  COMPLIANCE_STATUS_META,
  MONTHS_SHORT,
  STATUS_CYCLE_ORDER,
  TAXPAYER_TYPE_META,
} from '../data/satCatalog';
import { AppDatabase, ComplianceStatus } from '../types/fiscal';
import { computeClientSummary, getCellStatus } from '../utils/complianceMetrics';
import { ComplianceGauge } from './ComplianceGauge';
import { StatusLegend } from './StatusLegend';

interface ClientDetailModalProps {
  db: AppDatabase;
  taxpayerId: string;
  year: number;
  onClose: () => void;
  onQuickToggleCell: (
    taxpayerId: string,
    year: number,
    obligationId: string,
    month: number,
    nextStatus: ComplianceStatus,
  ) => void;
  onOpenMatrix: (taxpayerId: string) => void;
  onOpenReport: (taxpayerId: string) => void;
}

export const ClientDetailModal: React.FC<ClientDetailModalProps> = ({
  db,
  taxpayerId,
  year,
  onClose,
  onQuickToggleCell,
  onOpenMatrix,
  onOpenReport,
}) => {
  const taxpayer = useMemo(
    () => db.taxpayers.find((t) => t.id === taxpayerId),
    [db.taxpayers, taxpayerId],
  );

  const summary = useMemo(
    () => (taxpayer ? computeClientSummary(db, taxpayer, year) : null),
    [db, taxpayer, year],
  );

  if (!taxpayer || !summary) return null;

  const typeMeta = TAXPAYER_TYPE_META[taxpayer.type];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 backdrop-blur-sm sm:p-5">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${typeMeta.badgeClass}`}
              >
                {typeMeta.label}
              </span>
              <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                {taxpayer.rfc}
              </span>
            </div>
            <h2 className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white sm:text-xl">
              {taxpayer.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">{taxpayer.regime}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Gauge + Quick Actions */}
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            <ComplianceGauge
              percent={summary.counts.compliancePercent}
              counts={summary.counts}
              label={`Ejercicio ${year}`}
            />
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40 md:col-span-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Resumen Ejecutivo Individual
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                El porcentaje considera obligaciones en tiempo y extemporáneas sobre el total de
                periodos aplicables ({summary.counts.applicableTotal} en {year}).
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-white p-3 shadow-sm dark:bg-slate-900">
                  <p className="text-[11px] text-slate-500">En tiempo</p>
                  <p className="text-lg font-bold text-emerald-600">{summary.counts.tiempo}</p>
                </div>
                <div className="rounded-xl bg-white p-3 shadow-sm dark:bg-slate-900">
                  <p className="text-[11px] text-slate-500">Extemporáneas</p>
                  <p className="text-lg font-bold text-amber-600">{summary.counts.extemporanea}</p>
                </div>
                <div className="rounded-xl bg-white p-3 shadow-sm dark:bg-slate-900">
                  <p className="text-[11px] text-slate-500">Pendientes</p>
                  <p className="text-lg font-bold text-blue-600">{summary.counts.pendiente}</p>
                </div>
                <div className="rounded-xl bg-white p-3 shadow-sm dark:bg-slate-900">
                  <p className="text-[11px] text-slate-500">Vencidas</p>
                  <p className="text-lg font-bold text-rose-600">{summary.counts.vencida}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMatrix(taxpayer.id);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
              >
                <CalendarCheck2 className="h-4 w-4" />
                Abrir Matriz Completa
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReport(taxpayer.id);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Generar Reporte PDF / PNG
              </button>
            </div>
          </div>
        </div>

        {/* Semaphore Matrix */}
        <div className="mt-5">
          <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Semáforo Anual de Obligaciones ({year}) — Clic rápido para actualizar
            </h3>
            <StatusLegend compact />
          </div>

          <div className="thin-scrollbar overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70">
                  <th className="px-3 py-2.5 font-bold text-slate-600 dark:text-slate-300">
                    Obligación
                  </th>
                  {MONTHS_SHORT.map((m) => (
                    <th
                      key={m}
                      className="px-1 py-2.5 text-center font-bold text-slate-600 dark:text-slate-300"
                    >
                      {m}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {summary.assignedObligations.map((obl) => (
                  <tr key={obl.id}>
                    <td className="px-3 py-2 font-semibold text-slate-800 dark:text-slate-200">
                      <span className="mr-1.5 font-mono text-[11px] text-slate-500">
                        {obl.code}
                      </span>
                      {obl.name}
                    </td>
                    {MONTHS_SHORT.map((_, mIdx) => {
                      const st = getCellStatus(db, taxpayer.id, year, obl, mIdx);
                      const meta = COMPLIANCE_STATUS_META[st];
                      const nextIdx = (STATUS_CYCLE_ORDER.indexOf(st) + 1) % STATUS_CYCLE_ORDER.length;
                      return (
                        <td key={mIdx} className="p-1 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              onQuickToggleCell(
                                taxpayer.id,
                                year,
                                obl.id,
                                mIdx,
                                STATUS_CYCLE_ORDER[nextIdx],
                              )
                            }
                            title={`${obl.code} ${MONTHS_SHORT[mIdx]}: ${meta.label}`}
                            className="mx-auto flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 transition hover:scale-105 dark:border-slate-700"
                          >
                            <span className={`h-3.5 w-3.5 rounded-full ${meta.dotColor}`} />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
