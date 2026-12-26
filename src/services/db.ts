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

const DB_NAME = 'WorkHub_DB';
const DB_VERSION = 4;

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

export async function saveSamplingPoint(point: SamplingPointGroup): Promise<void> {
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
  ]);

  const backupObject = {
    appName: 'WorkHub',
    version: '2.2.0',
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
