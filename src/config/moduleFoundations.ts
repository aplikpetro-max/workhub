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

  'test-requests': {
    route: 'test-requests',
    phaseLabel: 'Phase 1 · LIMS Core Extension',
    summaryId:
      'Modul fondasi untuk mengelola permintaan pengujian (Test Request / Work Order Lab) dari unit operasi sebelum sampel dianalisis. Tidak menduplikasi data Sampel Register.',
    summaryEn:
      'Foundation module for managing laboratory test requests (work orders) submitted by operations before analysis. Does not duplicate Sample Management records.',
    dataStrategyId:
      'Akan memperluas entitas sampleReceivings dan samplingPoints yang sudah ada dengan referensi nomor permintaan, pemohon, prioritas SLA, dan paket uji.',
    dataStrategyEn:
      'Designed to extend existing sampleReceivings and samplingPoints entities with request numbers, requesters, SLA priority, and test panels.',
    plannedCapabilitiesId: [
      'Formulir permintaan uji dengan pilihan paket parameter dari Lab Template',
      'Status alur kerja: Requested → Accepted → In Analysis → Completed',
      'Tautan otomatis ke Sample Management untuk penerimaan dan Chain of Custody',
      'Notifikasi email ke lab saat permintaan uji baru diajukan',
    ],
    plannedCapabilitiesEn: [
      'Test request intake using parameter panels from Lab Templates',
      'Workflow lifecycle: Requested → Accepted → In Analysis → Completed',
      'Direct link to Sample Management for receiving and chain of custody',
      'Email notifications to laboratory teams on new submissions',
    ],
    dependencies: ['Central Database', 'Workflow Engine', 'Sample Management Link'],
    liveMetrics: [
      { key: 'sampleReceivings', labelId: 'Sampel Diterima', labelEn: 'Samples Received', sourceLabel: 'sampleReceivings', targetRoute: 'sample-receiving' },
      { key: 'samplingPoints', labelId: 'Titik Sampling Aktif', labelEn: 'Sampling Point Groups', sourceLabel: 'samplingPoints', targetRoute: 'lab-monitoring' },
    ],
    linkedModules: [
      {
        route: 'sample-receiving',
        labelId: 'Buka Sampel Register',
        labelEn: 'Open Sample Management',
        descriptionId: 'Kelola penerimaan sampel dan parameter yang diminta saat ini.',
        descriptionEn: 'Manage incoming samples and requested parameters today.',
      },
      {
        route: 'lab-monitoring',
        labelId: 'Buka Testing & Analysis',
        labelEn: 'Open Testing & Analysis',
        descriptionId: 'Lihat dan kelola analisis laboratorium beserta template uji.',
        descriptionEn: 'View and manage active laboratory analyses and templates.',
      },
    ],
  },

  'analytical-results': {
    route: 'analytical-results',
    phaseLabel: 'Phase 1 · LIMS Core Extension',
    summaryId:
      'Fondasi tampilan terpusat untuk verifikasi hasil analisis, jejak revisi nilai, dan histori spesifikasi. Data hasil uji saat ini tetap disimpan di satu tempat pada Testing & Analysis.',
    summaryEn:
      'Foundation view for centralized analytical result verification, revision history, and specification tracking. Test results remain stored solely in Testing & Analysis.',
    dataStrategyId:
      'Membaca langsung dari labRecords dan samplingPoints yang sudah ada tanpa membuat tabel duplikat hasil uji.',
    dataStrategyEn:
      'Reads directly from existing labRecords and samplingPoints without duplicating test result tables.',
    plannedCapabilitiesId: [
      'Tabel hasil analisis terpusat lintas seluruh titik sampling dan metode ASTM',
      'Lock hasil pasca-review disertai jejak revisi dan alasan perubahan',
      'Deteksi otomatis out-of-spec serta eskalasi ke Deviation & CAPA',
      'Integrasi impor data langsung dari instrumen laboratorium',
    ],
    plannedCapabilitiesEn: [
      'Unified results ledger across all sampling points and ASTM methods',
      'Post-review record locking with revision history and change reasons',
      'Automatic out-of-spec flagging with escalation to Deviation & CAPA',
      'Planned instrument file/API data import pipeline',
    ],
    dependencies: ['Testing & Analysis Core', 'Audit Trail Service'],
    liveMetrics: [
      { key: 'labRecords', labelId: 'Total Hasil Uji', labelEn: 'Total Test Results', sourceLabel: 'labRecords', targetRoute: 'lab-monitoring' },
      { key: 'outOfSpecLab', labelId: 'Out of Spec', labelEn: 'Out of Spec', sourceLabel: 'labRecords', targetRoute: 'lab-monitoring' },
      { key: 'pendingLabApprovals', labelId: 'Menunggu Review/Approval', labelEn: 'Pending Review/Approval', sourceLabel: 'samplingPoints', targetRoute: 'lab-monitoring' },
    ],
    linkedModules: [
      {
        route: 'lab-monitoring',
        labelId: 'Buka Testing & Analysis',
        labelEn: 'Open Testing & Analysis',
        descriptionId: 'Input, tinjau, dan setujui hasil uji aktual di sini.',
        descriptionEn: 'Enter, review, and approve live analytical results here.',
      },
    ],
  },

  'qc-management': {
    route: 'qc-management',
    phaseLabel: 'Phase 2 · Laboratory Quality',
    summaryId:
      'Fondasi pengelolaan Quality Control (QC) laboratorium seperti blank, duplicate, spike recovery, dan control chart. Belum ada data QC fiktif yang ditambahkan.',
    summaryEn:
      'Foundation for laboratory Quality Control (QC) including blanks, duplicates, spike recovery, and control charts. No synthetic QC records are displayed.',
    dataStrategyId:
      'Membutuhkan skema database baru untuk batch QC, acceptance criteria, dan Shewhart/Levey-Jennings control limits yang terhubung ke labRecords.',
    dataStrategyEn:
      'Requires a dedicated backend schema for QC batches, acceptance criteria, and control limits linked to labRecords.',
    plannedCapabilitiesId: [
      'Pencatatan sampel kontrol (Blank, Duplicate, CRM, Spike Recovery)',
      'Evaluasi otomatis batas peringatan (±2SD) dan batas kendali (±3SD)',
      'Pemblokiran rilis Certificate of Analysis bila batch QC gagal',
      'Ringkasan kepatuhan uji profisiensi antar laboratorium',
    ],
    plannedCapabilitiesEn: [
      'Control sample tracking (Blank, Duplicate, CRM, Spike Recovery)',
      'Automated warning (±2SD) and control (±3SD) limit evaluation',
      'Release hold on Certificates of Analysis when QC batches fail',
      'Inter-laboratory proficiency testing compliance tracking',
    ],
    dependencies: ['Central Database', 'Testing & Analysis Core', 'Deviation & CAPA'],
    liveMetrics: [
      { key: 'labRecords', labelId: 'Rekaman Uji Terkait', labelEn: 'Linked Lab Records', sourceLabel: 'labRecords', targetRoute: 'lab-monitoring' },
      { key: 'outOfSpecLab', labelId: 'Temuan Out of Spec', labelEn: 'Out of Spec Findings', sourceLabel: 'labRecords', targetRoute: 'lab-monitoring' },
    ],
    linkedModules: [
      {
        route: 'lab-monitoring',
        labelId: 'Buka Testing & Analysis',
        labelEn: 'Open Testing & Analysis',
        descriptionId: 'Pantau parameter Out of Spec yang saat ini tersedia.',
        descriptionEn: 'Monitor currently available out-of-spec parameters.',
      },
    ],
  },

  'certificate-of-analysis': {
    route: 'certificate-of-analysis',
    phaseLabel: 'Phase 1 · Reporting & Release',
    summaryId:
      'Fondasi penerbitan resmi Certificate of Analysis (CoA) bernomor urut, terverifikasi, dan terkunci pasca-persetujuan. Saat ini pembuatan laporan PDF bertanda tangan sudah berjalan di Testing & Analysis.',
    summaryEn:
      'Foundation for issuing numbered, controlled Certificates of Analysis (CoA) locked after final approval. Signed PDF lab reports are currently generated inside Testing & Analysis.',
    dataStrategyId:
      'Akan membangun arsip snapshot CoA permanen di atas data samplingPoints dan alur tanda tangan Review → Approve yang sudah berjalan.',
    dataStrategyEn:
      'Will store immutable CoA snapshots built directly on top of existing samplingPoints and the active Review → Approve signature workflow.',
    plannedCapabilitiesId: [
      'Penomoran CoA otomatis per organisasi dan fasilitas',
      'Snapshot permanen hasil uji + tanda tangan digital pasca-approval',
      'Kontrol revisi CoA (Amendment / Re-issue) dengan jejak alasan',
      'Distribusi PDF langsung melalui integrasi email Gmail',
    ],
    plannedCapabilitiesEn: [
      'Automated CoA numbering per organization and site',
      'Immutable snapshots of approved results and digital signatures',
      'Controlled revision history (amendment / re-issue) with reasons',
      'Direct PDF distribution via integrated email delivery',
    ],
    dependencies: ['Central Database', 'Audit Trail Service', 'Report Template Engine'],
    liveMetrics: [
      { key: 'samplingPoints', labelId: 'Laporan Titik Sampling', labelEn: 'Sampling Point Reports', sourceLabel: 'samplingPoints', targetRoute: 'lab-monitoring' },
      { key: 'pendingLabApprovals', labelId: 'Menunggu Tanda Tangan', labelEn: 'Awaiting Signature', sourceLabel: 'samplingPoints', targetRoute: 'lab-monitoring' },
    ],
    linkedModules: [
      {
        route: 'lab-monitoring',
        labelId: 'Buka Testing & Analysis (Export PDF)',
        labelEn: 'Open Testing & Analysis (PDF Export)',
        descriptionId: 'Gunakan fitur Export PDF dan workflow tanda tangan email yang aktif.',
        descriptionEn: 'Use the active PDF export and email signature workflow.',
      },
    ],
  },

  'equipment-instruments': {
    route: 'equipment-instruments',
    phaseLabel: 'Phase 1 · Shared Asset Registry',
    summaryId:
      'Fondasi inventaris khusus instrumen laboratorium. Tidak membuat sistem Equipment duplikat — seluruh aset tetap dikelola di satu sumber data pada Equipment Maintenance.',
    summaryEn:
      'Foundation for laboratory instrument specifications and status. Does not duplicate Equipment — all assets remain managed in one shared registry under Equipment Maintenance.',
    dataStrategyId:
      'Menggunakan ulang entitas equipment eksisting di IndexedDB dengan rencana ekstensi atribut tipe instrumen, serial number, dan metode uji terkait.',
    dataStrategyEn:
      'Reuses the existing equipment entity in IndexedDB, with planned extensions for instrument class, serial numbers, and linked test methods.',
    plannedCapabilitiesId: [
      'Klasifikasi instrumen laboratorium vs peralatan proses/utilitas',
      'Tautan langsung instrumen ke parameter uji dan log kalibrasi',
      'Status kelayakan pakai (In Service, Out of Service, Restricted)',
      'Riwayat verifikasi harian dan sertifikat IQ/OQ/PQ',
    ],
    plannedCapabilitiesEn: [
      'Classification separating lab instruments from plant equipment',
      'Direct linking of instruments to test methods and calibration logs',
      'Fitness-for-use status (In Service, Out of Service, Restricted)',
      'Daily verification logs and IQ/OQ/PQ qualification records',
    ],
    dependencies: ['Equipment Maintenance Registry'],
    liveMetrics: [
      { key: 'equipment', labelId: 'Total Aset Terdaftar', labelEn: 'Registered Assets', sourceLabel: 'equipment', targetRoute: 'equipment' },
      { key: 'equipmentMaintenanceDue', labelId: 'Perlu Perhatian/Jadwal', labelEn: 'Maintenance Due', sourceLabel: 'equipment', targetRoute: 'equipment' },
    ],
    linkedModules: [
      {
        route: 'equipment',
        labelId: 'Buka Equipment Maintenance',
        labelEn: 'Open Equipment Maintenance',
        descriptionId: 'Satu-satunya registri aktif untuk tambah, ubah, dan kelola aset.',
        descriptionEn: 'Single active registry to add, edit, and manage all equipment.',
      },
    ],
  },

  'calibration-management': {
    route: 'calibration-management',
    phaseLabel: 'Phase 1 · Asset Compliance Extension',
    summaryId:
      'Fondasi jadwal kalibrasi instrumen, sertifikat kalibrasi eksternal, dan notifikasi jatuh tempo. Saat ini field tanggal dan status kalibrasi dasar sudah tersimpan di Equipment Maintenance.',
    summaryEn:
      'Foundation for instrument calibration schedules, vendor certificates, and due-date alerts. Basic calibration dates and statuses are currently stored in Equipment Maintenance.',
    dataStrategyId:
      'Memperluas atribut calibrationDate dan calibrationStatus pada entitas equipment yang ada dengan histori sertifikat tanpa menduplikasi data aset.',
    dataStrategyEn:
      'Extends existing calibrationDate and calibrationStatus fields on the equipment entity with certificate history without duplicating assets.',
    plannedCapabilitiesId: [
      'Riwayat kalibrasi internal/eksternal beserta unggahan sertifikat PDF',
      'Perhitungan otomatis jatuh tempo dan pengingat sebelum kadaluarsa',
      'Penilaian toleransi/uncertainty hasil kalibrasi',
      'Pengaitan otomatis status kalibrasi ke kelayakan analisis lab',
    ],
    plannedCapabilitiesEn: [
      'Internal and external calibration history with certificate uploads',
      'Automated due-date calculation and pre-expiry reminders',
      'Tolerance and measurement uncertainty evaluation',
      'Automatic lockouts linking overdue calibration to lab testing',
    ],
    dependencies: ['Equipment Maintenance Registry', 'Document Control'],
    liveMetrics: [
      { key: 'equipment', labelId: 'Total Peralatan', labelEn: 'Total Equipment', sourceLabel: 'equipment', targetRoute: 'equipment' },
      { key: 'equipmentWithCalibration', labelId: 'Memiliki Data Kalibrasi', labelEn: 'With Calibration Data', sourceLabel: 'equipment', targetRoute: 'equipment' },
    ],
    linkedModules: [
      {
        route: 'equipment',
        labelId: 'Kelola Kalibrasi di Equipment Maintenance',
        labelEn: 'Manage Calibration in Equipment Maintenance',
        descriptionId: 'Perbarui tanggal dan status kalibrasi langsung pada aset terkait.',
        descriptionEn: 'Update calibration dates and status directly on asset records.',
      },
    ],
  },

  'chemical-reagents': {
    route: 'chemical-reagents',
    phaseLabel: 'Phase 1 · Shared Inventory Extension',
    summaryId:
      'Fondasi pengelolaan khusus bahan kimia, reagen, standar referensi, dan SDS/MSDS. Tidak membuat database inventaris baru — tetap terhubung ke Material & Logistics.',
    summaryEn:
      'Foundation for dedicated chemical, reagent, reference standard, and SDS/MSDS tracking. Does not create a duplicate inventory database — linked directly to Material & Logistics.',
    dataStrategyId:
      'Memfilter dan memperluas entitas materialInventory eksisting (kategori Chemical & Reagent, batchOrLot, hazardClass, dan expiryDate).',
    dataStrategyEn:
      'Filters and extends the existing materialInventory entity (Chemical & Reagent categories, batchOrLot, hazardClass, and expiryDate).',
    plannedCapabilitiesId: [
      'Pemantauan masa simpan setelah dibuka (opened date & expiration)',
      'Tautan dokumen SDS/MSDS dan klasifikasi bahaya (GHS)',
      'Pencatatan konsumsi reagen per batch analisis',
      'Peringatan stok minimum dan pesanan ulang terintegrasi',
    ],
    plannedCapabilitiesEn: [
      'Post-opening shelf-life tracking (opened date and expiry)',
      'SDS/MSDS document attachments and GHS hazard classifications',
      'Reagent consumption tracking tied to analytical batches',
      'Integrated minimum stock alerts and reorder requests',
    ],
    dependencies: ['Material & Logistics Core', 'Document Control'],
    liveMetrics: [
      { key: 'chemicalItems', labelId: 'Item Kimia & Reagen', labelEn: 'Chemical & Reagent Items', sourceLabel: 'materialInventory', targetRoute: 'material-inventory' },
      { key: 'materialInventory', labelId: 'Total Material Terdaftar', labelEn: 'Total Material Records', sourceLabel: 'materialInventory', targetRoute: 'material-inventory' },
    ],
    linkedModules: [
      {
        route: 'material-inventory',
        labelId: 'Buka Material & Logistics',
        labelEn: 'Open Material & Logistics',
        descriptionId: 'Kelola stok bahan kimia, lot, dan masa kedaluwarsa di satu modul.',
        descriptionEn: 'Manage chemical stock, lot numbers, and expiry dates in one place.',
      },
    ],
  },

  'quality-management': {
    route: 'quality-management',
    phaseLabel: 'Phase 2 · QMS Foundation',
    summaryId:
      'Fondasi Sistem Manajemen Mutu (ISO/IEC 17025 / ISO 9001) mencakup sasaran mutu, tinjauan manajemen, dan audit internal. Belum ada data kepatuhan yang dibuat.',
    summaryEn:
      'Foundation for Quality Management Systems (ISO/IEC 17025 / ISO 9001) covering quality objectives, management reviews, and internal audits. No mock compliance records are seeded.',
    dataStrategyId:
      'Memerlukan koleksi database terpusat baru yang terhubung ke Document Control, Deviation & CAPA, dan Audit Trail.',
    dataStrategyEn:
      'Requires a new centralized database schema linked with Document Control, Deviation & CAPA, and Audit Trail.',
    plannedCapabilitiesId: [
      'Perencanaan audit internal dan pelacakan temuan',
      'Register risiko dan peluang mutu lintas fasilitas',
      'Notulen Management Review dan KPI sasaran mutu',
      'Tautan otomatis temuan audit ke Action Tracker / CAPA',
    ],
    plannedCapabilitiesEn: [
      'Internal audit scheduling and finding tracking',
      'Cross-site quality risk and opportunity register',
      'Management review minutes and quality objective KPIs',
      'Automatic linking of audit findings to Action Tracker / CAPA',
    ],
    dependencies: ['Central Database', 'Document Control', 'Deviation & CAPA'],
    liveMetrics: [
      { key: 'followUps', labelId: 'Action Item Terkait', labelEn: 'Active Action Items', sourceLabel: 'followUps', targetRoute: 'follow-up' },
      { key: 'meetings', labelId: 'Rekaman Rapat / MoM', labelEn: 'Meeting Records', sourceLabel: 'meetings', targetRoute: 'meetings' },
    ],
    linkedModules: [
      {
        route: 'meetings',
        labelId: 'Buka Meetings & MoM',
        labelEn: 'Open Meetings & MoM',
        descriptionId: 'Gunakan untuk mencatat tinjauan mutu sementara.',
        descriptionEn: 'Use to record interim quality review meetings.',
      },
      {
        route: 'follow-up',
        labelId: 'Buka Action Tracker',
        labelEn: 'Open Action Tracker',
        descriptionId: 'Lacak tindak lanjut temuan operasional saat ini.',
        descriptionEn: 'Track follow-up actions from operational findings.',
      },
    ],
  },

  'document-control': {
    route: 'document-control',
    phaseLabel: 'Phase 2 · Controlled Documents',
    summaryId:
      'Fondasi pengendalian dokumen terkontrol (SOP, Work Instruction, Form, SDS, Sertifikat) dengan manajemen versi dan siklus persetujuan.',
    summaryEn:
      'Foundation for controlled documents (SOPs, Work Instructions, Forms, SDS, Certificates) with version control and approval lifecycles.',
    dataStrategyId:
      'Memerlukan penyimpanan file/objek backend yang aman beserta tabel metadata revisi, hak akses, dan histori persetujuan.',
    dataStrategyEn:
      'Requires secure backend object storage alongside version metadata, access controls, and approval history tables.',
    plannedCapabilitiesId: [
      'Repositori terpusat SOP, metode uji, form, dan SDS',
      'Kontrol versi (Draft → Review → Approved → Obsolete)',
      'Jadwal tinjauan berkala dan pengingat kadaluarsa dokumen',
      'Pencatatan konfirmasi baca oleh personel terkait',
    ],
    plannedCapabilitiesEn: [
      'Central repository for SOPs, test methods, forms, and SDS sheets',
      'Lifecycle version control (Draft → Review → Approved → Obsolete)',
      'Periodic review schedules and expiration reminders',
      'Read-and-acknowledge tracking for assigned staff',
    ],
    dependencies: ['File Storage Backend', 'Workflow Engine', 'RBAC & Auth'],
    liveMetrics: [],
    linkedModules: [
      {
        route: 'settings',
        labelId: 'Buka Settings & Backup',
        labelEn: 'Open Settings & Backup',
        descriptionId: 'Kelola ekspor dan cadangan data lokal saat ini.',
        descriptionEn: 'Manage local data backups and exports today.',
      },
    ],
  },

  'deviation-capa': {
    route: 'deviation-capa',
    phaseLabel: 'Phase 2 · Quality Compliance',
    summaryId:
      'Fondasi pencatatan penyimpangan (Deviation / Non-Conformance), analisis akar masalah (RCA), serta Corrective & Preventive Action (CAPA).',
    summaryEn:
      'Foundation for recording deviations (non-conformances), root cause analysis (RCA), and Corrective & Preventive Actions (CAPA).',
    dataStrategyId:
      'Akan terhubung dengan Action Tracker (followUps) dan HSE & Safety untuk tindak lanjut serta verifikasi efektivitas.',
    dataStrategyEn:
      'Designed to integrate with Action Tracker (followUps) and HSE & Safety for action execution and effectiveness verification.',
    plannedCapabilitiesId: [
      'Pencatatan penyimpangan mutu, hasil OOS, dan insiden operasional',
      'Alur RCA terstruktur (5-Why / Fishbone) dan penilaian dampak',
      'Penugasan tindakan korektif/preventif beserta tanggal jatuh tempo',
      'Tahap verifikasi efektivitas sebelum penutupan kasus',
    ],
    plannedCapabilitiesEn: [
      'Logging of quality deviations, OOS events, and operational incidents',
      'Structured RCA (5-Why / Fishbone) and impact assessment',
      'CAPA assignment with due dates and responsible owners',
      'Effectiveness verification step prior to case closure',
    ],
    dependencies: ['Central Database', 'Workflow Engine', 'Action Tracker Core'],
    liveMetrics: [
      { key: 'overdueFollowUps', labelId: 'Action Overdue', labelEn: 'Overdue Actions', sourceLabel: 'followUps', targetRoute: 'follow-up' },
      { key: 'openHse', labelId: 'Observasi HSE Terbuka', labelEn: 'Open HSE Observations', sourceLabel: 'hse', targetRoute: 'hse' },
    ],
    linkedModules: [
      {
        route: 'follow-up',
        labelId: 'Buka Action Tracker',
        labelEn: 'Open Action Tracker',
        descriptionId: 'Pantau seluruh tindakan perbaikan aktif saat ini.',
        descriptionEn: 'Track all currently active corrective actions.',
      },
      {
        route: 'hse',
        labelId: 'Buka HSE & Safety',
        labelEn: 'Open HSE & Safety',
        descriptionId: 'Tinjau observasi keselamatan dan rekomendasi terbuka.',
        descriptionEn: 'Review open safety observations and recommendations.',
      },
    ],
  },

  'audit-trail': {
    route: 'audit-trail',
    phaseLabel: 'Phase 1 · Core Platform Security',
    summaryId:
      'Fondasi log audit permanen (immutable) untuk mencatat siapa melakukan apa, kapan, serta perubahan sebelum/sesudah. Tidak menampilkan entri log fiktif.',
    summaryEn:
      'Foundation for an immutable audit log recording who changed what, when, and before/after values. Displays zero fabricated log entries.',
    dataStrategyId:
      'Membutuhkan server-side append-only database table dan autentikasi pengguna agar integritas jejak audit dapat dipertanggungjawabkan.',
    dataStrategyEn:
      'Requires a server-side append-only table and authenticated user sessions so audit records are tamper-evident.',
    plannedCapabilitiesId: [
      'Pencatatan otomatis Create, Update, Delete, Sign, dan Export',
      'Perbandingan nilai sebelum dan sesudah (diff) per field',
      'Filter berdasarkan pengguna, modul, entitas, dan rentang waktu',
      'Dukungan ekspor kepatuhan (read-only) untuk auditor',
    ],
    plannedCapabilitiesEn: [
      'Automatic logging of Create, Update, Delete, Sign, and Export events',
      'Before-and-after field diff inspection',
      'Filtering by user, module, record ID, and timestamp range',
      'Read-only compliance export for external auditors',
    ],
    dependencies: ['Authentication Backend', 'Append-Only Audit Store'],
    liveMetrics: [],
    linkedModules: [
      {
        route: 'settings',
        labelId: 'Buka Settings & Backup',
        labelEn: 'Open Settings & Backup',
        descriptionId: 'Profil pengguna lokal dan manajemen cadangan data.',
        descriptionEn: 'Local user profile and backup management.',
      },
    ],
  },

  'operational-monitoring': {
    route: 'operational-monitoring',
    phaseLabel: 'Phase 2 · Operations Extension',
    summaryId:
      'Fondasi pemantauan parameter operasi harian lintas unit/fasilitas dan serah terima shift. Aktivitas harian saat ini tetap dicatat di Daily Work Log.',
    summaryEn:
      'Foundation for continuous operational parameter monitoring across units and shift handovers. Daily entries are currently maintained in Daily Work Log.',
    dataStrategyId:
      'Dirancang untuk membaca aktivitas berkategori Production Monitoring dari activities dan titik pemantauan dari samplingPoints.',
    dataStrategyEn:
      'Designed to build on Production Monitoring entries in activities alongside existing samplingPoints definitions.',
    plannedCapabilitiesId: [
      'Logsheet operasional terstruktur per unit dan shift',
      'Batas alarm operasi dan perbandingan antar shift',
      'Ringkasan handover otomatis antar shift kerja',
      'Integrasi opsional dengan data SCADA / Historian',
    ],
    plannedCapabilitiesEn: [
      'Structured operational logsheets grouped by unit and shift',
      'Operating alarm thresholds and shift-to-shift comparisons',
      'Automated handover summaries between shifts',
      'Optional integration with SCADA / Historian feeds',
    ],
    dependencies: ['Central Database', 'Daily Work Log Core'],
    liveMetrics: [
      { key: 'activities', labelId: 'Log Aktivitas Harian', labelEn: 'Daily Activity Logs', sourceLabel: 'activities', targetRoute: 'daily-log' },
      { key: 'equipment', labelId: 'Peralatan Terdaftar', labelEn: 'Tracked Equipment', sourceLabel: 'equipment', targetRoute: 'equipment' },
    ],
    linkedModules: [
      {
        route: 'daily-log',
        labelId: 'Buka Daily Work Log',
        labelEn: 'Open Daily Work Log',
        descriptionId: 'Catat aktivitas monitoring harian dan catatan handover saat ini.',
        descriptionEn: 'Record daily monitoring activities and handover notes today.',
      },
    ],
  },

  'sampling-schedule': {
    route: 'sampling-schedule',
    phaseLabel: 'Phase 2 · Field Operations',
    summaryId:
      'Fondasi kalender dan jadwal pengambilan sampel rutin maupun ad-hoc untuk tim lapangan dan laboratorium.',
    summaryEn:
      'Foundation for scheduling routine and ad-hoc field sampling routes for operations and laboratory teams.',
    dataStrategyId:
      'Terhubung ke Lab Templates dan Sampling Points eksisting untuk menghindari duplikasi daftar titik sampel.',
    dataStrategyEn:
      'Links directly to existing Lab Templates and Sampling Points to avoid duplicating sampling point lists.',
    plannedCapabilitiesId: [
      'Jadwal berulang (harian, mingguan, bulanan) per titik sampling',
      'Penugasan petugas sampling dan daftar botol/wadah yang dibutuhkan',
      'Tampilan kalender kepatuhan (Scheduled, Collected, Missed, Delayed)',
      'Pembuatan otomatis draft Sample Management saat sampel diambil',
    ],
    plannedCapabilitiesEn: [
      'Recurring schedules (daily, weekly, monthly) per sampling point',
      'Sampler assignment and required container checklists',
      'Compliance calendar (Scheduled, Collected, Missed, Delayed)',
      'Automatic Sample Management draft creation upon collection',
    ],
    dependencies: ['Central Database', 'Sample Management Link', 'Notification Engine'],
    liveMetrics: [
      { key: 'samplingPoints', labelId: 'Titik Sampling Tercatat', labelEn: 'Sampling Point Records', sourceLabel: 'samplingPoints', targetRoute: 'lab-monitoring' },
      { key: 'sampleReceivings', labelId: 'Sampel Diterima', labelEn: 'Samples Received', sourceLabel: 'sampleReceivings', targetRoute: 'sample-receiving' },
    ],
    linkedModules: [
      {
        route: 'sample-receiving',
        labelId: 'Buka Sampel Register',
        labelEn: 'Open Sample Management',
        descriptionId: 'Catat penerimaan sampel lapangan saat tiba di laboratorium.',
        descriptionEn: 'Log incoming field samples as they arrive at the lab.',
      },
      {
        route: 'lab-monitoring',
        labelId: 'Buka Testing & Analysis',
        labelEn: 'Open Testing & Analysis',
        descriptionId: 'Kelola template dan daftar titik sampling aktif.',
        descriptionEn: 'Manage active templates and sampling point records.',
      },
    ],
  },

  'organization-sites': {
    route: 'organization-sites',
    phaseLabel: 'Phase 1 · Multi-Tenant Core',
    summaryId:
      'Fondasi manajemen multi-organisasi, fasilitas, unit kerja, dan lokasi operasional. Saat ini aplikasi berjalan dalam satu ruang kerja lokal (local-default-org).',
    summaryEn:
      'Foundation for multi-organization, site, department, and facility hierarchy management. Currently operating in a single local workspace (local-default-org).',
    dataStrategyId:
      'Setiap profil navigasi lokal sudah diisolasi dengan kunci organizationId. Backend multi-tenant akan menambahkan isolasi penuh di tingkat database.',
    dataStrategyEn:
      'Local navigation profiles are already scoped by organizationId. The multi-tenant backend will enforce full database-level isolation.',
    plannedCapabilitiesId: [
      'Pendaftaran organisasi, site/fasilitas, dan unit/departemen',
      'Isolasi data dan konfigurasi modul per organisasi',
      'Branding, zona waktu, bahasa default, dan format penomoran dokumen',
      'Manajemen lisensi modul per tenant',
    ],
    plannedCapabilitiesEn: [
      'Organization, site/facility, and department hierarchy setup',
      'Strict tenant-level isolation for records and module settings',
      'Custom branding, timezone, default language, and document numbering',
      'Per-tenant module licensing and entitlements',
    ],
    dependencies: ['Multi-Tenant Backend', 'RBAC & Auth'],
    liveMetrics: [],
    linkedModules: [
      {
        route: 'module-configuration',
        labelId: 'Buka Module Configuration',
        labelEn: 'Open Module Configuration',
        descriptionId: 'Atur visibilitas modul untuk ruang kerja lokal saat ini.',
        descriptionEn: 'Configure module visibility for the current local workspace.',
      },
    ],
  },

  'user-management': {
    route: 'user-management',
    phaseLabel: 'Phase 1 · Identity & RBAC',
    summaryId:
      'Fondasi manajemen akun pengguna, peran (Roles), dan izin akses (Permissions) berbasis server. Tidak menampilkan daftar pengguna fiktif.',
    summaryEn:
      'Foundation for server-backed user accounts, roles, and granular permission management. No fabricated user directory is shown.',
    dataStrategyId:
      'Memerlukan backend autentikasi agar kontrol akses berlaku aman. Sementara itu, pratinjau filter izin menu dapat diuji langsung di Module Configuration.',
    dataStrategyEn:
      'Requires backend authentication for enforceable security. In the interim, menu permission visibility presets can be previewed in Module Configuration.',
    plannedCapabilitiesId: [
      'Undangan pengguna, aktivasi akun, dan penugasan multi-site',
      'Role builder dengan izin granular per modul dan aksi',
      'Autentikasi SSO / OAuth / MFA untuk lingkungan enterprise',
      'Riwayat sesi login dan pencabutan akses seketika',
    ],
    plannedCapabilitiesEn: [
      'User invitations, lifecycle status, and multi-site assignments',
      'Role builder with granular module and action permissions',
      'Enterprise SSO / OAuth / MFA authentication support',
      'Session history and instant access revocation',
    ],
    dependencies: ['Authentication Backend', 'RBAC Policy Engine'],
    liveMetrics: [],
    linkedModules: [
      {
        route: 'module-configuration',
        labelId: 'Uji Pratinjau Izin Menu',
        labelEn: 'Preview Menu Permissions',
        descriptionId: 'Simulasikan tampilan sidebar untuk tiap preset peran secara lokal.',
        descriptionEn: 'Preview sidebar visibility across role presets locally.',
      },
      {
        route: 'settings',
        labelId: 'Profil Pengguna Aktif',
        labelEn: 'Active User Profile',
        descriptionId: 'Perbarui profil pengguna lokal saat ini di Settings & Backup.',
        descriptionEn: 'Edit the current local user profile in Settings & Backup.',
      },
    ],
  },

  'form-builder': {
    route: 'form-builder',
    phaseLabel: 'Phase 3 · Customization Layer',
    summaryId:
      'Fondasi perancang formulir dinamis dan custom fields agar setiap industri dapat menyesuaikan input tanpa perubahan kode aplikasi.',
    summaryEn:
      'Foundation for a dynamic form and custom field designer enabling each industry or customer to tailor inputs without code changes.',
    dataStrategyId:
      'Membutuhkan penyimpanan definisi skema JSON berversi per organisasi yang divalidasi oleh server.',
    dataStrategyEn:
      'Requires versioned per-organization JSON schema storage validated on the server.',
    plannedCapabilitiesId: [
      'Penambahan custom fields (teks, angka, dropdown, tanggal, file, tanda tangan)',
      'Logika kondisi (tampilkan/sembunyikan dan wajib isi bersyarat)',
      'Manajemen versi template formulir per modul',
      'Pratinjau langsung tampilan formulir sebelum publikasi',
    ],
    plannedCapabilitiesEn: [
      'Custom field definitions (text, number, select, date, file, signature)',
      'Conditional visibility and required-field validation rules',
      'Versioned form templates scoped per module',
      'Live preview mode before publishing to users',
    ],
    dependencies: ['Schema Registry Backend', 'Multi-Tenant Core'],
    liveMetrics: [],
    linkedModules: [
      {
        route: 'lab-monitoring',
        labelId: 'Lihat Lab Templates Eksisting',
        labelEn: 'View Existing Lab Templates',
        descriptionId: 'Gunakan template parameter uji dinamis yang sudah aktif di Lab.',
        descriptionEn: 'Use the dynamic test parameter templates already live in Lab.',
      },
    ],
  },

  'workflow-builder': {
    route: 'workflow-builder',
    phaseLabel: 'Phase 3 · Customization Layer',
    summaryId:
      'Fondasi perancang alur kerja (status, tingkat persetujuan, dan pemicu notifikasi) yang dapat dikonfigurasi per organisasi.',
    summaryEn:
      'Foundation for configurable workflow sequences, approval tiers, and notification triggers tailored per organization.',
    dataStrategyId:
      'Akan menstandarkan alur Draft → Pending Review → Pending Approval → Approved yang sudah berjalan pada laporan laboratorium.',
    dataStrategyEn:
      'Will generalize the existing Draft → Pending Review → Pending Approval → Approved workflow currently live in laboratory reports.',
    plannedCapabilitiesId: [
      'Definisi tahapan status dan aturan transisi per modul',
      'Konfigurasi approval bertingkat berdasarkan peran atau nilai',
      'Pemicu notifikasi email/in-app otomatis saat status berubah',
      'Validasi tanda tangan elektronik dan batas SLA eskalasi',
    ],
    plannedCapabilitiesEn: [
      'Custom workflow states and transition rules per module',
      'Multi-tier approvals routed by role or threshold conditions',
      'Automated email/in-app triggers on state transitions',
      'Electronic signature requirements and SLA escalation timers',
    ],
    dependencies: ['Workflow Engine', 'Notification Engine', 'RBAC & Auth'],
    liveMetrics: [
      { key: 'pendingLabApprovals', labelId: 'Laporan Lab Dalam Workflow', labelEn: 'Lab Reports in Workflow', sourceLabel: 'samplingPoints', targetRoute: 'lab-monitoring' },
    ],
    linkedModules: [
      {
        route: 'lab-monitoring',
        labelId: 'Lihat Workflow Laporan Lab',
        labelEn: 'View Lab Report Workflow',
        descriptionId: 'Alur Submit → Review → Approve dengan notifikasi email sudah aktif.',
        descriptionEn: 'Submit → Review → Approve workflow with email alerts is active.',
      },
    ],
  },

  'dashboard-builder': {
    route: 'dashboard-builder',
    phaseLabel: 'Phase 3 · Customization Layer',
    summaryId:
      'Fondasi perancang tata letak dashboard per peran dan organisasi untuk memilih KPI, widget, serta sumber data yang relevan.',
    summaryEn:
      'Foundation for configurable role- and organization-specific dashboard layouts with selectable KPI cards, widgets, and data bindings.',
    dataStrategyId:
      'Memerlukan registrasi widget terstandar dan penyimpanan preferensi layout per organisasi di server.',
    dataStrategyEn:
      'Requires a standardized widget registry and server-persisted per-organization layout definitions.',
    plannedCapabilitiesId: [
      'Penyusunan tata letak kartu KPI dan grafik berbasis grid',
      'Binding widget ke data modul yang diaktifkan organisasi',
      'Profil dashboard berbeda per peran (Manajemen, Lab, Maintenance, HSE)',
      'Reset ke tata letak default platform kapan saja',
    ],
    plannedCapabilitiesEn: [
      'Grid-based arrangement of KPI cards and analytical widgets',
      'Data binding to modules enabled for the organization',
      'Role-specific dashboard profiles (Exec, Lab, Maintenance, HSE)',
      'One-click reset to platform default layout',
    ],
    dependencies: ['Analytics Engine', 'Multi-Tenant Core', 'RBAC & Auth'],
    liveMetrics: [],
    linkedModules: [
      {
        route: 'dashboard',
        labelId: 'Buka Dashboard Aktif',
        labelEn: 'Open Active Dashboard',
        descriptionId: 'Lihat dashboard operasional yang saat ini terhubung ke data aktual.',
        descriptionEn: 'View the live operational dashboard connected to real records.',
      },
    ],
  },
};
