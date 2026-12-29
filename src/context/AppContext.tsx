import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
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
  Language,
  MaterialInventoryRecord,
  ManifestRecord,
  SampleReceivingRecord,
  TestCatalogItem,
  TestRequestRecord,
  SpecificationRule,
  CoaDocument,
  CoaDistributionLog,
  CoaTemplateSettings,
  LimsAuditLogEntry,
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
import { DEFAULT_ORGANIZATION_ID } from '../config/navigationConfig';
import * as dbService from '../services/db';
import type { SamplingRegistrationSyncResult } from '../services/labRegistrationSync';
import {
  isFollowUpOverdue,
  isEquipmentMaintenanceDue,
  getPendingLabApprovals,
  getTodayDateStr,
} from '../utils/operations';
import { isRecordExpired } from '../components/inventory/inventoryHelpers';

export type NavModule =
  // Existing production routes (preserved verbatim)
  | 'dashboard'
  | 'daily-log'
  | 'follow-up'
  | 'weekly-highlight'
  | 'lab-monitoring'
  | 'sample-receiving'
  | 'material-inventory'
  | 'equipment'
  | 'hse'
  | 'meetings'
  | 'profile'
  | 'settings'
  // New platform foundation routes
  | 'analytics-reports'
  | 'test-requests'
  | 'analytical-results'
  | 'qc-management'
  | 'certificate-of-analysis'
  | 'equipment-instruments'
  | 'calibration-management'
  | 'chemical-reagents'
  | 'quality-management'
  | 'document-control'
  | 'deviation-capa'
  | 'audit-trail'
  | 'operational-monitoring'
  | 'sampling-schedule'
  | 'organization-sites'
  | 'user-management'
  | 'module-configuration'
  | 'form-builder'
  | 'workflow-builder'
  | 'dashboard-builder';

export interface NotificationItem {
  id: string;
  type: 'critical' | 'warning' | 'info';
  title: string;
  message: string;
  targetModule: NavModule;
  timestamp: string;
  read: boolean;
}

interface AppContextType {
  theme: 'dark' | 'light';
  setTheme: (t: 'dark' | 'light') => void;
  toggleTheme: () => void;
  language: Language;
  setLanguage: (l: Language) => void;
  currentModule: NavModule;
  setCurrentModule: (m: NavModule) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (c: boolean) => void;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: (open: boolean) => void;

  // Global modals
  isQuickAddOpen: boolean;
  openQuickAdd: (defaultType?: 'activity' | 'followup' | 'lab' | 'equipment' | 'hse' | 'meeting') => void;
  closeQuickAdd: () => void;
  quickAddInitialType: 'activity' | 'followup' | 'lab' | 'equipment' | 'hse' | 'meeting';

  isSearchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;

  // Data
  activities: ActivityRecord[];
  followUps: FollowUpRecord[];
  labRecords: LabMonitoringRecord[];
  samplingPoints: SamplingPointGroup[];
  labTemplates: LabTemplate[];
  equipment: EquipmentRecord[];
  hse: HSEObservationRecord[];
  meetings: MeetingRecord[];
  reports: WeeklyReportRecord[];
  materialInventory: MaterialInventoryRecord[];
  manifests: ManifestRecord[];
  sampleReceivings: SampleReceivingRecord[];
  testCatalog: TestCatalogItem[];
  testRequests: TestRequestRecord[];
  specRules: SpecificationRule[];
  coaDocuments: CoaDocument[];
  coaDistributionLogs: CoaDistributionLog[];
  coaSettings: CoaTemplateSettings | null;
  limsAuditLogs: LimsAuditLogEntry[];
  qcSettings: QcOrgSettings | null;
  qcAcceptanceCriteria: QcAcceptanceCriteria[];
  qcSamples: QcSampleRecord[];
  qcBatches: QcBatchRecord[];
  qcControlChartConfigs: QcControlChartConfig[];
  qcProficiencyTests: QcProficiencyTestRecord[];
  qmsAudits: QmsAuditRecord[];
  qmsRisks: QmsRiskRecord[];
  qmsReviews: QmsManagementReviewRecord[];
  controlledDocuments: ControlledDocumentRecord[];
  deviations: DeviationCapaRecord[];
  operationalLogsheets: OperationalLogsheetRecord[];
  samplingSchedules: SamplingScheduleRecord[];
  orgSites: OrgSiteRecord[];
  directoryUsers: DirectoryUserRecord[];
  customRoles: CustomRoleRecord[];
  formTemplates: FormTemplateRecord[];
  workflowTemplates: WorkflowTemplateRecord[];
  dashboardLayouts: DashboardLayoutRecord[];
  analyticsKpis: CustomKpiDefinition[];
  analyticsReportTemplates: CustomReportTemplate[];
  analyticsFilterPresets: AnalyticsFilterPresetRecord[];
  analyticsSchedules: ScheduledReportRecord[];
  analyticsHistory: ReportExecutionHistoryRecord[];
  userProfile: UserProfile;
  notifications: NotificationItem[];
  markNotificationAsRead: (id: string) => void;
  clearAllNotifications: () => void;

  isLoading: boolean;
  reloadData: () => Promise<void>;

  // Direct operations
  saveActivity: (rec: ActivityRecord) => Promise<void>;
  deleteActivity: (id: string) => Promise<void>;
  clearAllActivities: () => Promise<void>;

  saveFollowUp: (rec: FollowUpRecord) => Promise<void>;
  deleteFollowUp: (id: string) => Promise<void>;
  clearAllFollowUps: () => Promise<void>;
  clearAllReports: () => Promise<void>;
  clearAllWorkflowData: () => Promise<void>;

  saveLabRecord: (rec: LabMonitoringRecord) => Promise<void>;
  deleteLabRecord: (id: string) => Promise<void>;

  saveSamplingPoint: (point: SamplingPointGroup) => Promise<SamplingRegistrationSyncResult>;
  deleteSamplingPoint: (id: string) => Promise<void>;

  saveLabTemplate: (template: LabTemplate) => Promise<void>;
  deleteLabTemplate: (id: string) => Promise<void>;

  saveEquipment: (rec: EquipmentRecord) => Promise<void>;
  deleteEquipment: (id: string) => Promise<void>;

  saveHSE: (rec: HSEObservationRecord) => Promise<void>;
  deleteHSE: (id: string) => Promise<void>;

  saveMeeting: (rec: MeetingRecord) => Promise<void>;
  deleteMeeting: (id: string) => Promise<void>;

  saveReport: (rec: WeeklyReportRecord) => Promise<void>;
  deleteReport: (id: string) => Promise<void>;

  saveMaterialInventory: (rec: MaterialInventoryRecord) => Promise<void>;
  saveManyMaterialInventory: (recs: MaterialInventoryRecord[]) => Promise<void>;
  deleteMaterialInventory: (id: string) => Promise<void>;

  saveManifest: (rec: ManifestRecord) => Promise<void>;
  deleteManifest: (id: string) => Promise<void>;

  saveSampleReceiving: (rec: SampleReceivingRecord) => Promise<void>;
  deleteSampleReceiving: (id: string) => Promise<void>;

  saveTestCatalogItem: (item: TestCatalogItem) => Promise<void>;
  saveManyTestCatalogItems: (items: TestCatalogItem[]) => Promise<void>;
  deleteTestCatalogItem: (id: string) => Promise<void>;

  saveTestRequest: (rec: TestRequestRecord) => Promise<void>;
  deleteTestRequest: (id: string) => Promise<void>;

  saveSpecRule: (rule: SpecificationRule) => Promise<void>;
  deleteSpecRule: (id: string) => Promise<void>;

  saveCoaDocument: (doc: CoaDocument) => Promise<void>;
  addCoaDistributionLog: (log: CoaDistributionLog) => Promise<void>;
  saveCoaTemplateSettings: (settings: CoaTemplateSettings) => Promise<void>;
  appendLimsAuditLog: (entry: Omit<LimsAuditLogEntry, 'id' | 'timestamp'>) => Promise<void>;

  saveQcOrgSettings: (settings: QcOrgSettings) => Promise<void>;
  saveQcAcceptanceCriteria: (criteria: QcAcceptanceCriteria) => Promise<void>;
  deleteQcAcceptanceCriteria: (id: string) => Promise<void>;
  saveQcSample: (sample: QcSampleRecord) => Promise<void>;
  saveQcBatch: (batch: QcBatchRecord) => Promise<void>;
  saveQcControlChartConfig: (config: QcControlChartConfig) => Promise<void>;
  deleteQcControlChartConfig: (id: string) => Promise<void>;
  saveQcProficiencyTest: (record: QcProficiencyTestRecord) => Promise<void>;
  deleteQcProficiencyTest: (id: string) => Promise<void>;

  saveQmsAudit: (r: QmsAuditRecord) => Promise<void>;
  deleteQmsAudit: (id: string) => Promise<void>;
  saveQmsRisk: (r: QmsRiskRecord) => Promise<void>;
  deleteQmsRisk: (id: string) => Promise<void>;
  saveQmsReview: (r: QmsManagementReviewRecord) => Promise<void>;
  deleteQmsReview: (id: string) => Promise<void>;
  saveControlledDocument: (r: ControlledDocumentRecord) => Promise<void>;
  deleteControlledDocument: (id: string) => Promise<void>;
  saveDeviation: (r: DeviationCapaRecord) => Promise<void>;
  deleteDeviation: (id: string) => Promise<void>;
  saveOperationalLogsheet: (r: OperationalLogsheetRecord) => Promise<void>;
  deleteOperationalLogsheet: (id: string) => Promise<void>;
  saveSamplingSchedule: (r: SamplingScheduleRecord) => Promise<void>;
  deleteSamplingSchedule: (id: string) => Promise<void>;
  saveOrgSite: (r: OrgSiteRecord) => Promise<void>;
  deleteOrgSite: (id: string) => Promise<void>;
  saveDirectoryUser: (r: DirectoryUserRecord) => Promise<void>;
  deleteDirectoryUser: (id: string) => Promise<void>;
  saveCustomRole: (r: CustomRoleRecord) => Promise<void>;
  deleteCustomRole: (id: string) => Promise<void>;
  saveFormTemplate: (r: FormTemplateRecord) => Promise<void>;
  deleteFormTemplate: (id: string) => Promise<void>;
  saveWorkflowTemplate: (r: WorkflowTemplateRecord) => Promise<void>;
  deleteWorkflowTemplate: (id: string) => Promise<void>;
  saveDashboardLayout: (r: DashboardLayoutRecord) => Promise<void>;
  deleteDashboardLayout: (id: string) => Promise<void>;
  saveAnalyticsKpi: (r: CustomKpiDefinition) => Promise<void>;
  deleteAnalyticsKpi: (id: string) => Promise<void>;
  saveAnalyticsReportTemplate: (r: CustomReportTemplate) => Promise<void>;
  deleteAnalyticsReportTemplate: (id: string) => Promise<void>;
  saveAnalyticsFilterPreset: (r: AnalyticsFilterPresetRecord) => Promise<void>;
  deleteAnalyticsFilterPreset: (id: string) => Promise<void>;
  saveAnalyticsSchedule: (r: ScheduledReportRecord) => Promise<void>;
  deleteAnalyticsSchedule: (id: string) => Promise<void>;
  saveAnalyticsHistory: (r: ReportExecutionHistoryRecord) => Promise<void>;
  deleteAnalyticsHistory: (id: string) => Promise<void>;

  updateProfile: (prof: UserProfile) => Promise<void>;
  resetToDemo: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('workhub_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem('workhub_lang');
    return saved === 'en' ? 'en' : 'id';
  });

  const [currentModule, setCurrentModule] = useState<NavModule>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickAddInitialType, setQuickAddInitialType] = useState<
    'activity' | 'followup' | 'lab' | 'equipment' | 'hse' | 'meeting'
  >('activity');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([]);
  const [labRecords, setLabRecords] = useState<LabMonitoringRecord[]>([]);
  const [samplingPoints, setSamplingPoints] = useState<SamplingPointGroup[]>([]);
  const [labTemplates, setLabTemplates] = useState<LabTemplate[]>([]);
  const [equipment, setEquipment] = useState<EquipmentRecord[]>([]);
  const [hse, setHse] = useState<HSEObservationRecord[]>([]);
  const [meetings, setMeetings] = useState<MeetingRecord[]>([]);
  const [reports, setReports] = useState<WeeklyReportRecord[]>([]);
  const [materialInventory, setMaterialInventory] = useState<MaterialInventoryRecord[]>([]);
  const [manifests, setManifests] = useState<ManifestRecord[]>([]);
  const [sampleReceivings, setSampleReceivings] = useState<SampleReceivingRecord[]>([]);
  const [testCatalog, setTestCatalog] = useState<TestCatalogItem[]>([]);
  const [testRequests, setTestRequests] = useState<TestRequestRecord[]>([]);
  const [specRules, setSpecRules] = useState<SpecificationRule[]>([]);
  const [coaDocuments, setCoaDocuments] = useState<CoaDocument[]>([]);
  const [coaDistributionLogs, setCoaDistributionLogs] = useState<CoaDistributionLog[]>([]);
  const [coaSettings, setCoaSettings] = useState<CoaTemplateSettings | null>(null);
  const [limsAuditLogs, setLimsAuditLogs] = useState<LimsAuditLogEntry[]>([]);
  const [qcSettings, setQcSettings] = useState<QcOrgSettings | null>(null);
  const [qcAcceptanceCriteria, setQcAcceptanceCriteria] = useState<QcAcceptanceCriteria[]>([]);
  const [qcSamples, setQcSamples] = useState<QcSampleRecord[]>([]);
  const [qcBatches, setQcBatches] = useState<QcBatchRecord[]>([]);
  const [qcControlChartConfigs, setQcControlChartConfigs] = useState<QcControlChartConfig[]>([]);
  const [qcProficiencyTests, setQcProficiencyTests] = useState<QcProficiencyTestRecord[]>([]);
  const [qmsAudits, setQmsAudits] = useState<QmsAuditRecord[]>([]);
  const [qmsRisks, setQmsRisks] = useState<QmsRiskRecord[]>([]);
  const [qmsReviews, setQmsReviews] = useState<QmsManagementReviewRecord[]>([]);
  const [controlledDocuments, setControlledDocuments] = useState<ControlledDocumentRecord[]>([]);
  const [deviations, setDeviations] = useState<DeviationCapaRecord[]>([]);
  const [operationalLogsheets, setOperationalLogsheets] = useState<OperationalLogsheetRecord[]>([]);
  const [samplingSchedules, setSamplingSchedules] = useState<SamplingScheduleRecord[]>([]);
  const [orgSites, setOrgSites] = useState<OrgSiteRecord[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUserRecord[]>([]);
  const [customRoles, setCustomRoles] = useState<CustomRoleRecord[]>([]);
  const [formTemplates, setFormTemplates] = useState<FormTemplateRecord[]>([]);
  const [workflowTemplates, setWorkflowTemplates] = useState<WorkflowTemplateRecord[]>([]);
  const [dashboardLayouts, setDashboardLayouts] = useState<DashboardLayoutRecord[]>([]);
  const [analyticsKpis, setAnalyticsKpis] = useState<CustomKpiDefinition[]>([]);
  const [analyticsReportTemplates, setAnalyticsReportTemplates] = useState<CustomReportTemplate[]>([]);
  const [analyticsFilterPresets, setAnalyticsFilterPresets] = useState<AnalyticsFilterPresetRecord[]>([]);
  const [analyticsSchedules, setAnalyticsSchedules] = useState<ScheduledReportRecord[]>([]);
  const [analyticsHistory, setAnalyticsHistory] = useState<ReportExecutionHistoryRecord[]>([]);
  const [userProfile, setUserProfile] = useState<UserProfile>(dbService.getUserProfile as unknown as UserProfile);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Apply theme to <html> element
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('workhub_theme', theme);
  }, [theme]);

  const setTheme = (t: 'dark' | 'light') => {
    setThemeState(t);
  };

  const toggleTheme = () => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const setLanguage = (l: Language) => {
    setLanguageState(l);
    localStorage.setItem('workhub_lang', l);
  };

  // Keyboard shortcut listener: Cmd/Ctrl+K for global search, Cmd/Ctrl+Q for quick add
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 'q') {
        e.preventDefault();
        setIsQuickAddOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Compute notifications dynamically from database data
  const computeNotifications = useCallback(
    (
      fuList: FollowUpRecord[],
      labList: LabMonitoringRecord[],
      eqList: EquipmentRecord[],
      pointList: SamplingPointGroup[],
      invList: MaterialInventoryRecord[],
      qcSampleList: QcSampleRecord[] = [],
      qcBatchList: QcBatchRecord[] = [],
      prof?: UserProfile
    ) => {
      const items: NotificationItem[] = [];
      const todayStr = getTodayDateStr();

      // 1. Overdue follow-ups (automatically calculated; Completed/Cancelled excluded)
      const overdueList = fuList.filter((f) => isFollowUpOverdue(f, todayStr));
      overdueList.forEach((f) => {
        items.push({
          id: `notif-overdue-${f.id}`,
          type: 'critical',
          title: language === 'id' ? 'Action Item Terlambat' : 'Overdue Action Item',
          message: `${f.title} (${f.pic}) - ${language === 'id' ? 'Jatuh Tempo' : 'Due'}: ${f.dueDate}`,
          targetModule: 'follow-up',
          timestamp: f.updatedAt || f.createdAt,
          read: false,
        });
      });

      // 2. Critical Follow-ups
      const criticalFu = fuList.filter(
        (f) => f.priority === 'Critical' && f.status !== 'Completed' && f.status !== 'Cancelled'
      );
      criticalFu.forEach((f) => {
        if (!items.some((i) => i.id === `notif-overdue-${f.id}`)) {
          items.push({
            id: `notif-crit-fu-${f.id}`,
            type: 'warning',
            title: language === 'id' ? 'Tindak Lanjut Kritis' : 'Critical Action Item',
            message: `${f.title} (${f.department}) - ${f.progressPercentage}%`,
            targetModule: 'follow-up',
            timestamp: f.createdAt,
            read: false,
          });
        }
      });

      // 3. Pending Lab Report Approvals
      getPendingLabApprovals(pointList).forEach((sp) => {
        const wf = sp.approvals?.workflowStatus;
        items.push({
          id: `notif-approval-${sp.id}`,
          type: 'info',
          title:
            wf === 'Pending Review'
              ? language === 'id'
                ? 'Menunggu Review Laporan Lab'
                : 'Lab Report Pending Review'
              : language === 'id'
              ? 'Menunggu Approval Laporan Lab'
              : 'Lab Report Pending Approval',
          message: `${sp.sampleId || sp.id} · ${sp.samplingPoint}`,
          targetModule: 'lab-monitoring',
          timestamp: sp.updatedAt || sp.createdAt,
          read: false,
        });
      });

      // 4. Out of spec lab results (prefer samplingPoints so each sampling point is cleanly grouped with Min/Max)
      const coveredOosPointIds = new Set<string>();
      const formatSpecLimit = (minSpec?: number, maxSpec?: number) => {
        const parts: string[] = [];
        if (minSpec !== undefined && !Number.isNaN(minSpec)) parts.push(`Min: ${minSpec}`);
        if (maxSpec !== undefined && !Number.isNaN(maxSpec)) parts.push(`Maks: ${maxSpec}`);
        return parts.length > 0 ? ` (${parts.join(', ')})` : '';
      };

      const oosPoints = [...pointList]
        .filter((sp) => sp.overallStatus === 'Out of Spec')
        .sort((a, b) => (b.sampleDate || '').localeCompare(a.sampleDate || ''));

      oosPoints.forEach((sp) => {
        coveredOosPointIds.add(sp.id);
        const failedParams = sp.parameters
          .filter((param) => param.status === 'Out of Spec')
          .map(
            (param) =>
              `${param.name}: ${param.value}${param.unit ? ` ${param.unit}` : ''}${formatSpecLimit(
                param.minSpec,
                param.maxSpec
              )}`
          )
          .join(', ');

        items.push({
          id: `notif-oos-sp-${sp.id}`,
          type: 'critical',
          title:
            language === 'id'
              ? `Out-of-Spec: ${sp.samplingPoint}`
              : `Out-of-Spec: ${sp.samplingPoint}`,
          message: `${sp.sampleDate} · ${sp.sampleId || sp.id}${
            failedParams ? ` — ${failedParams}` : ''
          }`,
          targetModule: 'lab-monitoring',
          timestamp: sp.updatedAt || sp.createdAt,
          read: false,
        });
      });

      // Include any standalone legacy labRecords not linked to a samplingPoint
      labList
        .filter((l) => l.status === 'Out of Spec' && (!l.samplingPointId || !coveredOosPointIds.has(l.samplingPointId)))
        .forEach((l) => {
          items.push({
            id: `notif-lab-${l.id}`,
            type: 'warning',
            title: language === 'id' ? 'Hasil Lab Out of Spec' : 'Lab Result Out of Spec',
            message: `${l.wellOrUnit}: ${l.parameterName} ${l.value} ${l.unit}${formatSpecLimit(
              l.minSpec,
              l.maxSpec
            )}`,
            targetModule: 'lab-monitoring',
            timestamp: l.createdAt,
            read: false,
          });
        });

      // 5. Expired Chemical Materials
      invList
        .filter((m) => isRecordExpired(m))
        .slice(0, 10)
        .forEach((m) => {
          items.push({
            id: `notif-mat-${m.id}`,
            type: 'critical',
            title: language === 'id' ? 'Material Kedaluwarsa' : 'Expired Material',
            message: `${m.material} (#${m.docNo})${m.expiryDate ? ` · Exp: ${m.expiryDate}` : ''}`,
            targetModule: 'material-inventory',
            timestamp: m.updatedAt || m.createdAt,
            read: false,
          });
        });

      // 6. Equipment maintenance due / under observation
      const critEq = eqList.filter(
        (e) =>
          e.status === 'Under Observation' ||
          e.status === 'Awaiting Spares' ||
          isEquipmentMaintenanceDue(e, todayStr)
      );
      critEq.forEach((e) => {
        items.push({
          id: `notif-eq-${e.id}`,
          type: 'warning',
          title: isEquipmentMaintenanceDue(e, todayStr)
            ? language === 'id'
              ? 'Jadwal Perawatan / Kalibrasi Jatuh Tempo'
              : 'Maintenance / Calibration Due'
            : language === 'id'
            ? 'Peralatan Dalam Pemantauan'
            : 'Equipment Under Attention',
          message: `${e.tagNumber} - ${e.name}${
            e.nextMaintenanceDate ? ` (${e.nextMaintenanceDate})` : ` (${e.status})`
          }`,
          targetModule: 'equipment',
          timestamp: e.updatedAt || e.createdAt,
          read: false,
        });
      });

      // 7. Failed QC samples & On-Hold QC batches
      qcSampleList
        .filter((s) => s.evaluation === 'FAIL' && s.workflowStatus !== 'Approved')
        .slice(0, 10)
        .forEach((s) => {
          items.push({
            id: `notif-qc-fail-${s.id}`,
            type: 'critical',
            title: language === 'id' ? 'QC Gagal — Perlu Investigasi' : 'QC Failure — Investigation Required',
            message: `${s.qcId} (${s.qcType}) · ${s.parameterName}${s.batchNo ? ` · Batch ${s.batchNo}` : ''}`,
            targetModule: 'qc-management',
            timestamp: s.updatedAt || s.createdAt,
            read: false,
          });
        });

      qcBatchList
        .filter((b) => b.status === 'On Hold' || b.status === 'QC Failed')
        .slice(0, 10)
        .forEach((b) => {
          items.push({
            id: `notif-qc-batch-${b.id}`,
            type: 'critical',
            title: language === 'id' ? 'Batch QC Ditahan (On Hold)' : 'QC Batch On Hold',
            message: `${b.batchNo} · ${b.parameterName} (${b.method})`,
            targetModule: 'qc-management',
            timestamp: b.updatedAt || b.createdAt,
            read: false,
          });
        });

      // 8. User profile certificates expired or expiring soon
      (prof?.certificates || []).forEach((cert) => {
        if (cert.isLifetime || !cert.expiryDate) return;
        const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
        const expMs = new Date(`${cert.expiryDate}T00:00:00`).getTime();
        const diffDays = Math.round((expMs - todayMs) / (1000 * 60 * 60 * 24));
        const warnDays = cert.reminderDaysBefore ?? 60;
        if (diffDays < 0) {
          items.push({
            id: `notif-cert-exp-${cert.id}`,
            type: 'critical',
            title:
              language === 'id'
                ? 'Sertifikat Kedaluwarsa'
                : 'Certificate Expired',
            message: `${cert.name}${cert.issuer ? ` (${cert.issuer})` : ''} — ${cert.expiryDate}`,
            targetModule: 'profile',
            timestamp: cert.updatedAt || cert.createdAt,
            read: false,
          });
        } else if (diffDays <= warnDays) {
          items.push({
            id: `notif-cert-warn-${cert.id}`,
            type: 'warning',
            title:
              language === 'id'
                ? `Sertifikat Segera Berakhir (${diffDays} hari)`
                : `Certificate Expiring Soon (${diffDays}d)`,
            message: `${cert.name}${cert.issuer ? ` (${cert.issuer})` : ''} — ${cert.expiryDate}`,
            targetModule: 'profile',
            timestamp: cert.updatedAt || cert.createdAt,
            read: false,
          });
        }
      });

      setNotifications(items);
    },
    [language]
  );

  const reloadData = useCallback(async () => {
    try {
      setIsLoading(true);
      await dbService.initializeDatabase();
      try {
        await dbService.backfillUnlinkedSamplingPoints();
      } catch (syncErr) {
        console.warn('[WorkHub] Sampling point backfill skipped:', syncErr);
      }
      const [
        actList,
        fuList,
        labList,
        pointList,
        templateList,
        eqList,
        hseList,
        mtgList,
        repList,
        prof,
        invList,
        manList,
        srList,
        catList,
        trList,
        specList,
        coaList,
        coaDistList,
        coaCfg,
        auditList,
        qcCfg,
        qcCritList,
        qcSampList,
        qcBatchList,
        qcChartList,
        qcPtList,
        qmsAuditList,
        qmsRiskList,
        qmsReviewList,
        docList,
        devList,
        logsheetList,
        scheduleList,
        siteList,
        dirUserList,
        roleList,
        formTplList,
        wfTplList,
        dashLayoutList,
        anKpiList,
        anReportTplList,
        anPresetList,
        anScheduleList,
        anHistoryList,
      ] = await Promise.all([
        dbService.getAllActivities(),
        dbService.getAllFollowUps(),
        dbService.getAllLabRecords(),
        dbService.getAllSamplingPoints(),
        dbService.getAllLabTemplates(),
        dbService.getAllEquipment(),
        dbService.getAllHSE(),
        dbService.getAllMeetings(),
        dbService.getAllReports(),
        dbService.getUserProfile(),
        dbService.getAllMaterialInventory(),
        dbService.getAllManifests(),
        dbService.getAllSampleReceivings(),
        dbService.getAllTestCatalog(DEFAULT_ORGANIZATION_ID),
        dbService.getAllTestRequests(DEFAULT_ORGANIZATION_ID),
        dbService.getAllSpecRules(DEFAULT_ORGANIZATION_ID),
        dbService.getAllCoaDocuments(DEFAULT_ORGANIZATION_ID),
        dbService.getAllCoaDistributionLogs(DEFAULT_ORGANIZATION_ID),
        dbService.getCoaTemplateSettings(DEFAULT_ORGANIZATION_ID),
        dbService.getAllLimsAuditLogs(DEFAULT_ORGANIZATION_ID),
        dbService.getQcOrgSettings(DEFAULT_ORGANIZATION_ID),
        dbService.getAllQcAcceptanceCriteria(DEFAULT_ORGANIZATION_ID),
        dbService.getAllQcSamples(DEFAULT_ORGANIZATION_ID),
        dbService.getAllQcBatches(DEFAULT_ORGANIZATION_ID),
        dbService.getAllQcControlChartConfigs(DEFAULT_ORGANIZATION_ID),
        dbService.getAllQcProficiencyTests(DEFAULT_ORGANIZATION_ID),
        dbService.getAllQmsAudits(DEFAULT_ORGANIZATION_ID),
        dbService.getAllQmsRisks(DEFAULT_ORGANIZATION_ID),
        dbService.getAllQmsReviews(DEFAULT_ORGANIZATION_ID),
        dbService.getAllControlledDocuments(DEFAULT_ORGANIZATION_ID),
        dbService.getAllDeviations(DEFAULT_ORGANIZATION_ID),
        dbService.getAllOperationalLogsheets(DEFAULT_ORGANIZATION_ID),
        dbService.getAllSamplingSchedules(DEFAULT_ORGANIZATION_ID),
        dbService.getAllOrgSites(DEFAULT_ORGANIZATION_ID),
        dbService.getAllDirectoryUsers(DEFAULT_ORGANIZATION_ID),
        dbService.getAllCustomRoles(DEFAULT_ORGANIZATION_ID),
        dbService.getAllFormTemplates(DEFAULT_ORGANIZATION_ID),
        dbService.getAllWorkflowTemplates(DEFAULT_ORGANIZATION_ID),
        dbService.getAllDashboardLayouts(DEFAULT_ORGANIZATION_ID),
        dbService.getAllAnalyticsKpis(DEFAULT_ORGANIZATION_ID),
        dbService.getAllAnalyticsReportTemplates(DEFAULT_ORGANIZATION_ID),
        dbService.getAllAnalyticsFilterPresets(DEFAULT_ORGANIZATION_ID),
        dbService.getAllAnalyticsSchedules(DEFAULT_ORGANIZATION_ID),
        dbService.getAllAnalyticsHistory(DEFAULT_ORGANIZATION_ID),
      ]);

      setActivities(actList);
      setFollowUps(fuList);
      setLabRecords(labList);
      setSamplingPoints(pointList);
      setLabTemplates(templateList);
      setEquipment(eqList);
      setHse(hseList);
      setMeetings(mtgList);
      setReports(repList);
      setMaterialInventory(invList);
      setManifests(manList);
      setSampleReceivings(srList);
      setTestCatalog(catList);
      setTestRequests(trList);
      setSpecRules(specList);
      setCoaDocuments(coaList);
      setCoaDistributionLogs(coaDistList);
      setCoaSettings(coaCfg ?? null);
      setLimsAuditLogs(auditList);
      setQcSettings(qcCfg ?? null);
      setQcAcceptanceCriteria(qcCritList);
      setQcSamples(qcSampList);
      setQcBatches(qcBatchList);
      setQcControlChartConfigs(qcChartList);
      setQcProficiencyTests(qcPtList);
      setQmsAudits(qmsAuditList);
      setQmsRisks(qmsRiskList);
      setQmsReviews(qmsReviewList);
      setControlledDocuments(docList);
      setDeviations(devList);
      setOperationalLogsheets(logsheetList);
      setSamplingSchedules(scheduleList);
      setOrgSites(siteList);
      setDirectoryUsers(dirUserList);
      setCustomRoles(roleList);
      setFormTemplates(formTplList);
      setWorkflowTemplates(wfTplList);
      setDashboardLayouts(dashLayoutList);
      setAnalyticsKpis(anKpiList);
      setAnalyticsReportTemplates(anReportTplList);
      setAnalyticsFilterPresets(anPresetList);
      setAnalyticsSchedules(anScheduleList);
      setAnalyticsHistory(anHistoryList);
      setUserProfile(prof);

      computeNotifications(fuList, labList, eqList, pointList, invList, qcSampList, qcBatchList, prof);
    } catch (err) {
      console.error('[WorkHub 360] Error loading database data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [computeNotifications]);

  useEffect(() => {
    reloadData();
  }, [reloadData]);

  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  const openQuickAdd = (defaultType?: 'activity' | 'followup' | 'lab' | 'equipment' | 'hse' | 'meeting') => {
    if (defaultType) setQuickAddInitialType(defaultType);
    setIsQuickAddOpen(true);
  };

  const closeQuickAdd = () => {
    setIsQuickAddOpen(false);
  };

  const openSearch = () => setIsSearchOpen(true);
  const closeSearch = () => setIsSearchOpen(false);

  // CRUD wrappers
  const saveActivity = async (rec: ActivityRecord) => {
    await dbService.saveActivity(rec);
    await reloadData();
  };
  const deleteActivity = async (id: string) => {
    await dbService.deleteActivity(id);
    await reloadData();
  };
  const clearAllActivities = async () => {
    await dbService.clearAllActivities();
    await reloadData();
  };

  const saveFollowUp = async (rec: FollowUpRecord) => {
    await dbService.saveFollowUp(rec);
    await reloadData();
  };
  const deleteFollowUp = async (id: string) => {
    await dbService.deleteFollowUp(id);
    await reloadData();
  };

  const saveLabRecord = async (rec: LabMonitoringRecord) => {
    await dbService.saveLabRecord(rec);
    await reloadData();
  };
  const deleteLabRecord = async (id: string) => {
    await dbService.deleteLabRecord(id);
    await reloadData();
  };

  const saveSamplingPoint = async (
    point: SamplingPointGroup
  ): Promise<SamplingRegistrationSyncResult> => {
    const syncResult = await dbService.saveSamplingPoint(point);
    await reloadData();
    return syncResult;
  };
  const deleteSamplingPoint = async (id: string) => {
    await dbService.deleteSamplingPoint(id);
    await reloadData();
  };

  const saveLabTemplate = async (template: LabTemplate) => {
    await dbService.saveLabTemplate(template);
    await reloadData();
  };
  const deleteLabTemplate = async (id: string) => {
    await dbService.deleteLabTemplate(id);
    await reloadData();
  };

  const saveEquipment = async (rec: EquipmentRecord) => {
    await dbService.saveEquipment(rec);
    await reloadData();
  };
  const deleteEquipment = async (id: string) => {
    await dbService.deleteEquipment(id);
    await reloadData();
  };

  const saveHSE = async (rec: HSEObservationRecord) => {
    await dbService.saveHSE(rec);
    await reloadData();
  };
  const deleteHSE = async (id: string) => {
    await dbService.deleteHSE(id);
    await reloadData();
  };

  const saveMeeting = async (rec: MeetingRecord) => {
    await dbService.saveMeeting(rec);
    await reloadData();
  };
  const deleteMeeting = async (id: string) => {
    await dbService.deleteMeeting(id);
    await reloadData();
  };

  const saveReport = async (rec: WeeklyReportRecord) => {
    await dbService.saveReport(rec);
    await reloadData();
  };
  const deleteReport = async (id: string) => {
    await dbService.deleteReport(id);
    await reloadData();
  };

  const saveMaterialInventory = async (rec: MaterialInventoryRecord) => {
    await dbService.saveMaterialInventory(rec);
    await reloadData();
  };
  const saveManyMaterialInventory = async (recs: MaterialInventoryRecord[]) => {
    await dbService.saveManyMaterialInventory(recs);
    await reloadData();
  };
  const deleteMaterialInventory = async (id: string) => {
    await dbService.deleteMaterialInventory(id);
    await reloadData();
  };

  const saveManifest = async (rec: ManifestRecord) => {
    await dbService.saveManifest(rec);
    await reloadData();
  };
  const deleteManifest = async (id: string) => {
    await dbService.deleteManifest(id);
    await reloadData();
  };

  const saveSampleReceiving = async (rec: SampleReceivingRecord) => {
    await dbService.saveSampleReceiving(rec);
    await reloadData();
  };
  const deleteSampleReceiving = async (id: string) => {
    await dbService.deleteSampleReceiving(id);
    await reloadData();
  };

  const saveTestCatalogItem = async (item: TestCatalogItem) => {
    await dbService.saveTestCatalogItem(item);
    await reloadData();
  };
  const saveManyTestCatalogItems = async (items: TestCatalogItem[]) => {
    await dbService.saveManyTestCatalogItems(items);
    await reloadData();
  };
  const deleteTestCatalogItem = async (id: string) => {
    await dbService.deleteTestCatalogItem(id);
    await reloadData();
  };

  const saveTestRequest = async (rec: TestRequestRecord) => {
    await dbService.saveTestRequest(rec);
    await reloadData();
  };
  const deleteTestRequest = async (id: string) => {
    await dbService.deleteTestRequest(id);
    await reloadData();
  };

  const saveSpecRule = async (rule: SpecificationRule) => {
    await dbService.saveSpecRule(rule);
    await reloadData();
  };
  const deleteSpecRule = async (id: string) => {
    await dbService.deleteSpecRule(id);
    await reloadData();
  };

  const saveCoaDocument = async (doc: CoaDocument) => {
    await dbService.saveCoaDocument(doc);
    await reloadData();
  };
  const addCoaDistributionLog = async (log: CoaDistributionLog) => {
    await dbService.addCoaDistributionLog(log);
    await reloadData();
  };
  const saveCoaTemplateSettings = async (settings: CoaTemplateSettings) => {
    await dbService.saveCoaTemplateSettings(settings);
    await reloadData();
  };
  const appendLimsAuditLog = async (
    entry: Omit<LimsAuditLogEntry, 'id' | 'timestamp'>
  ) => {
    const full: LimsAuditLogEntry = {
      ...entry,
      id: `AUD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      timestamp: new Date().toISOString(),
    };
    await dbService.appendLimsAuditLog(full);
    setLimsAuditLogs((prev) => [full, ...prev]);
  };

  const saveQcOrgSettings = async (settings: QcOrgSettings) => {
    await dbService.saveQcOrgSettings(settings);
    await reloadData();
  };
  const saveQcAcceptanceCriteria = async (criteria: QcAcceptanceCriteria) => {
    await dbService.saveQcAcceptanceCriteria(criteria);
    await reloadData();
  };
  const deleteQcAcceptanceCriteria = async (id: string) => {
    await dbService.deleteQcAcceptanceCriteria(id);
    await reloadData();
  };
  const saveQcSample = async (sample: QcSampleRecord) => {
    await dbService.saveQcSample(sample);
    await reloadData();
  };
  const saveQcBatch = async (batch: QcBatchRecord) => {
    await dbService.saveQcBatch(batch);
    await reloadData();
  };
  const saveQcControlChartConfig = async (config: QcControlChartConfig) => {
    await dbService.saveQcControlChartConfig(config);
    await reloadData();
  };
  const deleteQcControlChartConfig = async (id: string) => {
    await dbService.deleteQcControlChartConfig(id);
    await reloadData();
  };
  const saveQcProficiencyTest = async (record: QcProficiencyTestRecord) => {
    await dbService.saveQcProficiencyTest(record);
    await reloadData();
  };
  const deleteQcProficiencyTest = async (id: string) => {
    await dbService.deleteQcProficiencyTest(id);
    await reloadData();
  };

  const wrapSave = <T,>(fn: (r: T) => Promise<unknown>) => async (r: T) => {
    await fn(r);
    await reloadData();
  };
  const wrapDel = (fn: (id: string) => Promise<unknown>) => async (id: string) => {
    await fn(id);
    await reloadData();
  };
  const saveQmsAudit = wrapSave(dbService.saveQmsAudit);
  const deleteQmsAudit = wrapDel(dbService.deleteQmsAudit);
  const saveQmsRisk = wrapSave(dbService.saveQmsRisk);
  const deleteQmsRisk = wrapDel(dbService.deleteQmsRisk);
  const saveQmsReview = wrapSave(dbService.saveQmsReview);
  const deleteQmsReview = wrapDel(dbService.deleteQmsReview);
  const saveControlledDocument = wrapSave(dbService.saveControlledDocument);
  const deleteControlledDocument = wrapDel(dbService.deleteControlledDocument);
  const saveDeviation = wrapSave(dbService.saveDeviation);
  const deleteDeviation = wrapDel(dbService.deleteDeviation);
  const saveOperationalLogsheet = wrapSave(dbService.saveOperationalLogsheet);
  const deleteOperationalLogsheet = wrapDel(dbService.deleteOperationalLogsheet);
  const saveSamplingSchedule = wrapSave(dbService.saveSamplingSchedule);
  const deleteSamplingSchedule = wrapDel(dbService.deleteSamplingSchedule);
  const saveOrgSite = wrapSave(dbService.saveOrgSite);
  const deleteOrgSite = wrapDel(dbService.deleteOrgSite);
  const saveDirectoryUser = wrapSave(dbService.saveDirectoryUser);
  const deleteDirectoryUser = wrapDel(dbService.deleteDirectoryUser);
  const saveCustomRole = wrapSave(dbService.saveCustomRole);
  const deleteCustomRole = wrapDel(dbService.deleteCustomRole);
  const saveFormTemplate = wrapSave(dbService.saveFormTemplate);
  const deleteFormTemplate = wrapDel(dbService.deleteFormTemplate);
  const saveWorkflowTemplate = wrapSave(dbService.saveWorkflowTemplate);
  const deleteWorkflowTemplate = wrapDel(dbService.deleteWorkflowTemplate);
  const saveDashboardLayout = wrapSave(dbService.saveDashboardLayout);
  const deleteDashboardLayout = wrapDel(dbService.deleteDashboardLayout);
  const saveAnalyticsKpi = wrapSave(dbService.saveAnalyticsKpi);
  const deleteAnalyticsKpi = wrapDel(dbService.deleteAnalyticsKpi);
  const saveAnalyticsReportTemplate = wrapSave(dbService.saveAnalyticsReportTemplate);
  const deleteAnalyticsReportTemplate = wrapDel(dbService.deleteAnalyticsReportTemplate);
  const saveAnalyticsFilterPreset = wrapSave(dbService.saveAnalyticsFilterPreset);
  const deleteAnalyticsFilterPreset = wrapDel(dbService.deleteAnalyticsFilterPreset);
  const saveAnalyticsSchedule = wrapSave(dbService.saveAnalyticsSchedule);
  const deleteAnalyticsSchedule = wrapDel(dbService.deleteAnalyticsSchedule);
  const saveAnalyticsHistory = wrapSave(dbService.saveAnalyticsHistory);
  const deleteAnalyticsHistory = wrapDel(dbService.deleteAnalyticsHistory);

  const clearAllFollowUps = async () => {
    await dbService.clearAllFollowUps();
    await reloadData();
  };

  const clearAllReports = async () => {
    await dbService.clearAllReports();
    await reloadData();
  };

  const clearAllWorkflowData = async () => {
    await dbService.clearAllWorkflowData();
    await reloadData();
  };

  const updateProfile = async (prof: UserProfile) => {
    await dbService.saveUserProfile(prof);
    setUserProfile(prof);
    computeNotifications(followUps, labRecords, equipment, samplingPoints, materialInventory, qcSamples, qcBatches, prof);
  };

  const resetToDemo = async () => {
    await dbService.resetDatabaseToDefault();
    await reloadData();
  };

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        language,
        setLanguage,
        currentModule,
        setCurrentModule,
        sidebarCollapsed,
        setSidebarCollapsed,
        mobileSidebarOpen,
        setMobileSidebarOpen,
        isQuickAddOpen,
        openQuickAdd,
        closeQuickAdd,
        quickAddInitialType,
        isSearchOpen,
        openSearch,
        closeSearch,
        activities,
        followUps,
        labRecords,
        samplingPoints,
        labTemplates,
        equipment,
        hse,
        meetings,
        reports,
        materialInventory,
        manifests,
        sampleReceivings,
        testCatalog,
        testRequests,
        specRules,
        coaDocuments,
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
        userProfile,
        notifications,
        markNotificationAsRead,
        clearAllNotifications,
        isLoading,
        reloadData,
        saveActivity,
        deleteActivity,
        clearAllActivities,
        saveFollowUp,
        deleteFollowUp,
        clearAllFollowUps,
        clearAllReports,
        clearAllWorkflowData,
        saveLabRecord,
        deleteLabRecord,
        saveSamplingPoint,
        deleteSamplingPoint,
        saveLabTemplate,
        deleteLabTemplate,
        saveEquipment,
        deleteEquipment,
        saveHSE,
        deleteHSE,
        saveMeeting,
        deleteMeeting,
        saveReport,
        deleteReport,
        saveMaterialInventory,
        saveManyMaterialInventory,
        deleteMaterialInventory,
        saveManifest,
        deleteManifest,
        saveSampleReceiving,
        deleteSampleReceiving,
        saveTestCatalogItem,
        saveManyTestCatalogItems,
        deleteTestCatalogItem,
        saveTestRequest,
        deleteTestRequest,
        saveSpecRule,
        deleteSpecRule,
        saveCoaDocument,
        addCoaDistributionLog,
        saveCoaTemplateSettings,
        appendLimsAuditLog,
        saveQcOrgSettings,
        saveQcAcceptanceCriteria,
        deleteQcAcceptanceCriteria,
        saveQcSample,
        saveQcBatch,
        saveQcControlChartConfig,
        deleteQcControlChartConfig,
        saveQcProficiencyTest,
        deleteQcProficiencyTest,
        saveQmsAudit,
        deleteQmsAudit,
        saveQmsRisk,
        deleteQmsRisk,
        saveQmsReview,
        deleteQmsReview,
        saveControlledDocument,
        deleteControlledDocument,
        saveDeviation,
        deleteDeviation,
        saveOperationalLogsheet,
        deleteOperationalLogsheet,
        saveSamplingSchedule,
        deleteSamplingSchedule,
        saveOrgSite,
        deleteOrgSite,
        saveDirectoryUser,
        deleteDirectoryUser,
        saveCustomRole,
        deleteCustomRole,
        saveFormTemplate,
        deleteFormTemplate,
        saveWorkflowTemplate,
        deleteWorkflowTemplate,
        saveDashboardLayout,
        deleteDashboardLayout,
        saveAnalyticsKpi,
        deleteAnalyticsKpi,
        saveAnalyticsReportTemplate,
        deleteAnalyticsReportTemplate,
        saveAnalyticsFilterPreset,
        deleteAnalyticsFilterPreset,
        saveAnalyticsSchedule,
        deleteAnalyticsSchedule,
        saveAnalyticsHistory,
        deleteAnalyticsHistory,
        updateProfile,
        resetToDemo,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
