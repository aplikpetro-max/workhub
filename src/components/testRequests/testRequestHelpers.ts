import {
  LabTemplate,
  SamplingPointGroup,
  TestCatalogItem,
  TestRequestAttachment,
  TestRequestCategory,
  TestRequestPriority,
  TestRequestRecord,
  TestRequestStatus,
} from '../../types';
import {
  DEFAULT_ORGANIZATION_ID,
  getActivePreviewPermissions,
  hasNavPermission,
  loadLocalTenantNavProfile,
} from '../../config/navigationConfig';
import { getTodayDateStr } from '../../utils/operations';

export const TEST_REQUEST_CATEGORIES: readonly TestRequestCategory[] = [
  'Chemical',
  'Physical',
  'Gas',
  'Water',
  'Oil & Condensate',
  'Environmental',
  'Microbiology',
  'Other',
] as const;

export const TEST_REQUEST_PRIORITIES: readonly TestRequestPriority[] = [
  'Routine',
  'Urgent',
  'Critical',
] as const;

export const TEST_REQUEST_STATUSES: readonly TestRequestStatus[] = [
  'Draft',
  'Submitted',
  'Accepted',
  'Assigned',
  'In Progress',
  'Completed',
  'On Hold',
  'Rejected',
  'Cancelled',
] as const;

export const PRIMARY_WORKFLOW_STEPS: readonly TestRequestStatus[] = [
  'Draft',
  'Submitted',
  'Accepted',
  'Assigned',
  'In Progress',
  'Completed',
] as const;

/**
 * Valid status transition rules enforced by the Test Requests workflow engine.
 */
export const ALLOWED_STATUS_TRANSITIONS: Record<TestRequestStatus, readonly TestRequestStatus[]> = {
  Draft: ['Submitted', 'Cancelled'],
  Submitted: ['Accepted', 'Rejected', 'On Hold', 'Cancelled'],
  Accepted: ['Assigned', 'On Hold', 'Rejected', 'Cancelled'],
  Assigned: ['In Progress', 'On Hold', 'Cancelled'],
  'In Progress': ['Completed', 'On Hold', 'Cancelled'],
  'On Hold': ['Submitted', 'Accepted', 'Assigned', 'In Progress', 'Rejected', 'Cancelled'],
  Completed: [],
  Rejected: ['Draft', 'Cancelled'],
  Cancelled: [],
};

export const STATUSES_REQUIRING_REMARKS: readonly TestRequestStatus[] = [
  'Rejected',
  'Cancelled',
  'On Hold',
];

export const DEFAULT_LAB_UNITS: readonly string[] = [
  'Internal Lab - Main',
  'Internal Lab - Offshore',
  'Internal Lab - Process',
  'External Lab - Intertek',
  'External Lab - Sucofindo',
  'External Lab - SGS',
] as const;

export interface TestRequestPermissionFlags {
  canView: boolean;
  canCreate: boolean;
  canManage: boolean;
  canManageCatalog: boolean;
  roleId: string;
}

export function getTestRequestPermissions(
  organizationId: string = DEFAULT_ORGANIZATION_ID
): TestRequestPermissionFlags {
  const profile = loadLocalTenantNavProfile(organizationId);
  const permissions = getActivePreviewPermissions(profile);
  return {
    canView: hasNavPermission(permissions, 'lims.requests.view'),
    canCreate: hasNavPermission(permissions, 'lims.requests.create'),
    canManage: hasNavPermission(permissions, 'lims.requests.manage'),
    canManageCatalog: hasNavPermission(permissions, 'lims.catalog.manage'),
    roleId: profile?.previewRoleId || 'platform_admin',
  };
}

/**
 * Generates sequential yearly request number e.g. TR-2026-0001
 */
export function generateNextRequestNo(existing: readonly TestRequestRecord[]): string {
  const year = new Date().getFullYear();
  const prefix = `TR-${year}-`;
  let maxSeq = 0;

  for (const r of existing) {
    if (r.requestNo.startsWith(prefix)) {
      const seq = parseInt(r.requestNo.slice(prefix.length), 10);
      if (!Number.isNaN(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function generateRequestId(requestNo: string): string {
  const clean = requestNo.replace(/[^A-Z0-9-]/gi, '');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${clean}-${rand}`;
}

export function generateCatalogCode(name: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .trim()
    .split(/\s+/)
    .map((w) => w.slice(0, 3).toUpperCase())
    .join('');
  return (cleaned || 'PARAM').slice(0, 10);
}

export function isTestRequestOverdue(
  record: TestRequestRecord,
  todayStr: string = getTodayDateStr()
): boolean {
  if (
    record.status === 'Completed' ||
    record.status === 'Cancelled' ||
    record.status === 'Rejected'
  ) {
    return false;
  }
  return Boolean(record.dueDate && record.dueDate < todayStr);
}

export function getStatusBadgeClasses(status: TestRequestStatus): string {
  switch (status) {
    case 'Draft':
      return 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300';
    case 'Submitted':
      return 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300';
    case 'Accepted':
      return 'bg-teal-50 dark:bg-teal-500/15 border-teal-200 dark:border-teal-500/30 text-teal-700 dark:text-teal-300';
    case 'Assigned':
      return 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300';
    case 'In Progress':
      return 'bg-blue-50 dark:bg-blue-500/15 border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-blue-300';
    case 'Completed':
      return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300';
    case 'On Hold':
      return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300';
    case 'Rejected':
      return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300';
    case 'Cancelled':
      return 'bg-zinc-100 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400';
  }
}

export function getPriorityBadgeClasses(priority: TestRequestPriority): string {
  switch (priority) {
    case 'Critical':
      return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300';
    case 'Urgent':
      return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300';
    default:
      return 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';
  }
}

function inferCategoryFromLabCategory(cat?: string): TestRequestCategory {
  switch (cat) {
    case 'Gas':
      return 'Gas';
    case 'Chemical':
      return 'Chemical';
    case 'Liquid':
    case 'WellTest':
      return 'Oil & Condensate';
    default:
      return 'Chemical';
  }
}

/**
 * Extracts unique test parameters from real existing Lab Templates and Sampling Points
 * so users can populate the Test Catalog master data from actual records (zero mock data).
 */
export function buildCatalogItemsFromExistingLabData(
  templates: readonly LabTemplate[],
  samplingPoints: readonly SamplingPointGroup[],
  existingCatalog: readonly TestCatalogItem[],
  organizationId: string = DEFAULT_ORGANIZATION_ID,
  siteId?: string
): TestCatalogItem[] {
  const existingKeys = new Set(
    existingCatalog.map((c) => `${c.name.trim().toLowerCase()}|${(c.method || '').trim().toLowerCase()}`)
  );
  const now = new Date().toISOString();
  const additions: TestCatalogItem[] = [];

  for (const tpl of templates) {
    for (const p of tpl.parameters) {
      const name = p.name?.trim();
      if (!name) continue;
      const key = `${name.toLowerCase()}|${(p.method || '').trim().toLowerCase()}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);

      additions.push({
        id: `TCAT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        organizationId,
        siteId,
        code: generateCatalogCode(name),
        name,
        category: inferCategoryFromLabCategory(tpl.category),
        method: p.method?.trim() || undefined,
        unit: p.unit?.trim() || '-',
        minSpec: p.minSpec,
        maxSpec: p.maxSpec,
        active: true,
        source: 'Lab Template',
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  for (const sp of samplingPoints) {
    for (const p of sp.parameters) {
      const name = p.name?.trim();
      if (!name) continue;
      const key = `${name.toLowerCase()}|${(p.method || '').trim().toLowerCase()}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);

      additions.push({
        id: `TCAT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        organizationId,
        siteId,
        code: generateCatalogCode(name),
        name,
        category: inferCategoryFromLabCategory(sp.category),
        method: p.method?.trim() || undefined,
        unit: p.unit?.trim() || '-',
        minSpec: p.minSpec,
        maxSpec: p.maxSpec,
        active: true,
        source: 'Sampling Point',
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  return additions;
}

export const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB limit for IndexedDB safety

export function readAttachmentFile(
  file: File,
  uploadedBy: string
): Promise<TestRequestAttachment> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_ATTACHMENT_BYTES) {
      reject(new Error(`File "${file.name}" exceeds the 2 MB limit.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        id: `ATT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl: String(reader.result || ''),
        uploadedBy,
        uploadedAt: new Date().toISOString(),
      });
    };
    reader.onerror = () => reject(new Error(`Failed to read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function exportTestRequestsToCSV(records: readonly TestRequestRecord[]): void {
  const headers = [
    'Request No',
    'Status',
    'Priority',
    'Category',
    'Sample Register No',
    'Sample ID',
    'Sampling Point',
    'Origin Facility',
    'Requester',
    'Department',
    'Assigned Lab',
    'Assigned Analyst',
    'Due Date',
    'Parameters Count',
    'Parameters',
    'Remarks',
    'Created At',
    'Updated At',
  ];

  const escape = (val: unknown) => {
    const str = val === undefined || val === null ? '' : String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };

  const rows = records.map((r) =>
    [
      r.requestNo,
      r.status,
      r.priority,
      r.category,
      r.sampleRegisterNo,
      r.sampleId,
      r.samplingPoint,
      r.originFacility,
      r.requesterName,
      r.requesterDepartment || '',
      r.assignedLab,
      r.assignedAnalyst || '',
      r.dueDate,
      r.parameters.length,
      r.parameters.map((p) => `${p.name}${p.method ? ` (${p.method})` : ''}`).join('; '),
      r.remarks || '',
      r.createdAt,
      r.updatedAt,
    ]
      .map(escape)
      .join(',')
  );

  const csv = [headers.map(escape).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `WorkHub_Test_Requests_${getTodayDateStr()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
