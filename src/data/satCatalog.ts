import { ComplianceStatus, ObligationDefinition, TaxpayerType } from '../types/fiscal';

export const MONTHS_SHORT = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

export const MONTHS_FULL = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

export const TAXPAYER_TYPE_META: Record<
  TaxpayerType,
  { label: string; shortLabel: string; badgeClass: string; rfcLength: number; description: string }
> = {
  PF: {
    label: 'Persona Física',
    shortLabel: 'Física',
    badgeClass:
      'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
    rfcLength: 13,
    description: '13 caracteres (ej. MEGL880514KL3)',
  },
  PM: {
    label: 'Persona Moral',
    shortLabel: 'Moral',
    badgeClass:
      'bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
    rfcLength: 12,
    description: '12 caracteres (ej. TIN190315AB4)',
  },
  SF: {
    label: 'Moral sin Fines de Lucro',
    shortLabel: 'Sin Lucro',
    badgeClass:
      'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
    rfcLength: 12,
    description: '12 caracteres (ej. FES150610HT2)',
  },
};

export const REGIMES_BY_TYPE: Record<TaxpayerType, string[]> = {
  PF: [
    'Régimen Simplificado de Confianza (RESICO)',
    'Actividad Empresarial y Profesional',
    'Arrendamiento',
    'Sueldos y Salarios e Ingresos Asimilados',
    'Actividades Empresariales con Ingresos a través de Plataformas Tecnológicas',
    'Enajenación o Adquisición de Bienes / Intereses',
  ],
  PM: [
    'Régimen General de Ley Personas Morales',
    'Régimen Simplificado de Confianza (RESICO PM)',
    'Régimen de los Coordinados / AGAPES',
    'Régimen Opcional para Grupos de Sociedades',
  ],
  SF: [
    'Personas Morales con Fines no Lucrativos (Título III)',
    'Donataria Autorizada (Asociación Civil)',
    'Asociación Civil (A.C.) / Institución de Asistencia',
    'Sindicato / Cámara Empresarial / Colegio Profesional',
    'Sociedad Cooperativa de Consumo / Ahorro y Préstamo',
  ],
};

export const COMPLIANCE_STATUS_META: Record<
  ComplianceStatus,
  {
    label: string;
    shortLabel: string;
    dotColor: string;
    hex: string;
    cellClass: string;
    pillClass: string;
    countsAsApplicable: boolean;
    countsAsComplied: boolean;
  }
> = {
  tiempo: {
    label: 'Cumplida en tiempo',
    shortLabel: 'En tiempo',
    dotColor: 'bg-emerald-500',
    hex: '#10b981',
    cellClass:
      'bg-emerald-500/15 text-emerald-700 border-emerald-500/40 hover:bg-emerald-500/25 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/40',
    pillClass:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300',
    countsAsApplicable: true,
    countsAsComplied: true,
  },
  extemporanea: {
    label: 'Cumplida extemporánea',
    shortLabel: 'Extemporánea',
    dotColor: 'bg-amber-500',
    hex: '#f59e0b',
    cellClass:
      'bg-amber-500/15 text-amber-700 border-amber-500/40 hover:bg-amber-500/25 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
    pillClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300',
    countsAsApplicable: true,
    countsAsComplied: true,
  },
  pendiente: {
    label: 'Pendiente',
    shortLabel: 'Pendiente',
    dotColor: 'bg-blue-500',
    hex: '#3b82f6',
    cellClass:
      'bg-blue-500/15 text-blue-700 border-blue-500/40 hover:bg-blue-500/25 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/40',
    pillClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300',
    countsAsApplicable: true,
    countsAsComplied: false,
  },
  vencida: {
    label: 'Vencida / Omisa',
    shortLabel: 'Vencida',
    dotColor: 'bg-rose-500',
    hex: '#ef4444',
    cellClass:
      'bg-rose-500/15 text-rose-700 border-rose-500/40 hover:bg-rose-500/25 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40',
    pillClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300',
    countsAsApplicable: true,
    countsAsComplied: false,
  },
  no_aplica: {
    label: 'No aplica',
    shortLabel: 'N/A',
    dotColor: 'bg-slate-400',
    hex: '#94a3b8',
    cellClass:
      'bg-slate-100 text-slate-500 border-slate-300/80 hover:bg-slate-200/80 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700',
    pillClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
    countsAsApplicable: false,
    countsAsComplied: false,
  },
};

export const STATUS_CYCLE_ORDER: ComplianceStatus[] = [
  'pendiente',
  'tiempo',
  'extemporanea',
  'vencida',
  'no_aplica',
];

export const DEFAULT_OBLIGATIONS_CATALOG: ObligationDefinition[] = [
  {
    id: 'obl-isr-m',
    code: 'ISR-M',
    name: 'Pago Provisional / Definitivo ISR Mensual',
    description: 'Declaración mensual de Impuesto Sobre la Renta ante el SAT.',
    applicableTo: ['PF', 'PM'],
    frequency: 'mensual',
  },
  {
    id: 'obl-iva-m',
    code: 'IVA-M',
    name: 'Declaración Mensual de IVA',
    description: 'Pago definitivo mensual del Impuesto al Valor Agregado.',
    applicableTo: ['PF', 'PM'],
    frequency: 'mensual',
  },
  {
    id: 'obl-ret-m',
    code: 'RET-M',
    name: 'Entero de Retenciones (Salarios / Honorarios / Arrendamiento)',
    description: 'Retenciones efectuadas de ISR e IVA por sueldos, servicios o arrendamiento.',
    applicableTo: ['PF', 'PM', 'SF'],
    frequency: 'mensual',
  },
  {
    id: 'obl-diot',
    code: 'DIOT',
    name: 'DIOT (Operaciones con Terceros)',
    description: 'Declaración Informativa de Operaciones con Terceros mensual.',
    applicableTo: ['PF', 'PM', 'SF'],
    frequency: 'mensual',
  },
  {
    id: 'obl-anual',
    code: 'ANUAL',
    name: 'Declaración Anual del Ejercicio',
    description: 'Declaración anual (Marzo PM / Abril PF / Febrero Remanente SF).',
    applicableTo: ['PF', 'PM', 'SF'],
    frequency: 'anual',
    defaultMonth: 2,
  },
  {
    id: 'obl-trans-don',
    code: 'TRANS-DON',
    name: 'Informativa de Transparencia / Donatarias Autorizadas',
    description: 'Declaración anual de transparencia y destino de donativos (Título III).',
    applicableTo: ['SF'],
    frequency: 'anual',
    defaultMonth: 4,
  },
  {
    id: 'obl-32d',
    code: 'OP-32D',
    name: 'Revisión Opinión de Cumplimiento 32-D',
    description: 'Verificación periódica de opinión positiva ante el SAT.',
    applicableTo: ['PF', 'PM', 'SF'],
    frequency: 'periodica',
  },
  {
    id: 'obl-efirma',
    code: 'EFIRMA-CSD',
    name: 'Vigencia / Renovación e.firma y CSD',
    description: 'Control preventivo de vigencia de Firma Electrónica y Sellos Digitales.',
    applicableTo: ['PF', 'PM', 'SF'],
    frequency: 'periodica',
  },
];

export function validateRFC(
  rfc: string,
  type: TaxpayerType,
): { valid: boolean; normalized: string; error?: string } {
  const normalized = rfc.trim().toUpperCase().replace(/\s+/g, '');
  if (!normalized) {
    return { valid: false, normalized, error: 'El RFC es obligatorio.' };
  }

  if (type === 'PF') {
    if (normalized.length !== 13) {
      return {
        valid: false,
        normalized,
        error: 'Persona Física requiere exactamente 13 caracteres.',
      };
    }
    const pfRegex = /^[A-ZÑ&]{4}\d{6}[A-Z0-9]{3}$/;
    if (!pfRegex.test(normalized)) {
      return {
        valid: false,
        normalized,
        error: 'Formato inválido para Persona Física (4 letras, 6 dígitos de fecha, 3 homoclave).',
      };
    }
  } else {
    if (normalized.length !== 12) {
      return {
        valid: false,
        normalized,
        error: 'Persona Moral / Sin Fines de Lucro requiere exactamente 12 caracteres.',
      };
    }
    const pmRegex = /^[A-ZÑ&]{3}\d{6}[A-Z0-9]{3}$/;
    if (!pmRegex.test(normalized)) {
      return {
        valid: false,
        normalized,
        error: 'Formato inválido para Persona Moral (3 letras, 6 dígitos de fecha, 3 homoclave).',
      };
    }
  }

  return { valid: true, normalized };
}

export function getDefaultObligationIdsForType(
  type: TaxpayerType,
  catalog: ObligationDefinition[] = DEFAULT_OBLIGATIONS_CATALOG,
): string[] {
  return catalog.filter((o) => o.applicableTo.includes(type)).map((o) => o.id);
}
