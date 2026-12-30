import type { ComponentType } from 'react';
import {
  Activity,
  BarChart3,
  Beaker,
  Blocks,
  Boxes,
  Building2,
  CalendarClock,
  CheckSquare,
  ClipboardCheck,
  ClipboardList,
  FileBadge2,
  FileText,
  FlaskConical,
  FormInput,
  Gauge,
  GitBranch,
  History,
  LayoutDashboard,
  LayoutGrid,
  LineChart,
  Microscope,
  PackageCheck,
  Settings,
  ShieldAlert,
  ShieldCheck,
  TestTubes,
  UserCircle2,
  Users,
  Wrench,
  AlertOctagon,
  FileStack,
} from 'lucide-react';
import type { Language } from '../types';
import type { NavModule } from '../context/AppContext';

export type NavIconKey =
  | 'dashboard'
  | 'analytics'
  | 'daily-log'
  | 'action-tracker'
  | 'weekly-highlight'
  | 'meetings'
  | 'sample-management'
  | 'test-requests'
  | 'testing-analysis'
  | 'analytical-results'
  | 'qc-management'
  | 'coa'
  | 'equipment-instruments'
  | 'calibration'
  | 'chemical-reagents'
  | 'material-logistics'
  | 'quality-management'
  | 'document-control'
  | 'deviation-capa'
  | 'hse'
  | 'audit-trail'
  | 'equipment-maintenance'
  | 'operational-monitoring'
  | 'sampling-schedule'
  | 'organization-sites'
  | 'user-management'
  | 'module-config'
  | 'form-builder'
  | 'workflow-builder'
  | 'dashboard-builder'
  | 'user-profile'
  | 'settings';

export const NAV_ICON_MAP: Record<NavIconKey, ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  analytics: BarChart3,
  'daily-log': ClipboardList,
  'action-tracker': CheckSquare,
  'weekly-highlight': FileText,
  meetings: Users,
  'sample-management': PackageCheck,
  'test-requests': ClipboardCheck,
  'testing-analysis': FlaskConical,
  'analytical-results': LineChart,
  'qc-management': ShieldCheck,
  coa: FileBadge2,
  'equipment-instruments': Microscope,
  calibration: Gauge,
  'chemical-reagents': Beaker,
  'material-logistics': Boxes,
  'quality-management': TestTubes,
  'document-control': FileStack,
  'deviation-capa': AlertOctagon,
  hse: ShieldAlert,
  'audit-trail': History,
  'equipment-maintenance': Wrench,
  'operational-monitoring': Activity,
  'sampling-schedule': CalendarClock,
  'organization-sites': Building2,
  'user-management': Users,
  'module-config': Blocks,
  'form-builder': FormInput,
  'workflow-builder': GitBranch,
  'dashboard-builder': LayoutGrid,
  'user-profile': UserCircle2,
  settings: Settings,
};

export type NavGroupId =
  | 'overview'
  | 'work-management'
  | 'laboratory-management'
  | 'laboratory-resources'
  | 'quality-compliance'
  | 'asset-operations'
  | 'system-administration';

export type ModuleImplementationStatus = 'production' | 'foundation';

export interface NavGroupConfig {
  id: NavGroupId;
  labelId: string;
  labelEn: string;
  order: number;
  visible: boolean;
  defaultCollapsed?: boolean;
}

export interface NavItemConfig {
  /** Unique navigation item ID (never reused across groups) */
  id: string;
  /** Localized display labels */
  labelId: string;
  labelEn: string;
  /** Header breadcrumb title */
  titleId: string;
  titleEn: string;
  /** Serializable icon key resolved via NAV_ICON_MAP */
  iconKey: NavIconKey;
  /** Valid destination route in AppContext NavModule */
  route: NavModule;
  /** Parent group ID */
  groupId: NavGroupId;
  /** Required granular RBAC permission key (previewed locally; enforced server-side once auth backend is active) */
  requiredPermission: string;
  /** Logical platform module identifier for license/module toggling */
  moduleId: string;
  /** Default visibility status */
  visible: boolean;
  /** Sort order within parent group */
  order: number;
  /** True only for existing production CRUD modules; false for foundation pages */
  isImplemented: boolean;
  /** Explicit implementation tier shown in Module Configuration and foundation banners */
  implementationStatus: ModuleImplementationStatus;
  /** Locked modules cannot be hidden in Module Configuration to prevent lockout */
  lockedVisible?: boolean;
  /** Optional parent route when this item extends an existing system without duplicating data */
  linkedExistingRoute?: NavModule;
}

export interface RolePermissionPreset {
  id: string;
  labelId: string;
  labelEn: string;
  descriptionId: string;
  descriptionEn: string;
  permissions: readonly string[];
}

/**
 * Local permission presets for client-side navigation visibility preview.
 * Real authorization requires server-side authentication and RBAC enforcement.
 */
export const ROLE_PERMISSION_PRESETS: readonly RolePermissionPreset[] = [
  {
    id: 'platform_admin',
    labelId: 'Administrator Platform (Akses Penuh)',
    labelEn: 'Platform Admin (Full Access)',
    descriptionId: 'Menampilkan seluruh 7 grup dan 31 modul.',
    descriptionEn: 'Displays all 7 groups and 31 modules.',
    permissions: ['*'],
  },
  {
    id: 'lab_manager',
    labelId: 'Manajer Laboratorium',
    labelEn: 'Laboratory Manager',
    descriptionId: 'Akses Overview, Work, Lab Management, Resources, Quality, dan Operasional.',
    descriptionEn: 'Access to Overview, Work, Lab Management, Resources, Quality, and Operations.',
    permissions: [
      'core.dashboard.view',
      'analytics.reports.view',
      'work.*',
      'lims.*',
      'resources.*',
      'quality.*',
      'compliance.audit.view',
      'safety.hse.view',
      'asset.equipment.view',
      'ops.*',
      'admin.settings.manage',
    ],
  },
  {
    id: 'reviewer',
    labelId: 'Technical Reviewer',
    labelEn: 'Technical Reviewer',
    descriptionId: 'Memverifikasi kebenaran teknis hasil uji dan mengelola spesifikasi tanpa persetujuan akhir.',
    descriptionEn: 'Verifies technical correctness of results and manages specs without final manager approval.',
    permissions: [
      'core.dashboard.view',
      'lims.samples.view',
      'lims.requests.view',
      'lims.testing.view',
      'lims.results.view',
      'lims.results.review',
      'lims.results.spec.manage',
      'lims.qc.view',
      'lims.qc.review',
      'lims.qc.criteria.manage',
      'lims.coa.view',
      'resources.instruments.view',
      'resources.calibration.view',
      'compliance.audit.view',
      'admin.settings.manage',
    ],
  },
  {
    id: 'analyst',
    labelId: 'Analis / Teknisi Lab',
    labelEn: 'Lab Analyst / Technician',
    descriptionId: 'Fokus sampel, pengujian, pengajuan hasil analisis, QC, dan reagen.',
    descriptionEn: 'Focused on samples, testing, submitting analytical results, QC, and reagents.',
    permissions: [
      'core.dashboard.view',
      'work.daily_log.view',
      'work.action_tracker.view',
      'lims.samples.view',
      'lims.requests.view',
      'lims.testing.view',
      'lims.results.view',
      'lims.results.submit',
      'lims.results.revise',
      'lims.results.attach',
      'lims.qc.view',
      'lims.qc.create',
      'lims.qc.submit',
      'lims.coa.view',
      'lims.coa.generate',
      'resources.chemicals.view',
      'resources.material.view',
      'ops.sampling_schedule.view',
      'admin.settings.manage',
    ],
  },
  {
    id: 'hse_officer',
    labelId: 'Petugas HSE & Compliance',
    labelEn: 'HSE & Compliance Officer',
    descriptionId: 'Fokus keselamatan, kualitas, dokumen, CAPA, dan audit trail.',
    descriptionEn: 'Focused on safety, quality, document control, CAPA, and audit trail.',
    permissions: [
      'core.dashboard.view',
      'analytics.reports.view',
      'work.daily_log.view',
      'work.action_tracker.view',
      'work.meetings.view',
      'quality.*',
      'safety.hse.view',
      'compliance.audit.view',
      'admin.settings.manage',
    ],
  },
  {
    id: 'maintenance_engineer',
    labelId: 'Engineer Aset & Maintenance',
    labelEn: 'Asset & Maintenance Engineer',
    descriptionId: 'Fokus peralatan, kalibrasi, pemeliharaan, dan monitoring operasional.',
    descriptionEn: 'Focused on equipment, calibration, maintenance, and operational monitoring.',
    permissions: [
      'core.dashboard.view',
      'work.daily_log.view',
      'work.action_tracker.view',
      'resources.instruments.view',
      'resources.calibration.view',
      'resources.material.view',
      'asset.equipment.view',
      'ops.monitoring.view',
      'safety.hse.view',
      'admin.settings.manage',
    ],
  },
  {
    id: 'viewer',
    labelId: 'Viewer (Ringkasan & Laporan)',
    labelEn: 'Viewer (Summary & Reports)',
    descriptionId: 'Hanya menampilkan dashboard, analitik, dan highlight mingguan.',
    descriptionEn: 'Shows dashboard, analytics, and weekly highlights only.',
    permissions: [
      'core.dashboard.view',
      'analytics.reports.view',
      'work.weekly_highlight.view',
      'lims.requests.view',
      'lims.results.view',
      'lims.coa.view',
      'admin.settings.manage',
    ],
  },
] as const;

/**
 * Per-organization navigation customization contract.
 * One organization's profile is strictly isolated by organizationId and
 * never affects another organization.
 */
export interface TenantNavGroupOverride {
  labelId?: string;
  labelEn?: string;
  order?: number;
  visible?: boolean;
}

export interface TenantNavItemOverride {
  labelId?: string;
  labelEn?: string;
  groupId?: NavGroupId;
  order?: number;
  visible?: boolean;
  requiredRoles?: string[];
}

export interface TenantNavigationProfile {
  organizationId: string;
  /** Optional active role preset ID for local permission-based visibility preview */
  previewRoleId?: string;
  enabledModules?: string[];
  groups?: Partial<Record<NavGroupId, TenantNavGroupOverride>>;
  items?: Record<string, TenantNavItemOverride>;
  updatedAt?: string;
}

export interface ResolvedNavItem {
  id: string;
  label: string;
  title: string;
  iconKey: NavIconKey;
  icon: ComponentType<{ className?: string }>;
  route: NavModule;
  groupId: NavGroupId;
  requiredPermission: string;
  moduleId: string;
  order: number;
  isImplemented: boolean;
  implementationStatus: ModuleImplementationStatus;
  linkedExistingRoute?: NavModule;
}

export interface ResolvedNavGroup {
  id: NavGroupId;
  label: string;
  order: number;
  defaultCollapsed: boolean;
  items: ResolvedNavItem[];
}

/**
 * Default local organization identifier until multi-tenant backend authentication is enabled.
 */
export const DEFAULT_ORGANIZATION_ID = 'local-default-org';

/**
 * Browser event emitted whenever local navigation overrides change so Sidebar & Header stay in sync.
 */
export const NAV_CONFIG_UPDATED_EVENT = 'workhub:nav-config-updated';

/**
 * Centralized Platform Group Registry (7 Enterprise Groups)
 */
export const PLATFORM_NAV_GROUPS: readonly NavGroupConfig[] = [
  {
    id: 'overview',
    labelId: 'Overview',
    labelEn: 'Overview',
    order: 10,
    visible: true,
  },
  {
    id: 'work-management',
    labelId: 'Work Management',
    labelEn: 'Work Management',
    order: 20,
    visible: true,
  },
  {
    id: 'laboratory-management',
    labelId: 'Laboratory Management',
    labelEn: 'Laboratory Management',
    order: 30,
    visible: true,
  },
  {
    id: 'laboratory-resources',
    labelId: 'Laboratory Resources',
    labelEn: 'Laboratory Resources',
    order: 40,
    visible: true,
  },
  {
    id: 'quality-compliance',
    labelId: 'Quality & Compliance',
    labelEn: 'Quality & Compliance',
    order: 50,
    visible: true,
  },
  {
    id: 'asset-operations',
    labelId: 'Asset & Operations',
    labelEn: 'Asset & Operations',
    order: 60,
    visible: true,
  },
  {
    id: 'system-administration',
    labelId: 'System Administration',
    labelEn: 'System Administration',
    order: 70,
    visible: true,
  },
] as const;

/**
 * Centralized Platform Navigation Registry (7 Groups · 31 Modules)
 *
 * Rules enforced here:
 * - All 11 existing production modules keep their exact original route IDs (zero duplicates).
 * - All 20 new platform modules have valid foundation page routes with explicit
 *   implementationStatus: 'foundation' and zero fabricated data.
 * - Extensions for Sample, Equipment, and Material link back to the single source of truth
 *   without creating duplicate CRUD databases.
 */
export const PLATFORM_NAV_ITEMS: readonly NavItemConfig[] = [
  // 1. OVERVIEW (2)
  {
    id: 'nav-dashboard',
    labelId: 'Dashboard',
    labelEn: 'Dashboard',
    titleId: 'Dashboard Operasional',
    titleEn: 'Laboratory & Operations Dashboard',
    iconKey: 'dashboard',
    route: 'dashboard',
    groupId: 'overview',
    requiredPermission: 'core.dashboard.view',
    moduleId: 'core_dashboard',
    visible: true,
    order: 10,
    isImplemented: true,
    implementationStatus: 'production',
    lockedVisible: true,
  },
  {
    id: 'nav-analytics-reports',
    labelId: 'Analytics & Reports',
    labelEn: 'Analytics & Reports',
    titleId: 'Analytics & Reports',
    titleEn: 'Analytics & Reports',
    iconKey: 'analytics',
    route: 'analytics-reports',
    groupId: 'overview',
    requiredPermission: 'analytics.reports.view',
    moduleId: 'analytics_reports',
    visible: true,
    order: 20,
    isImplemented: true,
    implementationStatus: 'production',
  },

  // 2. WORK MANAGEMENT (4)
  {
    id: 'nav-daily-log',
    labelId: 'Daily Work Log',
    labelEn: 'Daily Work Log',
    titleId: 'Daily Work Log',
    titleEn: 'Daily Work Log',
    iconKey: 'daily-log',
    route: 'daily-log',
    groupId: 'work-management',
    requiredPermission: 'work.daily_log.view',
    moduleId: 'work_daily_log',
    visible: true,
    order: 10,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-action-tracker',
    labelId: 'Action Tracker',
    labelEn: 'Action Tracker',
    titleId: 'Action Tracker',
    titleEn: 'Action Tracker',
    iconKey: 'action-tracker',
    route: 'follow-up',
    groupId: 'work-management',
    requiredPermission: 'work.action_tracker.view',
    moduleId: 'work_action_tracker',
    visible: true,
    order: 20,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-weekly-highlight',
    labelId: 'Weekly Highlight',
    labelEn: 'Weekly Highlight',
    titleId: 'Weekly Highlight',
    titleEn: 'Weekly Highlight',
    iconKey: 'weekly-highlight',
    route: 'weekly-highlight',
    groupId: 'work-management',
    requiredPermission: 'work.weekly_highlight.view',
    moduleId: 'work_weekly_highlight',
    visible: true,
    order: 30,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-meetings',
    labelId: 'Meetings & MoM',
    labelEn: 'Meetings & MoM',
    titleId: 'Meetings & MoM',
    titleEn: 'Meetings & MoM',
    iconKey: 'meetings',
    route: 'meetings',
    groupId: 'work-management',
    requiredPermission: 'work.meetings.view',
    moduleId: 'work_meetings',
    visible: true,
    order: 40,
    isImplemented: true,
    implementationStatus: 'production',
  },

  // 3. LABORATORY MANAGEMENT
  {
    id: 'nav-sample-management',
    labelId: 'Sample Management',
    labelEn: 'Sample Management',
    titleId: 'Sample Management',
    titleEn: 'Sample Management',
    iconKey: 'sample-management',
    route: 'sample-receiving',
    groupId: 'laboratory-management',
    requiredPermission: 'lims.samples.view',
    moduleId: 'lims_samples',
    visible: true,
    order: 10,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-test-requests',
    labelId: 'Test Requests',
    labelEn: 'Test Requests',
    titleId: 'Test Requests',
    titleEn: 'Test Requests',
    iconKey: 'test-requests',
    route: 'test-requests',
    groupId: 'laboratory-management',
    requiredPermission: 'lims.requests.view',
    moduleId: 'lims_test_requests',
    visible: false,
    order: 20,
    isImplemented: true,
    implementationStatus: 'production',
    linkedExistingRoute: 'sample-receiving',
  },
  {
    id: 'nav-testing-analysis',
    labelId: 'Testing & Analysis',
    labelEn: 'Testing & Analysis',
    titleId: 'Lab & Monitoring',
    titleEn: 'Testing & Analysis',
    iconKey: 'testing-analysis',
    route: 'lab-monitoring',
    groupId: 'laboratory-management',
    requiredPermission: 'lims.testing.view',
    moduleId: 'lims_testing',
    visible: true,
    order: 30,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-analytical-results',
    labelId: 'Analytical Results',
    labelEn: 'Analytical Results',
    titleId: 'Analytical Results',
    titleEn: 'Analytical Results',
    iconKey: 'analytical-results',
    route: 'analytical-results',
    groupId: 'laboratory-management',
    requiredPermission: 'lims.results.view',
    moduleId: 'lims_results',
    visible: true,
    order: 40,
    isImplemented: true,
    implementationStatus: 'production',
    linkedExistingRoute: 'lab-monitoring',
  },
  {
    id: 'nav-coa',
    labelId: 'Certificate of Analysis',
    labelEn: 'Certificate of Analysis',
    titleId: 'Certificate of Analysis',
    titleEn: 'Certificate of Analysis',
    iconKey: 'coa',
    route: 'certificate-of-analysis',
    groupId: 'laboratory-management',
    requiredPermission: 'lims.coa.view',
    moduleId: 'lims_coa',
    visible: true,
    order: 50,
    isImplemented: true,
    implementationStatus: 'production',
    linkedExistingRoute: 'analytical-results',
  },
  {
    id: 'nav-qc-management',
    labelId: 'QC Management',
    labelEn: 'QC Management',
    titleId: 'QC Management',
    titleEn: 'QC Management',
    iconKey: 'qc-management',
    route: 'qc-management',
    groupId: 'laboratory-management',
    requiredPermission: 'lims.qc.view',
    moduleId: 'lims_qc',
    visible: true,
    order: 60,
    isImplemented: true,
    implementationStatus: 'production',
    linkedExistingRoute: 'lab-monitoring',
  },

  // 4. LABORATORY RESOURCES (4)
  {
    id: 'nav-equipment-instruments',
    labelId: 'Equipment & Instruments',
    labelEn: 'Equipment & Instruments',
    titleId: 'Equipment & Instruments',
    titleEn: 'Equipment & Instruments',
    iconKey: 'equipment-instruments',
    route: 'equipment-instruments',
    groupId: 'laboratory-resources',
    requiredPermission: 'resources.instruments.view',
    moduleId: 'resources_instruments',
    visible: true,
    order: 10,
    isImplemented: true,
    implementationStatus: 'production',
    linkedExistingRoute: 'equipment',
  },
  {
    id: 'nav-calibration-management',
    labelId: 'Calibration Management',
    labelEn: 'Calibration Management',
    titleId: 'Calibration Management',
    titleEn: 'Calibration Management',
    iconKey: 'calibration',
    route: 'calibration-management',
    groupId: 'laboratory-resources',
    requiredPermission: 'resources.calibration.view',
    moduleId: 'resources_calibration',
    visible: true,
    order: 20,
    isImplemented: true,
    implementationStatus: 'production',
    linkedExistingRoute: 'equipment',
  },
  {
    id: 'nav-chemical-reagents',
    labelId: 'Chemical & Reagents',
    labelEn: 'Chemical & Reagents',
    titleId: 'Chemical & Reagents',
    titleEn: 'Chemical & Reagents',
    iconKey: 'chemical-reagents',
    route: 'chemical-reagents',
    groupId: 'laboratory-resources',
    requiredPermission: 'resources.chemicals.view',
    moduleId: 'resources_chemicals',
    visible: true,
    order: 30,
    isImplemented: true,
    implementationStatus: 'production',
    linkedExistingRoute: 'material-inventory',
  },
  {
    id: 'nav-material-logistics',
    labelId: 'Material & Logistics',
    labelEn: 'Material & Logistics',
    titleId: 'Material & Logistics',
    titleEn: 'Material & Logistics',
    iconKey: 'material-logistics',
    route: 'material-inventory',
    groupId: 'laboratory-resources',
    requiredPermission: 'resources.material.view',
    moduleId: 'resources_material',
    visible: true,
    order: 40,
    isImplemented: true,
    implementationStatus: 'production',
  },

  // 5. QUALITY & COMPLIANCE (5)
  {
    id: 'nav-quality-management',
    labelId: 'Quality Management',
    labelEn: 'Quality Management',
    titleId: 'Quality Management',
    titleEn: 'Quality Management',
    iconKey: 'quality-management',
    route: 'quality-management',
    groupId: 'quality-compliance',
    requiredPermission: 'quality.qms.view',
    moduleId: 'quality_management',
    visible: true,
    order: 10,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-document-control',
    labelId: 'Document Control',
    labelEn: 'Document Control',
    titleId: 'Document Control',
    titleEn: 'Document Control',
    iconKey: 'document-control',
    route: 'document-control',
    groupId: 'quality-compliance',
    requiredPermission: 'quality.documents.view',
    moduleId: 'quality_documents',
    visible: true,
    order: 20,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-deviation-capa',
    labelId: 'Deviation & CAPA',
    labelEn: 'Deviation & CAPA',
    titleId: 'Deviation & CAPA',
    titleEn: 'Deviation & CAPA',
    iconKey: 'deviation-capa',
    route: 'deviation-capa',
    groupId: 'quality-compliance',
    requiredPermission: 'quality.capa.view',
    moduleId: 'quality_capa',
    visible: true,
    order: 30,
    isImplemented: true,
    implementationStatus: 'production',
    linkedExistingRoute: 'follow-up',
  },
  {
    id: 'nav-hse-safety',
    labelId: 'HSE & Safety',
    labelEn: 'HSE & Safety',
    titleId: 'HSE & Safety',
    titleEn: 'HSE & Safety',
    iconKey: 'hse',
    route: 'hse',
    groupId: 'quality-compliance',
    requiredPermission: 'safety.hse.view',
    moduleId: 'safety_hse',
    visible: true,
    order: 40,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-audit-trail',
    labelId: 'Audit Trail',
    labelEn: 'Audit Trail',
    titleId: 'Audit Trail',
    titleEn: 'Audit Trail',
    iconKey: 'audit-trail',
    route: 'audit-trail',
    groupId: 'quality-compliance',
    requiredPermission: 'compliance.audit.view',
    moduleId: 'compliance_audit',
    visible: true,
    order: 50,
    isImplemented: true,
    implementationStatus: 'production',
  },

  // 6. ASSET & OPERATIONS (3)
  {
    id: 'nav-equipment-maintenance',
    labelId: 'Equipment Maintenance',
    labelEn: 'Equipment Maintenance',
    titleId: 'Equipment & Maintenance',
    titleEn: 'Equipment Maintenance',
    iconKey: 'equipment-maintenance',
    route: 'equipment',
    groupId: 'asset-operations',
    requiredPermission: 'asset.equipment.view',
    moduleId: 'asset_equipment',
    visible: true,
    order: 10,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-operational-monitoring',
    labelId: 'Operational Monitoring',
    labelEn: 'Operational Monitoring',
    titleId: 'Operational Monitoring',
    titleEn: 'Operational Monitoring',
    iconKey: 'operational-monitoring',
    route: 'operational-monitoring',
    groupId: 'asset-operations',
    requiredPermission: 'ops.monitoring.view',
    moduleId: 'ops_monitoring',
    visible: true,
    order: 20,
    isImplemented: true,
    implementationStatus: 'production',
    linkedExistingRoute: 'daily-log',
  },
  {
    id: 'nav-sampling-schedule',
    labelId: 'Sampling Schedule',
    labelEn: 'Sampling Schedule',
    titleId: 'Sampling Schedule',
    titleEn: 'Sampling Schedule',
    iconKey: 'sampling-schedule',
    route: 'sampling-schedule',
    groupId: 'asset-operations',
    requiredPermission: 'ops.sampling_schedule.view',
    moduleId: 'ops_sampling_schedule',
    visible: true,
    order: 30,
    isImplemented: true,
    implementationStatus: 'production',
    linkedExistingRoute: 'lab-monitoring',
  },

  // 7. SYSTEM ADMINISTRATION (7)
  {
    id: 'nav-organization-sites',
    labelId: 'Organization & Sites',
    labelEn: 'Organization & Sites',
    titleId: 'Organization & Sites',
    titleEn: 'Organization & Sites',
    iconKey: 'organization-sites',
    route: 'organization-sites',
    groupId: 'system-administration',
    requiredPermission: 'admin.org.manage',
    moduleId: 'admin_organization',
    visible: true,
    order: 10,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-user-management',
    labelId: 'User Management',
    labelEn: 'User Management',
    titleId: 'User Management',
    titleEn: 'User Management',
    iconKey: 'user-management',
    route: 'user-management',
    groupId: 'system-administration',
    requiredPermission: 'admin.users.manage',
    moduleId: 'admin_users',
    visible: true,
    order: 20,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-module-config',
    labelId: 'Module Configuration',
    labelEn: 'Module Configuration',
    titleId: 'Module Configuration',
    titleEn: 'Module Configuration',
    iconKey: 'module-config',
    route: 'module-configuration',
    groupId: 'system-administration',
    requiredPermission: 'admin.modules.manage',
    moduleId: 'admin_modules',
    visible: true,
    order: 30,
    isImplemented: true,
    implementationStatus: 'production',
    lockedVisible: true,
  },
  {
    id: 'nav-form-builder',
    labelId: 'Form Builder',
    labelEn: 'Form Builder',
    titleId: 'Form Builder',
    titleEn: 'Form Builder',
    iconKey: 'form-builder',
    route: 'form-builder',
    groupId: 'system-administration',
    requiredPermission: 'admin.forms.manage',
    moduleId: 'admin_form_builder',
    visible: true,
    order: 40,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-workflow-builder',
    labelId: 'Workflow Builder',
    labelEn: 'Workflow Builder',
    titleId: 'Workflow Builder',
    titleEn: 'Workflow Builder',
    iconKey: 'workflow-builder',
    route: 'workflow-builder',
    groupId: 'system-administration',
    requiredPermission: 'admin.workflows.manage',
    moduleId: 'admin_workflow_builder',
    visible: true,
    order: 50,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-dashboard-builder',
    labelId: 'Dashboard Builder',
    labelEn: 'Dashboard Builder',
    titleId: 'Dashboard Builder',
    titleEn: 'Dashboard Builder',
    iconKey: 'dashboard-builder',
    route: 'dashboard-builder',
    groupId: 'system-administration',
    requiredPermission: 'admin.dashboards.manage',
    moduleId: 'admin_dashboard_builder',
    visible: true,
    order: 60,
    isImplemented: true,
    implementationStatus: 'production',
  },
  {
    id: 'nav-user-profile',
    labelId: 'Profil Pengguna',
    labelEn: 'User Profile',
    titleId: 'Profil Pengguna',
    titleEn: 'User Profile',
    iconKey: 'user-profile',
    route: 'profile',
    groupId: 'system-administration',
    requiredPermission: 'work.dashboard.view',
    moduleId: 'core_profile',
    visible: true,
    order: 65,
    isImplemented: true,
    implementationStatus: 'production',
    lockedVisible: true,
  },
  {
    id: 'nav-settings-backup',
    labelId: 'Settings & Backup',
    labelEn: 'Settings & Backup',
    titleId: 'Settings & Backup',
    titleEn: 'Settings & Backup',
    iconKey: 'settings',
    route: 'settings',
    groupId: 'system-administration',
    requiredPermission: 'admin.settings.manage',
    moduleId: 'core_settings',
    visible: true,
    order: 70,
    isImplemented: true,
    implementationStatus: 'production',
    lockedVisible: true,
  },
] as const;

/**
 * Checks whether a user permission set satisfies a required menu permission.
 * Supports exact match, wildcard '*', and prefix wildcard (e.g. 'lims.*').
 */
export function hasNavPermission(
  userPermissions: readonly string[] | undefined,
  requiredPermission: string
): boolean {
  if (!userPermissions) return true;
  if (userPermissions.includes('*') || userPermissions.includes(requiredPermission)) {
    return true;
  }
  return userPermissions.some(
    (perm) => perm.endsWith('.*') && requiredPermission.startsWith(perm.slice(0, -1))
  );
}

/**
 * Resolves the active permission list from a tenant profile's preview role preset.
 * Defaults to full visibility ('*') until server-side RBAC is connected.
 */
export function getActivePreviewPermissions(
  tenantProfile?: TenantNavigationProfile
): readonly string[] {
  const roleId = tenantProfile?.previewRoleId || 'platform_admin';
  const preset = ROLE_PERMISSION_PRESETS.find((r) => r.id === roleId);
  return preset ? preset.permissions : ['*'];
}

/**
 * Reads an organization-isolated navigation override profile from localStorage
 * until centralized backend configuration storage is active.
 */
export function loadLocalTenantNavProfile(
  organizationId: string = DEFAULT_ORGANIZATION_ID
): TenantNavigationProfile | undefined {
  try {
    const raw = localStorage.getItem(`workhub_nav_config_${organizationId}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as TenantNavigationProfile;
    if (parsed && parsed.organizationId === organizationId) {
      return parsed;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

/**
 * Persists an organization-isolated navigation override profile to localStorage
 * and broadcasts NAV_CONFIG_UPDATED_EVENT so Sidebar and Header update immediately.
 */
export function saveLocalTenantNavProfile(profile: TenantNavigationProfile): void {
  const scoped: TenantNavigationProfile = {
    ...profile,
    updatedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(
      `workhub_nav_config_${scoped.organizationId}`,
      JSON.stringify(scoped)
    );
    window.dispatchEvent(new CustomEvent(NAV_CONFIG_UPDATED_EVENT, { detail: scoped }));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Clears local navigation overrides for the specified organization.
 */
export function resetLocalTenantNavProfile(
  organizationId: string = DEFAULT_ORGANIZATION_ID
): void {
  try {
    localStorage.removeItem(`workhub_nav_config_${organizationId}`);
    window.dispatchEvent(
      new CustomEvent(NAV_CONFIG_UPDATED_EVENT, { detail: { organizationId } })
    );
  } catch {
    // Ignore storage errors
  }
}

export interface ResolveNavigationOptions {
  language: Language;
  organizationId?: string;
  userPermissions?: readonly string[];
  userRoles?: readonly string[];
  enabledModules?: readonly string[];
  tenantProfile?: TenantNavigationProfile;
  /** Defaults to true so all 31 target platform routes are visibly rendered */
  includeFoundations?: boolean;
}

/**
 * Resolves the active navigation tree from centralized configuration,
 * strictly enforcing:
 * 1. Every resolved item has a unique, valid route destination (zero duplicates).
 * 2. Tenant overrides apply ONLY when organizationId matches (strict isolation).
 * 3. Module enablement & RBAC permissions filter visible items (lockedVisible items stay accessible).
 * 4. Empty groups are automatically hidden.
 */
export function resolveTenantNavigation(
  options: ResolveNavigationOptions
): ResolvedNavGroup[] {
  const {
    language,
    organizationId = DEFAULT_ORGANIZATION_ID,
    userPermissions,
    userRoles,
    enabledModules,
    tenantProfile,
    includeFoundations = true,
  } = options;

  // Strictly isolate overrides to the matching organizationId
  const scopedProfile =
    tenantProfile && tenantProfile.organizationId === organizationId
      ? tenantProfile
      : undefined;

  const effectivePermissions =
    userPermissions ?? getActivePreviewPermissions(scopedProfile);
  const effectiveEnabledModules = enabledModules ?? scopedProfile?.enabledModules;
  const seenRoutes = new Set<NavModule>();

  const groupsMap = new Map<
    NavGroupId,
    { config: NavGroupConfig; label: string; order: number; visible: boolean; items: ResolvedNavItem[] }
  >();

  for (const g of PLATFORM_NAV_GROUPS) {
    const override = scopedProfile?.groups?.[g.id];
    groupsMap.set(g.id, {
      config: g,
      label:
        language === 'id'
          ? override?.labelId ?? g.labelId
          : override?.labelEn ?? g.labelEn,
      order: override?.order ?? g.order,
      visible: override?.visible ?? g.visible,
      items: [],
    });
  }

  for (const item of PLATFORM_NAV_ITEMS) {
    if (!includeFoundations && !item.isImplemented) continue;
    // Test Requests is consolidated into Sample Management (route kept for deep-links)
    if (item.id === 'nav-test-requests') continue;
    if (seenRoutes.has(item.route)) continue;

    const itemOverride = scopedProfile?.items?.[item.id];
    const isVisible = item.lockedVisible ? true : (itemOverride?.visible ?? item.visible);
    if (!isVisible) continue;

    // Module enablement check (for tenant-level module toggles)
    if (
      !item.lockedVisible &&
      effectiveEnabledModules &&
      !effectiveEnabledModules.includes('*') &&
      !effectiveEnabledModules.includes(item.moduleId)
    ) {
      continue;
    }

    // RBAC permission check (locked items stay accessible so admins never lock themselves out)
    if (
      !item.lockedVisible &&
      !hasNavPermission(effectivePermissions, item.requiredPermission)
    ) {
      continue;
    }

    // Optional tenant role restriction check
    if (
      !item.lockedVisible &&
      itemOverride?.requiredRoles &&
      itemOverride.requiredRoles.length > 0 &&
      userRoles &&
      !itemOverride.requiredRoles.some((r) => userRoles.includes(r))
    ) {
      continue;
    }

    const targetGroupId = itemOverride?.groupId ?? item.groupId;
    const groupBucket = groupsMap.get(targetGroupId);
    if (!groupBucket || !groupBucket.visible) continue;

    seenRoutes.add(item.route);

    groupBucket.items.push({
      id: item.id,
      label:
        language === 'id'
          ? itemOverride?.labelId ?? item.labelId
          : itemOverride?.labelEn ?? item.labelEn,
      title:
        language === 'id'
          ? itemOverride?.labelId ?? item.titleId
          : itemOverride?.labelEn ?? item.titleEn,
      iconKey: item.iconKey,
      icon: NAV_ICON_MAP[item.iconKey] ?? LayoutDashboard,
      route: item.route,
      groupId: targetGroupId,
      requiredPermission: item.requiredPermission,
      moduleId: item.moduleId,
      order: itemOverride?.order ?? item.order,
      isImplemented: item.isImplemented,
      implementationStatus: item.implementationStatus,
      linkedExistingRoute: item.linkedExistingRoute,
    });
  }

  return Array.from(groupsMap.values())
    .filter((g) => g.visible && g.items.length > 0)
    .sort((a, b) => a.order - b.order)
    .map((g) => {
      const sorted = [...g.items].sort((a, b) => a.order - b.order);
      // Enforce V2.0 LIMS workflow invariant: QC Management always appears below Certificate of Analysis
      if (g.config.id === 'laboratory-management') {
        const coaIdx = sorted.findIndex((i) => i.id === 'nav-coa');
        const qcIdx = sorted.findIndex((i) => i.id === 'nav-qc-management');
        if (coaIdx > -1 && qcIdx > -1 && qcIdx < coaIdx) {
          const [qcItem] = sorted.splice(qcIdx, 1);
          sorted.splice(coaIdx, 0, qcItem);
        }
      }
      return {
        id: g.config.id,
        label: g.label,
        order: g.order,
        defaultCollapsed: Boolean(g.config.defaultCollapsed),
        items: sorted,
      };
    });
}

/**
 * Resolves breadcrumb group & module title for the currently active route,
 * keeping Header breadcrumbs synchronized with the centralized navigation config.
 */
export function getNavBreadcrumbForRoute(
  route: NavModule,
  language: Language,
  organizationId: string = DEFAULT_ORGANIZATION_ID,
  tenantProfile?: TenantNavigationProfile
): { groupLabel: string; moduleTitle: string } {
  const groups = resolveTenantNavigation({
    language,
    organizationId,
    tenantProfile,
  });

  for (const g of groups) {
    const found = g.items.find((item) => item.route === route);
    if (found) {
      return {
        groupLabel: g.label,
        moduleTitle: found.title,
      };
    }
  }

  // Fallback directly to canonical config even if item is hidden via override
  const rawItem = PLATFORM_NAV_ITEMS.find((item) => item.route === route);
  if (rawItem) {
    const rawGroup = PLATFORM_NAV_GROUPS.find((g) => g.id === rawItem.groupId);
    return {
      groupLabel: rawGroup
        ? language === 'id'
          ? rawGroup.labelId
          : rawGroup.labelEn
        : 'WorkHub',
      moduleTitle: language === 'id' ? rawItem.titleId : rawItem.titleEn,
    };
  }

  return {
    groupLabel: 'Overview',
    moduleTitle: 'Dashboard',
  };
}
