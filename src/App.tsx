import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck2,
  Download,
  FileBarChart2,
  LayoutDashboard,
  Lock,
  Moon,
  Settings,
  ShieldCheck,
  Smartphone,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { ClientDetailModal } from './components/ClientDetailModal';
import { ComplianceMatrixView } from './components/ComplianceMatrixView';
import { DashboardView } from './components/DashboardView';
import { LockScreen } from './components/LockScreen';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { TaxpayersView } from './components/TaxpayersView';
import { DEFAULT_OBLIGATIONS_CATALOG } from './data/satCatalog';
import { createSeedDatabase, makeRecordKey } from './data/seedData';
import {
  createBackupFileContent,
  getDaysSinceBackup,
  loadDatabase,
  saveDatabase,
} from './services/storage';
import {
  AppDatabase,
  AppTab,
  ComplianceStatus,
  FirmSettings,
  ObligationDefinition,
  StorageStats,
  Taxpayer,
} from './types/fiscal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const FISCAL_YEARS = [2024, 2025, 2026, 2027];

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard KPI', shortLabel: 'Inicio', icon: LayoutDashboard },
  { id: 'taxpayers', label: 'Contribuyentes', shortLabel: 'Clientes', icon: Users },
  { id: 'matrix', label: 'Matriz Obligaciones', shortLabel: 'Matriz', icon: CalendarCheck2 },
  { id: 'reports', label: 'Reportes PDF/PNG', shortLabel: 'Reportes', icon: FileBarChart2 },
  { id: 'settings', label: 'Configuración', shortLabel: 'Ajustes', icon: Settings },
];

export function App() {
  const [db, setDb] = useState<AppDatabase | null>(null);
  const [storageStats, setStorageStats] = useState<StorageStats | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [year, setYear] = useState<number>(2026);
  const [selectedTaxpayerId, setSelectedTaxpayerId] = useState<string>('tp-pf-1');
  const [detailModalTaxpayerId, setDetailModalTaxpayerId] = useState<string | null>(null);
  const [dismissBackupBanner, setDismissBackupBanner] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);

  useEffect(() => {
    let mounted = true;
    loadDatabase().then(({ database, stats }) => {
      if (!mounted) return;
      setDb(database);
      setStorageStats(stats);
      setIsUnlocked(!database.settings.accessLock?.enabled);
      setYear(database.settings.defaultYear || 2026);
      if (database.taxpayers.length > 0) {
        setSelectedTaxpayerId(database.taxpayers[0].id);
      }
    });

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => {
      mounted = false;
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  useEffect(() => {
    if (!db) return;
    document.documentElement.classList.toggle('dark', db.settings.theme === 'dark');
  }, [db]);

  const commitDatabase = useCallback((updater: (prev: AppDatabase) => AppDatabase) => {
    setDb((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void saveDatabase(next).then((stats) => {
        setStorageStats(stats);
      });
      return next;
    });
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const handleQuickBackupDownload = () => {
    if (!db) return;
    const { filename, content, exportedAt } = createBackupFileContent(db);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    commitDatabase((prev) => ({
      ...prev,
      settings: { ...prev.settings, lastBackupAt: exportedAt },
    }));
  };

  const handleSaveTaxpayer = (
    taxpayer: Taxpayer,
    assignedObligationIds: string[],
    isNew: boolean,
  ) => {
    commitDatabase((prev) => {
      const taxpayers = isNew
        ? [...prev.taxpayers, taxpayer]
        : prev.taxpayers.map((t) => (t.id === taxpayer.id ? taxpayer : t));
      return {
        ...prev,
        taxpayers,
        taxpayerObligations: {
          ...prev.taxpayerObligations,
          [taxpayer.id]: assignedObligationIds,
        },
      };
    });
    if (isNew) {
      setSelectedTaxpayerId(taxpayer.id);
    }
  };

  const handleDeleteTaxpayer = (taxpayerId: string) => {
    commitDatabase((prev) => {
      const remaining = prev.taxpayers.filter((t) => t.id !== taxpayerId);
      const nextRecords = { ...prev.records };
      for (const key of Object.keys(nextRecords)) {
        if (nextRecords[key].taxpayerId === taxpayerId) {
          delete nextRecords[key];
        }
      }
      const nextAssignments = { ...prev.taxpayerObligations };
      delete nextAssignments[taxpayerId];

      if (selectedTaxpayerId === taxpayerId) {
        setSelectedTaxpayerId(remaining[0]?.id || '');
      }

      return {
        ...prev,
        taxpayers: remaining,
        records: nextRecords,
        taxpayerObligations: nextAssignments,
      };
    });
  };

  const handleUpdateCell = (
    taxpayerId: string,
    targetYear: number,
    obligationId: string,
    month: number,
    patch: {
      status: ComplianceStatus;
      filingDate?: string;
      folio?: string;
      notes?: string;
    },
  ) => {
    commitDatabase((prev) => {
      const key = makeRecordKey(taxpayerId, targetYear, obligationId, month);
      return {
        ...prev,
        records: {
          ...prev.records,
          [key]: {
            id: key,
            taxpayerId,
            year: targetYear,
            obligationId,
            month,
            status: patch.status,
            filingDate: patch.filingDate,
            folio: patch.folio,
            notes: patch.notes,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
  };

  const handleBulkRowUpdate = (
    taxpayerId: string,
    targetYear: number,
    obligationId: string,
    status: ComplianceStatus,
  ) => {
    commitDatabase((prev) => {
      const nextRecords = { ...prev.records };
      const now = new Date().toISOString();
      for (let m = 0; m < 12; m++) {
        const key = makeRecordKey(taxpayerId, targetYear, obligationId, m);
        const existing = nextRecords[key];
        nextRecords[key] = {
          id: key,
          taxpayerId,
          year: targetYear,
          obligationId,
          month: m,
          status,
          filingDate: existing?.filingDate,
          folio: existing?.folio,
          notes: existing?.notes,
          updatedAt: now,
        };
      }
      return { ...prev, records: nextRecords };
    });
  };

  const handleUpdateTaxpayerObligations = (taxpayerId: string, obligationIds: string[]) => {
    commitDatabase((prev) => ({
      ...prev,
      taxpayerObligations: {
        ...prev.taxpayerObligations,
        [taxpayerId]: obligationIds,
      },
    }));
  };

  const handleAddCustomObligation = (
    obligation: ObligationDefinition,
    assignToTaxpayerId?: string,
  ) => {
    commitDatabase((prev) => {
      const nextAssignments = { ...prev.taxpayerObligations };
      if (assignToTaxpayerId) {
        const current = nextAssignments[assignToTaxpayerId] ?? [];
        if (!current.includes(obligation.id)) {
          nextAssignments[assignToTaxpayerId] = [...current, obligation.id];
        }
      }
      return {
        ...prev,
        obligations: [...prev.obligations, obligation],
        taxpayerObligations: nextAssignments,
      };
    });
  };

  const handleDeleteObligation = (obligationId: string) => {
    commitDatabase((prev) => {
      const nextAssignments: Record<string, string[]> = {};
      for (const [tpId, list] of Object.entries(prev.taxpayerObligations)) {
        nextAssignments[tpId] = list.filter((id) => id !== obligationId);
      }
      const nextRecords = { ...prev.records };
      for (const key of Object.keys(nextRecords)) {
        if (nextRecords[key].obligationId === obligationId) {
          delete nextRecords[key];
        }
      }
      return {
        ...prev,
        obligations: prev.obligations.filter((o) => o.id !== obligationId),
        taxpayerObligations: nextAssignments,
        records: nextRecords,
      };
    });
  };

  const handleRestoreDefaultCatalog = () => {
    commitDatabase((prev) => {
      const existingIds = new Set(prev.obligations.map((o) => o.id));
      const missingDefaults = DEFAULT_OBLIGATIONS_CATALOG.filter((d) => !existingIds.has(d.id));
      if (missingDefaults.length === 0) return prev;
      return {
        ...prev,
        obligations: [...missingDefaults, ...prev.obligations],
      };
    });
  };

  const handleUpdateSettings = (patch: Partial<FirmSettings>) => {
    commitDatabase((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  };

  const handleRestoreDatabase = (nextDb: AppDatabase) => {
    commitDatabase(() => nextDb);
    setYear(nextDb.settings.defaultYear || 2026);
    if (nextDb.taxpayers.length > 0) {
      setSelectedTaxpayerId(nextDb.taxpayers[0].id);
    }
  };

  const handleResetDemoData = () => {
    const seeded = createSeedDatabase(2026);
    commitDatabase(() => seeded);
    setYear(2026);
    setSelectedTaxpayerId(seeded.taxpayers[0]?.id || '');
  };

  if (!db || !storageStats) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
          <p className="mt-3 text-sm font-semibold text-slate-600 dark:text-slate-300">
            Cargando base local comprimida...
          </p>
        </div>
      </div>
    );
  }

  if (db.settings.accessLock?.enabled && !isUnlocked) {
    return <LockScreen settings={db.settings} onUnlock={() => setIsUnlocked(true)} />;
  }

  const daysSinceBackup = getDaysSinceBackup(db.settings.lastBackupAt);
  const showBackupAlert =
    !dismissBackupBanner &&
    (daysSinceBackup === null || daysSinceBackup >= db.settings.backupReminderDays);

  return (
    <div className="min-h-screen bg-slate-50 pb-20 text-slate-900 dark:bg-slate-950 dark:text-slate-100 lg:flex lg:pb-0">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:flex">
        <div>
          <div className="flex items-center gap-2.5 px-2 py-2">
            {db.settings.logoDataUrl ? (
              <img
                src={db.settings.logoDataUrl}
                alt="Logo"
                className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-0.5 dark:border-slate-700"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 dark:bg-emerald-600 dark:text-white">
                <ShieldCheck className="h-6 w-6" />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                {db.settings.firmName || 'Control SAT'}
              </p>
              <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {db.settings.firmSubtitle || 'Cumplimiento Fiscal'}
              </p>
            </div>
          </div>

          <nav className="mt-6 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm dark:bg-emerald-600'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstallPwa}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              <Smartphone className="h-4 w-4" />
              Instalar App (PWA)
            </button>
          )}
          <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
            <p className="font-semibold text-slate-700 dark:text-slate-200">
              {db.settings.firmName}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Ahorro compresión: <strong>{storageStats.savingsPercent.toFixed(1)}%</strong>
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 lg:hidden">
            {db.settings.logoDataUrl ? (
              <img
                src={db.settings.logoDataUrl}
                alt="Logo"
                className="h-8 w-8 shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-0.5 dark:border-slate-700"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-emerald-400 dark:bg-emerald-600 dark:text-white">
                <ShieldCheck className="h-5 w-5" />
              </div>
            )}
            <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
              {db.settings.firmName || 'Control SAT'}
            </span>
          </div>

          <div className="hidden text-xs font-medium text-slate-500 dark:text-slate-400 lg:block">
            Registro visual exclusivo de cumplimiento • Almacenamiento 100% local (IndexedDB + lz-string)
          </div>

          <div className="flex items-center gap-2">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallPwa}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 lg:hidden"
              >
                <Smartphone className="h-3.5 w-3.5" />
                Instalar
              </button>
            )}

            <select
              aria-label="Ejercicio fiscal"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white sm:text-sm"
            >
              {FISCAL_YEARS.map((y) => (
                <option key={y} value={y}>
                  Ejercicio {y}
                </option>
              ))}
            </select>

            {db.settings.accessLock?.enabled && (
              <button
                type="button"
                onClick={() => setIsUnlocked(false)}
                title="Bloquear aplicación"
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <Lock className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                handleUpdateSettings({
                  theme: db.settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              title="Cambiar tema claro/oscuro"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              {db.settings.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </header>

        {/* Backup Reminder Banner (>7 days) */}
        {showBackupAlert && (
          <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2.5 dark:border-amber-900/60 dark:bg-amber-950/40 sm:px-6">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  {daysSinceBackup === null
                    ? 'Aún no has descargado un respaldo local comprimido de tu información.'
                    : `Han pasado ${daysSinceBackup} días desde tu último respaldo local.`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleQuickBackupDownload}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Descargar respaldo ahora
                </button>
                <button
                  type="button"
                  onClick={() => setDismissBackupBanner(true)}
                  aria-label="Cerrar aviso"
                  className="rounded-lg p-1 text-amber-700 hover:bg-amber-200/60 dark:text-amber-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Active View */}
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          {activeTab === 'dashboard' && (
            <DashboardView
              db={db}
              year={year}
              onOpenClientDetail={(id) => setDetailModalTaxpayerId(id)}
              onOpenMatrix={(id) => {
                setSelectedTaxpayerId(id);
                setActiveTab('matrix');
              }}
            />
          )}

          {activeTab === 'taxpayers' && (
            <TaxpayersView
              db={db}
              year={year}
              onSaveTaxpayer={handleSaveTaxpayer}
              onDeleteTaxpayer={handleDeleteTaxpayer}
              onOpenMatrix={(id) => {
                setSelectedTaxpayerId(id);
                setActiveTab('matrix');
              }}
              onOpenClientDetail={(id) => setDetailModalTaxpayerId(id)}
            />
          )}

          {activeTab === 'matrix' && (
            <ComplianceMatrixView
              db={db}
              year={year}
              selectedTaxpayerId={selectedTaxpayerId}
              onSelectTaxpayerId={setSelectedTaxpayerId}
              onUpdateCell={handleUpdateCell}
              onBulkRowUpdate={handleBulkRowUpdate}
              onUpdateTaxpayerObligations={handleUpdateTaxpayerObligations}
              onAddCustomObligation={handleAddCustomObligation}
              onDeleteObligation={handleDeleteObligation}
              onRestoreDefaultCatalog={handleRestoreDefaultCatalog}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              db={db}
              year={year}
              selectedTaxpayerId={selectedTaxpayerId}
              onSelectTaxpayerId={setSelectedTaxpayerId}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              db={db}
              storageStats={storageStats}
              onUpdateSettings={handleUpdateSettings}
              onRestoreDatabase={handleRestoreDatabase}
              onResetDemoData={handleResetDemoData}
              onLockApp={() => setIsUnlocked(false)}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="no-print fixed bottom-0 left-0 right-0 z-40 flex border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95 lg:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-[11px] font-semibold transition ${
                active
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Individual Client Detail Modal */}
      {detailModalTaxpayerId && (
        <ClientDetailModal
          db={db}
          taxpayerId={detailModalTaxpayerId}
          year={year}
          onClose={() => setDetailModalTaxpayerId(null)}
          onQuickToggleCell={(tpId, targetYear, oblId, mIdx, nextStatus) =>
            handleUpdateCell(tpId, targetYear, oblId, mIdx, { status: nextStatus })
          }
          onOpenMatrix={(id) => {
            setSelectedTaxpayerId(id);
            setActiveTab('matrix');
          }}
          onOpenReport={(id) => {
            setSelectedTaxpayerId(id);
            setActiveTab('reports');
          }}
        />
      )}
    </div>
  );
}

export default App;
