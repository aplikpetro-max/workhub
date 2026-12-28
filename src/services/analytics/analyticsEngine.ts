import type {
  ActivityRecord,
  AnalyticsDataSourceKey,
  AnalyticsFieldCondition,
  AnalyticsFilterState,
  AnalyticsTatDefinition,
  CoaDocument,
  ControlledDocumentRecord,
  CustomKpiDefinition,
  CustomReportTemplate,
  DeviationCapaRecord,
  EquipmentRecord,
  FollowUpRecord,
  HSEObservationRecord,
  MaterialInventoryRecord,
  MeetingRecord,
  OperationalLogsheetRecord,
  QcBatchRecord,
  QcSampleRecord,
  QmsAuditRecord,
  SampleReceivingRecord,
  SamplingPointGroup,
  SamplingScheduleRecord,
  TestRequestRecord,
} from '../../types';
import {
  DateWindow,
  computeMedian,
  diffCalendarDays,
  diffHours,
  isDateInWindow,
  monthBucket,
  parseDateTimeMs,
  resolveDatePreset,
  resolvePreviousWindow,
} from './dateUtils';
import { evaluateSafeFormula } from './formulaEngine';
import { ANALYTICS_SOURCE_SCHEMAS } from './analyticsSchemas';

/** Complete read-only input bundle sourced from IndexedDB (or future server API). */
export interface AnalyticsDataset {
  organizationId: string;
  activities: ActivityRecord[];
  followUps: FollowUpRecord[];
  sampleReceivings: SampleReceivingRecord[];
  testRequests: TestRequestRecord[];
  samplingPoints: SamplingPointGroup[];
  qcSamples: QcSampleRecord[];
  qcBatches: QcBatchRecord[];
  coaDocuments: CoaDocument[];
  equipment: EquipmentRecord[];
  materialInventory: MaterialInventoryRecord[];
  deviations: DeviationCapaRecord[];
  qmsAudits: QmsAuditRecord[];
  controlledDocuments: ControlledDocumentRecord[];
  hse: HSEObservationRecord[];
  meetings: MeetingRecord[];
  operationalLogsheets: OperationalLogsheetRecord[];
  samplingSchedules: SamplingScheduleRecord[];
}

export interface DataCoverageEntry {
  source: AnalyticsDataSourceKey;
  label: string;
  totalRecords: number;
  inPeriodRecords: number;
  earliestDate: string | null;
  latestDate: string | null;
  storageMode: 'local-indexeddb' | 'server-api';
}

export interface ExecutiveKpiCard {
  id: string;
  label: string;
  unit: string;
  currentValue: number | null;
  previousValue: number | null;
  absDiff: number | null;
  pctChange: number | null; // null when previous is 0 or no prior data exists
  previousPeriodHasData: boolean;
  trend: 'up' | 'down' | 'flat' | 'na';
  polarity: 'higher_better' | 'lower_better' | 'neutral';
  dataSource: string;
  reportingPeriod: string;
  drilldownRoute: string;
  note?: string;
}

export interface TatSampleDetail {
  sampleId: string;
  samplingPoint: string;
  sampleType: string;
  hours: number;
  startTimestamp: string;
  endTimestamp: string;
  slaExceeded: boolean;
}

export interface TatSummary {
  definition: AnalyticsTatDefinition;
  label: string;
  startTimestampName: string;
  endTimestampName: string;
  sampleCount: number;
  excludedMissingTimestamps: number;
  avgHours: number | null;
  medianHours: number | null;
  minHours: number | null;
  maxHours: number | null;
  slaTargetHours: number;
  slaCompliancePct: number | null;
  delayedSamples: TatSampleDetail[];
}

export interface CrossModuleResult {
  id: string;
  title: string;
  relationship: string;
  joinRule: string;
  antiInflationNote: string;
  headers: string[];
  rows: Record<string, string | number | null>[];
  sourceSummary: string;
}

export interface AnalyticsSnapshot {
  generatedAt: string;
  organizationId: string;
  window: DateWindow;
  previousWindow: DateWindow;
  storageMode: 'local-indexeddb' | 'server-api';
  coverage: DataCoverageEntry[];
  executiveKpis: ExecutiveKpiCard[];
  trends: {
    operational: { period: string; activities: number; completed: number; actionsClosed: number }[];
    laboratory: { period: string; samples: number; tests: number; oos: number; qcPassRate: number | null }[];
    material: { period: string; received: number; delivered: number; consumptionLogs: number }[];
    departments: { department: string; activities: number; openActions: number; overdueActions: number }[];
  };
  operational: {
    totalActivities: number;
    completedActivities: number;
    inProgressActivities: number;
    overdueActivities: number;
    byCategory: { name: string; count: number }[];
    byDepartment: { name: string; count: number }[];
    byUser: { name: string; completed: number; total: number }[];
    actionStats: {
      open: number;
      completed: number;
      overdue: number;
      avgClosureDays: number | null;
      agingBuckets: { bucket: string; count: number }[];
      byPriority: { priority: string; count: number }[];
      byDepartment: { department: string; open: number; completed: number; overdue: number }[];
    };
    bottlenecks: { label: string; count: number; detail: string }[];
  };
  laboratory: {
    totalSamples: number;
    pendingSamples: number;
    completedSamples: number;
    rejectedSamples: number;
    rejectionRatePct: number | null;
    routineCount: number;
    nonRoutineCount: number;
    byType: { name: string; count: number }[];
    bySamplingPoint: { name: string; count: number }[];
    totalTests: number;
    byParameter: { name: string; count: number; oos: number; oosRatePct: number | null }[];
    byMethod: { name: string; count: number }[];
    byAnalyst: { name: string; count: number }[];
    oosCount: number;
    oosRatePct: number | null;
    pendingReview: number;
    pendingApproval: number;
    totalRevisions: number;
    qcTotal: number;
    qcPass: number;
    qcFail: number;
    qcPassRatePct: number | null;
    qcFailRatePct: number | null;
    specCompliancePct: number | null;
  };
  asset: {
    totalEquipment: number;
    operational: number;
    underMaintenance: number;
    outOfService: number;
    maintenanceDue: number;
    availabilityPct: number | null;
    totalDowntimeHours: number;
    preventiveCount: number;
    correctiveCount: number;
    calibrationValid: number;
    calibrationDueSoon: number;
    calibrationOverdue: number;
    byArea: { name: string; count: number; downtimeHours: number }[];
    byAssetClass: { name: string; count: number }[];
    reliabilityMetrics: {
      mtbfHours: number | null;
      mttrHours: number | null;
      eligible: boolean;
      reason: string;
    };
  };
  material: {
    totalRecords: number;
    receivedQty: number;
    deliveredQty: number;
    netQty: number;
    consumptionTransactions: number;
    consumptionTotalQty: number;
    expiredCount: number;
    nearExpiryCount: number;
    lowStockCount: number;
    reorderRequestedCount: number;
    chemicalConsumptionByItem: { material: string; unit: string; qtyUsed: number; txCount: number }[];
    usageByLocation: { location: string; received: number; delivered: number }[];
  };
  qualityHse: {
    qcPassRatePct: number | null;
    qcFailRatePct: number | null;
    oosFindings: number;
    totalDeviations: number;
    openDeviations: number;
    closedDeviations: number;
    overdueDeviations: number;
    auditTotal: number;
    auditFindingsOpen: number;
    auditFindingsTotal: number;
    controlledDocsTotal: number;
    controlledDocsApproved: number;
    controlledDocsReviewDue: number;
    docCompliancePct: number | null;
    hseTotal: number;
    hseOpen: number;
    hseClosed: number;
    hseOverdueEstimate: number;
    hseByType: { name: string; count: number }[];
    hseBySeverity: { name: string; count: number }[];
    hseTrend: { period: string; count: number; open: number }[];
  };
}

/** Extensible provider contract so IndexedDB can be swapped for a Server API cleanly. */
export interface IAnalyticsAggregationProvider {
  readonly mode: 'local-indexeddb' | 'server-api';
  computeSnapshot(dataset: AnalyticsDataset, filters: AnalyticsFilterState): AnalyticsSnapshot;
}

// ============================================================
// ORG-ISOLATED IN-MEMORY CACHE
// ============================================================
const cacheMap = new Map<string, AnalyticsSnapshot>();

export function invalidateAnalyticsCache(organizationId?: string): void {
  if (!organizationId) {
    cacheMap.clear();
    return;
  }
  const prefix = `${organizationId}::`;
  for (const key of cacheMap.keys()) {
    if (key.startsWith(prefix)) cacheMap.delete(key);
  }
}

function buildDatasetSignature(ds: AnalyticsDataset): string {
  return [
    ds.activities.length,
    ds.followUps.length,
    ds.sampleReceivings.length,
    ds.testRequests.length,
    ds.samplingPoints.length,
    ds.qcSamples.length,
    ds.qcBatches.length,
    ds.coaDocuments.length,
    ds.equipment.length,
    ds.materialInventory.length,
    ds.deviations.length,
    ds.qmsAudits.length,
    ds.controlledDocuments.length,
    ds.hse.length,
    ds.meetings.length,
    ds.operationalLogsheets.length,
    ds.samplingSchedules.length,
  ].join('.');
}

// ============================================================
// INTERNAL NORMALIZATION & FILTER HELPERS
// ============================================================
const matchAll = (target: string | undefined, filterVal: string): boolean => {
  if (!filterVal || filterVal === 'ALL') return true;
  return (target || '').toLowerCase().includes(filterVal.toLowerCase());
};

const scopeOrg = <T extends { organizationId?: string }>(
  list: T[],
  organizationId: string
): T[] => list.filter((r) => !r.organizationId || r.organizationId === organizationId);

function calcComparison(
  current: number | null,
  previous: number | null,
  previousHasData: boolean,
  polarity: ExecutiveKpiCard['polarity']
): Pick<ExecutiveKpiCard, 'absDiff' | 'pctChange' | 'trend' | 'previousPeriodHasData'> {
  if (current === null || !previousHasData || previous === null) {
    return { absDiff: null, pctChange: null, trend: 'na', previousPeriodHasData: previousHasData };
  }
  const absDiff = Number((current - previous).toFixed(2));
  const pctChange = previous === 0 ? null : Number((((current - previous) / Math.abs(previous)) * 100).toFixed(1));
  const trend: ExecutiveKpiCard['trend'] =
    absDiff === 0 ? 'flat' : absDiff > 0 ? (polarity === 'lower_better' ? 'down' : 'up') : polarity === 'lower_better' ? 'up' : 'down';
  return { absDiff, pctChange, trend, previousPeriodHasData: true };
}

function groupCount(items: string[]): { name: string; count: number }[] {
  const m = new Map<string, number>();
  for (const raw of items) {
    const k = (raw || 'Unspecified').trim() || 'Unspecified';
    m.set(k, (m.get(k) || 0) + 1);
  }
  return Array.from(m.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

/** Flatten nested analytical result parameters cleanly without mutating source. */
export function flattenAnalyticalResults(samplingPoints: SamplingPointGroup[]) {
  const out: Record<string, string | number | boolean | null | undefined>[] = [];
  for (const sp of samplingPoints) {
    for (const p of sp.parameters) {
      out.push({
        resultId: p.resultId || `${sp.id}-${p.name}`,
        sampleId: sp.sampleId || sp.id,
        sampleDate: sp.sampleDate,
        analysisDate: sp.analysisDate || sp.sampleDate,
        samplingPoint: sp.samplingPoint,
        wellOrUnit: sp.wellOrUnit,
        sampleType: sp.sampleType || sp.category,
        parameterName: p.name,
        method: p.method || '—',
        value: p.notAnalyzed ? null : p.value,
        unit: p.unit,
        status: p.status,
        reviewStatus: p.reviewStatus || 'Draft',
        approvalStatus: p.approvalStatus || 'Not Submitted',
        testedBy: sp.testedBy,
        revisionCount: p.revisions?.length || 0,
        instrumentId: p.instrumentId || '',
      });
    }
  }
  return out;
}

/** Flatten actual reagent consumption transactions strictly from materialInventory[].consumptionLogs. */
export function flattenReagentConsumptions(inventory: MaterialInventoryRecord[]) {
  const out: {
    id: string;
    date: string;
    materialId: string;
    material: string;
    category: string;
    qtyUsed: number;
    unit: string;
    site: string;
    batchOrSampleRef: string;
    usedBy: string;
  }[] = [];
  for (const item of inventory) {
    if (!item.consumptionLogs || item.consumptionLogs.length === 0) continue;
    for (const log of item.consumptionLogs) {
      out.push({
        id: log.id,
        date: log.date,
        materialId: item.id,
        material: item.material,
        category: item.category,
        qtyUsed: Number(log.qtyUsed) || 0,
        unit: log.unit || item.unit,
        site: item.fromLocation || item.goToLocation || 'Unspecified',
        batchOrSampleRef: log.batchOrSampleRef || '—',
        usedBy: log.usedBy || '—',
      });
    }
  }
  return out;
}

// ============================================================
// TAT ENGINE (5 STRICT, NON-MIXED DEFINITIONS)
// ============================================================
const TAT_META: Record<
  AnalyticsTatDefinition,
  { label: string; startName: string; endName: string }
> = {
  collection_to_receipt: {
    label: 'Sample Collection → Receipt',
    startName: 'sampleReceivings.samplingDate/Time',
    endName: 'sampleReceivings.receivedDate/Time',
  },
  receipt_to_analysis: {
    label: 'Sample Receipt → Analysis',
    startName: 'sampleReceivings.receivedDate/Time',
    endName: 'samplingPoints.analysisDate/Time',
  },
  analysis_to_approval: {
    label: 'Analysis Start → Final Approval',
    startName: 'samplingPoints.analysisDate/Time',
    endName: 'samplingPoints.approvals.approvedAt',
  },
  receipt_to_approval: {
    label: 'Sample Receipt → Final Approval',
    startName: 'sampleReceivings.receivedDate/Time',
    endName: 'samplingPoints.approvals.approvedAt',
  },
  end_to_end: {
    label: 'End-to-End (Collection → Final Approval)',
    startName: 'sampleReceivings.samplingDate/Time',
    endName: 'samplingPoints.approvals.approvedAt',
  },
};

export function computeSampleTat(
  sampleReceivings: SampleReceivingRecord[],
  samplingPoints: SamplingPointGroup[],
  definition: AnalyticsTatDefinition,
  slaTargetHours = 48
): TatSummary {
  const meta = TAT_META[definition];
  const spBySampleId = new Map<string, SamplingPointGroup>();
  for (const sp of samplingPoints) {
    if (sp.sampleId && !spBySampleId.has(sp.sampleId)) spBySampleId.set(sp.sampleId, sp);
  }

  const samples: TatSampleDetail[] = [];
  let excluded = 0;

  for (const sr of sampleReceivings) {
    const sp = spBySampleId.get(sr.sampleId) || samplingPoints.find((g) => g.id === sr.linkedSamplingPointId);
    let startStr: string | undefined;
    let startTime: string | undefined;
    let endStr: string | undefined;
    let endTime: string | undefined;

    switch (definition) {
      case 'collection_to_receipt':
        startStr = sr.samplingDate;
        startTime = sr.samplingTime;
        endStr = sr.receivedDate;
        endTime = sr.receivedTime;
        break;
      case 'receipt_to_analysis':
        startStr = sr.receivedDate;
        startTime = sr.receivedTime;
        endStr = sp?.analysisDate;
        endTime = sp?.analysisTime;
        break;
      case 'analysis_to_approval':
        startStr = sp?.analysisDate;
        startTime = sp?.analysisTime;
        endStr = sp?.approvals?.approvedAt;
        break;
      case 'receipt_to_approval':
        startStr = sr.receivedDate;
        startTime = sr.receivedTime;
        endStr = sp?.approvals?.approvedAt;
        break;
      case 'end_to_end':
        startStr = sr.samplingDate || sr.receivedDate;
        startTime = sr.samplingDate ? sr.samplingTime : sr.receivedTime;
        endStr = sp?.approvals?.approvedAt;
        break;
    }

    const startMs = parseDateTimeMs(startStr, startTime);
    const endMs = parseDateTimeMs(endStr, endTime);
    const hrs = diffHours(startMs, endMs);
    if (hrs === null) {
      excluded += 1;
      continue;
    }
    const rounded = Number(hrs.toFixed(2));
    samples.push({
      sampleId: sr.sampleId,
      samplingPoint: sr.samplingPoint,
      sampleType: sr.sampleType,
      hours: rounded,
      startTimestamp: startStr!.includes('T') ? startStr! : `${startStr} ${startTime || '00:00'}`,
      endTimestamp: endStr!.includes('T') ? endStr! : `${endStr} ${endTime || '00:00'}`,
      slaExceeded: rounded > slaTargetHours,
    });
  }

  const values = samples.map((s) => s.hours);
  const avg = values.length > 0 ? Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(2)) : null;
  const med = computeMedian(values);
  const withinSla = samples.filter((s) => !s.slaExceeded).length;

  return {
    definition,
    label: meta.label,
    startTimestampName: meta.startName,
    endTimestampName: meta.endName,
    sampleCount: samples.length,
    excludedMissingTimestamps: excluded,
    avgHours: avg,
    medianHours: med !== null ? Number(med.toFixed(2)) : null,
    minHours: values.length > 0 ? Math.min(...values) : null,
    maxHours: values.length > 0 ? Math.max(...values) : null,
    slaTargetHours,
    slaCompliancePct: samples.length > 0 ? Number(((withinSla / samples.length) * 100).toFixed(1)) : null,
    delayedSamples: samples.filter((s) => s.slaExceeded).sort((a, b) => b.hours - a.hours),
  };
}

// ============================================================
// MAIN COMPUTATION ENGINE
// ============================================================
export function computeAnalyticsSnapshot(
  dataset: AnalyticsDataset,
  filters: AnalyticsFilterState,
  bypassCache = false
): AnalyticsSnapshot {
  const orgId = filters.organizationId || dataset.organizationId;
  const window = resolveDatePreset(
    filters.datePreset,
    filters.startDate,
    filters.endDate,
    filters.timezone
  );
  const previousWindow = resolvePreviousWindow(window);
  const cacheKey = `${orgId}::${buildDatasetSignature(dataset)}::${JSON.stringify({
    ...filters,
    startDate: window.startDate,
    endDate: window.endDate,
  })}`;

  if (!bypassCache && cacheMap.has(cacheKey)) {
    return cacheMap.get(cacheKey)!;
  }

  const todayStr = new Date().toISOString().slice(0, 10);

  // Strict organization scoping before any analytics aggregation
  const activitiesAll = dataset.activities.filter(
    (a) =>
      matchAll(a.location, filters.siteId) &&
      matchAll(a.relatedPersonOrDept, filters.department) &&
      matchAll(a.location, filters.businessUnit) &&
      matchAll(a.category, filters.activityCategory) &&
      matchAll(a.status, filters.status) &&
      matchAll(a.priority, filters.priority) &&
      (filters.equipmentId === 'ALL' || a.relatedEquipment === filters.equipmentId)
  );
  const followUpsAll = dataset.followUps.filter(
    (f) =>
      matchAll(f.department, filters.department) &&
      matchAll(f.status, filters.status) &&
      matchAll(f.priority, filters.priority)
  );
  const samplesAll = dataset.sampleReceivings.filter(
    (s) =>
      matchAll(s.originFacility, filters.siteId) &&
      matchAll(s.sampleType, filters.sampleType) &&
      matchAll(s.status, filters.status) &&
      matchAll(s.priority, filters.priority)
  );
  const testRequestsAll = scopeOrg(dataset.testRequests, orgId).filter(
    (r) =>
      matchAll(r.originFacility, filters.siteId) &&
      matchAll(r.requesterDepartment, filters.department) &&
      matchAll(r.sampleType, filters.sampleType) &&
      matchAll(r.status, filters.status) &&
      matchAll(r.priority, filters.priority)
  );
  const spAll = dataset.samplingPoints.filter(
    (sp) =>
      matchAll(sp.wellOrUnit, filters.businessUnit) &&
      matchAll(sp.sampleType || sp.category, filters.sampleType) &&
      (filters.testParameter === 'ALL' ||
        sp.parameters.some((p) => p.name.toLowerCase().includes(filters.testParameter.toLowerCase())))
  );
  const qcSamplesAll = scopeOrg(dataset.qcSamples, orgId).filter(
    (q) =>
      matchAll(q.siteId, filters.siteId) &&
      matchAll(q.parameterName, filters.testParameter) &&
      (filters.equipmentId === 'ALL' || q.instrumentId === filters.equipmentId)
  );
  const qcBatchesAll = scopeOrg(dataset.qcBatches, orgId);
  const coaAll = scopeOrg(dataset.coaDocuments, orgId).filter((c) => matchAll(c.siteId, filters.siteId));
  const equipmentAll = dataset.equipment.filter(
    (e) =>
      matchAll(e.area, filters.siteId) &&
      matchAll(e.system, filters.businessUnit) &&
      (filters.equipmentId === 'ALL' || e.id === filters.equipmentId)
  );
  const inventoryAll = dataset.materialInventory.filter(
    (m) => matchAll(m.fromLocation, filters.siteId) || matchAll(m.goToLocation, filters.siteId)
  );
  const consumptionsAll = flattenReagentConsumptions(inventoryAll).filter((c) =>
    matchAll(c.site, filters.siteId)
  );
  const deviationsAll = scopeOrg(dataset.deviations, orgId).filter(
    (d) => matchAll(d.siteId, filters.siteId) && matchAll(d.status, filters.status)
  );
  const auditsAll = scopeOrg(dataset.qmsAudits, orgId).filter(
    (a) => matchAll(a.siteId, filters.siteId) && matchAll(a.auditeeDepartment, filters.department)
  );
  const docsAll = scopeOrg(dataset.controlledDocuments, orgId).filter(
    (d) => matchAll(d.siteId, filters.siteId) && matchAll(d.department, filters.department)
  );
  const hseAll = dataset.hse.filter(
    (h) => matchAll(h.location, filters.siteId) && matchAll(h.status, filters.status)
  );
  const meetingsAll = dataset.meetings.filter((m) => matchAll(m.location, filters.siteId));
  const logsheetsAll = scopeOrg(dataset.operationalLogsheets, orgId).filter((l) =>
    matchAll(l.siteId, filters.siteId)
  );
  const schedulesAll = scopeOrg(dataset.samplingSchedules, orgId).filter(
    (s) => matchAll(s.siteId, filters.siteId) && matchAll(s.sampleType, filters.sampleType)
  );

  // Period slices (current vs previous)
  const actCur = activitiesAll.filter((a) => isDateInWindow(a.activityDate, window));
  const actPrev = activitiesAll.filter((a) => isDateInWindow(a.activityDate, previousWindow));
  const fuCur = followUpsAll.filter((f) => isDateInWindow(f.startDate || f.createdAt, window));
  const fuPrev = followUpsAll.filter((f) => isDateInWindow(f.startDate || f.createdAt, previousWindow));
  const smpCur = samplesAll.filter((s) => isDateInWindow(s.receivedDate, window));
  const smpPrev = samplesAll.filter((s) => isDateInWindow(s.receivedDate, previousWindow));
  const spCur = spAll.filter((s) => isDateInWindow(s.sampleDate, window));
  const spPrev = spAll.filter((s) => isDateInWindow(s.sampleDate, previousWindow));
  const resCur = flattenAnalyticalResults(spCur).filter((r) =>
    matchAll(String(r.parameterName || ''), filters.testParameter)
  );
  const resPrev = flattenAnalyticalResults(spPrev).filter((r) =>
    matchAll(String(r.parameterName || ''), filters.testParameter)
  );
  const qcCur = qcSamplesAll.filter((q) => isDateInWindow(q.analysisDate, window));
  const qcPrev = qcSamplesAll.filter((q) => isDateInWindow(q.analysisDate, previousWindow));
  const consCur = consumptionsAll.filter((c) => isDateInWindow(c.date, window));
  const consPrev = consumptionsAll.filter((c) => isDateInWindow(c.date, previousWindow));
  const devCur = deviationsAll.filter((d) => isDateInWindow(d.eventDate, window));
  const devPrev = deviationsAll.filter((d) => isDateInWindow(d.eventDate, previousWindow));
  const hseCur = hseAll.filter((h) => isDateInWindow(h.date, window));
  const hsePrev = hseAll.filter((h) => isDateInWindow(h.date, previousWindow));
  const invCur = inventoryAll.filter((m) => isDateInWindow(m.date, window));

  // TAT (default End-to-End using real timestamps in period)
  const tatCur = computeSampleTat(smpCur, spAll, 'receipt_to_approval');
  const tatPrev = computeSampleTat(smpPrev, spAll, 'receipt_to_approval');

  // Equipment metrics (point-in-time asset state)
  const eqTotal = equipmentAll.length;
  const eqOperational = equipmentAll.filter((e) => (e.operationalStatus || 'Operational') === 'Operational').length;
  const eqUnderMaint = equipmentAll.filter((e) => e.operationalStatus === 'Under Maintenance').length;
  const eqOutOfService = equipmentAll.filter((e) => e.operationalStatus === 'Out of Service').length;
  const eqMaintDue = equipmentAll.filter((e) => e.operationalStatus === 'Maintenance Due' || (e.nextMaintenanceDate && e.nextMaintenanceDate < todayStr)).length;
  const eqAvailability = eqTotal > 0 ? Number(((eqOperational / eqTotal) * 100).toFixed(1)) : null;
  const maintCompliance = eqTotal > 0 ? Number((((eqTotal - eqMaintDue) / eqTotal) * 100).toFixed(1)) : null;
  const eqDowntime = Number(equipmentAll.reduce((s, e) => s + (Number(e.downtimeHours) || 0), 0).toFixed(1));
  const calValid = equipmentAll.filter((e) => e.calibrationStatus === 'Valid').length;
  const calDueSoon = equipmentAll.filter((e) => e.calibrationStatus === 'Due Soon').length;
  const calOverdue = equipmentAll.filter((e) => e.calibrationStatus === 'Overdue').length;

  // QC metrics
  const qcPassCur = qcCur.filter((q) => q.evaluation === 'PASS').length;
  const qcFailCur = qcCur.filter((q) => q.evaluation === 'FAIL').length;
  const qcEvalCur = qcPassCur + qcFailCur;
  const qcPassRateCur = qcEvalCur > 0 ? Number(((qcPassCur / qcEvalCur) * 100).toFixed(1)) : null;
  const qcPassPrev = qcPrev.filter((q) => q.evaluation === 'PASS').length;
  const qcFailPrev = qcPrev.filter((q) => q.evaluation === 'FAIL').length;
  const qcEvalPrev = qcPassPrev + qcFailPrev;
  const qcPassRatePrev = qcEvalPrev > 0 ? Number(((qcPassPrev / qcEvalPrev) * 100).toFixed(1)) : null;

  // OOS
  const oosCur = resCur.filter((r) => r.status === 'Out of Spec').length;
  const oosPrev = resPrev.filter((r) => r.status === 'Out of Spec').length;

  // Open & overdue actions
  const fuOpenCur = fuCur.filter((f) => f.status !== 'Completed' && f.status !== 'Cancelled').length;
  const fuOpenPrev = fuPrev.filter((f) => f.status !== 'Completed' && f.status !== 'Cancelled').length;
  const fuOverdueCur = fuCur.filter((f) => f.status === 'Overdue').length;
  const fuOverduePrev = fuPrev.filter((f) => f.status === 'Overdue').length;
  const actCompletedCur = actCur.filter((a) => a.status === 'Completed').length;
  const actCompletedPrev = actPrev.filter((a) => a.status === 'Completed').length;
  const consTotalCur = Number(consCur.reduce((s, c) => s + c.qtyUsed, 0).toFixed(2));
  const consTotalPrev = Number(consPrev.reduce((s, c) => s + c.qtyUsed, 0).toFixed(2));
  const devOpenCur = devCur.filter((d) => d.status !== 'Closed').length;
  const devOpenPrev = devPrev.filter((d) => d.status !== 'Closed').length;

  // 14 Executive KPI Cards (zero fabricated comparisons)
  const executiveKpis: ExecutiveKpiCard[] = [
    {
      id: 'total-activities',
      label: 'Total Activities',
      unit: 'records',
      currentValue: actCur.length,
      previousValue: actPrev.length > 0 ? actPrev.length : null,
      ...calcComparison(actCur.length, actPrev.length, actPrev.length > 0, 'higher_better'),
      polarity: 'higher_better',
      dataSource: 'activities',
      reportingPeriod: window.label,
      drilldownRoute: 'daily-log',
    },
    {
      id: 'completed-activities',
      label: 'Completed Activities',
      unit: 'records',
      currentValue: actCompletedCur,
      previousValue: actPrev.length > 0 ? actCompletedPrev : null,
      ...calcComparison(actCompletedCur, actCompletedPrev, actPrev.length > 0, 'higher_better'),
      polarity: 'higher_better',
      dataSource: 'activities',
      reportingPeriod: window.label,
      drilldownRoute: 'daily-log',
    },
    {
      id: 'open-actions',
      label: 'Open Actions',
      unit: 'items',
      currentValue: fuOpenCur,
      previousValue: fuPrev.length > 0 ? fuOpenPrev : null,
      ...calcComparison(fuOpenCur, fuOpenPrev, fuPrev.length > 0, 'lower_better'),
      polarity: 'lower_better',
      dataSource: 'followUps',
      reportingPeriod: window.label,
      drilldownRoute: 'follow-up',
    },
    {
      id: 'overdue-actions',
      label: 'Overdue Actions',
      unit: 'items',
      currentValue: fuOverdueCur,
      previousValue: fuPrev.length > 0 ? fuOverduePrev : null,
      ...calcComparison(fuOverdueCur, fuOverduePrev, fuPrev.length > 0, 'lower_better'),
      polarity: 'lower_better',
      dataSource: 'followUps',
      reportingPeriod: window.label,
      drilldownRoute: 'follow-up',
    },
    {
      id: 'registered-samples',
      label: 'Registered Samples',
      unit: 'samples',
      currentValue: smpCur.length,
      previousValue: smpPrev.length > 0 ? smpPrev.length : null,
      ...calcComparison(smpCur.length, smpPrev.length, smpPrev.length > 0, 'neutral'),
      polarity: 'neutral',
      dataSource: 'sampleReceivings',
      reportingPeriod: window.label,
      drilldownRoute: 'sample-receiving',
    },
    {
      id: 'total-lab-tests',
      label: 'Total Lab Tests',
      unit: 'params',
      currentValue: resCur.length,
      previousValue: resPrev.length > 0 ? resPrev.length : null,
      ...calcComparison(resCur.length, resPrev.length, resPrev.length > 0, 'neutral'),
      polarity: 'neutral',
      dataSource: 'samplingPoints.parameters',
      reportingPeriod: window.label,
      drilldownRoute: 'analytical-results',
    },
    {
      id: 'avg-tat',
      label: 'Avg Sample TAT',
      unit: 'hrs',
      currentValue: tatCur.avgHours,
      previousValue: tatPrev.avgHours,
      ...calcComparison(tatCur.avgHours, tatPrev.avgHours, tatPrev.sampleCount > 0, 'lower_better'),
      polarity: 'lower_better',
      dataSource: 'sampleReceivings + approvals',
      reportingPeriod: window.label,
      drilldownRoute: 'lab-monitoring',
      note: 'Receipt → Approval',
    },
    {
      id: 'oos-results',
      label: 'OOS Results',
      unit: 'results',
      currentValue: oosCur,
      previousValue: resPrev.length > 0 ? oosPrev : null,
      ...calcComparison(oosCur, oosPrev, resPrev.length > 0, 'lower_better'),
      polarity: 'lower_better',
      dataSource: 'samplingPoints.parameters',
      reportingPeriod: window.label,
      drilldownRoute: 'analytical-results',
    },
    {
      id: 'qc-pass-rate',
      label: 'QC Pass Rate',
      unit: '%',
      currentValue: qcPassRateCur,
      previousValue: qcPassRatePrev,
      ...calcComparison(qcPassRateCur, qcPassRatePrev, qcEvalPrev > 0, 'higher_better'),
      polarity: 'higher_better',
      dataSource: 'qcSamples',
      reportingPeriod: window.label,
      drilldownRoute: 'qc-management',
    },
    {
      id: 'equipment-availability',
      label: 'Equipment Availability',
      unit: '%',
      currentValue: eqAvailability,
      previousValue: null,
      absDiff: null,
      pctChange: null,
      previousPeriodHasData: false,
      trend: 'na',
      polarity: 'higher_better',
      dataSource: 'equipment',
      reportingPeriod: 'Current State',
      drilldownRoute: 'equipment',
      note: 'Point-in-time snapshot',
    },
    {
      id: 'maintenance-compliance',
      label: 'Maintenance Compliance',
      unit: '%',
      currentValue: maintCompliance,
      previousValue: null,
      absDiff: null,
      pctChange: null,
      previousPeriodHasData: false,
      trend: 'na',
      polarity: 'higher_better',
      dataSource: 'equipment',
      reportingPeriod: 'Current State',
      drilldownRoute: 'equipment',
      note: 'Point-in-time snapshot',
    },
    {
      id: 'chemical-consumption',
      label: 'Chemical Consumption',
      unit: 'units',
      currentValue: consCur.length > 0 ? consTotalCur : null,
      previousValue: consPrev.length > 0 ? consTotalPrev : null,
      ...calcComparison(
        consCur.length > 0 ? consTotalCur : null,
        consPrev.length > 0 ? consTotalPrev : null,
        consPrev.length > 0,
        'neutral'
      ),
      polarity: 'neutral',
      dataSource: 'materialInventory.consumptionLogs',
      reportingPeriod: window.label,
      drilldownRoute: 'chemical-reagents',
      note: consCur.length === 0 ? 'No transaction logs in period' : `${consCur.length} logs`,
    },
    {
      id: 'open-deviations',
      label: 'Open Deviations',
      unit: 'cases',
      currentValue: devOpenCur,
      previousValue: devPrev.length > 0 ? devOpenPrev : null,
      ...calcComparison(devOpenCur, devOpenPrev, devPrev.length > 0, 'lower_better'),
      polarity: 'lower_better',
      dataSource: 'deviations',
      reportingPeriod: window.label,
      drilldownRoute: 'deviation-capa',
    },
    {
      id: 'hse-findings',
      label: 'HSE Findings',
      unit: 'obs',
      currentValue: hseCur.length,
      previousValue: hsePrev.length > 0 ? hsePrev.length : null,
      ...calcComparison(hseCur.length, hsePrev.length, hsePrev.length > 0, 'lower_better'),
      polarity: 'lower_better',
      dataSource: 'hse',
      reportingPeriod: window.label,
      drilldownRoute: 'hse',
    },
  ];

  // ============================================================
  // TREND SERIES (REAL MONTHLY BUCKETS)
  // ============================================================
  const opBuckets = new Map<string, { activities: number; completed: number; actionsClosed: number }>();
  for (const a of actCur) {
    const b = monthBucket(a.activityDate);
    const cur = opBuckets.get(b) || { activities: 0, completed: 0, actionsClosed: 0 };
    cur.activities += 1;
    if (a.status === 'Completed') cur.completed += 1;
    opBuckets.set(b, cur);
  }
  for (const f of fuCur) {
    if (f.status === 'Completed') {
      const b = monthBucket(f.completionDate || f.updatedAt);
      const cur = opBuckets.get(b) || { activities: 0, completed: 0, actionsClosed: 0 };
      cur.actionsClosed += 1;
      opBuckets.set(b, cur);
    }
  }
  const operationalTrend = Array.from(opBuckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([period, v]) => ({ period, ...v }));

  const labBuckets = new Map<string, { samples: number; tests: number; oos: number; qcPass: number; qcTotal: number }>();
  for (const s of smpCur) {
    const b = monthBucket(s.receivedDate);
    const cur = labBuckets.get(b) || { samples: 0, tests: 0, oos: 0, qcPass: 0, qcTotal: 0 };
    cur.samples += 1;
    labBuckets.set(b, cur);
  }
  for (const r of resCur) {
    const b = monthBucket(String(r.sampleDate || ''));
    const cur = labBuckets.get(b) || { samples: 0, tests: 0, oos: 0, qcPass: 0, qcTotal: 0 };
    cur.tests += 1;
    if (r.status === 'Out of Spec') cur.oos += 1;
    labBuckets.set(b, cur);
  }
  for (const q of qcCur) {
    if (q.evaluation === 'PASS' || q.evaluation === 'FAIL') {
      const b = monthBucket(q.analysisDate);
      const cur = labBuckets.get(b) || { samples: 0, tests: 0, oos: 0, qcPass: 0, qcTotal: 0 };
      cur.qcTotal += 1;
      if (q.evaluation === 'PASS') cur.qcPass += 1;
      labBuckets.set(b, cur);
    }
  }
  const laboratoryTrend = Array.from(labBuckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([period, v]) => ({
      period,
      samples: v.samples,
      tests: v.tests,
      oos: v.oos,
      qcPassRate: v.qcTotal > 0 ? Number(((v.qcPass / v.qcTotal) * 100).toFixed(1)) : null,
    }));

  const matBuckets = new Map<string, { received: number; delivered: number; consumptionLogs: number }>();
  for (const m of invCur) {
    const b = monthBucket(m.date);
    const cur = matBuckets.get(b) || { received: 0, delivered: 0, consumptionLogs: 0 };
    if (m.status === 'RECEIVED') cur.received += Number(m.qty) || 0;
    else cur.delivered += Number(m.qty) || 0;
    matBuckets.set(b, cur);
  }
  for (const c of consCur) {
    const b = monthBucket(c.date);
    const cur = matBuckets.get(b) || { received: 0, delivered: 0, consumptionLogs: 0 };
    cur.consumptionLogs += c.qtyUsed;
    matBuckets.set(b, cur);
  }
  const materialTrend = Array.from(matBuckets.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([period, v]) => ({ period, ...v }));

  const deptMap = new Map<string, { activities: number; openActions: number; overdueActions: number }>();
  for (const a of actCur) {
    const d = (a.relatedPersonOrDept || 'Unspecified').trim() || 'Unspecified';
    const cur = deptMap.get(d) || { activities: 0, openActions: 0, overdueActions: 0 };
    cur.activities += 1;
    deptMap.set(d, cur);
  }
  for (const f of fuCur) {
    const d = (f.department || 'Unspecified').trim() || 'Unspecified';
    const cur = deptMap.get(d) || { activities: 0, openActions: 0, overdueActions: 0 };
    if (f.status !== 'Completed' && f.status !== 'Cancelled') cur.openActions += 1;
    if (f.status === 'Overdue') cur.overdueActions += 1;
    deptMap.set(d, cur);
  }
  const departmentComparison = Array.from(deptMap.entries())
    .map(([department, v]) => ({ department, ...v }))
    .sort((a, b) => b.activities + b.openActions - (a.activities + a.openActions));

  // ============================================================
  // OPERATIONAL ANALYTICS
  // ============================================================
  const userMap = new Map<string, { completed: number; total: number }>();
  for (const a of actCur) {
    const u = (a.relatedPersonOrDept || 'Unspecified').trim() || 'Unspecified';
    const cur = userMap.get(u) || { completed: 0, total: 0 };
    cur.total += 1;
    if (a.status === 'Completed') cur.completed += 1;
    userMap.set(u, cur);
  }
  const closureDays: number[] = [];
  const agingMap = { '0–7d': 0, '8–30d': 0, '31–60d': 0, '60d+': 0 };
  const fuDeptMap = new Map<string, { open: number; completed: number; overdue: number }>();
  for (const f of fuCur) {
    const d = (f.department || 'Unspecified').trim() || 'Unspecified';
    const cur = fuDeptMap.get(d) || { open: 0, completed: 0, overdue: 0 };
    if (f.status === 'Completed') {
      cur.completed += 1;
      const days = diffCalendarDays(f.startDate, f.completionDate || f.updatedAt.slice(0, 10));
      if (days >= 0) closureDays.push(days);
    } else if (f.status !== 'Cancelled') {
      cur.open += 1;
      if (f.status === 'Overdue') cur.overdue += 1;
      const age = diffCalendarDays(f.startDate, todayStr);
      if (age <= 7) agingMap['0–7d'] += 1;
      else if (age <= 30) agingMap['8–30d'] += 1;
      else if (age <= 60) agingMap['31–60d'] += 1;
      else agingMap['60d+'] += 1;
    }
    fuDeptMap.set(d, cur);
  }

  const bottlenecks: { label: string; count: number; detail: string }[] = [];
  if (fuOverdueCur > 0) bottlenecks.push({ label: 'Overdue Actions', count: fuOverdueCur, detail: 'Follow-ups past due date' });
  const pendingSamples = smpCur.filter((s) => s.status === 'Pending Registration').length;
  if (pendingSamples > 0) bottlenecks.push({ label: 'Pending Sample Registration', count: pendingSamples, detail: 'Samples awaiting register completion' });
  const pendingRev = resCur.filter((r) => r.reviewStatus === 'Pending Review').length;
  if (pendingRev > 0) bottlenecks.push({ label: 'Results Pending Review', count: pendingRev, detail: 'Analytical results awaiting reviewer' });
  const pendingApp = resCur.filter((r) => r.approvalStatus === 'Pending Approval').length;
  if (pendingApp > 0) bottlenecks.push({ label: 'Results Pending Approval', count: pendingApp, detail: 'Analytical results awaiting manager sign-off' });
  if (calOverdue > 0) bottlenecks.push({ label: 'Overdue Calibrations', count: calOverdue, detail: 'Instruments past calibration due date' });

  // ============================================================
  // LABORATORY ANALYTICS
  // ============================================================
  const paramMap = new Map<string, { count: number; oos: number }>();
  for (const r of resCur) {
    const k = String(r.parameterName || 'Unspecified');
    const cur = paramMap.get(k) || { count: 0, oos: 0 };
    cur.count += 1;
    if (r.status === 'Out of Spec') cur.oos += 1;
    paramMap.set(k, cur);
  }
  const analyzedCount = resCur.filter((r) => r.status !== 'Not Analyzed').length;
  const inSpecCount = resCur.filter((r) => r.status === 'In Spec').length;
  const rejectedSamples = smpCur.filter((s) => s.status === 'Rejected').length;
  const routineCount = spCur.filter((s) => (s.jobType || 'Daily Routine') === 'Daily Routine').length;

  // ============================================================
  // ASSET & MAINTENANCE (HONEST MTBF/MTTR GATING)
  // ============================================================
  const areaMap = new Map<string, { count: number; downtimeHours: number }>();
  for (const e of equipmentAll) {
    const k = e.area || 'Unspecified';
    const cur = areaMap.get(k) || { count: 0, downtimeHours: 0 };
    cur.count += 1;
    cur.downtimeHours += Number(e.downtimeHours) || 0;
    areaMap.set(k, cur);
  }
  const correctiveCount = equipmentAll.filter((e) => e.status === 'Repaired' || e.status === 'Awaiting Spares' || e.status === 'Under Observation').length;
  const preventiveCount = equipmentAll.filter((e) => e.status === 'Scheduled Overhaul').length;

  // MTBF/MTTR requires explicit operating hours & failure event timestamps — do not fabricate!
  const mttrEligible = correctiveCount > 0 && eqDowntime > 0;

  // ============================================================
  // MATERIAL & CHEMICAL (STRICT TRANSACTIONAL CONSUMPTION)
  // ============================================================
  const chemMap = new Map<string, { material: string; unit: string; qtyUsed: number; txCount: number }>();
  for (const c of consCur) {
    const k = `${c.material}::${c.unit}`;
    const cur = chemMap.get(k) || { material: c.material, unit: c.unit, qtyUsed: 0, txCount: 0 };
    cur.qtyUsed += c.qtyUsed;
    cur.txCount += 1;
    chemMap.set(k, cur);
  }
  const locMap = new Map<string, { received: number; delivered: number }>();
  for (const m of invCur) {
    const k = m.status === 'RECEIVED' ? m.goToLocation || 'Unspecified' : m.fromLocation || 'Unspecified';
    const cur = locMap.get(k) || { received: 0, delivered: 0 };
    if (m.status === 'RECEIVED') cur.received += Number(m.qty) || 0;
    else cur.delivered += Number(m.qty) || 0;
    locMap.set(k, cur);
  }
  const soonCutoff = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);

  // ============================================================
  // QUALITY & HSE
  // ============================================================
  const auditFindingsTotal = auditsAll.reduce((s, a) => s + a.findings.length, 0);
  const auditFindingsOpen = auditsAll.reduce(
    (s, a) => s + a.findings.filter((f) => f.status !== 'Closed').length,
    0
  );
  const docsApproved = docsAll.filter((d) => d.status === 'Approved').length;
  const docsReviewDue = docsAll.filter((d) => d.nextReviewDate && d.nextReviewDate < todayStr && d.status !== 'Obsolete').length;
  const hseBuckets = new Map<string, { count: number; open: number }>();
  for (const h of hseCur) {
    const b = monthBucket(h.date);
    const cur = hseBuckets.get(b) || { count: 0, open: 0 };
    cur.count += 1;
    if (h.status === 'Open') cur.open += 1;
    hseBuckets.set(b, cur);
  }

  // ============================================================
  // DATA COVERAGE & FRESHNESS METADATA
  // ============================================================
  const makeCoverage = (
    source: AnalyticsDataSourceKey,
    allDates: (string | undefined)[],
    inPeriodCount: number
  ): DataCoverageEntry => {
    const valid = allDates.filter((d): d is string => Boolean(d && /^\d{4}-\d{2}-\d{2}/.test(d))).map((d) => d.slice(0, 10)).sort();
    return {
      source,
      label: ANALYTICS_SOURCE_SCHEMAS[source].label,
      totalRecords: allDates.length,
      inPeriodRecords: inPeriodCount,
      earliestDate: valid[0] || null,
      latestDate: valid[valid.length - 1] || null,
      storageMode: 'local-indexeddb',
    };
  };

  const coverage: DataCoverageEntry[] = [
    makeCoverage('activities', dataset.activities.map((a) => a.activityDate), actCur.length),
    makeCoverage('followUps', dataset.followUps.map((f) => f.startDate), fuCur.length),
    makeCoverage('sampleReceivings', dataset.sampleReceivings.map((s) => s.receivedDate), smpCur.length),
    makeCoverage('testRequests', dataset.testRequests.map((r) => r.dueDate), testRequestsAll.filter((r) => isDateInWindow(r.dueDate, window)).length),
    makeCoverage('samplingPoints', dataset.samplingPoints.map((s) => s.sampleDate), spCur.length),
    makeCoverage('qcSamples', dataset.qcSamples.map((q) => q.analysisDate), qcCur.length),
    makeCoverage('coaDocuments', dataset.coaDocuments.map((c) => c.issueDate), coaAll.filter((c) => isDateInWindow(c.issueDate, window)).length),
    makeCoverage('equipment', dataset.equipment.map((e) => e.issueDate), equipmentAll.length),
    makeCoverage('materialInventory', dataset.materialInventory.map((m) => m.date), invCur.length),
    makeCoverage('reagentConsumptions', consumptionsAll.map((c) => c.date), consCur.length),
    makeCoverage('deviations', dataset.deviations.map((d) => d.eventDate), devCur.length),
    makeCoverage('qmsAudits', dataset.qmsAudits.map((a) => a.auditDate), auditsAll.filter((a) => isDateInWindow(a.auditDate, window)).length),
    makeCoverage('controlledDocuments', dataset.controlledDocuments.map((d) => d.effectiveDate), docsAll.length),
    makeCoverage('hse', dataset.hse.map((h) => h.date), hseCur.length),
    makeCoverage('operationalLogsheets', dataset.operationalLogsheets.map((l) => l.logDate), logsheetsAll.filter((l) => isDateInWindow(l.logDate, window)).length),
    makeCoverage('samplingSchedules', dataset.samplingSchedules.map((s) => s.scheduledDate), schedulesAll.filter((s) => isDateInWindow(s.scheduledDate, window)).length),
  ];

  const snapshot: AnalyticsSnapshot = {
    generatedAt: new Date().toISOString(),
    organizationId: orgId,
    window,
    previousWindow,
    storageMode: 'local-indexeddb',
    coverage,
    executiveKpis,
    trends: {
      operational: operationalTrend,
      laboratory: laboratoryTrend,
      material: materialTrend,
      departments: departmentComparison,
    },
    operational: {
      totalActivities: actCur.length,
      completedActivities: actCompletedCur,
      inProgressActivities: actCur.filter((a) => a.status === 'In Progress').length,
      overdueActivities: actCur.filter((a) => a.status !== 'Completed' && a.status !== 'Cancelled' && a.activityDate < todayStr).length,
      byCategory: groupCount(actCur.map((a) => a.category)),
      byDepartment: groupCount(actCur.map((a) => a.relatedPersonOrDept)),
      byUser: Array.from(userMap.entries())
        .map(([name, v]) => ({ name, ...v }))
        .sort((a, b) => b.total - a.total),
      actionStats: {
        open: fuOpenCur,
        completed: fuCur.filter((f) => f.status === 'Completed').length,
        overdue: fuOverdueCur,
        avgClosureDays:
          closureDays.length > 0
            ? Number((closureDays.reduce((a, b) => a + b, 0) / closureDays.length).toFixed(1))
            : null,
        agingBuckets: Object.entries(agingMap).map(([bucket, count]) => ({ bucket, count })),
        byPriority: groupCount(fuCur.map((f) => f.priority)).map((x) => ({ priority: x.name, count: x.count })),
        byDepartment: Array.from(fuDeptMap.entries()).map(([department, v]) => ({ department, ...v })),
      },
      bottlenecks,
    },
    laboratory: {
      totalSamples: smpCur.length,
      pendingSamples,
      completedSamples: smpCur.filter((s) => s.status === 'Completed' || s.status === 'Delivered').length,
      rejectedSamples,
      rejectionRatePct: smpCur.length > 0 ? Number(((rejectedSamples / smpCur.length) * 100).toFixed(1)) : null,
      routineCount,
      nonRoutineCount: spCur.length - routineCount,
      byType: groupCount(smpCur.map((s) => s.sampleType)),
      bySamplingPoint: groupCount(smpCur.map((s) => s.samplingPoint)).slice(0, 12),
      totalTests: resCur.length,
      byParameter: Array.from(paramMap.entries())
        .map(([name, v]) => ({
          name,
          count: v.count,
          oos: v.oos,
          oosRatePct: v.count > 0 ? Number(((v.oos / v.count) * 100).toFixed(1)) : null,
        }))
        .sort((a, b) => b.count - a.count),
      byMethod: groupCount(resCur.map((r) => String(r.method || '—'))),
      byAnalyst: groupCount(resCur.map((r) => String(r.testedBy || '—'))),
      oosCount: oosCur,
      oosRatePct: analyzedCount > 0 ? Number(((oosCur / analyzedCount) * 100).toFixed(1)) : null,
      pendingReview: pendingRev,
      pendingApproval: pendingApp,
      totalRevisions: resCur.reduce((s, r) => s + (Number(r.revisionCount) || 0), 0),
      qcTotal: qcCur.length,
      qcPass: qcPassCur,
      qcFail: qcFailCur,
      qcPassRatePct: qcPassRateCur,
      qcFailRatePct: qcEvalCur > 0 ? Number(((qcFailCur / qcEvalCur) * 100).toFixed(1)) : null,
      specCompliancePct: analyzedCount > 0 ? Number(((inSpecCount / analyzedCount) * 100).toFixed(1)) : null,
    },
    asset: {
      totalEquipment: eqTotal,
      operational: eqOperational,
      underMaintenance: eqUnderMaint,
      outOfService: eqOutOfService,
      maintenanceDue: eqMaintDue,
      availabilityPct: eqAvailability,
      totalDowntimeHours: eqDowntime,
      preventiveCount,
      correctiveCount,
      calibrationValid: calValid,
      calibrationDueSoon: calDueSoon,
      calibrationOverdue: calOverdue,
      byArea: Array.from(areaMap.entries()).map(([name, v]) => ({ name, ...v })),
      byAssetClass: groupCount(equipmentAll.map((e) => e.assetClass || 'Unclassified')),
      reliabilityMetrics: {
        mtbfHours: null, // Operating hours per asset are not tracked in EquipmentRecord schema
        mttrHours: mttrEligible ? Number((eqDowntime / correctiveCount).toFixed(2)) : null,
        eligible: false,
        reason:
          'MTBF requires total scheduled operating hours per asset (not yet recorded in EquipmentRecord). MTTR is only an average downtime proxy when corrective events exist.',
      },
    },
    material: {
      totalRecords: invCur.length,
      receivedQty: Number(
        invCur.filter((m) => m.status === 'RECEIVED').reduce((s, m) => s + (Number(m.qty) || 0), 0).toFixed(2)
      ),
      deliveredQty: Number(
        invCur.filter((m) => m.status === 'DELIVERED').reduce((s, m) => s + (Number(m.qty) || 0), 0).toFixed(2)
      ),
      netQty: Number(
        invCur.reduce((s, m) => s + (m.status === 'RECEIVED' ? 1 : -1) * (Number(m.qty) || 0), 0).toFixed(2)
      ),
      consumptionTransactions: consCur.length,
      consumptionTotalQty: consTotalCur,
      expiredCount: inventoryAll.filter(
        (m) =>
          m.condition === 'Expired' ||
          Boolean(m.expiryDate && m.expiryDate < todayStr) ||
          Boolean(m.postOpeningExpiryDate && m.postOpeningExpiryDate < todayStr)
      ).length,
      nearExpiryCount: inventoryAll.filter(
        (m) => Boolean(m.expiryDate && m.expiryDate >= todayStr && m.expiryDate <= soonCutoff)
      ).length,
      lowStockCount: inventoryAll.filter(
        (m) => (m.minStockLevel ?? m.minStock) !== undefined && m.qty <= (m.minStockLevel ?? m.minStock)!
      ).length,
      reorderRequestedCount: inventoryAll.filter((m) => Boolean(m.reorderRequested)).length,
      chemicalConsumptionByItem: Array.from(chemMap.values()).sort((a, b) => b.qtyUsed - a.qtyUsed),
      usageByLocation: Array.from(locMap.entries()).map(([location, v]) => ({ location, ...v })),
    },
    qualityHse: {
      qcPassRatePct: qcPassRateCur,
      qcFailRatePct: qcEvalCur > 0 ? Number(((qcFailCur / qcEvalCur) * 100).toFixed(1)) : null,
      oosFindings: oosCur,
      totalDeviations: devCur.length,
      openDeviations: devOpenCur,
      closedDeviations: devCur.filter((d) => d.status === 'Closed').length,
      overdueDeviations: devCur.filter((d) => d.status !== 'Closed' && d.dueDate && d.dueDate < todayStr).length,
      auditTotal: auditsAll.length,
      auditFindingsTotal,
      auditFindingsOpen,
      controlledDocsTotal: docsAll.length,
      controlledDocsApproved: docsApproved,
      controlledDocsReviewDue: docsReviewDue,
      docCompliancePct:
        docsAll.length > 0 ? Number((((docsAll.length - docsReviewDue) / docsAll.length) * 100).toFixed(1)) : null,
      hseTotal: hseCur.length,
      hseOpen: hseCur.filter((h) => h.status === 'Open').length,
      hseClosed: hseCur.filter((h) => h.status === 'Closed').length,
      hseOverdueEstimate: hseCur.filter((h) => h.status === 'Open' && h.date < todayStr).length,
      hseByType: groupCount(hseCur.map((h) => h.type)),
      hseBySeverity: groupCount(hseCur.map((h) => h.severity)),
      hseTrend: Array.from(hseBuckets.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([period, v]) => ({ period, ...v })),
    },
  };

  cacheMap.set(cacheKey, snapshot);
  return snapshot;
}

export const localIndexedDbAnalyticsProvider: IAnalyticsAggregationProvider = {
  mode: 'local-indexeddb',
  computeSnapshot: (dataset, filters) => computeAnalyticsSnapshot(dataset, filters),
};

// ============================================================
// GENERIC SOURCE RECORD RESOLVER + REPORT/KPI EVALUATOR
// ============================================================
export function getSourceRows(
  dataset: AnalyticsDataset,
  source: AnalyticsDataSourceKey,
  organizationId: string
): Record<string, unknown>[] {
  switch (source) {
    case 'activities':
      return dataset.activities as unknown as Record<string, unknown>[];
    case 'followUps':
      return dataset.followUps as unknown as Record<string, unknown>[];
    case 'sampleReceivings':
      return dataset.sampleReceivings as unknown as Record<string, unknown>[];
    case 'testRequests':
      return scopeOrg(dataset.testRequests, organizationId) as unknown as Record<string, unknown>[];
    case 'samplingPoints':
      return dataset.samplingPoints as unknown as Record<string, unknown>[];
    case 'analyticalResults':
      return flattenAnalyticalResults(dataset.samplingPoints);
    case 'qcSamples':
      return scopeOrg(dataset.qcSamples, organizationId) as unknown as Record<string, unknown>[];
    case 'qcBatches':
      return scopeOrg(dataset.qcBatches, organizationId) as unknown as Record<string, unknown>[];
    case 'coaDocuments':
      return scopeOrg(dataset.coaDocuments, organizationId) as unknown as Record<string, unknown>[];
    case 'equipment':
      return dataset.equipment as unknown as Record<string, unknown>[];
    case 'materialInventory':
      return dataset.materialInventory as unknown as Record<string, unknown>[];
    case 'reagentConsumptions':
      return flattenReagentConsumptions(dataset.materialInventory) as unknown as Record<string, unknown>[];
    case 'deviations':
      return scopeOrg(dataset.deviations, organizationId) as unknown as Record<string, unknown>[];
    case 'qmsAudits':
      return scopeOrg(dataset.qmsAudits, organizationId).map((a) => ({
        ...a,
        findingsCount: a.findings.length,
      })) as unknown as Record<string, unknown>[];
    case 'controlledDocuments':
      return scopeOrg(dataset.controlledDocuments, organizationId) as unknown as Record<string, unknown>[];
    case 'hse':
      return dataset.hse as unknown as Record<string, unknown>[];
    case 'meetings':
      return dataset.meetings as unknown as Record<string, unknown>[];
    case 'operationalLogsheets':
      return scopeOrg(dataset.operationalLogsheets, organizationId).map((l) => ({
        ...l,
        alarmCount: l.readings.filter((r) => r.alarmStatus === 'Low Alarm' || r.alarmStatus === 'High Alarm').length,
      })) as unknown as Record<string, unknown>[];
    case 'samplingSchedules':
      return scopeOrg(dataset.samplingSchedules, organizationId) as unknown as Record<string, unknown>[];
  }
}

export function applyFieldConditions(
  rows: Record<string, unknown>[],
  conditions: AnalyticsFieldCondition[]
): Record<string, unknown>[] {
  if (!conditions || conditions.length === 0) return rows;
  return rows.filter((row) =>
    conditions.every((cond) => {
      if (!cond.field) return true;
      const raw = row[cond.field];
      const str = raw === null || raw === undefined ? '' : String(raw);
      const num = typeof raw === 'number' ? raw : Number(raw);
      const targetNum = Number(cond.value);
      switch (cond.operator) {
        case 'eq':
          return str.toLowerCase() === cond.value.toLowerCase();
        case 'neq':
          return str.toLowerCase() !== cond.value.toLowerCase();
        case 'contains':
          return str.toLowerCase().includes(cond.value.toLowerCase());
        case 'gt':
          return !Number.isNaN(num) && !Number.isNaN(targetNum) && num > targetNum;
        case 'gte':
          return !Number.isNaN(num) && !Number.isNaN(targetNum) && num >= targetNum;
        case 'lt':
          return !Number.isNaN(num) && !Number.isNaN(targetNum) && num < targetNum;
        case 'lte':
          return !Number.isNaN(num) && !Number.isNaN(targetNum) && num <= targetNum;
        default:
          return true;
      }
    })
  );
}

function aggregateNumeric(values: number[], method: CustomReportTemplate['aggregation']): number | null {
  if (method === 'COUNT') return values.length;
  if (values.length === 0) return null;
  switch (method) {
    case 'SUM':
      return values.reduce((a, b) => a + b, 0);
    case 'AVERAGE':
      return values.reduce((a, b) => a + b, 0) / values.length;
    case 'MIN':
      return Math.min(...values);
    case 'MAX':
      return Math.max(...values);
    case 'MEDIAN':
      return computeMedian(values);
  }
}

export function evaluateCustomKpi(
  kpi: CustomKpiDefinition,
  dataset: AnalyticsDataset,
  filters: AnalyticsFilterState
): { value: number | null; status: 'on_target' | 'warning' | 'critical' | 'neutral'; rowCount: number; error?: string } {
  const schema = ANALYTICS_SOURCE_SCHEMAS[kpi.dataSource];
  if (!schema) return { value: null, status: 'neutral', rowCount: 0, error: 'Unknown data source' };

  const window = resolveDatePreset(
    kpi.reportingPeriod || filters.datePreset,
    filters.startDate,
    filters.endDate,
    filters.timezone
  );

  const rawRows = getSourceRows(dataset, kpi.dataSource, kpi.organizationId);
  const periodRows = rawRows.filter((r) => isDateInWindow(String(r[schema.dateField] || ''), window));
  const filtered = applyFieldConditions(periodRows, kpi.filters);

  const toNums = (field: string) =>
    filtered
      .map((r) => r[field])
      .filter((v) => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v)))
      .map(Number);

  let val: number | null = null;
  let err: string | undefined;

  switch (kpi.aggregation) {
    case 'COUNT':
      val = filtered.length;
      break;
    case 'SUM':
    case 'AVERAGE':
    case 'MIN':
    case 'MAX':
    case 'MEDIAN': {
      const nums = toNums(kpi.dataField);
      val = aggregateNumeric(nums, kpi.aggregation);
      break;
    }
    case 'PERCENTAGE': {
      const total = periodRows.length;
      val = total === 0 ? null : (filtered.length / total) * 100;
      break;
    }
    case 'RATIO': {
      const numA = toNums(kpi.dataField).reduce((a, b) => a + b, 0);
      const numB = kpi.secondaryDataField ? toNums(kpi.secondaryDataField).reduce((a, b) => a + b, 0) : periodRows.length;
      val = numB === 0 ? null : numA / numB;
      break;
    }
    case 'FORMULA': {
      const vars: Record<string, number> = {
        count: filtered.length,
        total_in_period: periodRows.length,
        total_all: rawRows.length,
        sum_field: toNums(kpi.dataField).reduce((a, b) => a + b, 0),
        avg_field: toNums(kpi.dataField).length
          ? toNums(kpi.dataField).reduce((a, b) => a + b, 0) / toNums(kpi.dataField).length
          : 0,
      };
      if (kpi.secondaryDataField) {
        const secNums = toNums(kpi.secondaryDataField);
        vars.sum_secondary = secNums.reduce((a, b) => a + b, 0);
        vars.avg_secondary = secNums.length ? vars.sum_secondary / secNums.length : 0;
      }
      const res = evaluateSafeFormula(kpi.formula || '', vars, Object.keys(vars));
      val = res.value;
      err = res.error;
      break;
    }
  }

  if (val !== null && Number.isFinite(val)) {
    const p = Math.min(Math.max(kpi.decimalPrecision || 0, 0), 4);
    val = Number(val.toFixed(p));
  }

  let status: 'on_target' | 'warning' | 'critical' | 'neutral' = 'neutral';
  if (val !== null) {
    if (kpi.criticalThreshold !== undefined && val <= kpi.criticalThreshold) status = 'critical';
    else if (kpi.warningThreshold !== undefined && val <= kpi.warningThreshold) status = 'warning';
    else if (kpi.targetValue !== undefined && val >= kpi.targetValue) status = 'on_target';
  }

  return { value: val, status, rowCount: filtered.length, error: err };
}

export interface ReportRunResult {
  headers: string[];
  rows: Record<string, string | number | null>[];
  chartData: { name: string; value: number }[];
  totalSourceRows: number;
  filteredRows: number;
}

export function runCustomReport(
  template: CustomReportTemplate,
  dataset: AnalyticsDataset,
  filters: AnalyticsFilterState,
  allowedFieldKeys?: string[]
): ReportRunResult {
  const schema = ANALYTICS_SOURCE_SCHEMAS[template.dataSource];
  const window = resolveDatePreset(
    filters.datePreset,
    filters.startDate,
    filters.endDate,
    filters.timezone
  );
  const allRows = getSourceRows(dataset, template.dataSource, template.organizationId);
  const inPeriod = allRows.filter((r) => isDateInWindow(String(r[schema.dateField] || ''), window));
  const filtered = applyFieldConditions(inPeriod, template.filters);

  const permittedSet = allowedFieldKeys ? new Set(allowedFieldKeys) : null;
  const cols = (template.columns.length > 0 ? template.columns : schema.fields.map((f) => f.key)).filter(
    (c) => !permittedSet || permittedSet.has(c)
  );

  // Sort helper
  const sorted = [...filtered].sort((a, b) => {
    if (!template.sortBy) return 0;
    const va = a[template.sortBy];
    const vb = b[template.sortBy];
    const cmp =
      typeof va === 'number' && typeof vb === 'number'
        ? va - vb
        : String(va ?? '').localeCompare(String(vb ?? ''));
    return template.sortDirection === 'asc' ? cmp : -cmp;
  });

  if (template.reportType === 'tabular') {
    const outRows = sorted.map((r) => {
      const obj: Record<string, string | number | null> = {};
      for (const c of cols) {
        const v = r[c];
        obj[c] = v === null || v === undefined ? null : typeof v === 'number' ? v : String(v);
      }
      return obj;
    });
    const chartData =
      template.groupBy && (!permittedSet || permittedSet.has(template.groupBy))
        ? groupCount(sorted.map((r) => String(r[template.groupBy!] ?? 'Unspecified'))).map((g) => ({
            name: g.name,
            value: g.count,
          }))
        : [];
    return { headers: cols, rows: outRows, chartData, totalSourceRows: allRows.length, filteredRows: filtered.length };
  }

  // Summary / Trend / Comparative / Pivot / KPI
  const groupField =
    template.reportType === 'trend'
      ? schema.dateField
      : template.groupBy || cols[0] || schema.dateField;
  const groups = new Map<string, Record<string, unknown>[]>();
  for (const r of sorted) {
    const rawKey = String(r[groupField] ?? 'Unspecified');
    const key = template.reportType === 'trend' ? monthBucket(rawKey) : rawKey || 'Unspecified';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }

  const aggField = template.aggregationField;
  const outRows: Record<string, string | number | null>[] = [];
  const chartData: { name: string; value: number }[] = [];

  for (const [grp, gRows] of Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
    const nums = aggField
      ? gRows
          .map((r) => r[aggField])
          .filter((v) => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v)))
          .map(Number)
      : gRows.map(() => 1);
    const val = template.aggregation === 'COUNT' ? gRows.length : aggregateNumeric(nums, template.aggregation);
    const rounded = val !== null ? Number(val.toFixed(2)) : null;

    if (template.reportType === 'pivot' && template.secondaryGroupBy) {
      const subMap = new Map<string, number>();
      for (const sr of gRows) {
        const sk = String(sr[template.secondaryGroupBy] ?? 'Unspecified');
        subMap.set(sk, (subMap.get(sk) || 0) + 1);
      }
      const rowObj: Record<string, string | number | null> = { [groupField]: grp, Total: gRows.length };
      for (const [sk, cnt] of subMap.entries()) rowObj[sk] = cnt;
      outRows.push(rowObj);
    } else {
      outRows.push({
        [groupField]: grp,
        Count: gRows.length,
        [`${template.aggregation}${aggField ? `(${aggField})` : ''}`]: rounded,
      });
    }
    chartData.push({ name: grp, value: rounded ?? 0 });
  }

  const headers =
    outRows.length > 0
      ? Array.from(new Set(outRows.flatMap((o) => Object.keys(o))))
      : [groupField, 'Count', template.aggregation];

  return { headers, rows: outRows, chartData, totalSourceRows: allRows.length, filteredRows: filtered.length };
}

// ============================================================
// CROSS-MODULE ANALYTICS (7 EXPLICIT NON-INFLATING JOINS)
// ============================================================
export function computeCrossModuleAnalytics(
  dataset: AnalyticsDataset,
  filters: AnalyticsFilterState
): CrossModuleResult[] {
  const orgId = filters.organizationId || dataset.organizationId;
  const window = resolveDatePreset(filters.datePreset, filters.startDate, filters.endDate, filters.timezone);
  const spInPeriod = dataset.samplingPoints.filter((sp) => isDateInWindow(sp.sampleDate, window));
  const smpInPeriod = dataset.sampleReceivings.filter((s) => isDateInWindow(s.receivedDate, window));
  const consInPeriod = flattenReagentConsumptions(dataset.materialInventory).filter((c) => isDateInWindow(c.date, window));
  const qcInPeriod = scopeOrg(dataset.qcSamples, orgId).filter((q) => isDateInWindow(q.analysisDate, window));
  const resInPeriod = flattenAnalyticalResults(spInPeriod);
  const fuInPeriod = dataset.followUps.filter((f) => isDateInWindow(f.startDate || f.createdAt, window));

  // 1. Equipment Downtime vs Testing Delays (pre-aggregated per month — zero M:N inflation)
  const rel1Map = new Map<string, { downtimeHrs: number; delayedTests: number; sampleCount: number }>();
  for (const e of dataset.equipment) {
    const b = monthBucket(e.issueDate);
    const cur = rel1Map.get(b) || { downtimeHrs: 0, delayedTests: 0, sampleCount: 0 };
    cur.downtimeHrs += Number(e.downtimeHours) || 0;
    rel1Map.set(b, cur);
  }
  const tat = computeSampleTat(smpInPeriod, dataset.samplingPoints, 'receipt_to_approval');
  for (const s of smpInPeriod) {
    const b = monthBucket(s.receivedDate);
    const cur = rel1Map.get(b) || { downtimeHrs: 0, delayedTests: 0, sampleCount: 0 };
    cur.sampleCount += 1;
    if (tat.delayedSamples.some((d) => d.sampleId === s.sampleId)) cur.delayedTests += 1;
    rel1Map.set(b, cur);
  }

  // 2. Chemical Consumption vs Sample Volume (pre-aggregated per month)
  const rel2Map = new Map<string, { samples: number; consumptionQty: number; txCount: number }>();
  for (const s of smpInPeriod) {
    const b = monthBucket(s.receivedDate);
    const cur = rel2Map.get(b) || { samples: 0, consumptionQty: 0, txCount: 0 };
    cur.samples += 1;
    rel2Map.set(b, cur);
  }
  for (const c of consInPeriod) {
    const b = monthBucket(c.date);
    const cur = rel2Map.get(b) || { samples: 0, consumptionQty: 0, txCount: 0 };
    cur.consumptionQty += c.qtyUsed;
    cur.txCount += 1;
    rel2Map.set(b, cur);
  }

  // 3. QC Failure vs OOS Results (pre-aggregated per parameter)
  const rel3Map = new Map<string, { qcTests: number; qcFail: number; routineTests: number; oosCount: number }>();
  for (const q of qcInPeriod) {
    const cur = rel3Map.get(q.parameterName) || { qcTests: 0, qcFail: 0, routineTests: 0, oosCount: 0 };
    cur.qcTests += 1;
    if (q.evaluation === 'FAIL') cur.qcFail += 1;
    rel3Map.set(q.parameterName, cur);
  }
  for (const r of resInPeriod) {
    const k = String(r.parameterName || 'Unspecified');
    const cur = rel3Map.get(k) || { qcTests: 0, qcFail: 0, routineTests: 0, oosCount: 0 };
    cur.routineTests += 1;
    if (r.status === 'Out of Spec') cur.oosCount += 1;
    rel3Map.set(k, cur);
  }

  // 4. Overdue Actions vs Department Performance
  const rel4Map = new Map<string, { totalActions: number; completed: number; overdue: number; activities: number }>();
  for (const f of fuInPeriod) {
    const d = f.department || 'Unspecified';
    const cur = rel4Map.get(d) || { totalActions: 0, completed: 0, overdue: 0, activities: 0 };
    cur.totalActions += 1;
    if (f.status === 'Completed') cur.completed += 1;
    if (f.status === 'Overdue') cur.overdue += 1;
    rel4Map.set(d, cur);
  }
  for (const a of dataset.activities.filter((x) => isDateInWindow(x.activityDate, window))) {
    const d = a.relatedPersonOrDept || 'Unspecified';
    const cur = rel4Map.get(d) || { totalActions: 0, completed: 0, overdue: 0, activities: 0 };
    cur.activities += 1;
    rel4Map.set(d, cur);
  }

  // 5. Calibration Compliance vs Instrument Usage (1:1 by equipment.id)
  const usageByInst = new Map<string, number>();
  for (const r of resInPeriod) {
    const id = String(r.instrumentId || '');
    if (id) usageByInst.set(id, (usageByInst.get(id) || 0) + 1);
  }
  for (const q of qcInPeriod) {
    if (q.instrumentId) usageByInst.set(q.instrumentId, (usageByInst.get(q.instrumentId) || 0) + 1);
  }

  // 6. Sample Volume vs Analyst Workload (pre-aggregated per analyst)
  const rel6Map = new Map<string, { sampleGroups: number; parameterTests: number; qcTests: number }>();
  for (const sp of spInPeriod) {
    const k = sp.testedBy || 'Unspecified';
    const cur = rel6Map.get(k) || { sampleGroups: 0, parameterTests: 0, qcTests: 0 };
    cur.sampleGroups += 1;
    cur.parameterTests += sp.parameters.length;
    rel6Map.set(k, cur);
  }
  for (const q of qcInPeriod) {
    const k = q.analyst || 'Unspecified';
    const cur = rel6Map.get(k) || { sampleGroups: 0, parameterTests: 0, qcTests: 0 };
    cur.qcTests += 1;
    rel6Map.set(k, cur);
  }

  return [
    {
      id: 'eq-downtime-vs-delays',
      title: 'Equipment Downtime vs Testing Delays',
      relationship: 'Equipment → Sample TAT (Monthly Grain)',
      joinRule: 'Pre-aggregated by YYYY-MM before merge',
      antiInflationNote: 'No row-level join performed; counts cannot be multiplied.',
      headers: ['Month', 'Downtime (hrs)', 'Samples Received', 'Delayed Samples (>48h)'],
      rows: Array.from(rel1Map.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([m, v]) => ({ Month: m, 'Downtime (hrs)': Number(v.downtimeHrs.toFixed(1)), 'Samples Received': v.sampleCount, 'Delayed Samples (>48h)': v.delayedTests })),
      sourceSummary: 'equipment + sampleReceivings',
    },
    {
      id: 'chem-vs-samples',
      title: 'Chemical Consumption vs Sample Testing Volume',
      relationship: 'Reagent Consumption Logs → Samples (Monthly Grain)',
      joinRule: 'Pre-aggregated by YYYY-MM strictly from consumptionLogs',
      antiInflationNote: 'Consumption is never inferred from stock balances.',
      headers: ['Month', 'Samples Received', 'Consumption Qty', 'Consumption Logs'],
      rows: Array.from(rel2Map.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([m, v]) => ({ Month: m, 'Samples Received': v.samples, 'Consumption Qty': Number(v.consumptionQty.toFixed(2)), 'Consumption Logs': v.txCount })),
      sourceSummary: 'materialInventory.consumptionLogs + sampleReceivings',
    },
    {
      id: 'qc-fail-vs-oos',
      title: 'QC Failure vs Routine OOS Results',
      relationship: 'QC Samples ↔ Analytical Parameters',
      joinRule: 'Pre-aggregated independently per parameterName',
      antiInflationNote: 'Separate counts prevent M:N inflation between QC runs and routine results.',
      headers: ['Parameter', 'QC Tests', 'QC Fails', 'Routine Tests', 'OOS Results'],
      rows: Array.from(rel3Map.entries()).map(([p, v]) => ({
        Parameter: p,
        'QC Tests': v.qcTests,
        'QC Fails': v.qcFail,
        'Routine Tests': v.routineTests,
        'OOS Results': v.oosCount,
      })),
      sourceSummary: 'qcSamples + samplingPoints.parameters',
    },
    {
      id: 'overdue-vs-dept',
      title: 'Overdue Actions vs Department Performance',
      relationship: 'Action Tracker ↔ Daily Work Log',
      joinRule: 'Pre-aggregated by Department / PIC',
      antiInflationNote: 'Activity count reflects logged entries, not raw productivity.',
      headers: ['Department', 'Activities Logged', 'Total Actions', 'Completed', 'Overdue'],
      rows: Array.from(rel4Map.entries()).map(([d, v]) => ({
        Department: d,
        'Activities Logged': v.activities,
        'Total Actions': v.totalActions,
        Completed: v.completed,
        Overdue: v.overdue,
      })),
      sourceSummary: 'followUps + activities',
    },
    {
      id: 'cal-vs-usage',
      title: 'Calibration Compliance vs Instrument Usage',
      relationship: 'Equipment (1) → Linked Test Results & QC Runs (Aggregated Count)',
      joinRule: 'Exact FK match on instrumentId',
      antiInflationNote: 'Each equipment record appears exactly once.',
      headers: ['Tag', 'Instrument', 'Calibration Status', 'Next Due', 'Tests Linked'],
      rows: dataset.equipment.map((e) => ({
        Tag: e.tagNumber,
        Instrument: e.name,
        'Calibration Status': e.calibrationStatus || 'Not Required',
        'Next Due': e.nextCalibrationDue || '—',
        'Tests Linked': usageByInst.get(e.id) || 0,
      })),
      sourceSummary: 'equipment + samplingPoints.parameters + qcSamples',
    },
    {
      id: 'sample-vs-analyst',
      title: 'Sample Volume vs Analyst Workload',
      relationship: 'Sampling Point Groups + QC Runs by Analyst',
      joinRule: 'Pre-aggregated by Analyst name',
      antiInflationNote: 'Workload reflects logged test counts only.',
      headers: ['Analyst', 'Sample Groups', 'Parameter Tests', 'QC Runs'],
      rows: Array.from(rel6Map.entries()).map(([a, v]) => ({
        Analyst: a,
        'Sample Groups': v.sampleGroups,
        'Parameter Tests': v.parameterTests,
        'QC Runs': v.qcTests,
      })),
      sourceSummary: 'samplingPoints + qcSamples',
    },
    {
      id: 'maint-vs-availability',
      title: 'Maintenance History vs Equipment Availability',
      relationship: 'Equipment Registry & Calibration Entries (1:1)',
      joinRule: 'Aggregated per asset',
      antiInflationNote: 'Single row per unique equipment ID.',
      headers: ['Tag', 'Asset', 'Operational Status', 'Downtime (hrs)', 'Calibration Entries', 'Verifications'],
      rows: dataset.equipment.map((e) => ({
        Tag: e.tagNumber,
        Asset: e.name,
        'Operational Status': e.operationalStatus || 'Operational',
        'Downtime (hrs)': Number(e.downtimeHours) || 0,
        'Calibration Entries': e.calibrationHistory?.length || 0,
        Verifications: e.dailyVerifications?.length || 0,
      })),
      sourceSummary: 'equipment',
    },
  ];
}
