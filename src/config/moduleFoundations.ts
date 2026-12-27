import type { NavModule } from '../context/AppContext';

export type FoundationMetricKey =
  | 'activities'
  | 'followUps'
  | 'overdueFollowUps'
  | 'labRecords'
  | 'outOfSpecLab'
  | 'samplingPoints'
  | 'pendingLabApprovals'
  | 'sampleReceivings'
  | 'materialInventory'
  | 'chemicalItems'
  | 'equipment'
  | 'equipmentWithCalibration'
  | 'equipmentMaintenanceDue'
  | 'hse'
  | 'openHse'
  | 'meetings'
  | 'reports';

export interface LinkedModuleRef {
  route: NavModule;
  labelId: string;
  labelEn: string;
  descriptionId: string;
  descriptionEn: string;
}

export interface FoundationMetricDef {
  key: FoundationMetricKey;
  labelId: string;
  labelEn: string;
  sourceLabel: string;
  targetRoute: NavModule;
}

export interface ModuleFoundationSpec {
  route: NavModule;
  phaseLabel: string;
  summaryId: string;
  summaryEn: string;
  dataStrategyId: string;
  dataStrategyEn: string;
  plannedCapabilitiesId: readonly string[];
  plannedCapabilitiesEn: readonly string[];
  dependencies: readonly string[];
  liveMetrics: readonly FoundationMetricDef[];
  linkedModules: readonly LinkedModuleRef[];
}

export const MODULE_FOUNDATION_SPECS: Partial<Record<NavModule, ModuleFoundationSpec>> = {
  'analytics-reports': {
    route: 'analytics-reports',
    phaseLabel: 'Phase 2 · Analytics Engine',
    summaryId:
      'Ruang kerja analitik lintas modul dan pelaporan eksekutif. Saat ini menampilkan ringkasan jumlah rekaman aktual dari database lokal WorkHub tanpa grafik atau metrik fiktif.',
    summaryEn:
      'Cross-module analytics and executive reporting workspace. Currently displays live record counts from your WorkHub database with no mock charts or fabricated KPIs.',
    dataStrategyId:
      'Mengagregasi data langsung dari koleksi IndexedDB eksisting (Activities, Action Tracker, Lab Monitoring, Samples, Material, Equipment, HSE, Meetings, dan Weekly Reports).',
    dataStrategyEn:
      'Aggregates directly from existing IndexedDB collections (Activities, Action Tracker, Lab Monitoring, Samples, Material, Equipment, HSE, Meetings, and Weekly Reports).',
    plannedCapabilitiesId: [
      'Filter rentang tanggal, fasilitas, dan departemen lintas seluruh modul',
      'Laporan Turnaround Time (TAT) sampel dan tren spesifikasi parameter',
      'Ekspor laporan terjadwal (PDF / Excel) berbasis template organisasi',
      'KPI kustom yang tersinkronisasi dengan Dashboard Builder',
    ],
    plannedCapabilitiesEn: [
      'Cross-module date range, facility, and department filtering',
      'Sample Turnaround Time (TAT) and parameter specification trend reporting',
      'Scheduled report exports (PDF / Excel) using organization templates',
      'Custom KPI definitions synced with Dashboard Builder',
    ],
    dependencies: ['Server-side Aggregation API', 'Report Template Engine'],
    liveMetrics: [
      { key: 'activities', labelId: 'Daily Work Log', labelEn: 'Daily Work Log', sourceLabel: 'activities', targetRoute: 'daily-log' },
      { key: 'sampleReceivings', labelId: 'Sampel Terdaftar', labelEn: 'Registered Samples', sourceLabel: 'sampleReceivings', targetRoute: 'sample-receiving' },
      { key: 'labRecords', labelId: 'Hasil Uji Lab', labelEn: 'Lab Test Records', sourceLabel: 'labRecords', targetRoute: 'lab-monitoring' },
      { key: 'equipment', labelId: 'Aset & Peralatan', labelEn: 'Equipment Records', sourceLabel: 'equipment', targetRoute: 'equipment' },
    ],
    linkedModules: [
      {
        route: 'dashboard',
        labelId: 'Buka Dashboard',
        labelEn: 'Open Dashboard',
        descriptionId: 'Lihat ringkasan operasional aktual saat ini.',
        descriptionEn: 'View the current live operational summary.',
      },
      {
        route: 'weekly-highlight',
        labelId: 'Buka Weekly Highlight',
        labelEn: 'Open Weekly Highlight',
        descriptionId: 'Buat dan ekspor laporan mingguan dari data aktual.',
        descriptionEn: 'Generate and export weekly reports from live records.',
      },
    ],
  },
};
