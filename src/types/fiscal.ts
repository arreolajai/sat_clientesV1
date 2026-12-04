export type TaxpayerType = 'PF' | 'PM' | 'SF';

export type TaxpayerStatus = 'Activo' | 'Suspendido';

export type ObligationFrequency = 'mensual' | 'anual' | 'periodica';

export type ComplianceStatus = 'tiempo' | 'extemporanea' | 'pendiente' | 'vencida' | 'no_aplica';

export interface Taxpayer {
  id: string;
  name: string;
  rfc: string;
  type: TaxpayerType;
  regime: string;
  email?: string;
  phone?: string;
  status: TaxpayerStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ObligationDefinition {
  id: string;
  code: string;
  name: string;
  description: string;
  applicableTo: TaxpayerType[];
  frequency: ObligationFrequency;
  defaultMonth?: number;
  isCustom?: boolean;
}

export interface ComplianceRecord {
  id: string;
  taxpayerId: string;
  year: number;
  obligationId: string;
  month: number; // 0 = Ene ... 11 = Dic
  status: ComplianceStatus;
  filingDate?: string; // YYYY-MM-DD
  folio?: string;
  notes?: string;
  updatedAt: string;
}

export interface AccessLockSettings {
  enabled: boolean;
  passwordHash?: string;
  salt?: string;
  hint?: string;
}

export interface FirmSettings {
  firmName: string;
  firmSubtitle: string;
  logoDataUrl?: string;
  theme: 'light' | 'dark';
  defaultYear: number;
  lastBackupAt?: string;
  backupReminderDays: number;
  accessLock?: AccessLockSettings;
}

export interface AppDatabase {
  version: number;
  taxpayers: Taxpayer[];
  obligations: ObligationDefinition[];
  records: Record<string, ComplianceRecord>;
  taxpayerObligations: Record<string, string[]>;
  settings: FirmSettings;
}

export interface StorageStats {
  rawBytes: number;
  compressedBytes: number;
  savingsPercent: number;
  indexedDbActive: boolean;
  localStorageActive: boolean;
  lastSavedAt: string;
}

export interface BackupPreview {
  database: AppDatabase;
  exportedAt: string;
  taxpayerCount: number;
  obligationCount: number;
  recordCount: number;
  compressedBytes: number;
  rawBytes: number;
  firmName: string;
}

export type AppTab = 'dashboard' | 'taxpayers' | 'matrix' | 'reports' | 'settings';
