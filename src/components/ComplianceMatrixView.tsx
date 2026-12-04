import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  FileText,
  Minus,
  MousePointerClick,
  Plus,
  RotateCcw,
  Settings2,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  COMPLIANCE_STATUS_META,
  MONTHS_FULL,
  MONTHS_SHORT,
  STATUS_CYCLE_ORDER,
  TAXPAYER_TYPE_META,
} from '../data/satCatalog';
import {
  AppDatabase,
  ComplianceRecord,
  ComplianceStatus,
  ObligationDefinition,
  ObligationFrequency,
  TaxpayerType,
} from '../types/fiscal';
import {
  computeClientSummary,
  getCellStatus,
  getRecord,
  getTaxpayerObligations,
} from '../utils/complianceMetrics';
import { StatusLegend } from './StatusLegend';

interface ComplianceMatrixViewProps {
  db: AppDatabase;
  year: number;
  selectedTaxpayerId: string;
  onSelectTaxpayerId: (id: string) => void;
  onUpdateCell: (
    taxpayerId: string,
    year: number,
    obligationId: string,
    month: number,
    patch: {
      status: ComplianceStatus;
      filingDate?: string;
      folio?: string;
      notes?: string;
    },
  ) => void;
  onBulkRowUpdate: (
    taxpayerId: string,
    year: number,
    obligationId: string,
    status: ComplianceStatus,
  ) => void;
  onUpdateTaxpayerObligations: (taxpayerId: string, obligationIds: string[]) => void;
  onAddCustomObligation: (obligation: ObligationDefinition, assignToTaxpayerId?: string) => void;
  onDeleteObligation: (obligationId: string) => void;
  onRestoreDefaultCatalog: () => void;
}

function StatusSymbol({ status }: { status: ComplianceStatus }) {
  if (status === 'tiempo') return <Check className="h-4 w-4 stroke-[2.75]" />;
  if (status === 'extemporanea') return <Clock className="h-3.5 w-3.5 stroke-[2.5]" />;
  if (status === 'pendiente') return <span className="h-2.5 w-2.5 rounded-full bg-blue-500" />;
  if (status === 'vencida') return <AlertCircle className="h-4 w-4 stroke-[2.5]" />;
  return <Minus className="h-3.5 w-3.5" />;
}

export const ComplianceMatrixView: React.FC<ComplianceMatrixViewProps> = ({
  db,
  year,
  selectedTaxpayerId,
  onSelectTaxpayerId,
  onUpdateCell,
  onBulkRowUpdate,
  onUpdateTaxpayerObligations,
  onAddCustomObligation,
  onDeleteObligation,
  onRestoreDefaultCatalog,
}) => {
  const [quickMode, setQuickMode] = useState(true);
  const [editingCell, setEditingCell] = useState<{
    obligation: ObligationDefinition;
    month: number;
    record?: ComplianceRecord;
    status: ComplianceStatus;
    filingDate: string;
    folio: string;
    notes: string;
  } | null>(null);

  const [catalogModalOpen, setCatalogModalOpen] = useState(false);
  const [confirmDeleteOblId, setConfirmDeleteOblId] = useState<string | null>(null);
  const [newOblCode, setNewOblCode] = useState('');
  const [newOblName, setNewOblName] = useState('');
  const [newOblDesc, setNewOblDesc] = useState('');
  const [newOblFreq, setNewOblFreq] = useState<ObligationFrequency>('mensual');
  const [newOblTypes, setNewOblTypes] = useState<TaxpayerType[]>(['PF', 'PM']);

  const selectedTaxpayer = useMemo(
    () => db.taxpayers.find((t) => t.id === selectedTaxpayerId) ?? db.taxpayers[0],
    [db.taxpayers, selectedTaxpayerId],
  );

  const assignedObligations = useMemo(
    () => (selectedTaxpayer ? getTaxpayerObligations(db, selectedTaxpayer) : []),
    [db, selectedTaxpayer],
  );

  const clientSummary = useMemo(
    () => (selectedTaxpayer ? computeClientSummary(db, selectedTaxpayer, year) : null),
    [db, selectedTaxpayer, year],
  );

  if (!selectedTaxpayer) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Agrega primero al menos un contribuyente para gestionar su matriz anual de obligaciones.
        </p>
      </div>
    );
  }

  const openDetailModal = (obl: ObligationDefinition, month: number) => {
    const currentStatus = getCellStatus(db, selectedTaxpayer.id, year, obl, month);
    const rec = getRecord(db, selectedTaxpayer.id, year, obl.id, month);
    setEditingCell({
      obligation: obl,
      month,
      record: rec,
      status: currentStatus,
      filingDate: rec?.filingDate || '',
      folio: rec?.folio || '',
      notes: rec?.notes || '',
    });
  };

  const handleCellClick = (obl: ObligationDefinition, month: number) => {
    if (!quickMode) {
      openDetailModal(obl, month);
      return;
    }

    const currentStatus = getCellStatus(db, selectedTaxpayer.id, year, obl, month);
    const idx = STATUS_CYCLE_ORDER.indexOf(currentStatus);
    const nextStatus = STATUS_CYCLE_ORDER[(idx + 1) % STATUS_CYCLE_ORDER.length];
    const existing = getRecord(db, selectedTaxpayer.id, year, obl.id, month);

    onUpdateCell(selectedTaxpayer.id, year, obl.id, month, {
      status: nextStatus,
      filingDate: existing?.filingDate,
      folio: existing?.folio,
      notes: existing?.notes,
    });
  };

  const handleSaveDetailModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell) return;
    onUpdateCell(selectedTaxpayer.id, year, editingCell.obligation.id, editingCell.month, {
      status: editingCell.status,
      filingDate: editingCell.filingDate.trim() || undefined,
      folio: editingCell.folio.trim() || undefined,
      notes: editingCell.notes.trim() || undefined,
    });
    setEditingCell(null);
  };

  const handleToggleAssigned = (oblId: string) => {
    const currentIds = assignedObligations.map((o) => o.id);
    const exists = currentIds.includes(oblId);
    const nextIds = exists ? currentIds.filter((id) => id !== oblId) : [...currentIds, oblId];
    onUpdateTaxpayerObligations(selectedTaxpayer.id, nextIds);
  };

  const handleCreateCustomObligation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOblCode.trim() || !newOblName.trim()) return;
    const created: ObligationDefinition = {
      id: `obl-custom-${Date.now()}`,
      code: newOblCode.trim().toUpperCase(),
      name: newOblName.trim(),
      description: newOblDesc.trim() || 'Obligación personalizada del despacho.',
      applicableTo: newOblTypes.length > 0 ? newOblTypes : ['PF', 'PM', 'SF'],
      frequency: newOblFreq,
      isCustom: true,
    };
    onAddCustomObligation(created, selectedTaxpayer.id);
    setNewOblCode('');
    setNewOblName('');
    setNewOblDesc('');
  };

  const typeMeta = TAXPAYER_TYPE_META[selectedTaxpayer.type];

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Matriz Anual de Obligaciones ({year})
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Registro visual de cumplimiento mes a mes sin cálculo de impuestos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setQuickMode((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              quickMode
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <MousePointerClick className="h-4 w-4" />
            {quickMode ? 'Modo 1-Clic Rápido: Activo' : 'Modo Detalle (Folio/Fecha)'}
          </button>

          <button
            type="button"
            onClick={() => setCatalogModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Catálogo y Obligaciones
          </button>
        </div>
      </div>

      {/* Taxpayer Selector & Summary Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1 space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Contribuyente seleccionado
            </label>
            <select
              value={selectedTaxpayer.id}
              onChange={(e) => onSelectTaxpayerId(e.target.value)}
              className="w-full max-w-xl rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {db.taxpayers.map((tp) => (
                <option key={tp.id} value={tp.id}>
                  {tp.name} — {tp.rfc} ({TAXPAYER_TYPE_META[tp.type].shortLabel})
                </option>
              ))}
            </select>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${typeMeta.badgeClass}`}
              >
                {typeMeta.label}
              </span>
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                {selectedTaxpayer.rfc}
              </span>
              <span>•</span>
              <span>{selectedTaxpayer.regime}</span>
            </div>
          </div>

          {clientSummary && (
            <div className="flex items-center gap-4 rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-800/70">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Cumplimiento {year}
                </p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white">
                  {clientSummary.counts.compliancePercent.toFixed(1)}%
                </p>
              </div>
              <div className="h-9 w-px bg-slate-200 dark:bg-slate-700" />
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">
                <span className="text-emerald-600 dark:text-emerald-400">
                  En tiempo: <strong>{clientSummary.counts.tiempo}</strong>
                </span>
                <span className="text-amber-600 dark:text-amber-400">
                  Extemp.: <strong>{clientSummary.counts.extemporanea}</strong>
                </span>
                <span className="text-blue-600 dark:text-blue-400">
                  Pend.: <strong>{clientSummary.counts.pendiente}</strong>
                </span>
                <span className="text-rose-600 dark:text-rose-400">
                  Vencidas: <strong>{clientSummary.counts.vencida}</strong>
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-3 dark:border-slate-800 sm:flex-row sm:items-center sm:justify-between">
          <StatusLegend compact />
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {quickMode
              ? 'Haz clic en cualquier celda para rotar estatus; usa el ícono 📄 en cada celda para capturar folio y fecha.'
              : 'Haz clic en cualquier celda para abrir el editor de estatus, fecha, folio y observaciones.'}
          </p>
        </div>
      </div>

      {/* Annual Matrix Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {assignedObligations.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Este contribuyente no tiene obligaciones asignadas.
            </p>
            <button
              type="button"
              onClick={() => setCatalogModalOpen(true)}
              className="mt-3 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Asignar obligaciones ahora
            </button>
          </div>
        ) : (
          <div className="thin-scrollbar overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/70">
                  <th className="sticky left-0 z-10 min-w-[230px] bg-slate-50 px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    Obligación Fiscal
                  </th>
                  {MONTHS_SHORT.map((m) => (
                    <th
                      key={m}
                      className="px-1.5 py-3 text-center text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300"
                    >
                      {m}
                    </th>
                  ))}
                  <th className="px-3 py-3 text-center text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Acción
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {assignedObligations.map((obl) => (
                  <tr
                    key={obl.id}
                    className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                  >
                    <td className="sticky left-0 z-10 bg-white px-4 py-3 dark:bg-slate-900">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {obl.code}
                        </span>
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {obl.name}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] capitalize text-slate-400">
                        Periodicidad: {obl.frequency}
                      </p>
                    </td>

                    {MONTHS_SHORT.map((_, mIdx) => {
                      const st = getCellStatus(db, selectedTaxpayer.id, year, obl, mIdx);
                      const rec = getRecord(db, selectedTaxpayer.id, year, obl.id, mIdx);
                      const hasMeta = Boolean(rec?.folio || rec?.filingDate || rec?.notes);
                      const meta = COMPLIANCE_STATUS_META[st];

                      return (
                        <td key={mIdx} className="p-1.5 text-center">
                          <div className="group relative inline-flex items-center justify-center">
                            <button
                              type="button"
                              onClick={() => handleCellClick(obl, mIdx)}
                              title={`${obl.code} • ${MONTHS_FULL[mIdx]} ${year}: ${meta.label}${
                                rec?.folio ? ` (Folio: ${rec.folio})` : ''
                              }`}
                              className={`flex h-9 w-11 items-center justify-center rounded-xl border text-xs font-semibold transition active:scale-95 ${meta.cellClass}`}
                            >
                              <StatusSymbol status={st} />
                            </button>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDetailModal(obl, mIdx);
                              }}
                              title="Editar fecha, folio y observaciones"
                              className={`absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full border shadow-sm transition ${
                                hasMeta
                                  ? 'border-emerald-600 bg-emerald-600 text-white opacity-100'
                                  : 'border-slate-300 bg-white text-slate-500 opacity-0 group-hover:opacity-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
                              }`}
                            >
                              <FileText className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        </td>
                      );
                    })}

                    <td className="px-2 py-2 text-center">
                      <select
                        aria-label={`Acción masiva ${obl.code}`}
                        value=""
                        onChange={(e) => {
                          const val = e.target.value as ComplianceStatus | '';
                          if (val) {
                            onBulkRowUpdate(selectedTaxpayer.id, year, obl.id, val);
                          }
                        }}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <option value="">Año...</option>
                        <option value="tiempo">Todo En tiempo</option>
                        <option value="pendiente">Todo Pendiente</option>
                        <option value="no_aplica">Todo N/A</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Cell Detail Editor Modal */}
      {editingCell && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  {editingCell.obligation.code} • {MONTHS_FULL[editingCell.month]} {year}
                </p>
                <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
                  {editingCell.obligation.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDetailModal} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Estatus de cumplimiento
                </label>
                <div className="mt-1.5 grid grid-cols-1 gap-1.5">
                  {STATUS_CYCLE_ORDER.map((st) => {
                    const meta = COMPLIANCE_STATUS_META[st];
                    const active = editingCell.status === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setEditingCell({ ...editingCell, status: st })}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          active
                            ? 'border-slate-900 bg-slate-900 text-white dark:border-emerald-500 dark:bg-emerald-600'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className={`h-2.5 w-2.5 rounded-full ${meta.dotColor}`} />
                          {meta.label}
                        </span>
                        {active && <Check className="h-4 w-4" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Fecha de presentación
                  </label>
                  <input
                    type="date"
                    value={editingCell.filingDate}
                    onChange={(e) =>
                      setEditingCell({ ...editingCell, filingDate: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Folio / Núm. Acuse
                  </label>
                  <input
                    type="text"
                    value={editingCell.folio}
                    onChange={(e) => setEditingCell({ ...editingCell, folio: e.target.value })}
                    placeholder="Ej. SAT-2026-9941"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Observaciones breves
                </label>
                <textarea
                  rows={2}
                  value={editingCell.notes}
                  onChange={(e) => setEditingCell({ ...editingCell, notes: e.target.value })}
                  placeholder="Notas opcionales sobre la presentación o acuse..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCell(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Guardar Registro
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Catalog & Assigned Obligations Modal */}
      {catalogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Settings2 className="h-5 w-5 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Obligaciones de {selectedTaxpayer.name} y Catálogo SAT
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCatalogModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-5">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Activar / Desactivar o eliminar obligaciones del catálogo
                  </p>
                  <button
                    type="button"
                    onClick={onRestoreDefaultCatalog}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Restaurar catálogo SAT
                  </button>
                </div>
                <div className="mt-2 space-y-2">
                  {db.obligations.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500 dark:border-slate-700">
                      No hay obligaciones en el catálogo. Agrega una abajo o restaura el catálogo SAT.
                    </p>
                  ) : (
                    db.obligations.map((obl) => {
                      const checked = assignedObligations.some((a) => a.id === obl.id);
                      const isConfirming = confirmDeleteOblId === obl.id;
                      return (
                        <div
                          key={obl.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-slate-800 dark:bg-slate-800/60"
                        >
                          <label className="flex flex-1 cursor-pointer items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleAssigned(obl.id)}
                              className="mt-0.5 h-4 w-4 rounded accent-emerald-600"
                            />
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700 shadow-sm dark:bg-slate-900 dark:text-slate-200">
                                  {obl.code}
                                </span>
                                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                                  {obl.name}
                                </span>
                                {obl.isCustom && (
                                  <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-semibold text-purple-700 dark:bg-purple-950/60 dark:text-purple-300">
                                    Personalizada
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {obl.description}
                              </p>
                            </div>
                          </label>
                          {isConfirming ? (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteObligation(obl.id);
                                  setConfirmDeleteOblId(null);
                                }}
                                className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                              >
                                Eliminar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteOblId(null)}
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteOblId(obl.id)}
                              title="Eliminar obligación del catálogo"
                              className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Add custom obligation */}
              <form
                onSubmit={handleCreateCustomObligation}
                className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20"
              >
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  <Plus className="h-4 w-4" />
                  Agregar nueva obligación al catálogo
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={newOblCode}
                    onChange={(e) => setNewOblCode(e.target.value)}
                    placeholder="Código (ej. IEPS-M)"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    required
                    value={newOblName}
                    onChange={(e) => setNewOblName(e.target.value)}
                    placeholder="Nombre de la obligación"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:col-span-2"
                  />
                  <select
                    value={newOblFreq}
                    onChange={(e) => setNewOblFreq(e.target.value as ObligationFrequency)}
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="mensual">Mensual</option>
                    <option value="anual">Anual</option>
                    <option value="periodica">Periódica</option>
                  </select>
                  <input
                    type="text"
                    value={newOblDesc}
                    onChange={(e) => setNewOblDesc(e.target.value)}
                    placeholder="Descripción breve (opcional)"
                    className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white sm:col-span-2"
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3 text-xs">
                    {(['PF', 'PM', 'SF'] as TaxpayerType[]).map((t) => (
                      <label key={t} className="inline-flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={newOblTypes.includes(t)}
                          onChange={() =>
                            setNewOblTypes((prev) =>
                              prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t],
                            )
                          }
                          className="accent-emerald-600"
                        />
                        <span className="text-slate-700 dark:text-slate-300">
                          {TAXPAYER_TYPE_META[t].shortLabel}
                        </span>
                      </label>
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Crear y asignar
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
