import {
  EquipmentRecord,
  FollowUpRecord,
  FollowUpStatus,
  Language,
  SamplingPointGroup,
} from '../types';
import type { NavModule } from '../context/AppContext';

export function formatLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayDateStr(): string {
  return formatLocalDateStr(new Date());
}

export function isFollowUpClosed(status: FollowUpStatus): boolean {
  return status === 'Completed' || status === 'Cancelled';
}

/**
 * Automatically determines whether an Action Tracker record is overdue.
 * Completed and Cancelled items are NEVER marked as Overdue.
 */
export function isFollowUpOverdue(
  fu: Pick<FollowUpRecord, 'status' | 'dueDate'>,
  todayStr: string = getTodayDateStr()
): boolean {
  if (isFollowUpClosed(fu.status)) return false;
  if (fu.dueDate && fu.dueDate < todayStr) return true;
  return fu.status === 'Overdue';
}

export function getEffectiveFollowUpStatus(
  fu: Pick<FollowUpRecord, 'status' | 'dueDate'>,
  todayStr: string = getTodayDateStr()
): FollowUpStatus {
  if (isFollowUpOverdue(fu, todayStr)) return 'Overdue';
  if (fu.status === 'Overdue' && fu.dueDate && fu.dueDate >= todayStr) {
    return 'Open';
  }
  return fu.status;
}

export function getFollowUpStatusLabel(
  status: FollowUpStatus,
  language: Language
): string {
  switch (status) {
    case 'Open':
      return language === 'id' ? 'Belum Dimulai' : 'Not Started';
    case 'In Progress':
      return language === 'id' ? 'Berjalan' : 'In Progress';
    case 'Pending':
      return language === 'id' ? 'Menunggu' : 'Pending';
    case 'Completed':
      return language === 'id' ? 'Selesai' : 'Completed';
    case 'Overdue':
      return language === 'id' ? 'Terlambat' : 'Overdue';
    case 'Cancelled':
      return language === 'id' ? 'Dibatalkan' : 'Cancelled';
  }
}

export function daysUntilDate(
  dateStr?: string,
  todayStr: string = getTodayDateStr()
): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`).getTime();
  const base = new Date(`${todayStr}T00:00:00`).getTime();
  if (Number.isNaN(target) || Number.isNaN(base)) return null;
  return Math.ceil((target - base) / (1000 * 60 * 60 * 24));
}

export type DerivedEquipmentOperationalStatus =
  | 'Operational'
  | 'Under Maintenance'
  | 'Out of Service'
  | 'Maintenance Due';

export function getEffectiveEquipmentOperationalStatus(
  eq: EquipmentRecord,
  todayStr: string = getTodayDateStr()
): DerivedEquipmentOperationalStatus {
  if (eq.operationalStatus) {
    // Auto-escalate Operational -> Maintenance Due if nextMaintenanceDate is past or within 14 days
    if (eq.operationalStatus === 'Operational' && eq.nextMaintenanceDate) {
      const days = daysUntilDate(eq.nextMaintenanceDate, todayStr);
      if (days !== null && days <= 14) return 'Maintenance Due';
    }
    return eq.operationalStatus;
  }

  // Backward-compatible mapping from legacy troubleshooting status
  if (eq.nextMaintenanceDate) {
    const days = daysUntilDate(eq.nextMaintenanceDate, todayStr);
    if (days !== null && days <= 14) return 'Maintenance Due';
  }
  if (eq.status === 'Awaiting Spares') return 'Out of Service';
  if (eq.status === 'Scheduled Overhaul' || eq.status === 'Under Observation') {
    return 'Under Maintenance';
  }
  return 'Operational';
}

export function isEquipmentMaintenanceDue(
  eq: EquipmentRecord,
  todayStr: string = getTodayDateStr()
): boolean {
  const days = daysUntilDate(eq.nextMaintenanceDate, todayStr);
  if (days !== null && days <= 14) return true;
  if (eq.calibrationStatus === 'Due Soon' || eq.calibrationStatus === 'Overdue') {
    return true;
  }
  return getEffectiveEquipmentOperationalStatus(eq, todayStr) === 'Maintenance Due';
}

export function getPendingLabApprovals(
  samplingPoints: SamplingPointGroup[]
): SamplingPointGroup[] {
  return samplingPoints.filter((sp) => {
    const wf = sp.approvals?.workflowStatus;
    return wf === 'Pending Review' || wf === 'Pending Approval';
  });
}

export interface ModuleMeta {
  id: NavModule;
  groupId: 'overview' | 'work' | 'lab' | 'asset' | 'safety' | 'admin';
  groupLabelId: string;
  groupLabelEn: string;
  labelId: string;
  labelEn: string;
  titleId: string;
  titleEn: string;
}

export const MODULE_META_MAP: Partial<Record<NavModule, ModuleMeta>> = {
  dashboard: {
    id: 'dashboard',
    groupId: 'overview',
    groupLabelId: 'Ringkasan',
    groupLabelEn: 'Overview',
    labelId: 'Dashboard',
    labelEn: 'Dashboard',
    titleId: 'Dashboard Operasional',
    titleEn: 'Operational Dashboard',
  },
  'daily-log': {
    id: 'daily-log',
    groupId: 'work',
    groupLabelId: 'Manajemen Kerja',
    groupLabelEn: 'Work Management',
    labelId: 'Daily Work Log',
    labelEn: 'Daily Work Log',
    titleId: 'Daily Work Log',
    titleEn: 'Daily Work Log',
  },
  'follow-up': {
    id: 'follow-up',
    groupId: 'work',
    groupLabelId: 'Manajemen Kerja',
    groupLabelEn: 'Work Management',
    labelId: 'Action Tracker',
    labelEn: 'Action Tracker',
    titleId: 'Action Tracker',
    titleEn: 'Action Tracker',
  },
  'weekly-highlight': {
    id: 'weekly-highlight',
    groupId: 'work',
    groupLabelId: 'Manajemen Kerja',
    groupLabelEn: 'Work Management',
    labelId: 'Weekly Highlight',
    labelEn: 'Weekly Highlight',
    titleId: 'Weekly Highlight',
    titleEn: 'Weekly Highlight',
  },
  meetings: {
    id: 'meetings',
    groupId: 'work',
    groupLabelId: 'Manajemen Kerja',
    groupLabelEn: 'Work Management',
    labelId: 'Meetings & MoM',
    labelEn: 'Meetings & MoM',
    titleId: 'Meetings & MoM',
    titleEn: 'Meetings & MoM',
  },
  'lab-monitoring': {
    id: 'lab-monitoring',
    groupId: 'lab',
    groupLabelId: 'Laboratorium',
    groupLabelEn: 'Laboratory Management',
    labelId: 'Lab & Monitoring',
    labelEn: 'Lab & Monitoring',
    titleId: 'Lab & Monitoring',
    titleEn: 'Lab & Monitoring',
  },
  'sample-receiving': {
    id: 'sample-receiving',
    groupId: 'lab',
    groupLabelId: 'Laboratorium',
    groupLabelEn: 'Laboratory Management',
    labelId: 'Sampel Register',
    labelEn: 'Sample Register',
    titleId: 'Sampel Register',
    titleEn: 'Sample Register',
  },
  'material-inventory': {
    id: 'material-inventory',
    groupId: 'lab',
    groupLabelId: 'Laboratorium',
    groupLabelEn: 'Laboratory Management',
    labelId: 'Material & Logistics',
    labelEn: 'Material & Logistics',
    titleId: 'Material & Logistics',
    titleEn: 'Material & Logistics',
  },
  equipment: {
    id: 'equipment',
    groupId: 'asset',
    groupLabelId: 'Aset & Pemeliharaan',
    groupLabelEn: 'Asset & Maintenance',
    labelId: 'Equipment & Maintenance',
    labelEn: 'Equipment & Maintenance',
    titleId: 'Equipment & Maintenance',
    titleEn: 'Equipment & Maintenance',
  },
  hse: {
    id: 'hse',
    groupId: 'safety',
    groupLabelId: 'K3 & Kepatuhan',
    groupLabelEn: 'Safety & Compliance',
    labelId: 'HSE & Safety',
    labelEn: 'HSE & Safety',
    titleId: 'HSE & Safety',
    titleEn: 'HSE & Safety',
  },
  profile: {
    id: 'profile',
    groupId: 'admin',
    groupLabelId: 'Administrasi Sistem',
    groupLabelEn: 'System Administration',
    labelId: 'Profil Pengguna',
    labelEn: 'User Profile',
    titleId: 'Profil Pengguna',
    titleEn: 'User Profile',
  },
  settings: {
    id: 'settings',
    groupId: 'admin',
    groupLabelId: 'Administrasi Sistem',
    groupLabelEn: 'System Administration',
    labelId: 'Settings & Backup',
    labelEn: 'Settings & Backup',
    titleId: 'Settings & Backup',
    titleEn: 'Settings & Backup',
  },
};
