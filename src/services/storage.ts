import { get, set } from 'idb-keyval';
import {
  compressToBase64,
  compressToUTF16,
  decompressFromBase64,
  decompressFromUTF16,
} from 'lz-string';
import { AppDatabase, BackupPreview, StorageStats } from '../types/fiscal';
import { createSeedDatabase } from '../data/seedData';

const IDB_KEY = 'sat_cumplimiento_db_v1';
const LS_KEY = 'sat_cumplimiento_db_v1_ls';
const BACKUP_FORMAT_TAG = 'SAT_CUMPLIMIENTO_BACKUP_V1';

interface BackupEnvelope {
  format: string;
  compressed: true;
  algorithm: 'lz-string-base64';
  exportedAt: string;
  firmName: string;
  stats: {
    taxpayerCount: number;
    obligationCount: number;
    recordCount: number;
    rawBytes: number;
    compressedBytes: number;
  };
  payload: string;
}

function isValidDatabase(candidate: unknown): candidate is AppDatabase {
  if (!candidate || typeof candidate !== 'object') return false;
  const obj = candidate as Partial<AppDatabase>;
  return (
    typeof obj.version === 'number' &&
    Array.isArray(obj.taxpayers) &&
    Array.isArray(obj.obligations) &&
    typeof obj.records === 'object' &&
    obj.records !== null &&
    typeof obj.taxpayerObligations === 'object' &&
    obj.taxpayerObligations !== null &&
    typeof obj.settings === 'object' &&
    obj.settings !== null
  );
}

function tryDecompress(raw: string): AppDatabase | null {
  try {
    const decompressed = decompressFromUTF16(raw);
    if (decompressed) {
      const parsed = JSON.parse(decompressed) as unknown;
      if (isValidDatabase(parsed)) return parsed;
    }
  } catch {
    // Fallback to plain JSON check below
  }

  try {
    const parsedPlain = JSON.parse(raw) as unknown;
    if (isValidDatabase(parsedPlain)) return parsedPlain;
  } catch {
    // Ignore invalid payload
  }

  return null;
}

export function calculateStorageStats(
  db: AppDatabase,
  indexedDbActive: boolean,
  localStorageActive: boolean,
  lastSavedAt = new Date().toISOString(),
): StorageStats {
  const rawJson = JSON.stringify(db);
  const rawBytes = new Blob([rawJson]).size;
  const compressed = compressToUTF16(rawJson);
  const compressedBytes = compressed.length * 2;
  const savingsPercent =
    rawBytes > 0
      ? Math.max(0, Math.round(((rawBytes - compressedBytes) / rawBytes) * 1000) / 10)
      : 0;

  return {
    rawBytes,
    compressedBytes,
    savingsPercent,
    indexedDbActive,
    localStorageActive,
    lastSavedAt,
  };
}

export async function loadDatabase(): Promise<{
  database: AppDatabase;
  stats: StorageStats;
  isFirstRun: boolean;
}> {
  let indexedDbActive = true;
  let localStorageActive = true;

  let loaded: AppDatabase | null = null;

  try {
    const idbPayload = await get<string>(IDB_KEY);
    if (typeof idbPayload === 'string' && idbPayload.length > 0) {
      loaded = tryDecompress(idbPayload);
    }
  } catch {
    indexedDbActive = false;
  }

  if (!loaded) {
    try {
      const lsPayload = window.localStorage.getItem(LS_KEY);
      if (lsPayload) {
        loaded = tryDecompress(lsPayload);
      }
    } catch {
      localStorageActive = false;
    }
  }

  if (loaded) {
    const stats = calculateStorageStats(loaded, indexedDbActive, localStorageActive);
    return { database: loaded, stats, isFirstRun: false };
  }

  const seeded = createSeedDatabase(new Date().getFullYear() === 2026 ? 2026 : new Date().getFullYear());
  const stats = await saveDatabase(seeded);
  return { database: seeded, stats, isFirstRun: true };
}

export async function saveDatabase(db: AppDatabase): Promise<StorageStats> {
  const rawJson = JSON.stringify(db);
  const rawBytes = new Blob([rawJson]).size;
  const compressed = compressToUTF16(rawJson);
  const compressedBytes = compressed.length * 2;
  const savingsPercent =
    rawBytes > 0
      ? Math.max(0, Math.round(((rawBytes - compressedBytes) / rawBytes) * 1000) / 10)
      : 0;

  let indexedDbActive = false;
  let localStorageActive = false;

  try {
    await set(IDB_KEY, compressed);
    indexedDbActive = true;
  } catch {
    indexedDbActive = false;
  }

  try {
    window.localStorage.setItem(LS_KEY, compressed);
    localStorageActive = true;
  } catch {
    localStorageActive = false;
  }

  return {
    rawBytes,
    compressedBytes,
    savingsPercent,
    indexedDbActive,
    localStorageActive,
    lastSavedAt: new Date().toISOString(),
  };
}

export function createBackupFileContent(db: AppDatabase): {
  filename: string;
  content: string;
  exportedAt: string;
} {
  const exportedAt = new Date().toISOString();
  const rawJson = JSON.stringify(db);
  const rawBytes = new Blob([rawJson]).size;
  const payload = compressToBase64(rawJson);
  const compressedBytes = new Blob([payload]).size;

  const envelope: BackupEnvelope = {
    format: BACKUP_FORMAT_TAG,
    compressed: true,
    algorithm: 'lz-string-base64',
    exportedAt,
    firmName: db.settings.firmName || 'Despacho Contable',
    stats: {
      taxpayerCount: db.taxpayers.length,
      obligationCount: db.obligations.length,
      recordCount: Object.keys(db.records).length,
      rawBytes,
      compressedBytes,
    },
    payload,
  };

  const now = new Date();
  const datePart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`;
  const timePart = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(
    2,
    '0',
  )}`;

  return {
    filename: `respaldo_fiscal_${datePart}_${timePart}.json`,
    content: JSON.stringify(envelope, null, 2),
    exportedAt,
  };
}

export function parseBackupFileContent(fileText: string): BackupPreview {
  const parsed = JSON.parse(fileText) as Partial<BackupEnvelope> | AppDatabase;

  if (
    parsed &&
    typeof parsed === 'object' &&
    'format' in parsed &&
    parsed.format === BACKUP_FORMAT_TAG &&
    typeof parsed.payload === 'string'
  ) {
    const decompressed = decompressFromBase64(parsed.payload);
    if (!decompressed) {
      throw new Error('No se pudo descomprimir el contenido del respaldo.');
    }
    const db = JSON.parse(decompressed) as unknown;
    if (!isValidDatabase(db)) {
      throw new Error('La estructura interna del respaldo no es válida.');
    }
    const rawBytes = new Blob([decompressed]).size;
    return {
      database: db,
      exportedAt: parsed.exportedAt || new Date().toISOString(),
      taxpayerCount: db.taxpayers.length,
      obligationCount: db.obligations.length,
      recordCount: Object.keys(db.records).length,
      compressedBytes: new Blob([fileText]).size,
      rawBytes,
      firmName: db.settings.firmName || parsed.firmName || 'Despacho',
    };
  }

  if (isValidDatabase(parsed)) {
    const rawBytes = new Blob([fileText]).size;
    return {
      database: parsed,
      exportedAt: new Date().toISOString(),
      taxpayerCount: parsed.taxpayers.length,
      obligationCount: parsed.obligations.length,
      recordCount: Object.keys(parsed.records).length,
      compressedBytes: rawBytes,
      rawBytes,
      firmName: parsed.settings.firmName || 'Despacho',
    };
  }

  throw new Error('El archivo seleccionado no corresponde a un respaldo válido de Control Fiscal SAT.');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function getDaysSinceBackup(lastBackupAt?: string): number | null {
  if (!lastBackupAt) return null;
  const ms = Date.now() - new Date(lastBackupAt).getTime();
  if (Number.isNaN(ms)) return null;
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}
