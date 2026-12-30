import {
  LabMonitoringCategory,
  SampleReceivingPriority,
  SampleReceivingRecord,
  SampleReceivingStatus,
  SampleType,
  SamplingPointGroup,
  TestRequestCategory,
  TestRequestHistoryEntry,
  TestRequestParameter,
  TestRequestPriority,
  TestRequestRecord,
  TestRequestStatus,
} from '../types';

export const AUTO_SR_ID_PREFIX = 'SR-AUTO-';
export const AUTO_TR_ID_PREFIX = 'TR-AUTO-';
const DEFAULT_ORG_ID = 'local-default-org';

export interface SamplingRegistrationSyncResult {
  sampleReceivingId: string;
  registerNo: string;
  testRequestId: string;
  requestNo: string;
  srCreated: boolean;
  srUpdated: boolean;
  trCreated: boolean;
  trUpdated: boolean;
}

export interface SamplingRegistrationPlan {
  sampleReceiving: SampleReceivingRecord;
  testRequest: TestRequestRecord;
  result: SamplingRegistrationSyncResult;
}

export interface PlanRegistrationOptions {
  organizationId?: string;
  defaultFacility?: string;
  nowIso?: string;
}

function sanitizeIdFragment(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'ITEM';
}

export function buildAutoSampleReceivingId(pointId: string): string {
  return `${AUTO_SR_ID_PREFIX}${sanitizeIdFragment(pointId)}`;
}

export function buildAutoTestRequestId(pointId: string): string {
  return `${AUTO_TR_ID_PREFIX}${sanitizeIdFragment(pointId)}`;
}

function inferSampleType(point: SamplingPointGroup): SampleType {
  if (point.sampleType) return point.sampleType;
  const cat: LabMonitoringCategory | undefined = point.category;
  if (cat === 'Gas') return 'Gas';
  if (cat === 'Chemical') return 'Chemical';
  return 'Liquid';
}

export function inferTestCategoryFromPoint(point: SamplingPointGroup): TestRequestCategory {
  const sampleType = inferSampleType(point);
  if (sampleType === 'Gas') return 'Gas';
  if (sampleType === 'Chemical') return 'Chemical';
  if (sampleType === 'Deposit') return 'Physical';
  if (sampleType === 'Other') return 'Other';

  const contextText = `${point.samplingPoint || ''} ${point.wellOrUnit || ''} ${point.remarks || ''}`.toLowerCase();
  if (/produced\s*water|water\s*outlet|pwtp|effluent|water\s*tank|water\s*disposal/.test(contextText)) {
    return 'Water';
  }
  return 'Oil & Condensate';
}

function parseYearFromDate(dateStr?: string): number {
  if (dateStr) {
    const match = /^(\d{4})/.exec(dateStr.trim());
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (parsed >= 2000 && parsed <= 2100) return parsed;
    }
  }
  return new Date().getFullYear();
}

export function generateUniqueRegisterNo(
  existing: readonly SampleReceivingRecord[],
  year: number = new Date().getFullYear()
): string {
  const prefix = `REG-${year}-`;
  const used = new Set<string>();
  let maxSeq = 0;

  for (const item of existing) {
    used.add(item.registerNo);
    if (item.registerNo.startsWith(prefix)) {
      const seq = parseInt(item.registerNo.slice(prefix.length), 10);
      if (!Number.isNaN(seq) && seq > maxSeq) maxSeq = seq;
    } else {
      const match = item.registerNo.match(/(\d+)$/);
      if (match && item.registerNo.includes(String(year))) {
        const seq = parseInt(match[1], 10);
        if (!Number.isNaN(seq) && seq > maxSeq) maxSeq = seq;
      }
    }
  }

  let nextSeq = maxSeq + 1;
  let candidate = `${prefix}${String(nextSeq).padStart(4, '0')}`;
  while (used.has(candidate)) {
    nextSeq += 1;
    candidate = `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }
  return candidate;
}

export function generateUniqueRequestNo(
  existing: readonly TestRequestRecord[],
  year: number = new Date().getFullYear()
): string {
  const prefix = `TR-${year}-`;
  const used = new Set<string>();
  let maxSeq = 0;

  for (const item of existing) {
    used.add(item.requestNo);
    if (item.requestNo.startsWith(prefix)) {
      const seq = parseInt(item.requestNo.slice(prefix.length), 10);
      if (!Number.isNaN(seq) && seq > maxSeq) maxSeq = seq;
    }
  }

  let nextSeq = maxSeq + 1;
  let candidate = `${prefix}${String(nextSeq).padStart(4, '0')}`;
  while (used.has(candidate)) {
    nextSeq += 1;
    candidate = `${prefix}${String(nextSeq).padStart(4, '0')}`;
  }
  return candidate;
}

export function deriveAnalysisProgress(
  point: SamplingPointGroup
): 'pending' | 'in-progress' | 'completed' {
  const namedParams = (point.parameters || []).filter((p) => p.name && p.name.trim().length > 0);
  if (namedParams.length === 0) return 'pending';

  let analyzedCount = 0;
  for (const p of namedParams) {
    const hasNumericValue =
      p.value !== null && p.value !== undefined && !Number.isNaN(Number(p.value));
    const hasTextValue = Boolean(p.textValue && p.textValue.trim().length > 0);
    if (!p.notAnalyzed && p.status !== 'Not Analyzed' && (hasNumericValue || hasTextValue)) {
      analyzedCount += 1;
    }
  }

  if (analyzedCount === 0) return 'pending';
  if (analyzedCount < namedParams.length) return 'in-progress';
  return 'completed';
}

function mapProgressToSampleStatus(progress: 'pending' | 'in-progress' | 'completed'): SampleReceivingStatus {
  if (progress === 'completed') return 'Completed';
  if (progress === 'in-progress') return 'In Analysis';
  return 'Registered';
}

function mapProgressToRequestStatus(progress: 'pending' | 'in-progress' | 'completed'): TestRequestStatus {
  if (progress === 'completed') return 'Completed';
  if (progress === 'in-progress') return 'In Progress';
  return 'Accepted';
}

function buildAutoRemarks(point: SamplingPointGroup): string {
  const jobLabel = point.jobType === 'Additional Job' ? 'Additional Job' : 'Daily Routine';
  const parts: string[] = [`[${jobLabel}]`];
  if (point.jobType === 'Additional Job' && point.additionalJobType?.trim()) {
    parts.push(point.additionalJobType.trim());
  }
  if (point.analysisPurpose?.trim()) {
    parts.push(point.analysisPurpose.trim());
  }
  if (point.remarks?.trim()) {
    parts.push(point.remarks.trim());
  }
  if (point.additionalNotes?.trim() && point.additionalNotes.trim() !== point.remarks?.trim()) {
    parts.push(point.additionalNotes.trim());
  }
  return parts.join(' · ');
}

function isAutoRemarks(remarks?: string): boolean {
  if (!remarks || !remarks.trim()) return true;
  return remarks.startsWith('[Daily Routine]') || remarks.startsWith('[Additional Job]');
}

function uniqueNonEmptyStrings(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

function areStringArraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function areTrParamsEqual(
  a: readonly TestRequestParameter[],
  b: readonly TestRequestParameter[]
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const pa = a[i];
    const pb = b[i];
    if (
      pa.name !== pb.name ||
      (pa.method || '') !== (pb.method || '') ||
      (pa.unit || '-') !== (pb.unit || '-') ||
      (pa.minSpec ?? null) !== (pb.minSpec ?? null) ||
      (pa.maxSpec ?? null) !== (pb.maxSpec ?? null) ||
      (pa.category || '') !== (pb.category || '') ||
      (pa.remarks || '') !== (pb.remarks || '')
    ) {
      return false;
    }
  }
  return true;
}

const PRESERVED_SR_STATUSES = new Set<SampleReceivingStatus>([
  'Selected for Reporting',
  'Reported',
  'Archived',
  'Dispatched',
  'Delivered',
  'Rejected',
]);

const PRESERVED_TR_STATUSES = new Set<TestRequestStatus>([
  'On Hold',
  'Rejected',
  'Cancelled',
]);

/**
 * Computes the linked SampleReceivingRecord and TestRequestRecord for a SamplingPointGroup
 * (Daily Routine or Additional Job) without mutating inputs or creating duplicates.
 */
export function planSamplingPointRegistration(
  point: SamplingPointGroup,
  existingSRs: readonly SampleReceivingRecord[],
  existingTRs: readonly TestRequestRecord[],
  options: PlanRegistrationOptions = {}
): SamplingRegistrationPlan {
  const organizationId = options.organizationId || DEFAULT_ORG_ID;
  const nowIso = options.nowIso || new Date().toISOString();
  const normalizedSampleId = (point.sampleId || '').trim().toLowerCase();
  const resolvedSampleId = (point.sampleId || '').trim() || point.id;
  const resolvedSampleType = inferSampleType(point);
  const resolvedSamplingPoint = (point.samplingPoint || '').trim() || resolvedSampleId;
  const resolvedOriginFacility =
    (point.wellOrUnit || '').trim() ||
    (options.defaultFacility || '').trim() ||
    resolvedSamplingPoint;
  const resolvedJobType = point.jobType === 'Additional Job' ? 'Additional Job' : 'Daily Routine';
  const isAdditional = resolvedJobType === 'Additional Job';
  const targetPriority: SampleReceivingPriority & TestRequestPriority = isAdditional
    ? 'Urgent'
    : 'Routine';
  const progress = deriveAnalysisProgress(point);
  const targetSrStatus = mapProgressToSampleStatus(progress);
  const targetTrStatus = mapProgressToRequestStatus(progress);
  const inferredCategory = inferTestCategoryFromPoint(point);
  const autoRemarks = buildAutoRemarks(point);
  const eventDate = point.analysisDate || point.sampleDate || nowIso.slice(0, 10);
  const eventYear = parseYearFromDate(point.sampleDate || eventDate);
  const pointParamNames = uniqueNonEmptyStrings(
    (point.parameters || []).map((p) => p.name || '')
  );

  // 1. Find existing SampleReceivingRecord (FK first, then case-insensitive sampleId)
  const matchedSr =
    existingSRs.find((sr) => sr.linkedSamplingPointId === point.id) ||
    (normalizedSampleId
      ? existingSRs.find((sr) => (sr.sampleId || '').trim().toLowerCase() === normalizedSampleId)
      : undefined);

  let sampleReceiving: SampleReceivingRecord;
  let srCreated = false;
  let srUpdated = false;

  if (matchedSr) {
    const mergedParams = uniqueNonEmptyStrings([
      ...(matchedSr.requestedParameters || []),
      ...pointParamNames,
    ]);
    const nextStatus = PRESERVED_SR_STATUSES.has(matchedSr.status)
      ? matchedSr.status
      : progress === 'pending'
      ? matchedSr.status
      : targetSrStatus;
    const nextPriority: SampleReceivingPriority =
      matchedSr.priority === 'Critical'
        ? 'Critical'
        : isAdditional
        ? 'Urgent'
        : matchedSr.priority;
    const nextRemarks = isAutoRemarks(matchedSr.remarks) ? autoRemarks : matchedSr.remarks;
    const nextOtherType =
      resolvedSampleType === 'Other'
        ? point.otherSampleType?.trim() || matchedSr.otherSampleType
        : undefined;
    const nextLinkedId = matchedSr.linkedSamplingPointId || point.id;
    const nextSamplingDate = point.sampleDate || matchedSr.samplingDate;
    const nextSamplingTime = point.sampleTime || matchedSr.samplingTime;

    const hasChange =
      matchedSr.linkedSamplingPointId !== nextLinkedId ||
      matchedSr.samplingPoint !== resolvedSamplingPoint ||
      matchedSr.sampleType !== resolvedSampleType ||
      (matchedSr.otherSampleType || undefined) !== nextOtherType ||
      (matchedSr.samplingDate || undefined) !== (nextSamplingDate || undefined) ||
      (matchedSr.samplingTime || undefined) !== (nextSamplingTime || undefined) ||
      !areStringArraysEqual(matchedSr.requestedParameters || [], mergedParams) ||
      matchedSr.status !== nextStatus ||
      matchedSr.priority !== nextPriority ||
      (matchedSr.remarks || undefined) !== (nextRemarks || undefined);

    if (hasChange) {
      srUpdated = true;
      sampleReceiving = {
        ...matchedSr,
        linkedSamplingPointId: nextLinkedId,
        samplingPoint: resolvedSamplingPoint,
        sampleType: resolvedSampleType,
        otherSampleType: nextOtherType,
        samplingDate: nextSamplingDate,
        samplingTime: nextSamplingTime,
        requestedParameters: mergedParams,
        status: nextStatus,
        priority: nextPriority,
        remarks: nextRemarks,
        updatedAt: nowIso,
      };
    } else {
      sampleReceiving = matchedSr;
    }
  } else {
    srCreated = true;
    const registerNo = generateUniqueRegisterNo(existingSRs, eventYear);
    sampleReceiving = {
      id: buildAutoSampleReceivingId(point.id),
      registerNo,
      sampleId: resolvedSampleId,
      receivedDate: eventDate,
      receivedTime: point.analysisTime || point.sampleTime || '08:00',
      samplingDate: point.sampleDate || eventDate,
      samplingTime: point.sampleTime || '00:00',
      originFacility: resolvedOriginFacility,
      samplingPoint: resolvedSamplingPoint,
      sampleType: resolvedSampleType,
      otherSampleType:
        resolvedSampleType === 'Other' ? point.otherSampleType?.trim() || undefined : undefined,
      containerType: 'Not Specified',
      qty: 1,
      unit: 'Sample',
      submittedBy: point.requester?.trim() || point.testedBy?.trim() || 'Lab Entry',
      receivedBy: point.testedBy?.trim() || 'Lab Analyst',
      condition: 'OK',
      requestedParameters: pointParamNames,
      priority: targetPriority,
      status: targetSrStatus,
      remarks: autoRemarks,
      linkedSamplingPointId: point.id,
      createdAt: point.createdAt || nowIso,
      updatedAt: point.updatedAt || nowIso,
    };
  }

  // 2. Build TestRequestParameter[] from SamplingPointGroup parameters
  const mappedParams: TestRequestParameter[] = (point.parameters || [])
    .filter((p) => p.name && p.name.trim().length > 0)
    .map((p) => ({
      name: p.name.trim(),
      method: p.method?.trim() || undefined,
      unit: p.unit?.trim() || '-',
      minSpec: p.minSpec,
      maxSpec: p.maxSpec,
      category: inferredCategory,
      remarks: p.remarks?.trim() || undefined,
    }));

  // 3. Find existing TestRequestRecord (sampleReceivingId FK first, then case-insensitive sampleId)
  const matchedTr =
    existingTRs.find((tr) => tr.sampleReceivingId === sampleReceiving.id) ||
    (normalizedSampleId
      ? existingTRs.find((tr) => (tr.sampleId || '').trim().toLowerCase() === normalizedSampleId)
      : undefined);

  let testRequest: TestRequestRecord;
  let trCreated = false;
  let trUpdated = false;

  if (matchedTr) {
    const nextStatus = PRESERVED_TR_STATUSES.has(matchedTr.status)
      ? matchedTr.status
      : progress === 'pending'
      ? matchedTr.status
      : targetTrStatus;
    const nextPriority: TestRequestPriority =
      matchedTr.priority === 'Critical'
        ? 'Critical'
        : isAdditional
        ? 'Urgent'
        : matchedTr.priority;
    const nextAnalyst = point.testedBy?.trim() || matchedTr.assignedAnalyst;
    const nextRemarks = isAutoRemarks(matchedTr.remarks) ? autoRemarks : matchedTr.remarks;
    const nextParams = mappedParams.length > 0 ? mappedParams : matchedTr.parameters;
    const statusChanged = matchedTr.status !== nextStatus;

    const hasChange =
      matchedTr.sampleReceivingId !== sampleReceiving.id ||
      matchedTr.sampleRegisterNo !== sampleReceiving.registerNo ||
      matchedTr.sampleId !== sampleReceiving.sampleId ||
      matchedTr.samplingPoint !== resolvedSamplingPoint ||
      matchedTr.originFacility !== sampleReceiving.originFacility ||
      matchedTr.sampleType !== sampleReceiving.sampleType ||
      matchedTr.category !== inferredCategory ||
      matchedTr.priority !== nextPriority ||
      (matchedTr.assignedAnalyst || undefined) !== (nextAnalyst || undefined) ||
      (matchedTr.remarks || undefined) !== (nextRemarks || undefined) ||
      statusChanged ||
      !areTrParamsEqual(matchedTr.parameters || [], nextParams);

    if (hasChange) {
      trUpdated = true;
      const nextHistory: TestRequestHistoryEntry[] = statusChanged
        ? [
            ...(matchedTr.history || []),
            {
              id: `TRH-AUTO-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
              previousStatus: matchedTr.status,
              newStatus: nextStatus,
              user: point.testedBy?.trim() || 'System',
              timestamp: nowIso,
              remarks: `Status disinkronkan otomatis dari Testing & Analysis (${resolvedJobType}).`,
            },
          ]
        : matchedTr.history || [];

      testRequest = {
        ...matchedTr,
        sampleReceivingId: sampleReceiving.id,
        sampleRegisterNo: sampleReceiving.registerNo,
        sampleId: sampleReceiving.sampleId,
        samplingPoint: resolvedSamplingPoint,
        originFacility: sampleReceiving.originFacility,
        sampleType: sampleReceiving.sampleType,
        category: inferredCategory,
        priority: nextPriority,
        assignedAnalyst: nextAnalyst,
        parameters: nextParams,
        remarks: nextRemarks,
        status: nextStatus,
        history: nextHistory,
        updatedAt: nowIso,
      };
    } else {
      testRequest = matchedTr;
    }
  } else {
    trCreated = true;
    const requestNo = generateUniqueRequestNo(existingTRs, eventYear);
    const createdTimestamp = point.createdAt || nowIso;
    testRequest = {
      id: buildAutoTestRequestId(point.id),
      requestNo,
      organizationId,
      siteId: sampleReceiving.originFacility || 'DEFAULT',
      sampleReceivingId: sampleReceiving.id,
      sampleId: sampleReceiving.sampleId,
      sampleRegisterNo: sampleReceiving.registerNo,
      samplingPoint: resolvedSamplingPoint,
      originFacility: sampleReceiving.originFacility,
      sampleType: sampleReceiving.sampleType,
      requesterName: point.requester?.trim() || point.testedBy?.trim() || 'Lab Operations',
      requesterDepartment: isAdditional
        ? point.additionalJobType?.trim() || 'Additional Job'
        : 'Daily Routine',
      category: inferredCategory,
      priority: targetPriority,
      dueDate: eventDate,
      assignedLab: 'Internal Lab',
      assignedAnalyst: point.testedBy?.trim() || undefined,
      parameters: mappedParams,
      remarks: autoRemarks,
      attachments: [],
      status: targetTrStatus,
      history: [
        {
          id: `TRH-AUTO-${sanitizeIdFragment(point.id)}-INIT`,
          previousStatus: null,
          newStatus: targetTrStatus,
          user: point.testedBy?.trim() || 'System',
          timestamp: createdTimestamp,
          remarks: `Terdaftar otomatis dari Testing & Analysis (${resolvedJobType}).`,
        },
      ],
      createdBy: point.testedBy?.trim() || 'System',
      createdAt: createdTimestamp,
      updatedAt: point.updatedAt || nowIso,
    };
  }

  return {
    sampleReceiving,
    testRequest,
    result: {
      sampleReceivingId: sampleReceiving.id,
      registerNo: sampleReceiving.registerNo,
      testRequestId: testRequest.id,
      requestNo: testRequest.requestNo,
      srCreated,
      srUpdated,
      trCreated,
      trUpdated,
    },
  };
}
