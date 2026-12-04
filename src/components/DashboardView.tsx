import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Clock3,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MONTHS_FULL, TAXPAYER_TYPE_META } from '../data/satCatalog';
import { AppDatabase, TaxpayerType } from '../types/fiscal';
import { computeGlobalDashboardMetrics } from '../utils/complianceMetrics';
import { StatusLegend } from './StatusLegend';

interface DashboardViewProps {
  db: AppDatabase;
  year: number;
  onOpenClientDetail: (taxpayerId: string) => void;
  onOpenMatrix: (taxpayerId: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  db,
  year,
  onOpenClientDetail,
  onOpenMatrix,
}) => {
  const [typeFilter, setTypeFilter] = useState<TaxpayerType | 'ALL'>('ALL');
  const [referenceMonth, setReferenceMonth] = useState<number>(() => new Date().getMonth());

  const metrics = useMemo(
    () => computeGlobalDashboardMetrics(db, year, typeFilter, referenceMonth),
    [db, year, typeFilter, referenceMonth],
  );

  return (
    <div className="space-y-5">
      {/* Header & Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Dashboard Ejecutivo de Cumplimiento
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Panorama global de obligaciones fiscales SAT — Ejercicio {year}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            {(
              [
                { id: 'ALL', label: 'Todos' },
                { id: 'PF', label: 'Físicas' },
                { id: 'PM', label: 'Morales' },
                { id: 'SF', label: 'Sin Lucro' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTypeFilter(opt.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  typeFilter === opt.id
                    ? 'bg-slate-900 text-white dark:bg-emerald-600'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Mes de referencia para pendientes"
            value={referenceMonth}
            onChange={(e) => setReferenceMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            {MONTHS_FULL.map((m, i) => (
              <option key={m} value={i}>
                Mes ref.: {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              % Cumplimiento Global
            </span>
            <span className="rounded-xl bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {metrics.totals.compliancePercent.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {metrics.totals.compliedTotal} cumplidas de {metrics.totals.applicableTotal} aplicables
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Clientes Activos
            </span>
            <span className="rounded-xl bg-sky-100 p-2 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {metrics.activeTaxpayersCount}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
            <span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300">
              PF: {metrics.byTypeCounts.PF}
            </span>
            <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
              PM: {metrics.byTypeCounts.PM}
            </span>
            <span className="rounded-md bg-teal-50 px-1.5 py-0.5 text-teal-700 dark:bg-teal-950/50 dark:text-teal-300">
              SF: {metrics.byTypeCounts.SF}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Pendientes ({MONTHS_FULL[referenceMonth]})
            </span>
            <span className="rounded-xl bg-blue-100 p-2 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300">
              <Clock3 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {metrics.currentMonthPending}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Total pendientes en {year}: <strong>{metrics.totals.pendiente}</strong>
          </p>
        </div>

        <div
          className={`rounded-2xl border p-4 shadow-sm ${
            metrics.totals.vencida > 0
              ? 'border-rose-200 bg-rose-50/60 dark:border-rose-900/70 dark:bg-rose-950/30'
              : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Vencidas / Omisas
            </span>
            <span className="rounded-xl bg-rose-100 p-2 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p
            className={`mt-2 text-3xl font-extrabold tracking-tight ${
              metrics.totals.vencida > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {metrics.totals.vencida}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Extemporáneas acumuladas: <strong>{metrics.totals.extemporanea}</strong>
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Stacked Bar Chart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Evolución Mensual de Cumplimiento ({year})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Obligaciones activas distribuidas por estatus mes a mes
              </p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={metrics.monthlySeries}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="tiempo"
                  name="En tiempo"
                  stackId="a"
                  fill="#10b981"
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="extemporanea"
                  name="Extemporánea"
                  stackId="a"
                  fill="#f59e0b"
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="pendiente"
                  name="Pendiente"
                  stackId="a"
                  fill="#3b82f6"
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="vencida"
                  name="Vencida"
                  stackId="a"
                  fill="#ef4444"
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Donut Chart */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Distribución por Estatus
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Proporción anual sobre obligaciones aplicables
          </p>

          <div className="mt-2 h-56 w-full">
            {metrics.donutSeries.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                Sin obligaciones aplicables registradas.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={metrics.donutSeries}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={3}
                    isAnimationActive={false}
                  >
                    {metrics.donutSeries.map((entry) => (
                      <Cell key={entry.status} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="mt-2 space-y-1.5">
            {metrics.donutSeries.map((item) => {
              const pct =
                metrics.totals.applicableTotal > 0
                  ? ((item.value / metrics.totals.applicableTotal) * 100).toFixed(1)
                  : '0.0';
              return (
                <div key={item.status} className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    {item.name}
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {item.value} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Client Compliance Ranking */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Ranking de Cumplimiento por Contribuyente ({year})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Haz clic en cualquier cliente para ver su indicador individual y semáforo anual
              </p>
            </div>
          </div>
          <StatusLegend compact />
        </div>

        {metrics.clientRanking.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No hay contribuyentes activos en esta clasificación.
          </p>
        ) : (
          <div className="space-y-3">
            {metrics.clientRanking.map((row, idx) => {
              const typeMeta = TAXPAYER_TYPE_META[row.taxpayer.type];
              const pct = row.counts.compliancePercent;
              return (
                <div
                  key={row.taxpayer.id}
                  onClick={() => onOpenClientDetail(row.taxpayer.id)}
                  className="group cursor-pointer rounded-xl border border-slate-100 bg-slate-50/70 p-3 transition hover:border-emerald-300 hover:bg-emerald-50/30 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-emerald-700"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-xs font-bold text-slate-700 shadow-sm dark:bg-slate-900 dark:text-slate-200">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-bold text-slate-900 group-hover:text-emerald-700 dark:text-white dark:group-hover:text-emerald-400">
                            {row.taxpayer.name}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${typeMeta.badgeClass}`}
                          >
                            {typeMeta.shortLabel}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {row.taxpayer.rfc} • {row.assignedObligations.length} obligaciones
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="flex items-center gap-2 text-[11px] font-semibold">
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {row.counts.tiempo}T
                        </span>
                        <span className="text-amber-600 dark:text-amber-400">
                          {row.counts.extemporanea}E
                        </span>
                        <span className="text-blue-600 dark:text-blue-400">
                          {row.counts.pendiente}P
                        </span>
                        <span className="text-rose-600 dark:text-rose-400">
                          {row.counts.vencida}V
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="w-14 text-right text-sm font-extrabold text-slate-900 dark:text-white">
                          {pct.toFixed(1)}%
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenMatrix(row.taxpayer.id);
                          }}
                          title="Ir a matriz de este cliente"
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition hover:text-emerald-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div
                      className={`h-full rounded-full ${
                        pct >= 90 ? 'bg-emerald-500' : pct >= 75 ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
