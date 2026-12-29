import { openDB, IDBPDatabase } from 'idb';
import {
  ActivityRecord,
  FollowUpRecord,
  LabMonitoringRecord,
  SamplingPointGroup,
  LabTemplate,
  EquipmentRecord,
  HSEObservationRecord,
  MeetingRecord,
  WeeklyReportRecord,
  UserProfile,
  MaterialInventoryRecord,
  ManifestRecord,
  SampleReceivingRecord,
  TestCatalogItem,
  TestRequestRecord,
  SpecificationRule,
  CoaDocument,
  CoaNumberSequence,
  CoaDistributionLog,
  CoaTemplateSettings,
  LimsAuditLogEntry,
  CoaNumberingConfig,
  QcOrgSettings,
  QcAcceptanceCriteria,
  QcSampleRecord,
  QcBatchRecord,
  QcControlChartConfig,
  QcProficiencyTestRecord,
  QmsAuditRecord,
  QmsRiskRecord,
  QmsManagementReviewRecord,
  ControlledDocumentRecord,
  DeviationCapaRecord,
  OperationalLogsheetRecord,
  SamplingScheduleRecord,
  OrgSiteRecord,
  DirectoryUserRecord,
  CustomRoleRecord,
  FormTemplateRecord,
  WorkflowTemplateRecord,
  DashboardLayoutRecord,
  CustomKpiDefinition,
  CustomReportTemplate,
  AnalyticsFilterPresetRecord,
  ScheduledReportRecord,
  ReportExecutionHistoryRecord,
} from '../types';
import {
  defaultUserProfile,
  sampleActivities,
  sampleFollowUps,
  sampleLabRecords,
  sampleSamplingPoints,
  sampleEquipmentLogs,
  sampleHSEObservations,
  sampleMeetings,
  sampleReports,
} from './sampleData';
import {
  buildAutoSampleReceivingId,
  buildAutoTestRequestId,
  planSamplingPointRegistration,
  SamplingRegistrationSyncResult,
} from './labRegistrationSync';

const DB_NAME = 'WorkHub_DB';
const DB_VERSION = 10;

let dbPromise: Promise<IDBPDatabase> | null = null;

export async function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('activities')) {
          const actStore = db.createObjectStore('activities', { keyPath: 'id' });
          actStore.createIndex('by-date', 'activityDate');
          actStore.createIndex('by-category', 'category');
          actStore.createIndex('by-status', 'status');
        }
        if (!db.objectStoreNames.contains('followUps')) {
          const fuStore = db.createObjectStore('followUps', { keyPath: 'id' });
          fuStore.createIndex('by-due-date', 'dueDate');
          fuStore.createIndex('by-status', 'status');
          fuStore.createIndex('by-priority', 'priority');
        }
        if (!db.objectStoreNames.contains('labRecords')) {
          const labStore = db.createObjectStore('labRecords', { keyPath: 'id' });
          labStore.createIndex('by-sample-date', 'sampleDate');
          labStore.createIndex('by-category', 'category');
        }
        if (!db.objectStoreNames.contains('samplingPoints')) {
          const spStore = db.createObjectStore('samplingPoints', { keyPath: 'id' });
          spStore.createIndex('by-sample-date', 'sampleDate');
          spStore.createIndex('by-category', 'category');
        }
        if (!db.objectStoreNames.contains('labTemplates')) {
          const tplStore = db.createObjectStore('labTemplates', { keyPath: 'id' });
          tplStore.createIndex('by-sampling-point', 'samplingPoint');
          tplStore.createIndex('by-job-type', 'jobType');
        }
        if (!db.objectStoreNames.contains('equipment')) {
          const eqStore = db.createObjectStore('equipment', { keyPath: 'id' });
          eqStore.createIndex('by-tag', 'tagNumber');
        }
        if (!db.objectStoreNames.contains('hse')) {
          const hseStore = db.createObjectStore('hse', { keyPath: 'id' });
          hseStore.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('meetings')) {
          const mtgStore = db.createObjectStore('meetings', { keyPath: 'id' });
          mtgStore.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('reports')) {
          const repStore = db.createObjectStore('reports', { keyPath: 'id' });
          repStore.createIndex('by-start-date', 'startDate');
        }
        if (!db.objectStoreNames.contains('profile')) {
          db.createObjectStore('profile', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('materialInventory')) {
          const invStore = db.createObjectStore('materialInventory', { keyPath: 'id' });
          invStore.createIndex('by-date', 'date');
          invStore.createIndex('by-status', 'status');
          invStore.createIndex('by-cabinet', 'cabinet');
        }
        if (!db.objectStoreNames.contains('manifests')) {
          const manStore = db.createObjectStore('manifests', { keyPath: 'id' });
          manStore.createIndex('by-date', 'date');
        }
        if (!db.objectStoreNames.contains('sampleReceivings')) {
          const srStore = db.createObjectStore('sampleReceivings', { keyPath: 'id' });
          srStore.createIndex('by-received-date', 'receivedDate');
          srStore.createIndex('by-status', 'status');
          srStore.createIndex('by-register-no', 'registerNo');
        }
        if (!db.objectStoreNames.contains('testCatalog')) {
          const catStore = db.createObjectStore('testCatalog', { keyPath: 'id' });
          catStore.createIndex('by-org', 'organizationId');
          catStore.createIndex('by-category', 'category');
        }
        if (!db.objectStoreNames.contains('testRequests')) {
          const trStore = db.createObjectStore('testRequests', { keyPath: 'id' });
          trStore.createIndex('by-org', 'organizationId');
          trStore.createIndex('by-request-no', 'requestNo');
          trStore.createIndex('by-sample-receiving-id', 'sampleReceivingId');
          trStore.createIndex('by-sample-id', 'sampleId');
          trStore.createIndex('by-status', 'status');
          trStore.createIndex('by-due-date', 'dueDate');
        }
        if (!db.objectStoreNames.contains('specRules')) {
          const specStore = db.createObjectStore('specRules', { keyPath: 'id' });
          specStore.createIndex('by-org', 'organizationId');
          specStore.createIndex('by-parameter', 'parameterName');
        }
        if (!db.objectStoreNames.contains('coaDocuments')) {
          const coaStore = db.createObjectStore('coaDocuments', { keyPath: 'id' });
          coaStore.createIndex('by-org', 'organizationId');
          coaStore.createIndex('by-certificate-no', 'certificateNo', { unique: true });
          coaStore.createIndex('by-sample-id', 'sampleSnapshot.sampleId');
          coaStore.createIndex('by-status', 'status');
          coaStore.createIndex('by-verification-token', 'verificationToken', { unique: true });
        }
        if (!db.objectStoreNames.contains('coaNumberSequences')) {
          const seqStore = db.createObjectStore('coaNumberSequences', { keyPath: 'id' });
          seqStore.createIndex('by-org', 'organizationId');
        }
        if (!db.objectStoreNames.contains('coaDistributionLogs')) {
          const distStore = db.createObjectStore('coaDistributionLogs', { keyPath: 'id' });
          distStore.createIndex('by-org', 'organizationId');
          distStore.createIndex('by-coa-id', 'coaId');
        }
        if (!db.objectStoreNames.contains('coaSettings')) {
          db.createObjectStore('coaSettings', { keyPath: 'organizationId' });
        }
        if (!db.objectStoreNames.contains('limsAuditLogs')) {
          const auditStore = db.createObjectStore('limsAuditLogs', { keyPath: 'id' });
          auditStore.createIndex('by-org', 'organizationId');
          auditStore.createIndex('by-entity', 'entityId');
          auditStore.createIndex('by-timestamp', 'timestamp');
        }
        // WorkHub_DB v8 — Quality Control (QC) Management (strictly additive)
        if (!db.objectStoreNames.contains('qcSettings')) {
          db.createObjectStore('qcSettings', { keyPath: 'organizationId' });
        }
        if (!db.objectStoreNames.contains('qcAcceptanceCriteria')) {
          const critStore = db.createObjectStore('qcAcceptanceCriteria', { keyPath: 'id' });
          critStore.createIndex('by-org', 'organizationId');
          critStore.createIndex('by-parameter', 'parameterName');
          critStore.createIndex('by-qc-type', 'qcType');
        }
        if (!db.objectStoreNames.contains('qcSamples')) {
          const qcsStore = db.createObjectStore('qcSamples', { keyPath: 'id' });
          qcsStore.createIndex('by-org', 'organizationId');
          qcsStore.createIndex('by-qc-type', 'qcType');
          qcsStore.createIndex('by-batch-id', 'batchId');
          qcsStore.createIndex('by-analysis-date', 'analysisDate');
          qcsStore.createIndex('by-evaluation', 'evaluation');
        }
        if (!db.objectStoreNames.contains('qcBatches')) {
          const qcbStore = db.createObjectStore('qcBatches', { keyPath: 'id' });
          qcbStore.createIndex('by-org', 'organizationId');
          qcbStore.createIndex('by-batch-no', 'batchNo', { unique: true });
          qcbStore.createIndex('by-status', 'status');
          qcbStore.createIndex('by-method', 'method');
        }
        if (!db.objectStoreNames.contains('qcControlChartConfigs')) {
          const ccStore = db.createObjectStore('qcControlChartConfigs', { keyPath: 'id' });
          ccStore.createIndex('by-org', 'organizationId');
          ccStore.createIndex('by-parameter', 'parameterName');
        }
        if (!db.objectStoreNames.contains('qcProficiencyTests')) {
          const ptStore = db.createObjectStore('qcProficiencyTests', { keyPath: 'id' });
          ptStore.createIndex('by-org', 'organizationId');
          ptStore.createIndex('by-parameter', 'parameterName');
          ptStore.createIndex('by-submission-date', 'submissionDate');
        }
        // WorkHub_DB v9 — Quality & Compliance, Asset & Operations, System Administration (strictly additive)
        if (!db.objectStoreNames.contains('qmsAudits')) {
          const s = db.createObjectStore('qmsAudits', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-date', 'auditDate');
          s.createIndex('by-status', 'status');
        }
        if (!db.objectStoreNames.contains('qmsRisks')) {
          const s = db.createObjectStore('qmsRisks', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-status', 'status');
        }
        if (!db.objectStoreNames.contains('qmsReviews')) {
          const s = db.createObjectStore('qmsReviews', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-date', 'reviewDate');
        }
        if (!db.objectStoreNames.contains('controlledDocuments')) {
          const s = db.createObjectStore('controlledDocuments', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-doc-no', 'docNo', { unique: true });
          s.createIndex('by-category', 'category');
          s.createIndex('by-status', 'status');
        }
        if (!db.objectStoreNames.contains('deviations')) {
          const s = db.createObjectStore('deviations', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-date', 'eventDate');
          s.createIndex('by-status', 'status');
        }
        if (!db.objectStoreNames.contains('operationalLogsheets')) {
          const s = db.createObjectStore('operationalLogsheets', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-date', 'logDate');
          s.createIndex('by-shift', 'shift');
        }
        if (!db.objectStoreNames.contains('samplingSchedules')) {
          const s = db.createObjectStore('samplingSchedules', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-next-due', 'nextDueDate');
          s.createIndex('by-status', 'status');
        }
        if (!db.objectStoreNames.contains('orgSites')) {
          const s = db.createObjectStore('orgSites', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
        }
        if (!db.objectStoreNames.contains('directoryUsers')) {
          const s = db.createObjectStore('directoryUsers', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-email', 'email', { unique: true });
        }
        if (!db.objectStoreNames.contains('customRoles')) {
          const s = db.createObjectStore('customRoles', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
        }
        if (!db.objectStoreNames.contains('formTemplates')) {
          const s = db.createObjectStore('formTemplates', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-module', 'moduleKey');
        }
        if (!db.objectStoreNames.contains('workflowTemplates')) {
          const s = db.createObjectStore('workflowTemplates', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-module', 'moduleKey');
        }
        if (!db.objectStoreNames.contains('dashboardLayouts')) {
          const s = db.createObjectStore('dashboardLayouts', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-role', 'roleProfile');
        }
        // WorkHub_DB v10 — Advanced Analytics & Reporting Engine (strictly additive)
        if (!db.objectStoreNames.contains('analyticsKpis')) {
          const s = db.createObjectStore('analyticsKpis', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-source', 'dataSource');
        }
        if (!db.objectStoreNames.contains('analyticsReportTemplates')) {
          const s = db.createObjectStore('analyticsReportTemplates', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-source', 'dataSource');
        }
        if (!db.objectStoreNames.contains('analyticsFilterPresets')) {
          const s = db.createObjectStore('analyticsFilterPresets', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
        }
        if (!db.objectStoreNames.contains('analyticsSchedules')) {
          const s = db.createObjectStore('analyticsSchedules', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-status', 'active');
        }
        if (!db.objectStoreNames.contains('analyticsHistory')) {
          const s = db.createObjectStore('analyticsHistory', { keyPath: 'id' });
          s.createIndex('by-org', 'organizationId');
          s.createIndex('by-executed-at', 'executedAt');
        }
      },
    });
  }
  return dbPromise;
}

// Compute dynamic overdue status for follow-up record
export function processFollowUpStatus(record: FollowUpRecord): FollowUpRecord {
  const cleanedTitle = record.title.replace(/^Tindak Lanjut:\s*/i, '').trim() || record.title;
  const normalized = cleanedTitle !== record.title ? { ...record, title: cleanedTitle } : record;

  if (normalized.status === 'Completed' || normalized.status === 'Cancelled') {
    return normalized;
  }
  const today = new Date().toISOString().split('T')[0];
  if (normalized.dueDate && normalized.dueDate < today) {
    return { ...normalized, status: 'Overdue' };
  }
  return normalized;
}

// Initialize database with seed data if empty
export async function initializeDatabase(): Promise<void> {
  const db = await getDB();

  // Auto-clear activities, followUps, and reports to honor user request for fresh synchronized testing
  if (localStorage.getItem('workhub_sync_fresh_start_v5') !== 'done') {
    const wipeTx = db.transaction(['activities', 'followUps', 'reports'], 'readwrite');
    await wipeTx.objectStore('activities').clear();
    await wipeTx.objectStore('followUps').clear();
    await wipeTx.objectStore('reports').clear();
    await wipeTx.done;
    localStorage.setItem('workhub_sync_fresh_start_v5', 'done');
  }

  const spCount = await db.count('samplingPoints');
  const eqCount = await db.count('equipment');

  if (spCount === 0 || eqCount === 0) {
    console.log('[WorkHub] Seeding operational reference data...');
    const tx = db.transaction(
      ['labRecords', 'samplingPoints', 'equipment', 'hse', 'meetings', 'profile'],
      'readwrite'
    );

    for (const l of sampleLabRecords) {
      await tx.objectStore('labRecords').put(l);
    }
    for (const e of sampleEquipmentLogs) {
      await tx.objectStore('equipment').put(e);
    }
    for (const h of sampleHSEObservations) {
      await tx.objectStore('hse').put(h);
    }
    for (const m of sampleMeetings) {
      await tx.objectStore('meetings').put(m);
    }
    for (const sp of sampleSamplingPoints) {
      await tx.objectStore('samplingPoints').put(sp);
    }
    await tx.objectStore('profile').put({ key: 'current', ...defaultUserProfile });

    await tx.done;
  }
}

// ACTIVITIES CRUD
export async function getAllActivities(): Promise<ActivityRecord[]> {
  const db = await getDB();
  const list = await db.getAll('activities');
  return list.sort((a, b) => {
    const dateTimeA = `${a.activityDate}T${a.activityTime || '00:00'}`;
    const dateTimeB = `${b.activityDate}T${b.activityTime || '00:00'}`;
    return dateTimeB.localeCompare(dateTimeA);
  });
}

export async function getActivityById(id: string): Promise<ActivityRecord | undefined> {
  const db = await getDB();
  return db.get('activities', id);
}

export async function saveActivity(record: ActivityRecord): Promise<void> {
  const db = await getDB();
  await db.put('activities', record);
}

export async function deleteActivity(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('activities', id);
}

export async function clearAllActivities(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('activities', 'readwrite');
  await tx.objectStore('activities').clear();
  await tx.done;
}

// FOLLOW-UPS CRUD
export async function getAllFollowUps(): Promise<FollowUpRecord[]> {
  const db = await getDB();
  const list = await db.getAll('followUps');
  return list.map(processFollowUpStatus).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getFollowUpById(id: string): Promise<FollowUpRecord | undefined> {
  const db = await getDB();
  const record = await db.get('followUps', id);
  return record ? processFollowUpStatus(record) : undefined;
}

export async function saveFollowUp(record: FollowUpRecord): Promise<void> {
  const db = await getDB();
  const processed = processFollowUpStatus(record);
  await db.put('followUps', processed);
}

export async function deleteFollowUp(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('followUps', id);
}

export async function clearAllFollowUps(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('followUps', 'readwrite');
  await tx.objectStore('followUps').clear();
  await tx.done;
}

export async function clearAllReports(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('reports', 'readwrite');
  await tx.objectStore('reports').clear();
  await tx.done;
}

export async function clearAllWorkflowData(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['activities', 'followUps', 'reports'], 'readwrite');
  await tx.objectStore('activities').clear();
  await tx.objectStore('followUps').clear();
  await tx.objectStore('reports').clear();
  await tx.done;
}

// LAB RECORDS CRUD
export async function getAllLabRecords(): Promise<LabMonitoringRecord[]> {
  const db = await getDB();
  const list = await db.getAll('labRecords');
  return list.sort((a, b) => `${b.sampleDate}T${b.sampleTime}`.localeCompare(`${a.sampleDate}T${a.sampleTime}`));
}

export async function saveLabRecord(record: LabMonitoringRecord): Promise<void> {
  const db = await getDB();
  await db.put('labRecords', record);
}

export async function deleteLabRecord(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('labRecords', id);
}

// SAMPLING POINTS (POINT SAMPLING CENTRIC) CRUD
export async function getAllSamplingPoints(): Promise<SamplingPointGroup[]> {
  const db = await getDB();
  const list = await db.getAll('samplingPoints');
  return list.sort((a, b) => `${b.sampleDate}T${b.sampleTime}`.localeCompare(`${a.sampleDate}T${a.sampleTime}`));
}

export async function getSamplingPointById(id: string): Promise<SamplingPointGroup | undefined> {
  const db = await getDB();
  return db.get('samplingPoints', id);
}

export async function saveSamplingPoint(
  point: SamplingPointGroup
): Promise<SamplingRegistrationSyncResult> {
  const db = await getDB();
  await db.put('samplingPoints', point);

  // Remove previously synced labRecords for this samplingPointId so edits/deletions/unanalyzed changes stay consistent
  const allLabs = await db.getAll('labRecords');
  for (const l of allLabs) {
    if (l.samplingPointId === point.id) {
      await db.delete('labRecords', l.id);
    }
  }

  // Sync only analyzed numeric parameters into labRecords for dashboard, notifications, and unified trending compatibility
  for (let idx = 0; idx < point.parameters.length; idx++) {
    const p = point.parameters[idx];
    if (
      p.notAnalyzed ||
      p.status === 'Not Analyzed' ||
      p.value === null ||
      p.value === undefined ||
      Number.isNaN(Number(p.value))
    ) {
      continue;
    }

    const safeParamId = p.id
      ? p.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16)
      : `P${idx}`;
    const paramRecordId = `LAB-${point.id}-${safeParamId}`;

    await db.put('labRecords', {
      id: paramRecordId,
      samplingPointId: point.id,
      sampleId: point.sampleId,
      sampleType: point.sampleType,
      otherSampleType: point.otherSampleType,
      sampleDate: point.sampleDate,
      sampleTime: point.sampleTime,
      analysisDate: point.analysisDate,
      analysisTime: point.analysisTime,
      samplingPoint: point.samplingPoint,
      wellOrUnit: point.wellOrUnit,
      category: point.category,
      jobType: point.jobType || 'Daily Routine',
      parameterName: p.name,
      method: p.method,
      value: Number(p.value),
      unit: p.unit,
      minSpec: p.minSpec,
      maxSpec: p.maxSpec,
      status: p.status === 'Warning' || p.status === 'Out of Spec' ? p.status : 'In Spec',
      testedBy: point.testedBy,
      shift: point.shift,
      remarks: point.remarks,
      parameterNotes: p.remarks,
      additionalJobType: point.additionalJobType,
      analysisPurpose: point.analysisPurpose,
      requester: point.requester,
      createdAt: point.createdAt,
    });
  }

  // Auto-connect & register every lab sample (Daily Routine or Additional Job)
  // into Sample Management (sampleReceivings) and Test Requests (testRequests) with zero duplicates.
  const [existingSRs, existingTRs, profileRecord] = await Promise.all([
    db.getAll('sampleReceivings') as Promise<SampleReceivingRecord[]>,
    db.getAll('testRequests') as Promise<TestRequestRecord[]>,
    db.get('profile', 'current'),
  ]);

  const plan = planSamplingPointRegistration(point, existingSRs, existingTRs, {
    defaultFacility: profileRecord?.facility || undefined,
    nowIso: new Date().toISOString(),
  });

  if (plan.result.srCreated || plan.result.srUpdated) {
    await db.put('sampleReceivings', plan.sampleReceiving);
  }
  if (plan.result.trCreated || plan.result.trUpdated) {
    await db.put('testRequests', plan.testRequest);
  }

  return plan.result;
}

/**
 * Idempotently registers any existing SamplingPointGroup records (Daily Routine or Additional Job)
 * that are not yet linked in Sample Management (sampleReceivings) or Test Requests (testRequests).
 * Only writes records that actually need creation or updates so subsequent runs are instant no-ops.
 */
export async function backfillUnlinkedSamplingPoints(): Promise<{
  srCreated: number;
  srUpdated: number;
  trCreated: number;
  trUpdated: number;
}> {
  const db = await getDB();
  const [points, existingSRs, existingTRs, profileRecord] = await Promise.all([
    db.getAll('samplingPoints') as Promise<SamplingPointGroup[]>,
    db.getAll('sampleReceivings') as Promise<SampleReceivingRecord[]>,
    db.getAll('testRequests') as Promise<TestRequestRecord[]>,
    db.get('profile', 'current'),
  ]);

  if (points.length === 0) {
    return { srCreated: 0, srUpdated: 0, trCreated: 0, trUpdated: 0 };
  }

  // Sort oldest-first so sequential REG-YYYY-XXXX and TR-YYYY-XXXX numbers align chronologically
  const sortedPoints = [...points].sort((a, b) => {
    const keyA = `${a.sampleDate || ''}T${a.sampleTime || '00:00'}|${a.createdAt || ''}`;
    const keyB = `${b.sampleDate || ''}T${b.sampleTime || '00:00'}|${b.createdAt || ''}`;
    return keyA.localeCompare(keyB);
  });

  const workingSRs: SampleReceivingRecord[] = [...existingSRs];
  const workingTRs: TestRequestRecord[] = [...existingTRs];
  const srsToWrite = new Map<string, SampleReceivingRecord>();
  const trsToWrite = new Map<string, TestRequestRecord>();

  let srCreated = 0;
  let srUpdated = 0;
  let trCreated = 0;
  let trUpdated = 0;

  const nowIso = new Date().toISOString();
  const defaultFacility: string | undefined = profileRecord?.facility || undefined;

  for (const point of sortedPoints) {
    const plan = planSamplingPointRegistration(point, workingSRs, workingTRs, {
      defaultFacility,
      nowIso,
    });

    if (plan.result.srCreated) {
      srCreated += 1;
      workingSRs.push(plan.sampleReceiving);
      srsToWrite.set(plan.sampleReceiving.id, plan.sampleReceiving);
    } else if (plan.result.srUpdated) {
      srUpdated += 1;
      const idx = workingSRs.findIndex((sr) => sr.id === plan.sampleReceiving.id);
      if (idx >= 0) workingSRs[idx] = plan.sampleReceiving;
      srsToWrite.set(plan.sampleReceiving.id, plan.sampleReceiving);
    }

    if (plan.result.trCreated) {
      trCreated += 1;
      workingTRs.push(plan.testRequest);
      trsToWrite.set(plan.testRequest.id, plan.testRequest);
    } else if (plan.result.trUpdated) {
      trUpdated += 1;
      const idx = workingTRs.findIndex((tr) => tr.id === plan.testRequest.id);
      if (idx >= 0) workingTRs[idx] = plan.testRequest;
      trsToWrite.set(plan.testRequest.id, plan.testRequest);
    }
  }

  if (srsToWrite.size > 0 || trsToWrite.size > 0) {
    const tx = db.transaction(['sampleReceivings', 'testRequests'], 'readwrite');
    for (const sr of srsToWrite.values()) {
      await tx.objectStore('sampleReceivings').put(sr);
    }
    for (const tr of trsToWrite.values()) {
      await tx.objectStore('testRequests').put(tr);
    }
    await tx.done;
  }

  return { srCreated, srUpdated, trCreated, trUpdated };
}

export async function deleteSamplingPoint(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('samplingPoints', id);

  // Also remove synced labRecords
  const allLabs = await db.getAll('labRecords');
  for (const l of allLabs) {
    if (l.samplingPointId === id) {
      await db.delete('labRecords', l.id);
    }
  }

  // Safely unlink manual sample receivings and remove strictly auto-generated records
  // only when no manual test request references them.
  const autoSrId = buildAutoSampleReceivingId(id);
  const autoTrId = buildAutoTestRequestId(id);
  const [allSRs, allTRs] = await Promise.all([
    db.getAll('sampleReceivings') as Promise<SampleReceivingRecord[]>,
    db.getAll('testRequests') as Promise<TestRequestRecord[]>,
  ]);

  const linkedTrs = allTRs.filter((tr) => tr.id === autoTrId);
  const hasManualTrForAutoSr = allTRs.some(
    (tr) => tr.sampleReceivingId === autoSrId && tr.id !== autoTrId
  );

  for (const tr of linkedTrs) {
    await db.delete('testRequests', tr.id);
  }

  for (const sr of allSRs) {
    if (sr.linkedSamplingPointId !== id) continue;
    if (sr.id === autoSrId && !hasManualTrForAutoSr) {
      await db.delete('sampleReceivings', sr.id);
    } else {
      await db.put('sampleReceivings', {
        ...sr,
        linkedSamplingPointId: undefined,
        updatedAt: new Date().toISOString(),
      });
    }
  }
}

// LAB ANALYSIS TEMPLATES CRUD
export async function getAllLabTemplates(): Promise<LabTemplate[]> {
  const db = await getDB();
  const list = await db.getAll('labTemplates');
  return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveLabTemplate(template: LabTemplate): Promise<void> {
  const db = await getDB();
  const allTemplates = await db.getAll('labTemplates');

  // If marked as default for its samplingPoint + sampleType + jobType, clear default flag on matching sibling templates
  if (template.isDefaultForSamplingPoint) {
    const normalizedTarget = template.samplingPoint.trim().toLowerCase();
    const targetType = template.sampleType || template.category;
    for (const existing of allTemplates) {
      const existingType = existing.sampleType || existing.category;
      if (
        existing.id !== template.id &&
        existing.isDefaultForSamplingPoint &&
        existing.jobType === template.jobType &&
        existing.samplingPoint.trim().toLowerCase() === normalizedTarget &&
        existingType === targetType
      ) {
        await db.put('labTemplates', {
          ...existing,
          isDefaultForSamplingPoint: false,
          updatedAt: new Date().toISOString(),
        });
      }
    }
  }

  await db.put('labTemplates', template);
}

export async function deleteLabTemplate(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('labTemplates', id);
}

// EQUIPMENT CRUD
export async function getAllEquipment(): Promise<EquipmentRecord[]> {
  const db = await getDB();
  const list = await db.getAll('equipment');
  return list.sort((a, b) => b.issueDate.localeCompare(a.issueDate));
}

export async function saveEquipment(record: EquipmentRecord): Promise<void> {
  const db = await getDB();
  await db.put('equipment', record);
}

export async function deleteEquipment(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('equipment', id);
}

// HSE CRUD
export async function getAllHSE(): Promise<HSEObservationRecord[]> {
  const db = await getDB();
  const list = await db.getAll('hse');
  return list.sort((a, b) => b.date.localeCompare(a.date));
}

export async function saveHSE(record: HSEObservationRecord): Promise<void> {
  const db = await getDB();
  await db.put('hse', record);
}

export async function deleteHSE(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('hse', id);
}

// MEETINGS CRUD
export async function getAllMeetings(): Promise<MeetingRecord[]> {
  const db = await getDB();
  const list = await db.getAll('meetings');
  return list.sort((a, b) => b.date.localeCompare(a.date));
}

export async function saveMeeting(record: MeetingRecord): Promise<void> {
  const db = await getDB();
  await db.put('meetings', record);
}

export async function deleteMeeting(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('meetings', id);
}

// REPORTS CRUD
export async function getAllReports(): Promise<WeeklyReportRecord[]> {
  const db = await getDB();
  const list = await db.getAll('reports');
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveReport(record: WeeklyReportRecord): Promise<void> {
  const db = await getDB();
  await db.put('reports', record);
}

export async function deleteReport(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('reports', id);
}

// USER PROFILE
export async function getUserProfile(): Promise<UserProfile> {
  const db = await getDB();
  const data = await db.get('profile', 'current');
  if (data) {
    const { key, ...rest } = data;
    return rest as UserProfile;
  }
  return defaultUserProfile;
}

export async function saveUserProfile(profile: UserProfile): Promise<void> {
  const db = await getDB();
  await db.put('profile', { key: 'current', ...profile });
}

// MATERIAL INVENTORY CRUD
export async function getAllMaterialInventory(): Promise<MaterialInventoryRecord[]> {
  const db = await getDB();
  const list = await db.getAll('materialInventory');
  return list.sort((a, b) => {
    const numA = parseInt(a.docNo, 10);
    const numB = parseInt(b.docNo, 10);
    if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
      return numB - numA;
    }
    return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
  });
}

export async function saveMaterialInventory(record: MaterialInventoryRecord): Promise<void> {
  const db = await getDB();
  await db.put('materialInventory', record);
}

export async function saveManyMaterialInventory(records: MaterialInventoryRecord[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('materialInventory', 'readwrite');
  for (const r of records) {
    await tx.objectStore('materialInventory').put(r);
  }
  await tx.done;
}

export async function deleteMaterialInventory(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('materialInventory', id);
}

// MANIFEST / SURAT JALAN (MTT) CRUD
export async function getAllManifests(): Promise<ManifestRecord[]> {
  const db = await getDB();
  const list = await db.getAll('manifests');
  return list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
}

export async function saveManifest(record: ManifestRecord): Promise<void> {
  const db = await getDB();
  await db.put('manifests', record);
}

export async function deleteManifest(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('manifests', id);
}

// SAMPLE RECEIVING & REGISTER CRUD
export async function getAllSampleReceivings(): Promise<SampleReceivingRecord[]> {
  const db = await getDB();
  const list = await db.getAll('sampleReceivings');
  return list.sort(
    (a, b) =>
      `${b.receivedDate}T${b.receivedTime || '00:00'}`.localeCompare(
        `${a.receivedDate}T${a.receivedTime || '00:00'}`
      ) || b.createdAt.localeCompare(a.createdAt)
  );
}

export async function saveSampleReceiving(record: SampleReceivingRecord): Promise<void> {
  const db = await getDB();
  await db.put('sampleReceivings', record);
}

export async function deleteSampleReceiving(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('sampleReceivings', id);
}

// TEST CATALOG (MASTER DATA FOUNDATION) CRUD
export async function getAllTestCatalog(organizationId?: string): Promise<TestCatalogItem[]> {
  const db = await getDB();
  const list: TestCatalogItem[] = await db.getAll('testCatalog');
  const filtered = organizationId
    ? list.filter((item) => item.organizationId === organizationId)
    : list;
  return filtered.sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveTestCatalogItem(item: TestCatalogItem): Promise<void> {
  const db = await getDB();
  await db.put('testCatalog', item);
}

export async function saveManyTestCatalogItems(items: TestCatalogItem[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('testCatalog', 'readwrite');
  for (const item of items) {
    await tx.objectStore('testCatalog').put(item);
  }
  await tx.done;
}

export async function deleteTestCatalogItem(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('testCatalog', id);
}

// TEST REQUESTS CRUD (FK-linked to sampleReceivings)
export async function getAllTestRequests(organizationId?: string): Promise<TestRequestRecord[]> {
  const db = await getDB();
  const list: TestRequestRecord[] = await db.getAll('testRequests');
  const filtered = organizationId
    ? list.filter((item) => item.organizationId === organizationId)
    : list;
  return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveTestRequest(record: TestRequestRecord): Promise<void> {
  const db = await getDB();
  await db.put('testRequests', record);
}

export async function deleteTestRequest(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('testRequests', id);
}

// SPECIFICATION RULES (CONFIGURABLE LIMITS) CRUD
export async function getAllSpecRules(organizationId?: string): Promise<SpecificationRule[]> {
  const db = await getDB();
  const list: SpecificationRule[] = await db.getAll('specRules');
  const filtered = organizationId
    ? list.filter((item) => item.organizationId === organizationId)
    : list;
  return filtered.sort((a, b) => a.parameterName.localeCompare(b.parameterName));
}

export async function saveSpecRule(rule: SpecificationRule): Promise<void> {
  const db = await getDB();
  await db.put('specRules', rule);
}

export async function deleteSpecRule(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('specRules', id);
}

// ============================================================
// COA DOCUMENTS, NUMBERING SEQUENCES, SETTINGS & DISTRIBUTION
// ============================================================
export async function getAllCoaDocuments(organizationId?: string): Promise<CoaDocument[]> {
  const db = await getDB();
  const list: CoaDocument[] = await db.getAll('coaDocuments');
  const filtered = organizationId
    ? list.filter((d) => d.organizationId === organizationId)
    : list;
  return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getCoaByVerificationToken(token: string): Promise<CoaDocument | undefined> {
  const db = await getDB();
  return db.getFromIndex('coaDocuments', 'by-verification-token', token);
}

export async function saveCoaDocument(doc: CoaDocument): Promise<void> {
  const db = await getDB();
  await db.put('coaDocuments', doc);
}

/**
 * Atomically allocates the next sequential certificate number inside a single
 * readwrite IndexedDB transaction to prevent duplicate certificate numbers.
 */
export async function allocateNextCoaNumber(
  organizationId: string,
  numbering: CoaNumberingConfig,
  dateRef: Date = new Date()
): Promise<string> {
  const db = await getDB();
  const year = String(dateRef.getFullYear());
  const month = String(dateRef.getMonth() + 1).padStart(2, '0');
  const siteCode = (numbering.siteCode || 'SITE').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  const prefix = (numbering.prefix || 'COA').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const sep = numbering.separator || '-';
  const padding = Math.min(Math.max(Number(numbering.padding) || 4, 2), 8);

  const periodKey =
    numbering.resetRule === 'monthly'
      ? `${year}-${month}`
      : numbering.resetRule === 'never'
      ? 'ALL'
      : year;

  const seqId = `${organizationId}::${siteCode}::${periodKey}`;

  const tx = db.transaction(['coaNumberSequences', 'coaDocuments'], 'readwrite');
  const seqStore = tx.objectStore('coaNumberSequences');
  const existing = (await seqStore.get(seqId)) as CoaNumberSequence | undefined;
  const coaStore = tx.objectStore('coaDocuments');
  const certIdx = coaStore.index('by-certificate-no');

  let nextNum = (existing?.lastNumber ?? 0) + 1;
  let candidate = '';

  // Ensure uniqueness against existing certificates even if sequences were imported/modified
  while (true) {
    const parts: string[] = [prefix];
    if (siteCode) parts.push(siteCode);
    if (numbering.includeYear) parts.push(year);
    if (numbering.includeMonth) parts.push(month);
    parts.push(String(nextNum).padStart(padding, '0'));
    if (numbering.suffix?.trim()) parts.push(numbering.suffix.trim().toUpperCase());
    candidate = parts.join(sep);

    const collision = await certIdx.get(candidate);
    if (!collision) break;
    nextNum += 1;
  }

  await seqStore.put({
    id: seqId,
    organizationId,
    siteCode,
    periodKey,
    lastNumber: nextNum,
    updatedAt: new Date().toISOString(),
  } satisfies CoaNumberSequence);

  await tx.done;
  return candidate;
}

export async function getCoaTemplateSettings(
  organizationId: string
): Promise<CoaTemplateSettings | undefined> {
  const db = await getDB();
  return db.get('coaSettings', organizationId);
}

export async function saveCoaTemplateSettings(settings: CoaTemplateSettings): Promise<void> {
  const db = await getDB();
  await db.put('coaSettings', settings);
}

export async function getAllCoaDistributionLogs(
  organizationId?: string
): Promise<CoaDistributionLog[]> {
  const db = await getDB();
  const list: CoaDistributionLog[] = await db.getAll('coaDistributionLogs');
  const filtered = organizationId
    ? list.filter((l) => l.organizationId === organizationId)
    : list;
  return filtered.sort((a, b) => b.sentAt.localeCompare(a.sentAt));
}

export async function addCoaDistributionLog(log: CoaDistributionLog): Promise<void> {
  const db = await getDB();
  await db.put('coaDistributionLogs', log);
}

// ============================================================
// LIMS AUDIT LOGS (APPEND-ONLY)
// ============================================================
export async function getAllLimsAuditLogs(organizationId?: string): Promise<LimsAuditLogEntry[]> {
  const db = await getDB();
  const list: LimsAuditLogEntry[] = await db.getAll('limsAuditLogs');
  const filtered = organizationId
    ? list.filter((l) => l.organizationId === organizationId)
    : list;
  return filtered.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

export async function appendLimsAuditLog(entry: LimsAuditLogEntry): Promise<void> {
  const db = await getDB();
  await db.add('limsAuditLogs', entry);
}

// ============================================================
// QUALITY CONTROL (QC) MANAGEMENT CRUD
// ============================================================
export async function getQcOrgSettings(
  organizationId: string
): Promise<QcOrgSettings | undefined> {
  const db = await getDB();
  return db.get('qcSettings', organizationId);
}

export async function saveQcOrgSettings(settings: QcOrgSettings): Promise<void> {
  const db = await getDB();
  await db.put('qcSettings', settings);
}

export async function getAllQcAcceptanceCriteria(
  organizationId?: string
): Promise<QcAcceptanceCriteria[]> {
  const db = await getDB();
  const list: QcAcceptanceCriteria[] = await db.getAll('qcAcceptanceCriteria');
  const filtered = organizationId
    ? list.filter((c) => c.organizationId === organizationId)
    : list;
  return filtered.sort((a, b) => a.parameterName.localeCompare(b.parameterName));
}

export async function saveQcAcceptanceCriteria(criteria: QcAcceptanceCriteria): Promise<void> {
  const db = await getDB();
  await db.put('qcAcceptanceCriteria', criteria);
}

export async function deleteQcAcceptanceCriteria(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('qcAcceptanceCriteria', id);
}

export async function getAllQcSamples(organizationId?: string): Promise<QcSampleRecord[]> {
  const db = await getDB();
  const list: QcSampleRecord[] = await db.getAll('qcSamples');
  const filtered = organizationId
    ? list.filter((s) => s.organizationId === organizationId)
    : list;
  return filtered.sort(
    (a, b) =>
      `${b.analysisDate}T${b.analysisTime || '00:00'}`.localeCompare(
        `${a.analysisDate}T${a.analysisTime || '00:00'}`
      ) || b.createdAt.localeCompare(a.createdAt)
  );
}

export async function saveQcSample(sample: QcSampleRecord): Promise<void> {
  const db = await getDB();
  await db.put('qcSamples', sample);
}

export async function getAllQcBatches(organizationId?: string): Promise<QcBatchRecord[]> {
  const db = await getDB();
  const list: QcBatchRecord[] = await db.getAll('qcBatches');
  const filtered = organizationId
    ? list.filter((b) => b.organizationId === organizationId)
    : list;
  return filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function saveQcBatch(batch: QcBatchRecord): Promise<void> {
  const db = await getDB();
  await db.put('qcBatches', batch);
}

export async function allocateNextQcSampleId(
  organizationId: string,
  year: number = new Date().getFullYear()
): Promise<string> {
  const db = await getDB();
  const list: QcSampleRecord[] = await db.getAll('qcSamples');
  const prefix = `QC-${year}-`;
  let maxNum = 0;
  for (const s of list) {
    if (s.organizationId === organizationId && s.qcId.startsWith(prefix)) {
      const n = parseInt(s.qcId.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

export async function allocateNextQcBatchNumber(
  organizationId: string,
  year: number = new Date().getFullYear()
): Promise<string> {
  const db = await getDB();
  const list: QcBatchRecord[] = await db.getAll('qcBatches');
  const prefix = `QCB-${year}-`;
  let maxNum = 0;
  for (const b of list) {
    if (b.organizationId === organizationId && b.batchNo.startsWith(prefix)) {
      const n = parseInt(b.batchNo.slice(prefix.length), 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
}

export async function getAllQcControlChartConfigs(
  organizationId?: string
): Promise<QcControlChartConfig[]> {
  const db = await getDB();
  const list: QcControlChartConfig[] = await db.getAll('qcControlChartConfigs');
  const filtered = organizationId
    ? list.filter((c) => c.organizationId === organizationId)
    : list;
  return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveQcControlChartConfig(config: QcControlChartConfig): Promise<void> {
  const db = await getDB();
  await db.put('qcControlChartConfigs', config);
}

export async function deleteQcControlChartConfig(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('qcControlChartConfigs', id);
}

export async function getAllQcProficiencyTests(
  organizationId?: string
): Promise<QcProficiencyTestRecord[]> {
  const db = await getDB();
  const list: QcProficiencyTestRecord[] = await db.getAll('qcProficiencyTests');
  const filtered = organizationId
    ? list.filter((p) => p.organizationId === organizationId)
    : list;
  return filtered.sort((a, b) => b.submissionDate.localeCompare(a.submissionDate));
}

export async function saveQcProficiencyTest(record: QcProficiencyTestRecord): Promise<void> {
  const db = await getDB();
  await db.put('qcProficiencyTests', record);
}

export async function deleteQcProficiencyTest(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('qcProficiencyTests', id);
}

// ============================================================
// WORKHUB_DB v9 CRUD HELPERS (QMS, DOCS, CAPA, OPS, ADMIN)
// ============================================================
async function getOrgScopedList<T extends { organizationId: string }>(
  storeName: string,
  organizationId?: string
): Promise<T[]> {
  const db = await getDB();
  const list: T[] = await db.getAll(storeName);
  return organizationId ? list.filter((r) => r.organizationId === organizationId) : list;
}

export const getAllQmsAudits = async (orgId?: string) =>
  (await getOrgScopedList<QmsAuditRecord>('qmsAudits', orgId)).sort((a, b) => b.auditDate.localeCompare(a.auditDate));
export const saveQmsAudit = async (r: QmsAuditRecord) => (await getDB()).put('qmsAudits', r);
export const deleteQmsAudit = async (id: string) => (await getDB()).delete('qmsAudits', id);

export const getAllQmsRisks = async (orgId?: string) =>
  (await getOrgScopedList<QmsRiskRecord>('qmsRisks', orgId)).sort((a, b) => b.riskScore - a.riskScore);
export const saveQmsRisk = async (r: QmsRiskRecord) => (await getDB()).put('qmsRisks', r);
export const deleteQmsRisk = async (id: string) => (await getDB()).delete('qmsRisks', id);

export const getAllQmsReviews = async (orgId?: string) =>
  (await getOrgScopedList<QmsManagementReviewRecord>('qmsReviews', orgId)).sort((a, b) => b.reviewDate.localeCompare(a.reviewDate));
export const saveQmsReview = async (r: QmsManagementReviewRecord) => (await getDB()).put('qmsReviews', r);
export const deleteQmsReview = async (id: string) => (await getDB()).delete('qmsReviews', id);

export const getAllControlledDocuments = async (orgId?: string) =>
  (await getOrgScopedList<ControlledDocumentRecord>('controlledDocuments', orgId)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
export const saveControlledDocument = async (r: ControlledDocumentRecord) => (await getDB()).put('controlledDocuments', r);
export const deleteControlledDocument = async (id: string) => (await getDB()).delete('controlledDocuments', id);

export const getAllDeviations = async (orgId?: string) =>
  (await getOrgScopedList<DeviationCapaRecord>('deviations', orgId)).sort((a, b) => b.eventDate.localeCompare(a.eventDate));
export const saveDeviation = async (r: DeviationCapaRecord) => (await getDB()).put('deviations', r);
export const deleteDeviation = async (id: string) => (await getDB()).delete('deviations', id);

export const getAllOperationalLogsheets = async (orgId?: string) =>
  (await getOrgScopedList<OperationalLogsheetRecord>('operationalLogsheets', orgId)).sort((a, b) => b.logDate.localeCompare(a.logDate));
export const saveOperationalLogsheet = async (r: OperationalLogsheetRecord) => (await getDB()).put('operationalLogsheets', r);
export const deleteOperationalLogsheet = async (id: string) => (await getDB()).delete('operationalLogsheets', id);

export const getAllSamplingSchedules = async (orgId?: string) =>
  (await getOrgScopedList<SamplingScheduleRecord>('samplingSchedules', orgId)).sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
export const saveSamplingSchedule = async (r: SamplingScheduleRecord) => (await getDB()).put('samplingSchedules', r);
export const deleteSamplingSchedule = async (id: string) => (await getDB()).delete('samplingSchedules', id);

export const getAllOrgSites = async (orgId?: string) =>
  (await getOrgScopedList<OrgSiteRecord>('orgSites', orgId)).sort((a, b) => a.code.localeCompare(b.code));
export const saveOrgSite = async (r: OrgSiteRecord) => (await getDB()).put('orgSites', r);
export const deleteOrgSite = async (id: string) => (await getDB()).delete('orgSites', id);

export const getAllDirectoryUsers = async (orgId?: string) =>
  (await getOrgScopedList<DirectoryUserRecord>('directoryUsers', orgId)).sort((a, b) => a.fullName.localeCompare(b.fullName));
export const saveDirectoryUser = async (r: DirectoryUserRecord) => (await getDB()).put('directoryUsers', r);
export const deleteDirectoryUser = async (id: string) => (await getDB()).delete('directoryUsers', id);

export const getAllCustomRoles = async (orgId?: string) =>
  (await getOrgScopedList<CustomRoleRecord>('customRoles', orgId)).sort((a, b) => a.name.localeCompare(b.name));
export const saveCustomRole = async (r: CustomRoleRecord) => (await getDB()).put('customRoles', r);
export const deleteCustomRole = async (id: string) => (await getDB()).delete('customRoles', id);

export const getAllFormTemplates = async (orgId?: string) =>
  (await getOrgScopedList<FormTemplateRecord>('formTemplates', orgId)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
export const saveFormTemplate = async (r: FormTemplateRecord) => (await getDB()).put('formTemplates', r);
export const deleteFormTemplate = async (id: string) => (await getDB()).delete('formTemplates', id);

export const getAllWorkflowTemplates = async (orgId?: string) =>
  (await getOrgScopedList<WorkflowTemplateRecord>('workflowTemplates', orgId)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
export const saveWorkflowTemplate = async (r: WorkflowTemplateRecord) => (await getDB()).put('workflowTemplates', r);
export const deleteWorkflowTemplate = async (id: string) => (await getDB()).delete('workflowTemplates', id);

export const getAllDashboardLayouts = async (orgId?: string) =>
  getOrgScopedList<DashboardLayoutRecord>('dashboardLayouts', orgId);
export const saveDashboardLayout = async (r: DashboardLayoutRecord) => (await getDB()).put('dashboardLayouts', r);
export const deleteDashboardLayout = async (id: string) => (await getDB()).delete('dashboardLayouts', id);

// ============================================================
// WORKHUB_DB v10 CRUD HELPERS (ANALYTICS & REPORTING ENGINE)
// ============================================================
export const getAllAnalyticsKpis = async (orgId?: string) =>
  (await getOrgScopedList<CustomKpiDefinition>('analyticsKpis', orgId)).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
export const saveAnalyticsKpi = async (r: CustomKpiDefinition) => (await getDB()).put('analyticsKpis', r);
export const deleteAnalyticsKpi = async (id: string) => (await getDB()).delete('analyticsKpis', id);

export const getAllAnalyticsReportTemplates = async (orgId?: string) =>
  (await getOrgScopedList<CustomReportTemplate>('analyticsReportTemplates', orgId)).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
export const saveAnalyticsReportTemplate = async (r: CustomReportTemplate) =>
  (await getDB()).put('analyticsReportTemplates', r);
export const deleteAnalyticsReportTemplate = async (id: string) =>
  (await getDB()).delete('analyticsReportTemplates', id);

export const getAllAnalyticsFilterPresets = async (orgId?: string) =>
  (await getOrgScopedList<AnalyticsFilterPresetRecord>('analyticsFilterPresets', orgId)).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
export const saveAnalyticsFilterPreset = async (r: AnalyticsFilterPresetRecord) =>
  (await getDB()).put('analyticsFilterPresets', r);
export const deleteAnalyticsFilterPreset = async (id: string) =>
  (await getDB()).delete('analyticsFilterPresets', id);

export const getAllAnalyticsSchedules = async (orgId?: string) =>
  (await getOrgScopedList<ScheduledReportRecord>('analyticsSchedules', orgId)).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
export const saveAnalyticsSchedule = async (r: ScheduledReportRecord) =>
  (await getDB()).put('analyticsSchedules', r);
export const deleteAnalyticsSchedule = async (id: string) =>
  (await getDB()).delete('analyticsSchedules', id);

export const getAllAnalyticsHistory = async (orgId?: string) =>
  (await getOrgScopedList<ReportExecutionHistoryRecord>('analyticsHistory', orgId)).sort((a, b) =>
    b.executedAt.localeCompare(a.executedAt)
  );
export const saveAnalyticsHistory = async (r: ReportExecutionHistoryRecord) =>
  (await getDB()).put('analyticsHistory', r);
export const deleteAnalyticsHistory = async (id: string) =>
  (await getDB()).delete('analyticsHistory', id);

// EXPORT / IMPORT DATABASE (BACKUP & RESTORE)
export async function exportDatabaseBackup(): Promise<string> {
  const db = await getDB();
  const [
    activities,
    followUps,
    labRecords,
    samplingPoints,
    labTemplates,
    equipment,
    hse,
    meetings,
    reports,
    profile,
    materialInventory,
    manifests,
    sampleReceivings,
    testCatalog,
    testRequests,
    specRules,
    coaDocuments,
    coaNumberSequences,
    coaDistributionLogs,
    coaSettings,
    limsAuditLogs,
    qcSettings,
    qcAcceptanceCriteria,
    qcSamples,
    qcBatches,
    qcControlChartConfigs,
    qcProficiencyTests,
    qmsAudits,
    qmsRisks,
    qmsReviews,
    controlledDocuments,
    deviations,
    operationalLogsheets,
    samplingSchedules,
    orgSites,
    directoryUsers,
    customRoles,
    formTemplates,
    workflowTemplates,
    dashboardLayouts,
    analyticsKpis,
    analyticsReportTemplates,
    analyticsFilterPresets,
    analyticsSchedules,
    analyticsHistory,
  ] = await Promise.all([
    db.getAll('activities'),
    db.getAll('followUps'),
    db.getAll('labRecords'),
    db.getAll('samplingPoints'),
    db.getAll('labTemplates'),
    db.getAll('equipment'),
    db.getAll('hse'),
    db.getAll('meetings'),
    db.getAll('reports'),
    db.getAll('profile'),
    db.getAll('materialInventory'),
    db.getAll('manifests'),
    db.getAll('sampleReceivings'),
    db.getAll('testCatalog'),
    db.getAll('testRequests'),
    db.getAll('specRules'),
    db.getAll('coaDocuments'),
    db.getAll('coaNumberSequences'),
    db.getAll('coaDistributionLogs'),
    db.getAll('coaSettings'),
    db.getAll('limsAuditLogs'),
    db.getAll('qcSettings'),
    db.getAll('qcAcceptanceCriteria'),
    db.getAll('qcSamples'),
    db.getAll('qcBatches'),
    db.getAll('qcControlChartConfigs'),
    db.getAll('qcProficiencyTests'),
    db.getAll('qmsAudits'),
    db.getAll('qmsRisks'),
    db.getAll('qmsReviews'),
    db.getAll('controlledDocuments'),
    db.getAll('deviations'),
    db.getAll('operationalLogsheets'),
    db.getAll('samplingSchedules'),
    db.getAll('orgSites'),
    db.getAll('directoryUsers'),
    db.getAll('customRoles'),
    db.getAll('formTemplates'),
    db.getAll('workflowTemplates'),
    db.getAll('dashboardLayouts'),
    db.getAll('analyticsKpis'),
    db.getAll('analyticsReportTemplates'),
    db.getAll('analyticsFilterPresets'),
    db.getAll('analyticsSchedules'),
    db.getAll('analyticsHistory'),
  ]);

  const backupObject = {
    appName: 'WorkHub',
    version: '2.8.0',
    schemaVersion: DB_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      activities,
      followUps,
      labRecords,
      samplingPoints,
      labTemplates,
      equipment,
      hse,
      meetings,
      reports,
      profile,
      materialInventory,
      manifests,
      sampleReceivings,
      testCatalog,
      testRequests,
      specRules,
      coaDocuments,
      coaNumberSequences,
      coaDistributionLogs,
      coaSettings,
      limsAuditLogs,
      qcSettings,
      qcAcceptanceCriteria,
      qcSamples,
      qcBatches,
      qcControlChartConfigs,
      qcProficiencyTests,
      qmsAudits,
      qmsRisks,
      qmsReviews,
      controlledDocuments,
      deviations,
      operationalLogsheets,
      samplingSchedules,
      orgSites,
      directoryUsers,
      customRoles,
      formTemplates,
      workflowTemplates,
      dashboardLayouts,
      analyticsKpis,
      analyticsReportTemplates,
      analyticsFilterPresets,
      analyticsSchedules,
      analyticsHistory,
    },
  };

  return JSON.stringify(backupObject, null, 2);
}

export async function importDatabaseBackup(jsonString: string): Promise<{ success: boolean; message: string }> {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || !parsed.data) {
      return { success: false, message: 'Invalid backup format' };
    }

    const db = await getDB();
    const tx = db.transaction(
      [
        'activities',
        'followUps',
        'labRecords',
        'samplingPoints',
        'labTemplates',
        'equipment',
        'hse',
        'meetings',
        'reports',
        'profile',
        'materialInventory',
        'manifests',
        'sampleReceivings',
        'testCatalog',
        'testRequests',
        'specRules',
        'coaDocuments',
        'coaNumberSequences',
        'coaDistributionLogs',
        'coaSettings',
        'limsAuditLogs',
        'qcSettings',
        'qcAcceptanceCriteria',
        'qcSamples',
        'qcBatches',
        'qcControlChartConfigs',
        'qcProficiencyTests',
        'qmsAudits',
        'qmsRisks',
        'qmsReviews',
        'controlledDocuments',
        'deviations',
        'operationalLogsheets',
        'samplingSchedules',
        'orgSites',
        'directoryUsers',
        'customRoles',
        'formTemplates',
        'workflowTemplates',
        'dashboardLayouts',
        'analyticsKpis',
        'analyticsReportTemplates',
        'analyticsFilterPresets',
        'analyticsSchedules',
        'analyticsHistory',
      ],
      'readwrite'
    );

    // Clear existing
    await Promise.all([
      tx.objectStore('activities').clear(),
      tx.objectStore('followUps').clear(),
      tx.objectStore('labRecords').clear(),
      tx.objectStore('samplingPoints').clear(),
      tx.objectStore('labTemplates').clear(),
      tx.objectStore('equipment').clear(),
      tx.objectStore('hse').clear(),
      tx.objectStore('meetings').clear(),
      tx.objectStore('reports').clear(),
      tx.objectStore('profile').clear(),
      tx.objectStore('materialInventory').clear(),
      tx.objectStore('manifests').clear(),
      tx.objectStore('sampleReceivings').clear(),
      tx.objectStore('testCatalog').clear(),
      tx.objectStore('testRequests').clear(),
      tx.objectStore('specRules').clear(),
      tx.objectStore('coaDocuments').clear(),
      tx.objectStore('coaNumberSequences').clear(),
      tx.objectStore('coaDistributionLogs').clear(),
      tx.objectStore('coaSettings').clear(),
      tx.objectStore('limsAuditLogs').clear(),
      tx.objectStore('qcSettings').clear(),
      tx.objectStore('qcAcceptanceCriteria').clear(),
      tx.objectStore('qcSamples').clear(),
      tx.objectStore('qcBatches').clear(),
      tx.objectStore('qcControlChartConfigs').clear(),
      tx.objectStore('qcProficiencyTests').clear(),
      tx.objectStore('qmsAudits').clear(),
      tx.objectStore('qmsRisks').clear(),
      tx.objectStore('qmsReviews').clear(),
      tx.objectStore('controlledDocuments').clear(),
      tx.objectStore('deviations').clear(),
      tx.objectStore('operationalLogsheets').clear(),
      tx.objectStore('samplingSchedules').clear(),
      tx.objectStore('orgSites').clear(),
      tx.objectStore('directoryUsers').clear(),
      tx.objectStore('customRoles').clear(),
      tx.objectStore('formTemplates').clear(),
      tx.objectStore('workflowTemplates').clear(),
      tx.objectStore('dashboardLayouts').clear(),
      tx.objectStore('analyticsKpis').clear(),
      tx.objectStore('analyticsReportTemplates').clear(),
      tx.objectStore('analyticsFilterPresets').clear(),
      tx.objectStore('analyticsSchedules').clear(),
      tx.objectStore('analyticsHistory').clear(),
    ]);

    if (Array.isArray(parsed.data.activities)) {
      for (const item of parsed.data.activities) await tx.objectStore('activities').put(item);
    }
    if (Array.isArray(parsed.data.followUps)) {
      for (const item of parsed.data.followUps) await tx.objectStore('followUps').put(processFollowUpStatus(item));
    }
    if (Array.isArray(parsed.data.labRecords)) {
      for (const item of parsed.data.labRecords) await tx.objectStore('labRecords').put(item);
    }
    if (Array.isArray(parsed.data.samplingPoints)) {
      for (const item of parsed.data.samplingPoints) await tx.objectStore('samplingPoints').put(item);
    }
    if (Array.isArray(parsed.data.labTemplates)) {
      for (const item of parsed.data.labTemplates) await tx.objectStore('labTemplates').put(item);
    }
    if (Array.isArray(parsed.data.equipment)) {
      for (const item of parsed.data.equipment) await tx.objectStore('equipment').put(item);
    }
    if (Array.isArray(parsed.data.hse)) {
      for (const item of parsed.data.hse) await tx.objectStore('hse').put(item);
    }
    if (Array.isArray(parsed.data.meetings)) {
      for (const item of parsed.data.meetings) await tx.objectStore('meetings').put(item);
    }
    if (Array.isArray(parsed.data.reports)) {
      for (const item of parsed.data.reports) await tx.objectStore('reports').put(item);
    }
    if (Array.isArray(parsed.data.materialInventory)) {
      for (const item of parsed.data.materialInventory) await tx.objectStore('materialInventory').put(item);
    }
    if (Array.isArray(parsed.data.manifests)) {
      for (const item of parsed.data.manifests) await tx.objectStore('manifests').put(item);
    }
    if (Array.isArray(parsed.data.sampleReceivings)) {
      for (const item of parsed.data.sampleReceivings) await tx.objectStore('sampleReceivings').put(item);
    }
    if (Array.isArray(parsed.data.testCatalog)) {
      for (const item of parsed.data.testCatalog) await tx.objectStore('testCatalog').put(item);
    }
    if (Array.isArray(parsed.data.testRequests)) {
      for (const item of parsed.data.testRequests) await tx.objectStore('testRequests').put(item);
    }
    if (Array.isArray(parsed.data.specRules)) {
      for (const item of parsed.data.specRules) await tx.objectStore('specRules').put(item);
    }
    if (Array.isArray(parsed.data.coaDocuments)) {
      for (const item of parsed.data.coaDocuments) await tx.objectStore('coaDocuments').put(item);
    }
    if (Array.isArray(parsed.data.coaNumberSequences)) {
      for (const item of parsed.data.coaNumberSequences) await tx.objectStore('coaNumberSequences').put(item);
    }
    if (Array.isArray(parsed.data.coaDistributionLogs)) {
      for (const item of parsed.data.coaDistributionLogs) await tx.objectStore('coaDistributionLogs').put(item);
    }
    if (Array.isArray(parsed.data.coaSettings)) {
      for (const item of parsed.data.coaSettings) await tx.objectStore('coaSettings').put(item);
    }
    if (Array.isArray(parsed.data.limsAuditLogs)) {
      for (const item of parsed.data.limsAuditLogs) await tx.objectStore('limsAuditLogs').put(item);
    }
    if (Array.isArray(parsed.data.qcSettings)) {
      for (const item of parsed.data.qcSettings) await tx.objectStore('qcSettings').put(item);
    }
    if (Array.isArray(parsed.data.qcAcceptanceCriteria)) {
      for (const item of parsed.data.qcAcceptanceCriteria) await tx.objectStore('qcAcceptanceCriteria').put(item);
    }
    if (Array.isArray(parsed.data.qcSamples)) {
      for (const item of parsed.data.qcSamples) await tx.objectStore('qcSamples').put(item);
    }
    if (Array.isArray(parsed.data.qcBatches)) {
      for (const item of parsed.data.qcBatches) await tx.objectStore('qcBatches').put(item);
    }
    if (Array.isArray(parsed.data.qcControlChartConfigs)) {
      for (const item of parsed.data.qcControlChartConfigs) await tx.objectStore('qcControlChartConfigs').put(item);
    }
    if (Array.isArray(parsed.data.qcProficiencyTests)) {
      for (const item of parsed.data.qcProficiencyTests) await tx.objectStore('qcProficiencyTests').put(item);
    }
    const v9Stores = [
      'qmsAudits',
      'qmsRisks',
      'qmsReviews',
      'controlledDocuments',
      'deviations',
      'operationalLogsheets',
      'samplingSchedules',
      'orgSites',
      'directoryUsers',
      'customRoles',
      'formTemplates',
      'workflowTemplates',
      'dashboardLayouts',
      'analyticsKpis',
      'analyticsReportTemplates',
      'analyticsFilterPresets',
      'analyticsSchedules',
      'analyticsHistory',
    ] as const;
    for (const storeName of v9Stores) {
      if (Array.isArray(parsed.data[storeName])) {
        for (const item of parsed.data[storeName]) await tx.objectStore(storeName).put(item);
      }
    }
    if (Array.isArray(parsed.data.profile) && parsed.data.profile.length > 0) {
      for (const item of parsed.data.profile) await tx.objectStore('profile').put(item);
    } else {
      await tx.objectStore('profile').put({ key: 'current', ...defaultUserProfile });
    }

    await tx.done;
    return { success: true, message: 'Data backup restored successfully' };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return { success: false, message: `Failed to import backup: ${errorMsg}` };
  }
}

export async function resetDatabaseToDefault(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    ['activities', 'followUps', 'labRecords', 'samplingPoints', 'labTemplates', 'equipment', 'hse', 'meetings', 'reports', 'profile'],
    'readwrite'
  );

  await Promise.all([
    tx.objectStore('activities').clear(),
    tx.objectStore('followUps').clear(),
    tx.objectStore('labRecords').clear(),
    tx.objectStore('samplingPoints').clear(),
    tx.objectStore('labTemplates').clear(),
    tx.objectStore('equipment').clear(),
    tx.objectStore('hse').clear(),
    tx.objectStore('meetings').clear(),
    tx.objectStore('reports').clear(),
    tx.objectStore('profile').clear(),
  ]);

  for (const a of sampleActivities) await tx.objectStore('activities').put(a);
  for (const f of sampleFollowUps) await tx.objectStore('followUps').put(processFollowUpStatus(f));
  for (const l of sampleLabRecords) await tx.objectStore('labRecords').put(l);
  for (const sp of sampleSamplingPoints) await tx.objectStore('samplingPoints').put(sp);
  for (const e of sampleEquipmentLogs) await tx.objectStore('equipment').put(e);
  for (const h of sampleHSEObservations) await tx.objectStore('hse').put(h);
  for (const m of sampleMeetings) await tx.objectStore('meetings').put(m);
  for (const r of sampleReports) await tx.objectStore('reports').put(r);
  await tx.objectStore('profile').put({ key: 'current', ...defaultUserProfile });

  await tx.done;
}
