import React, { useMemo, useState } from 'react';
import {
  Building2,
  CalendarCheck2,
  Edit3,
  Eye,
  HeartHandshake,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  REGIMES_BY_TYPE,
  TAXPAYER_TYPE_META,
  getDefaultObligationIdsForType,
  validateRFC,
} from '../data/satCatalog';
import {
  AppDatabase,
  Taxpayer,
  TaxpayerStatus,
  TaxpayerType,
} from '../types/fiscal';
import { computeClientSummary } from '../utils/complianceMetrics';

interface TaxpayersViewProps {
  db: AppDatabase;
  year: number;
  onSaveTaxpayer: (taxpayer: Taxpayer, assignedObligationIds: string[], isNew: boolean) => void;
  onDeleteTaxpayer: (taxpayerId: string) => void;
  onOpenMatrix: (taxpayerId: string) => void;
  onOpenClientDetail: (taxpayerId: string) => void;
}

interface FormState {
  id?: string;
  name: string;
  rfc: string;
  type: TaxpayerType;
  regime: string;
  email: string;
  phone: string;
  status: TaxpayerStatus;
  assignedObligationIds: string[];
}

function getTypeIcon(type: TaxpayerType) {
  if (type === 'PF') return <User className="h-4 w-4" />;
  if (type === 'PM') return <Building2 className="h-4 w-4" />;
  return <HeartHandshake className="h-4 w-4" />;
}

export const TaxpayersView: React.FC<TaxpayersViewProps> = ({
  db,
  year,
  onSaveTaxpayer,
  onDeleteTaxpayer,
  onOpenMatrix,
  onOpenClientDetail,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TaxpayerType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<TaxpayerStatus | 'ALL'>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [form, setForm] = useState<FormState>({
    name: '',
    rfc: '',
    type: 'PF',
    regime: REGIMES_BY_TYPE.PF[0],
    email: '',
    phone: '',
    status: 'Activo',
    assignedObligationIds: getDefaultObligationIdsForType('PF', db.obligations),
  });

  const filteredTaxpayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.taxpayers.filter((tp) => {
      if (typeFilter !== 'ALL' && tp.type !== typeFilter) return false;
      if (statusFilter !== 'ALL' && tp.status !== statusFilter) return false;
      if (q) {
        const matchName = tp.name.toLowerCase().includes(q);
        const matchRfc = tp.rfc.toLowerCase().includes(q);
        const matchRegime = tp.regime.toLowerCase().includes(q);
        if (!matchName && !matchRfc && !matchRegime) return false;
      }
      return true;
    });
  }, [db.taxpayers, search, typeFilter, statusFilter]);

  const countsByType = useMemo(() => {
    const counts = { ALL: db.taxpayers.length, PF: 0, PM: 0, SF: 0 };
    for (const t of db.taxpayers) counts[t.type] += 1;
    return counts;
  }, [db.taxpayers]);

  const openCreateModal = () => {
    setFormError(null);
    setForm({
      name: '',
      rfc: '',
      type: 'PF',
      regime: REGIMES_BY_TYPE.PF[0],
      email: '',
      phone: '',
      status: 'Activo',
      assignedObligationIds: getDefaultObligationIdsForType('PF', db.obligations),
    });
    setModalOpen(true);
  };

  const openEditModal = (tp: Taxpayer) => {
    setFormError(null);
    const assigned =
      db.taxpayerObligations[tp.id] ?? getDefaultObligationIdsForType(tp.type, db.obligations);
    setForm({
      id: tp.id,
      name: tp.name,
      rfc: tp.rfc,
      type: tp.type,
      regime: tp.regime,
      email: tp.email || '',
      phone: tp.phone || '',
      status: tp.status,
      assignedObligationIds: [...assigned],
    });
    setModalOpen(true);
  };

  const handleTypeChange = (nextType: TaxpayerType) => {
    setForm((prev) => ({
      ...prev,
      type: nextType,
      regime: REGIMES_BY_TYPE[nextType][0],
      assignedObligationIds: prev.id
        ? prev.assignedObligationIds
        : getDefaultObligationIdsForType(nextType, db.obligations),
    }));
  };

  const toggleObligationInForm = (oblId: string) => {
    setForm((prev) => {
      const exists = prev.assignedObligationIds.includes(oblId);
      return {
        ...prev,
        assignedObligationIds: exists
          ? prev.assignedObligationIds.filter((id) => id !== oblId)
          : [...prev.assignedObligationIds, oblId],
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = form.name.trim();
    if (!cleanName) {
      setFormError('El nombre o razón social es obligatorio.');
      return;
    }

    const rfcCheck = validateRFC(form.rfc, form.type);
    if (!rfcCheck.valid) {
      setFormError(rfcCheck.error || 'RFC inválido.');
      return;
    }

    const duplicate = db.taxpayers.find(
      (t) => t.rfc.toUpperCase() === rfcCheck.normalized && t.id !== form.id,
    );
    if (duplicate) {
      setFormError(`Ya existe un contribuyente registrado con el RFC ${rfcCheck.normalized}.`);
      return;
    }

    if (form.assignedObligationIds.length === 0) {
      setFormError('Selecciona al menos una obligación fiscal aplicable.');
      return;
    }

    const now = new Date().toISOString();
    const isNew = !form.id;
    const existing = form.id ? db.taxpayers.find((t) => t.id === form.id) : undefined;

    const payload: Taxpayer = {
      id: form.id || `tp-${Date.now()}`,
      name: cleanName,
      rfc: rfcCheck.normalized,
      type: form.type,
      regime: form.regime,
      email: form.email.trim() || undefined,
      phone: form.phone.trim() || undefined,
      status: form.status,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    onSaveTaxpayer(payload, form.assignedObligationIds, isNew);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Padrón de Contribuyentes
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Administra Personas Físicas, Morales y Morales sin Fines de Lucro.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99]"
        >
          <Plus className="h-4 w-4" />
          Nuevo Contribuyente
        </button>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Type Pills */}
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'ALL', label: `Todos (${countsByType.ALL})` },
                { id: 'PF', label: `Física (${countsByType.PF})` },
                { id: 'PM', label: `Moral (${countsByType.PM})` },
                { id: 'SF', label: `Sin Lucro (${countsByType.SF})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                  typeFilter === tab.id
                    ? 'bg-slate-900 text-white dark:bg-emerald-600 dark:text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search & Status */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por Nombre, RFC o Régimen..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TaxpayerStatus | 'ALL')}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="ALL">Todos los estatus</option>
              <option value="Activo">Activos</option>
              <option value="Suspendido">Suspendidos</option>
            </select>
          </div>
        </div>
      </div>

      {/* Cards Grid */}
      {filteredTaxpayers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
            No se encontraron contribuyentes con los filtros actuales.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredTaxpayers.map((tp) => {
            const typeMeta = TAXPAYER_TYPE_META[tp.type];
            const summary = computeClientSummary(db, tp, year);
            const pct = summary.counts.compliancePercent;

            return (
              <div
                key={tp.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${typeMeta.badgeClass}`}
                    >
                      {getTypeIcon(tp.type)}
                      {typeMeta.label}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        tp.status === 'Activo'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {tp.status}
                    </span>
                  </div>

                  <h3 className="mt-3 line-clamp-2 text-base font-bold text-slate-900 dark:text-white">
                    {tp.name}
                  </h3>
                  <p className="mt-0.5 font-mono text-xs font-semibold tracking-wider text-emerald-700 dark:text-emerald-400">
                    {tp.rfc}
                  </p>
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    {tp.regime}
                  </p>

                  {(tp.email || tp.phone) && (
                    <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      {tp.email && (
                        <div className="flex items-center gap-1.5 truncate">
                          <Mail className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{tp.email}</span>
                        </div>
                      )}
                      {tp.phone && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 shrink-0" />
                          <span>{tp.phone}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Progress + Actions */}
                <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      Cumplimiento {year} ({summary.assignedObligations.length} oblig.)
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${
                        pct >= 90 ? 'bg-emerald-500' : pct >= 75 ? 'bg-amber-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenMatrix(tp.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700"
                      >
                        <CalendarCheck2 className="h-3.5 w-3.5" />
                        Matriz
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenClientDetail(tp.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        KPI
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(tp)}
                        title="Editar contribuyente"
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(tp.id)}
                        title="Eliminar contribuyente"
                        className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {form.id ? 'Editar Contribuyente' : 'Nuevo Contribuyente'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {formError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
                  {formError}
                </div>
              )}

              {/* Classification selector */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Clasificación Fiscal
                </label>
                <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {(['PF', 'PM', 'SF'] as TaxpayerType[]).map((t) => {
                    const meta = TAXPAYER_TYPE_META[t];
                    const selected = form.type === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => handleTypeChange(t)}
                        className={`flex items-center gap-2 rounded-xl border p-2.5 text-left text-xs font-semibold transition ${
                          selected
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {getTypeIcon(t)}
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nombre completo o Razón Social *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ej. Constructora del Valle S.A. de C.V."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    RFC ({TAXPAYER_TYPE_META[form.type].rfcLength} caracteres) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={13}
                    value={form.rfc}
                    onChange={(e) => setForm({ ...form, rfc: e.target.value.toUpperCase() })}
                    placeholder={TAXPAYER_TYPE_META[form.type].description}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm uppercase text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Estatus ante el padrón
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as TaxpayerStatus })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="Activo">Activo</option>
                    <option value="Suspendido">Suspendido</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Régimen Fiscal *
                  </label>
                  <select
                    value={form.regime}
                    onChange={(e) => setForm({ ...form, regime: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  >
                    {REGIMES_BY_TYPE[form.type].map((reg) => (
                      <option key={reg} value={reg}>
                        {reg}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Correo electrónico (opcional)
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="contacto@cliente.mx"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Teléfono (opcional)
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="55 1234 5678"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>

              {/* Assigned Obligations */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Obligaciones aplicables en su matriz ({form.assignedObligationIds.length})
                </p>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {db.obligations.map((obl) => {
                    const checked = form.assignedObligationIds.includes(obl.id);
                    return (
                      <label
                        key={obl.id}
                        className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-white p-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleObligationInForm(obl.id)}
                          className="mt-0.5 h-3.5 w-3.5 rounded accent-emerald-600"
                        />
                        <span>
                          <strong className="text-slate-900 dark:text-white">{obl.code}</strong>{' '}
                          <span className="text-slate-600 dark:text-slate-300">— {obl.name}</span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  {form.id ? 'Guardar Cambios' : 'Registrar Contribuyente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              ¿Eliminar contribuyente?
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Se eliminará del padrón junto con todo su historial de cumplimiento registrado. Esta
              acción no se puede deshacer (a menos que restaures un respaldo previo).
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteTaxpayer(deleteConfirmId);
                  setDeleteConfirmId(null);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Eliminar definitivamente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
