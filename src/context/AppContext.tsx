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
} from '../types';
import * as dbService from '../services/db';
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

  saveSamplingPoint: (point: SamplingPointGroup) => Promise<void>;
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
      invList: MaterialInventoryRecord[]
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

      // 4. Out of spec lab results
      const outOfSpec = labList.filter((l) => l.status === 'Out of Spec');
      outOfSpec.forEach((l) => {
        items.push({
          id: `notif-lab-${l.id}`,
          type: 'warning',
          title: language === 'id' ? 'Hasil Lab Out of Spec' : 'Lab Result Out of Spec',
          message: `${l.wellOrUnit}: ${l.parameterName} ${l.value} ${l.unit}${
            l.maxSpec !== undefined ? ` (Maks: ${l.maxSpec})` : ''
          }`,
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

      setNotifications(items);
    },
    [language]
  );

  const reloadData = useCallback(async () => {
    try {
      setIsLoading(true);
      await dbService.initializeDatabase();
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
      setUserProfile(prof);

      computeNotifications(fuList, labList, eqList, pointList, invList);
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

  const saveSamplingPoint = async (point: SamplingPointGroup) => {
    await dbService.saveSamplingPoint(point);
    await reloadData();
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
