import React, { useMemo, useRef, useState } from 'react';
import {
  Building,
  FileDown,
  Image as ImageIcon,
  Loader2,
  Printer,
  Share2,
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
  XAxis,
  YAxis,
} from 'recharts';
import {
  COMPLIANCE_STATUS_META,
  MONTHS_SHORT,
  TAXPAYER_TYPE_META,
} from '../data/satCatalog';
import { exportReportAsPdf, exportReportAsPng } from '../services/reportExport';
import { AppDatabase, ComplianceRecord, TaxpayerType } from '../types/fiscal';
import {
  computeClientSummary,
  computeGlobalDashboardMetrics,
  getCellStatus,
  getRecord,
} from '../utils/complianceMetrics';
import { ComplianceGauge } from './ComplianceGauge';

interface ReportsViewProps {
  db: AppDatabase;
  year: number;
  selectedTaxpayerId: string;
  onSelectTaxpayerId: (id: string) => void;
}

type ReportMode = 'individual' | 'general';

export const ReportsView: React.FC<ReportsViewProps> = ({
  db,
  year,
  selectedTaxpayerId,
  onSelectTaxpayerId,
}) => {
  const [mode, setMode] = useState<ReportMode>('individual');
  const [generalTypeFilter, setGeneralTypeFilter] = useState<TaxpayerType | 'ALL'>('ALL');
  const [busyAction, setBusyAction] = useState<'pdf' | 'png' | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const reportRootRef = useRef<HTMLDivElement>(null);

  const selectedTaxpayer = useMemo(
    () => db.taxpayers.find((t) => t.id === selectedTaxpayerId) ?? db.taxpayers[0],
    [db.taxpayers, selectedTaxpayerId],
  );

  const clientSummary = useMemo(
    () => (selectedTaxpayer ? computeClientSummary(db, selectedTaxpayer, year) : null),
    [db, selectedTaxpayer, year],
  );

  const clientDocumentedRecords = useMemo(() => {
    if (!selectedTaxpayer || !clientSummary) return [];
    const list: Array<{ code: string; obligationName: string; month: string; record: ComplianceRecord }> = [];
    for (const obl of clientSummary.assignedObligations) {
      for (let m = 0; m < 12; m++) {
        const rec = getRecord(db, selectedTaxpayer.id, year, obl.id, m);
        if (rec && (rec.folio || rec.filingDate || rec.notes)) {
          list.push({
            code: obl.code,
            obligationName: obl.name,
            month: MONTHS_SHORT[m],
            record: rec,
          });
        }
      }
    }
    return list;
  }, [db, selectedTaxpayer, clientSummary, year]);

  const globalMetrics = useMemo(
    () =>
      computeGlobalDashboardMetrics(
        db,
        year,
        generalTypeFilter,
        new Date().getMonth(),
      ),
    [db, year, generalTypeFilter],
  );

  const emissionDate = useMemo(
    () =>
      new Intl.DateTimeFormat('es-MX', {
        dateStyle: 'long',
      }).format(new Date()),
    [],
  );

  const handleDownloadPdf = async () => {
    if (!reportRootRef.current) return;
    setBusyAction('pdf');
    setFeedback(null);
    try {
      const slug =
        mode === 'individual' && selectedTaxpayer
          ? `reporte_${selectedTaxpayer.rfc}_${year}.pdf`
          : `reporte_general_sat_${year}.pdf`;
      await exportReportAsPdf(reportRootRef.current, slug, db.settings.firmName);
      setFeedback('PDF generado y descargado correctamente.');
    } catch (err) {
      setFeedback(
        err instanceof Error ? `Error al generar PDF: ${err.message}` : 'Error al generar PDF.',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportPng = async () => {
    if (!reportRootRef.current) return;
    setBusyAction('png');
    setFeedback(null);
    try {
      const firstPage =
        reportRootRef.current.querySelector<HTMLElement>('[data-report-page]') ??
        reportRootRef.current;
      const slug =
        mode === 'individual' && selectedTaxpayer
          ? `resumen_${selectedTaxpayer.rfc}_${year}.png`
          : `resumen_general_sat_${year}.png`;
      const result = await exportReportAsPng(
        firstPage,
        slug,
        mode === 'individual' && selectedTaxpayer
          ? `Cumplimiento SAT ${year} — ${selectedTaxpayer.name}`
          : `Reporte General SAT ${year}`,
      );
      setFeedback(
        result.shared
          ? 'Imagen compartida mediante el menú nativo del dispositivo.'
          : 'Imagen PNG de alta resolución descargada.',
      );
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? `Error al exportar imagen: ${err.message}`
          : 'Error al exportar imagen.',
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div className="space-y-5">
      {/* Controls (Hidden on print) */}
      <div className="no-print space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              Reportes Ejecutivos (PDF, Imagen e Impresión)
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Genera reportes profesionales listos para enviar al cliente o imprimir sin servidor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60 sm:text-sm"
            >
              {busyAction === 'pdf' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4" />
              )}
              Descargar PDF
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleExportPng}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-800 dark:hover:bg-slate-700 sm:text-sm"
            >
              {busyAction === 'png' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : canNativeShare ? (
                <Share2 className="h-4 w-4" />
              ) : (
                <ImageIcon className="h-4 w-4" />
              )}
              Exportar Imagen (PNG)
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
            >
              <Printer className="h-4 w-4" />
              Imprimir
            </button>
          </div>
        </div>

        {/* Mode & Target Selector */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode('individual')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                mode === 'individual'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-emerald-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Reporte por Cliente
            </button>
            <button
              type="button"
              onClick={() => setMode('general')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                mode === 'general'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-emerald-600 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Reporte General
            </button>
          </div>

          {mode === 'individual' ? (
            <select
              value={selectedTaxpayer?.id || ''}
              onChange={(e) => onSelectTaxpayerId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white sm:w-96 sm:text-sm"
            >
              {db.taxpayers.map((tp) => (
                <option key={tp.id} value={tp.id}>
                  {tp.name} ({tp.rfc})
                </option>
              ))}
            </select>
          ) : (
            <select
              value={generalTypeFilter}
              onChange={(e) => setGeneralTypeFilter(e.target.value as TaxpayerType | 'ALL')}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white sm:w-64 sm:text-sm"
            >
              <option value="ALL">Todas las clasificaciones</option>
              <option value="PF">Solo Personas Físicas</option>
              <option value="PM">Solo Personas Morales</option>
              <option value="SF">Solo Sin Fines de Lucro</option>
            </select>
          )}
        </div>

        {feedback && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
            {feedback}
          </div>
        )}
      </div>

      {/* Printable & Exportable Paper Canvas */}
      <div
        ref={reportRootRef}
        className="print-only-container mx-auto max-w-[860px] space-y-6 text-slate-900"
      >
        {/* PAGE 1: Corporate Header + KPIs & Charts */}
        <section
          data-report-page="1"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          {/* Corporate Header */}
          <header className="flex flex-col justify-between gap-4 border-b-2 border-slate-900 pb-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              {db.settings.logoDataUrl ? (
                <img
                  src={db.settings.logoDataUrl}
                  alt="Logo despacho"
                  className="h-14 w-14 rounded-xl border border-slate-200 object-contain p-1"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-slate-900 text-emerald-400">
                  <Building className="h-7 w-7" />
                </div>
              )}
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
                  {db.settings.firmName || 'Despacho Contable & Fiscal'}
                </h2>
                <p className="text-xs font-medium text-slate-500">
                  {db.settings.firmSubtitle || 'Control de Cumplimiento Fiscal SAT'}
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <span className="inline-block rounded-full bg-emerald-100 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                {mode === 'individual' ? 'Reporte Ejecutivo Individual' : 'Reporte General Consolidado'}
              </span>
              <p className="mt-1 text-xs font-semibold text-slate-700">
                Ejercicio Fiscal: <span className="text-slate-900">{year}</span>
              </p>
              <p className="text-[11px] text-slate-500">Emisión: {emissionDate}</p>
            </div>
          </header>

          {mode === 'individual' && selectedTaxpayer && clientSummary ? (
            <div className="mt-6 space-y-6">
              {/* Taxpayer Card */}
              <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Contribuyente
                  </p>
                  <p className="mt-0.5 text-base font-bold text-slate-900">
                    {selectedTaxpayer.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">{selectedTaxpayer.regime}</p>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">
                    <span>
                      <strong>RFC:</strong>{' '}
                      <span className="font-mono">{selectedTaxpayer.rfc}</span>
                    </span>
                    <span>
                      <strong>Tipo:</strong> {TAXPAYER_TYPE_META[selectedTaxpayer.type].label}
                    </span>
                    <span>
                      <strong>Estatus:</strong> {selectedTaxpayer.status}
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-center border-t border-slate-200 pt-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                  <ComplianceGauge
                    percent={clientSummary.counts.compliancePercent}
                    size={128}
                    label={`Cumplimiento ${year}`}
                  />
                </div>
              </div>

              {/* KPI Summary Row */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-center">
                  <p className="text-[11px] font-semibold text-emerald-800">En Tiempo</p>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                    {clientSummary.counts.tiempo}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-center">
                  <p className="text-[11px] font-semibold text-amber-800">Extemporáneas</p>
                  <p className="mt-1 text-2xl font-extrabold text-amber-700">
                    {clientSummary.counts.extemporanea}
                  </p>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-center">
                  <p className="text-[11px] font-semibold text-blue-800">Pendientes</p>
                  <p className="mt-1 text-2xl font-extrabold text-blue-700">
                    {clientSummary.counts.pendiente}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-center">
                  <p className="text-[11px] font-semibold text-rose-800">Vencidas / Omisas</p>
                  <p className="mt-1 text-2xl font-extrabold text-rose-700">
                    {clientSummary.counts.vencida}
                  </p>
                </div>
              </div>

              {/* Individual Status Chart */}
              <div className="rounded-xl border border-slate-200 p-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Distribución Anual de Cumplimiento ({clientSummary.counts.applicableTotal}{' '}
                  periodos aplicables)
                </h3>
                <div className="mt-3 grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            {
                              name: 'En tiempo',
                              value: clientSummary.counts.tiempo,
                              color: '#10b981',
                            },
                            {
                              name: 'Extemporánea',
                              value: clientSummary.counts.extemporanea,
                              color: '#f59e0b',
                            },
                            {
                              name: 'Pendiente',
                              value: clientSummary.counts.pendiente,
                              color: '#3b82f6',
                            },
                            {
                              name: 'Vencida',
                              value: clientSummary.counts.vencida,
                              color: '#ef4444',
                            },
                          ].filter((d) => d.value > 0)}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={42}
                          outerRadius={68}
                          isAnimationActive={false}
                        >
                          {[
                            { key: 't', value: clientSummary.counts.tiempo, color: '#10b981' },
                            { key: 'e', value: clientSummary.counts.extemporanea, color: '#f59e0b' },
                            { key: 'p', value: clientSummary.counts.pendiente, color: '#3b82f6' },
                            { key: 'v', value: clientSummary.counts.vencida, color: '#ef4444' },
                          ]
                            .filter((d) => d.value > 0)
                            .map((entry) => (
                              <Cell key={entry.key} fill={entry.color} />
                            ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-2 text-xs">
                    {(
                      [
                        ['tiempo', clientSummary.counts.tiempo],
                        ['extemporanea', clientSummary.counts.extemporanea],
                        ['pendiente', clientSummary.counts.pendiente],
                        ['vencida', clientSummary.counts.vencida],
                      ] as const
                    ).map(([st, count]) => {
                      const pct =
                        clientSummary.counts.applicableTotal > 0
                          ? ((count / clientSummary.counts.applicableTotal) * 100).toFixed(1)
                          : '0.0';
                      return (
                        <div
                          key={st}
                          className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
                        >
                          <span className="flex items-center gap-2 font-medium text-slate-700">
                            <span
                              className={`h-2.5 w-2.5 rounded-full ${COMPLIANCE_STATUS_META[st].dotColor}`}
                            />
                            {COMPLIANCE_STATUS_META[st].label}
                          </span>
                          <span className="font-bold text-slate-900">
                            {count} ({pct}%)
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {/* General KPI Row */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold text-slate-500">Cumplimiento Global</p>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                    {globalMetrics.totals.compliancePercent.toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold text-slate-500">Clientes Evaluados</p>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900">
                    {globalMetrics.clientRanking.length}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-semibold text-slate-500">Cumplidas en Tiempo</p>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-600">
                    {globalMetrics.totals.tiempo}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                  <p className="text-[11px] font-semibold text-rose-700">Vencidas / Omisas</p>
                  <p className="mt-1 text-2xl font-extrabold text-rose-600">
                    {globalMetrics.totals.vencida}
                  </p>
                </div>
              </div>

              {/* General Charts */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 p-3 sm:col-span-2">
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                    Evolución Mensual ({year})
                  </h3>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={globalMetrics.monthlySeries}
                        margin={{ top: 5, right: 5, left: -20, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#475569' }} />
                        <YAxis tick={{ fontSize: 10, fill: '#475569' }} allowDecimals={false} />
                        <Legend wrapperStyle={{ fontSize: '10px' }} />
                        <Bar
                          dataKey="tiempo"
                          name="En tiempo"
                          stackId="a"
                          fill="#10b981"
                          isAnimationActive={false}
                        />
                        <Bar
                          dataKey="extemporanea"
                          name="Extemp."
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
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-3">
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                    Distribución Global
                  </h3>
                  <div className="h-44 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={globalMetrics.donutSeries}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={36}
                          outerRadius={58}
                          isAnimationActive={false}
                        >
                          {globalMetrics.donutSeries.map((entry) => (
                            <Cell key={entry.status} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1 text-[11px]">
                    {globalMetrics.donutSeries.map((d) => (
                      <div key={d.status} className="flex justify-between">
                        <span className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: d.color }}
                          />
                          {d.name}
                        </span>
                        <strong>{d.value}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Legend Footer on Page 1 */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
            <div className="flex flex-wrap items-center gap-3">
              {(['tiempo', 'extemporanea', 'pendiente', 'vencida', 'no_aplica'] as const).map(
                (st) => (
                  <span key={st} className="inline-flex items-center gap-1">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${COMPLIANCE_STATUS_META[st].dotColor}`}
                    />
                    {COMPLIANCE_STATUS_META[st].label}
                  </span>
                ),
              )}
            </div>
            <span>Generado sin servidor • Control Fiscal SAT</span>
          </div>
        </section>

        {/* PAGE 2: Detailed Table / Semaphore */}
        <section
          data-report-page="2"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-900">
                {mode === 'individual'
                  ? `Semáforo Anual de Obligaciones — ${year}`
                  : `Detalle Consolidado de Contribuyentes — ${year}`}
              </h3>
              <p className="text-xs text-slate-500">
                {mode === 'individual' && selectedTaxpayer
                  ? `${selectedTaxpayer.name} (${selectedTaxpayer.rfc})`
                  : `${db.settings.firmName} • ${globalMetrics.clientRanking.length} contribuyentes activos`}
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500">{emissionDate}</span>
          </div>

          {mode === 'individual' && selectedTaxpayer && clientSummary ? (
            <div className="space-y-6">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                      <th className="px-2.5 py-2 font-bold">Obligación</th>
                      {MONTHS_SHORT.map((m) => (
                        <th key={m} className="px-1.5 py-2 text-center font-bold">
                          {m}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {clientSummary.assignedObligations.map((obl) => (
                      <tr key={obl.id}>
                        <td className="px-2.5 py-2 font-semibold text-slate-800">
                          <span className="mr-1 font-mono text-[10px] text-slate-500">
                            {obl.code}
                          </span>
                          {obl.name}
                        </td>
                        {MONTHS_SHORT.map((_, mIdx) => {
                          const st = getCellStatus(db, selectedTaxpayer.id, year, obl, mIdx);
                          const labelChar =
                            st === 'tiempo'
                              ? 'OK'
                              : st === 'extemporanea'
                                ? 'EXT'
                                : st === 'pendiente'
                                  ? 'PEN'
                                  : st === 'vencida'
                                    ? 'VEN'
                                    : '—';
                          return (
                            <td key={mIdx} className="px-1 py-2 text-center">
                              <span
                                className="inline-block rounded px-1.5 py-0.5 text-[10px] font-bold"
                                style={{
                                  backgroundColor: `${COMPLIANCE_STATUS_META[st].hex}22`,
                                  color:
                                    st === 'no_aplica'
                                      ? '#64748b'
                                      : COMPLIANCE_STATUS_META[st].hex,
                                }}
                              >
                                {labelChar}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {clientDocumentedRecords.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-700">
                    Registro de Acuses, Folios y Observaciones ({year})
                  </h4>
                  <table className="w-full border-collapse text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                        <th className="px-2 py-1.5 font-bold">Obligación</th>
                        <th className="px-2 py-1.5 font-bold">Mes</th>
                        <th className="px-2 py-1.5 font-bold">Fecha Pres.</th>
                        <th className="px-2 py-1.5 font-bold">Folio / Acuse</th>
                        <th className="px-2 py-1.5 font-bold">Observaciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {clientDocumentedRecords.slice(0, 18).map((item) => (
                        <tr key={item.record.id}>
                          <td className="px-2 py-1.5 font-semibold text-slate-800">
                            {item.code}
                          </td>
                          <td className="px-2 py-1.5">{item.month}</td>
                          <td className="px-2 py-1.5 font-mono">
                            {item.record.filingDate || '—'}
                          </td>
                          <td className="px-2 py-1.5 font-mono">{item.record.folio || '—'}</td>
                          <td className="px-2 py-1.5 text-slate-600">
                            {item.record.notes || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-300 bg-slate-100 text-slate-700">
                    <th className="px-3 py-2 font-bold">#</th>
                    <th className="px-3 py-2 font-bold">Contribuyente / RFC</th>
                    <th className="px-3 py-2 font-bold">Tipo</th>
                    <th className="px-2 py-2 text-center font-bold">En Tiempo</th>
                    <th className="px-2 py-2 text-center font-bold">Extemp.</th>
                    <th className="px-2 py-2 text-center font-bold">Pend.</th>
                    <th className="px-2 py-2 text-center font-bold">Venc.</th>
                    <th className="px-3 py-2 text-right font-bold">% Cumpl.</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {globalMetrics.clientRanking.map((row, idx) => (
                    <tr key={row.taxpayer.id}>
                      <td className="px-3 py-2.5 font-bold text-slate-500">{idx + 1}</td>
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-slate-900">{row.taxpayer.name}</p>
                        <p className="font-mono text-[10px] text-slate-500">{row.taxpayer.rfc}</p>
                      </td>
                      <td className="px-3 py-2.5 text-[11px] font-medium text-slate-600">
                        {TAXPAYER_TYPE_META[row.taxpayer.type].shortLabel}
                      </td>
                      <td className="px-2 py-2.5 text-center font-bold text-emerald-600">
                        {row.counts.tiempo}
                      </td>
                      <td className="px-2 py-2.5 text-center font-bold text-amber-600">
                        {row.counts.extemporanea}
                      </td>
                      <td className="px-2 py-2.5 text-center font-bold text-blue-600">
                        {row.counts.pendiente}
                      </td>
                      <td className="px-2 py-2.5 text-center font-bold text-rose-600">
                        {row.counts.vencida}
                      </td>
                      <td className="px-3 py-2.5 text-right font-extrabold text-slate-900">
                        {row.counts.compliancePercent.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
