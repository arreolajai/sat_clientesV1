import {
  AppDatabase,
  ComplianceRecord,
  ComplianceStatus,
  ObligationDefinition,
  Taxpayer,
} from '../types/fiscal';
import { DEFAULT_OBLIGATIONS_CATALOG, getDefaultObligationIdsForType } from './satCatalog';

export function makeRecordKey(
  taxpayerId: string,
  year: number,
  obligationId: string,
  month: number,
): string {
  return `${taxpayerId}::${year}::${obligationId}::${month}`;
}

function buildRecord(
  taxpayerId: string,
  year: number,
  obligationId: string,
  month: number,
  status: ComplianceStatus,
  filingDate?: string,
  folio?: string,
  notes?: string,
): ComplianceRecord {
  return {
    id: makeRecordKey(taxpayerId, year, obligationId, month),
    taxpayerId,
    year,
    obligationId,
    month,
    status,
    filingDate,
    folio,
    notes,
    updatedAt: '2026-12-01T12:00:00.000Z',
  };
}

function seedMonthlyPattern(
  records: Record<string, ComplianceRecord>,
  taxpayerId: string,
  year: number,
  obligationId: string,
  statuses: ComplianceStatus[],
  folioPrefix: string,
): void {
  statuses.forEach((status, month) => {
    const mStr = String(month + 1).padStart(2, '0');
    const filingDate =
      status === 'tiempo'
        ? `${year}-${mStr}-17`
        : status === 'extemporanea'
          ? `${year}-${mStr}-25`
          : undefined;
    const folio =
      status === 'tiempo' || status === 'extemporanea'
        ? `${folioPrefix}-${year}${mStr}-${104 + month}`
        : undefined;
    const notes =
      status === 'extemporanea'
        ? 'Presentada con actualización y recargos.'
        : status === 'vencida'
          ? 'Requiere atención prioritaria.'
          : undefined;

    const rec = buildRecord(taxpayerId, year, obligationId, month, status, filingDate, folio, notes);
    records[rec.id] = rec;
  });
}

function seedAnnualSingleMonth(
  records: Record<string, ComplianceRecord>,
  taxpayerId: string,
  year: number,
  obligationId: string,
  activeMonth: number,
  status: ComplianceStatus,
  folioPrefix: string,
  notes?: string,
): void {
  for (let m = 0; m < 12; m++) {
    const isTarget = m === activeMonth;
    const mStr = String(m + 1).padStart(2, '0');
    const rec = buildRecord(
      taxpayerId,
      year,
      obligationId,
      m,
      isTarget ? status : 'no_aplica',
      isTarget && (status === 'tiempo' || status === 'extemporanea')
        ? `${year}-${mStr}-28`
        : undefined,
      isTarget && (status === 'tiempo' || status === 'extemporanea')
        ? `${folioPrefix}-${year}-${mStr}`
        : undefined,
      isTarget ? notes : undefined,
    );
    records[rec.id] = rec;
  }
}

export function createSeedDatabase(baseYear = 2026): AppDatabase {
  const now = '2026-12-01T10:00:00.000Z';

  const taxpayers: Taxpayer[] = [
    {
      id: 'tp-pf-1',
      name: 'Laura Méndez González',
      rfc: 'MEGL880514KL3',
      type: 'PF',
      regime: 'Régimen Simplificado de Confianza (RESICO)',
      email: 'laura.mendez@ejemplo.mx',
      phone: '55 4123 8910',
      status: 'Activo',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tp-pf-2',
      name: 'Javier Rodríguez Domínguez',
      rfc: 'RODJ791102M81',
      type: 'PF',
      regime: 'Actividad Empresarial y Profesional',
      email: 'jrodriguez@consultoria.mx',
      phone: '33 3890 1122',
      status: 'Activo',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tp-pm-1',
      name: 'Tecnologías e Ingeniería del Norte S.A. de C.V.',
      rfc: 'TIN190315AB4',
      type: 'PM',
      regime: 'Régimen General de Ley Personas Morales',
      email: 'fiscal@tinnorte.mx',
      phone: '81 8340 5500',
      status: 'Activo',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tp-pm-2',
      name: 'Grupo Comercial del Altillo S.A.S.',
      rfc: 'GCA220820PQ9',
      type: 'PM',
      regime: 'Régimen Simplificado de Confianza (RESICO PM)',
      email: 'administracion@altillo.mx',
      phone: '442 215 7740',
      status: 'Activo',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tp-sf-1',
      name: 'Fundación Esperanza Solidaria A.C.',
      rfc: 'FES150610HT2',
      type: 'SF',
      regime: 'Donataria Autorizada (Asociación Civil)',
      email: 'tesoreria@fundacionesperanza.org.mx',
      phone: '55 5207 4418',
      status: 'Activo',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tp-sf-2',
      name: 'Sindicato de Trabajadores Metalúrgicos del Bajío',
      rfc: 'STM080405RN7',
      type: 'SF',
      regime: 'Sindicato / Cámara Empresarial / Colegio Profesional',
      email: 'contabilidad@stm-bajio.org.mx',
      phone: '477 714 9023',
      status: 'Activo',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const obligations: ObligationDefinition[] = DEFAULT_OBLIGATIONS_CATALOG.map((item) => ({
    ...item,
  }));

  const taxpayerObligations: Record<string, string[]> = {
    'tp-pf-1': ['obl-isr-m', 'obl-iva-m', 'obl-anual', 'obl-32d', 'obl-efirma'],
    'tp-pf-2': getDefaultObligationIdsForType('PF', obligations),
    'tp-pm-1': getDefaultObligationIdsForType('PM', obligations),
    'tp-pm-2': ['obl-isr-m', 'obl-iva-m', 'obl-ret-m', 'obl-diot', 'obl-anual', 'obl-32d'],
    'tp-sf-1': getDefaultObligationIdsForType('SF', obligations),
    'tp-sf-2': ['obl-ret-m', 'obl-anual', 'obl-32d', 'obl-efirma'],
  };

  const records: Record<string, ComplianceRecord> = {};

  // TP-PF-1: Laura Méndez (cumplimiento muy alto)
  seedMonthlyPattern(
    records,
    'tp-pf-1',
    baseYear,
    'obl-isr-m',
    ['tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'pendiente'],
    'RES-ISR',
  );
  seedMonthlyPattern(
    records,
    'tp-pf-1',
    baseYear,
    'obl-iva-m',
    ['tiempo', 'tiempo', 'tiempo', 'extemporanea', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'pendiente'],
    'RES-IVA',
  );
  seedAnnualSingleMonth(records, 'tp-pf-1', baseYear, 'obl-anual', 3, 'tiempo', 'ANUAL-PF', 'Saldo a favor acreditado.');
  seedMonthlyPattern(
    records,
    'tp-pf-1',
    baseYear,
    'obl-32d',
    ['tiempo', 'no_aplica', 'tiempo', 'no_aplica', 'tiempo', 'no_aplica', 'tiempo', 'no_aplica', 'tiempo', 'no_aplica', 'tiempo', 'pendiente'],
    '32D-PF1',
  );
  seedAnnualSingleMonth(records, 'tp-pf-1', baseYear, 'obl-efirma', 8, 'tiempo', 'EFIRMA-PF1', 'Vigente hasta 2030.');

  // TP-PF-2: Javier Rodríguez (algunos retrasos y vencidas)
  seedMonthlyPattern(
    records,
    'tp-pf-2',
    baseYear,
    'obl-isr-m',
    ['tiempo', 'tiempo', 'extemporanea', 'tiempo', 'tiempo', 'extemporanea', 'tiempo', 'vencida', 'extemporanea', 'tiempo', 'pendiente', 'pendiente'],
    'AE-ISR',
  );
  seedMonthlyPattern(
    records,
    'tp-pf-2',
    baseYear,
    'obl-iva-m',
    ['tiempo', 'tiempo', 'extemporanea', 'tiempo', 'tiempo', 'extemporanea', 'tiempo', 'vencida', 'extemporanea', 'tiempo', 'pendiente', 'pendiente'],
    'AE-IVA',
  );
  seedMonthlyPattern(
    records,
    'tp-pf-2',
    baseYear,
    'obl-ret-m',
    ['tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'pendiente', 'pendiente', 'pendiente'],
    'AE-RET',
  );
  seedMonthlyPattern(
    records,
    'tp-pf-2',
    baseYear,
    'obl-diot',
    ['tiempo', 'extemporanea', 'tiempo', 'tiempo', 'vencida', 'extemporanea', 'tiempo', 'vencida', 'tiempo', 'pendiente', 'pendiente', 'pendiente'],
    'AE-DIOT',
  );
  seedAnnualSingleMonth(records, 'tp-pf-2', baseYear, 'obl-anual', 3, 'extemporanea', 'ANUAL-PF2', 'Presentada en mayo con recargos.');
  seedMonthlyPattern(
    records,
    'tp-pf-2',
    baseYear,
    'obl-32d',
    ['tiempo', 'tiempo', 'tiempo', 'tiempo', 'vencida', 'tiempo', 'tiempo', 'vencida', 'tiempo', 'tiempo', 'pendiente', 'pendiente'],
    '32D-PF2',
  );
  seedAnnualSingleMonth(records, 'tp-pf-2', baseYear, 'obl-efirma', 10, 'pendiente', 'EFIRMA-PF2', 'Cita programada en SAT.');

  // TP-PM-1: Tecnologías e Ingeniería del Norte (impecable)
  seedMonthlyPattern(
    records,
    'tp-pm-1',
    baseYear,
    'obl-isr-m',
    ['tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'pendiente'],
    'TIN-ISR',
  );
  seedMonthlyPattern(
    records,
    'tp-pm-1',
    baseYear,
    'obl-iva-m',
    ['tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'pendiente'],
    'TIN-IVA',
  );
  seedMonthlyPattern(
    records,
    'tp-pm-1',
    baseYear,
    'obl-ret-m',
    ['tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'pendiente'],
    'TIN-RET',
  );
  seedMonthlyPattern(
    records,
    'tp-pm-1',
    baseYear,
    'obl-diot',
    ['tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'pendiente'],
    'TIN-DIOT',
  );
  seedAnnualSingleMonth(records, 'tp-pm-1', baseYear, 'obl-anual', 2, 'tiempo', 'ANUAL-TIN', 'Presentada el 28 de marzo.');
  seedMonthlyPattern(
    records,
    'tp-pm-1',
    baseYear,
    'obl-32d',
    ['tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'pendiente'],
    '32D-TIN',
  );
  seedAnnualSingleMonth(records, 'tp-pm-1', baseYear, 'obl-efirma', 5, 'tiempo', 'CSD-TIN', 'CSD renovado correctamente.');

  // TP-PM-2: Grupo Comercial del Altillo
  seedMonthlyPattern(
    records,
    'tp-pm-2',
    baseYear,
    'obl-isr-m',
    ['tiempo', 'tiempo', 'tiempo', 'extemporanea', 'tiempo', 'tiempo', 'extemporanea', 'tiempo', 'tiempo', 'tiempo', 'vencida', 'pendiente'],
    'GCA-ISR',
  );
  seedMonthlyPattern(
    records,
    'tp-pm-2',
    baseYear,
    'obl-iva-m',
    ['tiempo', 'tiempo', 'tiempo', 'extemporanea', 'tiempo', 'tiempo', 'extemporanea', 'tiempo', 'tiempo', 'tiempo', 'vencida', 'pendiente'],
    'GCA-IVA',
  );
  seedMonthlyPattern(
    records,
    'tp-pm-2',
    baseYear,
    'obl-ret-m',
    ['tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'pendiente', 'pendiente'],
    'GCA-RET',
  );
  seedMonthlyPattern(
    records,
    'tp-pm-2',
    baseYear,
    'obl-diot',
    ['tiempo', 'tiempo', 'extemporanea', 'extemporanea', 'tiempo', 'tiempo', 'tiempo', 'vencida', 'tiempo', 'tiempo', 'pendiente', 'pendiente'],
    'GCA-DIOT',
  );
  seedAnnualSingleMonth(records, 'tp-pm-2', baseYear, 'obl-anual', 2, 'tiempo', 'ANUAL-GCA', 'En tiempo.');
  seedMonthlyPattern(
    records,
    'tp-pm-2',
    baseYear,
    'obl-32d',
    ['tiempo', 'no_aplica', 'tiempo', 'no_aplica', 'tiempo', 'no_aplica', 'tiempo', 'no_aplica', 'tiempo', 'no_aplica', 'vencida', 'pendiente'],
    '32D-GCA',
  );

  // TP-SF-1: Fundación Esperanza Solidaria A.C. (Donataria)
  seedMonthlyPattern(
    records,
    'tp-sf-1',
    baseYear,
    'obl-ret-m',
    ['tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'pendiente'],
    'FES-RET',
  );
  seedMonthlyPattern(
    records,
    'tp-sf-1',
    baseYear,
    'obl-diot',
    ['tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'extemporanea', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'tiempo', 'pendiente'],
    'FES-DIOT',
  );
  seedAnnualSingleMonth(records, 'tp-sf-1', baseYear, 'obl-anual', 1, 'tiempo', 'ANUAL-FES', 'Declaración de ingresos y erogaciones Título III.');
  seedAnnualSingleMonth(records, 'tp-sf-1', baseYear, 'obl-trans-don', 4, 'tiempo', 'TRANS-FES', 'Informativa de transparencia publicada en portal SAT.');
  seedMonthlyPattern(
    records,
    'tp-sf-1',
    baseYear,
    'obl-32d',
    ['tiempo', 'no_aplica', 'no_aplica', 'tiempo', 'no_aplica', 'no_aplica', 'tiempo', 'no_aplica', 'no_aplica', 'tiempo', 'no_aplica', 'pendiente'],
    '32D-FES',
  );
  seedAnnualSingleMonth(records, 'tp-sf-1', baseYear, 'obl-efirma', 6, 'tiempo', 'EFIRMA-FES', 'e.firma representante legal vigente.');

  // TP-SF-2: Sindicato Metalúrgicos
  seedMonthlyPattern(
    records,
    'tp-sf-2',
    baseYear,
    'obl-ret-m',
    ['tiempo', 'tiempo', 'extemporanea', 'tiempo', 'tiempo', 'vencida', 'extemporanea', 'tiempo', 'tiempo', 'pendiente', 'pendiente', 'pendiente'],
    'STM-RET',
  );
  seedAnnualSingleMonth(records, 'tp-sf-2', baseYear, 'obl-anual', 1, 'extemporanea', 'ANUAL-STM', 'Presentada en marzo.');
  seedMonthlyPattern(
    records,
    'tp-sf-2',
    baseYear,
    'obl-32d',
    ['tiempo', 'no_aplica', 'no_aplica', 'tiempo', 'no_aplica', 'no_aplica', 'vencida', 'no_aplica', 'no_aplica', 'tiempo', 'no_aplica', 'pendiente'],
    '32D-STM',
  );
  seedAnnualSingleMonth(records, 'tp-sf-2', baseYear, 'obl-efirma', 11, 'pendiente', 'EFIRMA-STM', 'Vence este mes.');

  return {
    version: 1,
    taxpayers,
    obligations,
    records,
    taxpayerObligations,
    settings: {
      firmName: 'Despacho Contable & Fiscal',
      firmSubtitle: 'Control de Cumplimiento SAT México',
      theme: 'light',
      defaultYear: baseYear,
      backupReminderDays: 7,
    },
  };
}
