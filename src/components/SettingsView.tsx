import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  Lock,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  createBackupFileContent,
  formatBytes,
  getDaysSinceBackup,
  parseBackupFileContent,
} from '../services/storage';
import { AppDatabase, BackupPreview, FirmSettings, StorageStats } from '../types/fiscal';
import { generateSalt, hashPassword } from '../utils/passwordHash';

interface SettingsViewProps {
  db: AppDatabase;
  storageStats: StorageStats;
  onUpdateSettings: (patch: Partial<FirmSettings>) => void;
  onRestoreDatabase: (nextDb: AppDatabase) => void;
  onResetDemoData: () => void;
  onLockApp: () => void;
}

function resizeImageToDataUrl(file: File, maxSize = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png', 0.9));
      };
      img.onerror = () => reject(new Error('Archivo de imagen inválido.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.readAsDataURL(file);
  });
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  db,
  storageStats,
  onUpdateSettings,
  onRestoreDatabase,
  onResetDemoData,
  onLockApp,
}) => {
  const [firmName, setFirmName] = useState(db.settings.firmName);
  const [firmSubtitle, setFirmSubtitle] = useState(db.settings.firmSubtitle);
  const [reminderDays, setReminderDays] = useState(db.settings.backupReminderDays);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [backupPreview, setBackupPreview] = useState<BackupPreview | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdHint, setPwdHint] = useState(db.settings.accessLock?.hint || '');
  const [showPwdFields, setShowPwdFields] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdActionMode, setPwdActionMode] = useState<'set' | 'remove'>('set');

  const backupInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const daysSince = getDaysSinceBackup(db.settings.lastBackupAt);
  const needsBackup = daysSince === null || daysSince >= db.settings.backupReminderDays;

  const handleSaveFirm = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      firmName: firmName.trim() || 'Despacho Contable & Fiscal',
      firmSubtitle: firmSubtitle.trim() || 'Control de Cumplimiento SAT México',
      backupReminderDays: Math.max(1, Number(reminderDays) || 7),
    });
    setSavedNotice('Configuración del despacho guardada.');
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      onUpdateSettings({ logoDataUrl: dataUrl });
      setSavedNotice('Logo corporativo actualizado.');
      setTimeout(() => setSavedNotice(null), 3500);
    } catch (err) {
      setBackupError(err instanceof Error ? err.message : 'Error al cargar logo.');
    }
    e.target.value = '';
  };

  const handleExportBackup = () => {
    setBackupError(null);
    const { filename, content, exportedAt } = createBackupFileContent(db);
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    onUpdateSettings({ lastBackupAt: exportedAt });
    setSavedNotice(`Respaldo comprimido descargado: ${filename}`);
  };

  const handleBackupFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setBackupError(null);
    setBackupPreview(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const preview = parseBackupFileContent(text);
      setBackupPreview(preview);
    } catch (err) {
      setBackupError(
        err instanceof Error ? err.message : 'No se pudo leer el archivo de respaldo.',
      );
    }
    e.target.value = '';
  };

  const handleConfirmRestore = () => {
    if (!backupPreview) return;
    onRestoreDatabase(backupPreview.database);
    setFirmName(backupPreview.database.settings.firmName);
    setFirmSubtitle(backupPreview.database.settings.firmSubtitle);
    setReminderDays(backupPreview.database.settings.backupReminderDays);
    setBackupPreview(null);
    setSavedNotice('Respaldo restaurado exitosamente.');
  };

  const hasPassword = Boolean(db.settings.accessLock?.enabled);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);

    if (hasPassword) {
      const lock = db.settings.accessLock;
      if (!lock?.passwordHash || !lock.salt) return;
      if (!currentPwd) {
        setPwdError('Ingresa tu contraseña actual.');
        return;
      }
      const currentHash = await hashPassword(currentPwd, lock.salt);
      if (currentHash !== lock.passwordHash) {
        setPwdError('La contraseña actual no coincide.');
        return;
      }

      if (pwdActionMode === 'remove') {
        onUpdateSettings({ accessLock: { enabled: false } });
        setCurrentPwd('');
        setNewPwd('');
        setConfirmPwd('');
        setPwdHint('');
        setPwdActionMode('set');
        setSavedNotice('Contraseña de acceso desactivada.');
        return;
      }
    }

    if (newPwd.length < 4) {
      setPwdError('La nueva contraseña debe tener al menos 4 caracteres.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('Las contraseñas no coinciden.');
      return;
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(newPwd, salt);
    onUpdateSettings({
      accessLock: {
        enabled: true,
        passwordHash,
        salt,
        hint: pwdHint.trim() || undefined,
      },
    });
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
    setSavedNotice(
      hasPassword ? 'Contraseña actualizada correctamente.' : 'Contraseña de acceso activada.',
    );
  };

  const ratioPercent =
    storageStats.rawBytes > 0
      ? Math.min(100, Math.round((storageStats.compressedBytes / storageStats.rawBytes) * 100))
      : 100;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
          Configuración, Almacenamiento y Respaldos
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Personaliza tus reportes, monitorea la compresión lz-string y administra tus copias locales.
        </p>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {backupError && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{backupError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Branding Card (App Name & Logo) */}
        <form
          onSubmit={handleSaveFirm}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <Building2 className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Logo y Nombre de la Aplicación / Despacho
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Se muestra en el menú de la app, en la pantalla de bloqueo y en todos los reportes PDF/PNG.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Nombre de la App / Despacho
              </label>
              <input
                type="text"
                value={firmName}
                onChange={(e) => setFirmName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Subtítulo / Especialidad
              </label>
              <input
                type="text"
                value={firmSubtitle}
                onChange={(e) => setFirmSubtitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Recordatorio de respaldo (días)
              </label>
              <input
                type="number"
                min={1}
                max={90}
                value={reminderDays}
                onChange={(e) => setReminderDays(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              {db.settings.logoDataUrl ? (
                <img
                  src={db.settings.logoDataUrl}
                  alt="Logo actual"
                  className="h-14 w-14 rounded-xl border border-slate-200 bg-white object-contain p-1"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-900">
                  <Building2 className="h-6 w-6" />
                </div>
              )}
              <div>
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Logotipo personalizado
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Se optimiza automáticamente para no saturar el almacenamiento local.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {db.settings.logoDataUrl ? 'Cambiar Logo' : 'Agregar Logo'}
              </button>
              {db.settings.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ logoDataUrl: undefined })}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-900 dark:bg-slate-900 dark:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Quitar
                </button>
              )}
              <input
                ref={logoInputRef}
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              Guardar Nombre y Configuración
            </button>
          </div>
        </form>

        {/* Access Password Security Card */}
        <form
          onSubmit={handlePasswordSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2"
        >
          <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <span className="rounded-xl bg-slate-900 p-2 text-emerald-400 dark:bg-emerald-600 dark:text-white">
                <KeyRound className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Seguridad y Contraseña de Acceso
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Protege el acceso local en tu dispositivo (cifrada con SHA-256 en tu almacenamiento).
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                  hasPassword
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                {hasPassword ? 'Contraseña activa' : 'Sin contraseña'}
              </span>
              {hasPassword && (
                <button
                  type="button"
                  onClick={onLockApp}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Bloquear ahora
                </button>
              )}
            </div>
          </div>

          {pwdError && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {pwdError}
            </div>
          )}

          {hasPassword && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setPwdActionMode('set');
                  setPwdError(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  pwdActionMode === 'set'
                    ? 'bg-slate-900 text-white dark:bg-emerald-600'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Cambiar contraseña
              </button>
              <button
                type="button"
                onClick={() => {
                  setPwdActionMode('remove');
                  setPwdError(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  pwdActionMode === 'remove'
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                Eliminar contraseña
              </button>
            </div>
          )}

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {hasPassword && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Contraseña actual *
                </label>
                <input
                  type={showPwdFields ? 'text' : 'password'}
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            )}

            {(!hasPassword || pwdActionMode === 'set') && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {hasPassword ? 'Nueva contraseña *' : 'Crear contraseña (mín. 4) *'}
                  </label>
                  <input
                    type={showPwdFields ? 'text' : 'password'}
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Confirmar contraseña *
                  </label>
                  <input
                    type={showPwdFields ? 'text' : 'password'}
                    value={confirmPwd}
                    onChange={(e) => setConfirmPwd(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Pista (opcional)
                  </label>
                  <input
                    type="text"
                    value={pwdHint}
                    onChange={(e) => setPwdHint(e.target.value)}
                    placeholder="Ej. Iniciales + año"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowPwdFields((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            >
              {showPwdFields ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showPwdFields ? 'Ocultar contraseñas' : 'Mostrar contraseñas'}
            </button>

            <button
              type="submit"
              className={`rounded-xl px-5 py-2 text-sm font-semibold text-white transition ${
                hasPassword && pwdActionMode === 'remove'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700'
              }`}
            >
              {!hasPassword
                ? 'Crear Contraseña de Acceso'
                : pwdActionMode === 'remove'
                  ? 'Desactivar Contraseña'
                  : 'Actualizar Contraseña'}
            </button>
          </div>
        </form>

        {/* Storage & lz-string Compression Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="rounded-xl bg-emerald-100 p-2 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Database className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Almacenamiento Local y Compresión lz-string
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  100% offline en tu dispositivo (sin servidores externos)
                </p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              {storageStats.savingsPercent.toFixed(1)}% ahorro
            </span>
          </div>

          <div className="mt-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/70">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  JSON sin comprimir
                </p>
                <p className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white">
                  {formatBytes(storageStats.rawBytes)}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/30">
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  Espacio real comprimido
                </p>
                <p className="mt-0.5 text-lg font-bold text-emerald-700 dark:text-emerald-300">
                  {formatBytes(storageStats.compressedBytes)}
                </p>
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Ocupación tras compresión</span>
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {ratioPercent}% del tamaño original
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all"
                  style={{ width: `${ratioPercent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1 text-xs">
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                  storageStats.indexedDbActive
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-amber-200 bg-amber-50 text-amber-700'
                }`}
              >
                <HardDrive className="h-3.5 w-3.5" />
                IndexedDB (Principal): {storageStats.indexedDbActive ? 'Activo' : 'No disponible'}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                  storageStats.localStorageActive
                    ? 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300'
                    : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                LocalStorage (Espejo): {storageStats.localStorageActive ? 'Activo' : 'Limitado'}
              </span>
            </div>
          </div>
        </div>

        {/* Backup & Restore Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Respaldos Portables (PC / Celular / Nube)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Exporta o restaura tu base comprimida entre dispositivos.
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                needsBackup
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
              }`}
            >
              {daysSince === null
                ? 'Sin respaldos aún'
                : daysSince === 0
                  ? 'Respaldo hoy'
                  : `Hace ${daysSince} día(s)`}
            </span>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 sm:text-sm"
            >
              <Download className="h-4 w-4" />
              Exportar Respaldo Comprimido
            </button>

            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:text-sm"
            >
              <Upload className="h-4 w-4" />
              Restaurar Respaldo
            </button>
            <input
              ref={backupInputRef}
              type="file"
              accept=".json,.bak,application/json"
              onChange={handleBackupFileSelected}
              className="hidden"
            />
          </div>

          {backupPreview && (
            <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50/70 p-4 dark:border-amber-800 dark:bg-amber-950/30">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                Vista previa antes de sobrescribir
              </h3>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-200">
                <div>
                  Despacho: <strong>{backupPreview.firmName}</strong>
                </div>
                <div>
                  Contribuyentes: <strong>{backupPreview.taxpayerCount}</strong>
                </div>
                <div>
                  Registros de estatus: <strong>{backupPreview.recordCount}</strong>
                </div>
                <div>
                  Catálogo obligaciones: <strong>{backupPreview.obligationCount}</strong>
                </div>
                <div className="col-span-2 text-[11px] text-slate-500 dark:text-slate-400">
                  Exportado el:{' '}
                  {new Date(backupPreview.exportedAt).toLocaleString('es-MX')} (
                  {formatBytes(backupPreview.compressedBytes)})
                </div>
              </div>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBackupPreview(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConfirmRestore}
                  className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  Confirmar y Restaurar
                </button>
              </div>
            </div>
          )}

          <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                ¿Necesitas reiniciar la base de demostración?
              </span>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:underline dark:text-rose-400"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restablecer datos demo
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="text-slate-500 hover:underline"
                  >
                    No
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetDemoData();
                      setConfirmReset(false);
                      setSavedNotice('Base restablecida con datos de ejemplo SAT.');
                    }}
                    className="rounded-md bg-rose-600 px-2.5 py-1 font-semibold text-white"
                  >
                    Sí, restablecer
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
