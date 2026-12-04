import {
  AppDatabase,
  ComplianceRecord,
  ComplianceStatus,
  ObligationDefinition,
  Taxpayer,
  TaxpayerType,
} from '../types/fiscal';
import {
  COMPLIANCE_STATUS_META,
  MONTHS_SHORT,
  getDefaultObligationIdsForType,
} from '../data/satCatalog';
import { makeRecordKey } from '../data/seedData';

export interface StatusCounts {
  tiempo: number;
  extemporanea: number;
  pendiente: number;
  vencida: number;
  no_aplica: number;
  applicableTotal: number;
  compliedTotal: number;
  compliancePercent: number;
}

export interface MonthlyChartDatum {
  monthIndex: number;
  month: string;
  tiempo: number;
  extemporanea: number;
  pendiente: number;
  vencida: number;
  compliancePercent: number;
}

export interface ClientComplianceSummary {
  taxpayer: Taxpayer;
  counts: StatusCounts;
  assignedObligations: ObligationDefinition[];
}

export function getTaxpayerObligations(
  db: AppDatabase,
  taxpayer: Taxpayer,
): ObligationDefinition[] {
  const assignedIds =
    db.taxpayerObligations[taxpayer.id] ??
    getDefaultObligationIdsForType(taxpayer.type, db.obligations);
  const byId = new Map(db.obligations.map((o) => [o.id, o]));
  return assignedIds
    .map((id) => byId.get(id))
    .filter((o): o is ObligationDefinition => Boolean(o));
}

export function getCellStatus(
  db: AppDatabase,
  taxpayerId: string,
  year: number,
  obligation: ObligationDefinition,
  month: number,
): ComplianceStatus {
  const key = makeRecordKey(taxpayerId, year, obligation.id, month);
  const existing = db.records[key];
  if (existing) return existing.status;

  if (
    obligation.frequency === 'anual' &&
    obligation.defaultMonth !== undefined &&
    month !== obligation.defaultMonth
  ) {
    return 'no_aplica';
  }
  return 'pendiente';
}

export function getRecord(
  db: AppDatabase,
  taxpayerId: string,
  year: number,
  obligationId: string,
  month: number,
): ComplianceRecord | undefined {
  return db.records[makeRecordKey(taxpayerId, year, obligationId, month)];
}

export function emptyCounts(): StatusCounts {
  return {
    tiempo: 0,
    extemporanea: 0,
    pendiente: 0,
    vencida: 0,
    no_aplica: 0,
    applicableTotal: 0,
    compliedTotal: 0,
    compliancePercent: 0,
  };
}

export function finalizeCounts(counts: StatusCounts): StatusCounts {
  const applicableTotal =
    counts.tiempo + counts.extemporanea + counts.pendiente + counts.vencida;
  const compliedTotal = counts.tiempo + counts.extemporanea;
  const compliancePercent =
    applicableTotal > 0 ? Math.round((compliedTotal / applicableTotal) * 1000) / 10 : 100;
  return {
    ...counts,
    applicableTotal,
    compliedTotal,
    compliancePercent,
  };
}

export function computeClientSummary(
  db: AppDatabase,
  taxpayer: Taxpayer,
  year: number,
): ClientComplianceSummary {
  const assignedObligations = getTaxpayerObligations(db, taxpayer);
  const counts = emptyCounts();

  for (const obl of assignedObligations) {
    for (let m = 0; m < 12; m++) {
      const st = getCellStatus(db, taxpayer.id, year, obl, m);
      counts[st] += 1;
    }
  }

  return {
    taxpayer,
    counts: finalizeCounts(counts),
    assignedObligations,
  };
}

export function computeGlobalDashboardMetrics(
  db: AppDatabase,
  year: number,
  typeFilter: TaxpayerType | 'ALL',
  referenceMonth: number,
): {
  activeTaxpayersCount: number;
  byTypeCounts: Record<TaxpayerType, number>;
  totals: StatusCounts;
  currentMonthPending: number;
  monthlySeries: MonthlyChartDatum[];
  donutSeries: Array<{ name: string; value: number; color: string; status: ComplianceStatus }>;
  clientRanking: ClientComplianceSummary[];
} {
  const activeTaxpayers = db.taxpayers.filter((t) => t.status === 'Activo');
  const byTypeCounts: Record<TaxpayerType, number> = { PF: 0, PM: 0, SF: 0 };
  for (const t of activeTaxpayers) {
    byTypeCounts[t.type] += 1;
  }

  const filteredTaxpayers = activeTaxpayers.filter(
    (t) => typeFilter === 'ALL' || t.type === typeFilter,
  );

  const totals = emptyCounts();
  let currentMonthPending = 0;

  const monthlyRaw = MONTHS_SHORT.map((month, monthIndex) => ({
    monthIndex,
    month,
    tiempo: 0,
    extemporanea: 0,
    pendiente: 0,
    vencida: 0,
  }));

  const clientRanking: ClientComplianceSummary[] = [];

  for (const tp of filteredTaxpayers) {
    const assignedObligations = getTaxpayerObligations(db, tp);
    const tpCounts = emptyCounts();

    for (const obl of assignedObligations) {
      for (let m = 0; m < 12; m++) {
        const st = getCellStatus(db, tp.id, year, obl, m);
        totals[st] += 1;
        tpCounts[st] += 1;

        if (st !== 'no_aplica') {
          monthlyRaw[m][st] += 1;
        }
        if (m === referenceMonth && st === 'pendiente') {
          currentMonthPending += 1;
        }
      }
    }

    clientRanking.push({
      taxpayer: tp,
      counts: finalizeCounts(tpCounts),
      assignedObligations,
    });
  }

  clientRanking.sort((a, b) => b.counts.compliancePercent - a.counts.compliancePercent);

  const finalizedTotals = finalizeCounts(totals);

  const monthlySeries: MonthlyChartDatum[] = monthlyRaw.map((row) => {
    const app = row.tiempo + row.extemporanea + row.pendiente + row.vencida;
    const comp = row.tiempo + row.extemporanea;
    return {
      ...row,
      compliancePercent: app > 0 ? Math.round((comp / app) * 100) : 100,
    };
  });

  const donutStatuses: ComplianceStatus[] = ['tiempo', 'extemporanea', 'pendiente', 'vencida'];
  const donutSeries = donutStatuses
    .map((status) => ({
      name: COMPLIANCE_STATUS_META[status].shortLabel,
      value: finalizedTotals[status],
      color: COMPLIANCE_STATUS_META[status].hex,
      status,
    }))
    .filter((d) => d.value > 0);

  return {
    activeTaxpayersCount: activeTaxpayers.length,
    byTypeCounts,
    totals: finalizedTotals,
    currentMonthPending,
    monthlySeries,
    donutSeries,
    clientRanking,
  };
}
