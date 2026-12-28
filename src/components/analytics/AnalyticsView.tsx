import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  FlaskConical,
  Wrench,
  Package,
  ShieldCheck,
  Gauge,
  FileSpreadsheet,
  CalendarClock,
  History,
  RefreshCw,
  FileText,
  Download,
  Database,
  CheckCircle2,
} from 'lucide-react';
import { useApp, NavModule } from '../../context/AppContext';
import type {
  AnalyticsFilterPresetRecord,
  AnalyticsFilterState,
  ReportExecutionHistoryRecord,
  ReportExportFormat,
} from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import {
  AnalyticsDataset,
  computeAnalyticsSnapshot,
  invalidateAnalyticsCache,
} from '../../services/analytics/analyticsEngine';
import { runAnalyticsExport } from '../../services/analytics/reportExporter';
import { AnalyticsGlobalFilterBar } from './AnalyticsGlobalFilterBar';
import { AnalyticsOverviewTab } from './AnalyticsOverviewTab';
import {
  AssetAnalyticsTab,
  LaboratoryAnalyticsTab,
  MaterialAnalyticsTab,
  OperationalAnalyticsTab,
  QualityHseAnalyticsTab,
} from './AnalyticsDomainTabs';
import { CustomKpiBuilderTab } from './CustomKpiBuilderTab';
import { ReportBuilderTab } from './ReportBuilderTab';
import { ScheduledReportsTab } from './ScheduledReportsTab';
import { ReportHistoryTab } from './ReportHistoryTab';

type AnalyticsTabId =
  | 'overview'
  | 'operational'
  | 'laboratory'
  | 'asset'
  | 'material'
  | 'quality-hse'
  | 'custom-kpi'
  | 'report-builder'
  | 'schedules'
  | 'history';

const TABS: { id: AnalyticsTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Executive Overview', icon: BarChart3 },
  { id: 'operational', label: 'Operational', icon: Briefcase },
  { id: 'laboratory', label: 'Laboratory', icon: FlaskConical },
  { id: 'asset', label: 'Asset & Maint.', icon: Wrench },
  { id: 'material', label: 'Material & Chem.', icon: Package },
  { id: 'quality-hse', label: 'Quality & HSE', icon: ShieldCheck },
  { id: 'custom-kpi', label: 'Custom KPIs', icon: Gauge },
  { id: 'report-builder', label: 'Reports & Cross-Module', icon: FileSpreadsheet },
  { id: 'schedules', label: 'Schedules', icon: CalendarClock },
  { id: 'history', label: 'History', icon: History },
];

const makeDefaultFilters = (): AnalyticsFilterState => {
  const today = new Date().toISOString().slice(0, 10);
  const start = `${today.slice(0, 7)}-01`;
  return {
    organizationId: DEFAULT_ORGANIZATION_ID,
    siteId: 'ALL',
    department: 'ALL',
    businessUnit: 'ALL',
    datePreset: 'this_month',
    startDate: start,
    endDate: today,
    timezone: 'Asia/Jakarta',
    activityCategory: 'ALL',
    sampleType: 'ALL',
    testParameter: 'ALL',
    equipmentId: 'ALL',
    status: 'ALL',
    priority: 'ALL',
  };
};

const uniqueSorted = (vals: (string | undefined)[]): string[] =>
  Array.from(new Set(vals.map((v) => (v || '').trim()).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b)
  );

export const AnalyticsView: React.FC = () => {
  const {
    activities,
    followUps,
    sampleReceivings,
    testRequests,
    samplingPoints,
    qcSamples,
    qcBatches,
    coaDocuments,
    equipment,
    materialInventory,
    deviations,
    qmsAudits,
    controlledDocuments,
    hse,
    meetings,
    operationalLogsheets,
    samplingSchedules,
    orgSites,
    analyticsKpis,
    saveAnalyticsKpi,
    deleteAnalyticsKpi,
    analyticsReportTemplates,
    saveAnalyticsReportTemplate,
    deleteAnalyticsReportTemplate,
    analyticsFilterPresets,
    saveAnalyticsFilterPreset,
    deleteAnalyticsFilterPreset,
    analyticsSchedules,
    saveAnalyticsSchedule,
    deleteAnalyticsSchedule,
    analyticsHistory,
    saveAnalyticsHistory,
    deleteAnalyticsHistory,
    appendLimsAuditLog,
    userProfile,
    setCurrentModule,
  } = useApp();

  const [activeTab, setActiveTab] = useState<AnalyticsTabId>('overview');
  const [filters, setFilters] = useState<AnalyticsFilterState>(makeDefaultFilters);
  const [refreshTick, setRefreshTick] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const actorName = userProfile?.name || 'WorkHub User';
  const actorEmail = userProfile?.email || undefined;
  const companyName = userProfile?.company || 'WorkHub Enterprise Platform';

  const dataset: AnalyticsDataset = useMemo(
    () => ({
      organizationId: DEFAULT_ORGANIZATION_ID,
      activities,
      followUps,
      sampleReceivings,
      testRequests,
      samplingPoints,
      qcSamples,
      qcBatches,
      coaDocuments,
      equipment,
      materialInventory,
      deviations,
      qmsAudits,
      controlledDocuments,
      hse,
      meetings,
      operationalLogsheets,
      samplingSchedules,
    }),
    [
      activities,
      followUps,
      sampleReceivings,
      testRequests,
      samplingPoints,
      qcSamples,
      qcBatches,
      coaDocuments,
      equipment,
      materialInventory,
      deviations,
      qmsAudits,
      controlledDocuments,
      hse,
      meetings,
      operationalLogsheets,
      samplingSchedules,
    ]
  );

  const snapshot = useMemo(
    () => computeAnalyticsSnapshot(dataset, filters, refreshTick > 0),
    [dataset, filters, refreshTick]
  );

  const filterOptions = useMemo(
    () => ({
      departments: uniqueSorted([
        ...activities.map((a) => a.relatedPersonOrDept),
        ...followUps.map((f) => f.department),
        ...testRequests.map((r) => r.requesterDepartment),
        ...controlledDocuments.map((d) => d.department),
      ]),
      businessUnits: uniqueSorted([
        ...samplingPoints.map((s) => s.wellOrUnit),
        ...equipment.map((e) => e.system),
      ]),
      activityCategories: uniqueSorted(activities.map((a) => a.category)),
      sampleTypes: uniqueSorted([
        ...sampleReceivings.map((s) => s.sampleType),
        ...samplingPoints.map((s) => s.sampleType || s.category),
      ]),
      parameters: uniqueSorted([
        ...samplingPoints.flatMap((sp) => sp.parameters.map((p) => p.name)),
        ...qcSamples.map((q) => q.parameterName),
      ]),
    }),
    [activities, followUps, testRequests, controlledDocuments, samplingPoints, equipment, sampleReceivings, qcSamples]
  );

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleRefresh = () => {
    invalidateAnalyticsCache(DEFAULT_ORGANIZATION_ID);
    setRefreshTick((t) => t + 1);
    showNotice('Analytics cache cleared & recomputed from live IndexedDB stores.');
  };

  const handleSavePreset = async (name: string) => {
    const now = new Date().toISOString();
    const rec: AnalyticsFilterPresetRecord = {
      id: `flt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      name,
      filters: { ...filters },
      createdBy: actorName,
      createdAt: now,
      updatedAt: now,
    };
    await saveAnalyticsFilterPreset(rec);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'analytics_filter_preset',
      entityId: rec.id,
      entityLabel: name,
      action: 'Filter Preset Saved',
      actor: actorName,
      actorEmail,
      details: `Preset saved for period ${filters.datePreset}`,
    });
    showNotice(`Saved filter preset "${name}".`);
  };

  const handleDeletePreset = async (id: string) => {
    const existing = analyticsFilterPresets.find((p) => p.id === id);
    await deleteAnalyticsFilterPreset(id);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'analytics_filter_preset',
      entityId: id,
      entityLabel: existing?.name || id,
      action: 'Filter Preset Deleted',
      actor: actorName,
      actorEmail,
      details: 'Removed saved filter preset',
    });
  };

  const handleAudit = async (
    entityType:
      | 'analytics_kpi'
      | 'analytics_report_template'
      | 'analytics_filter_preset'
      | 'analytics_schedule'
      | 'analytics_export',
    entityId: string,
    entityLabel: string,
    action: string,
    details: string
  ) => {
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType,
      entityId,
      entityLabel,
      action,
      actor: actorName,
      actorEmail,
      details,
    });
  };

  const handleQuickExportExecutive = async (format: ReportExportFormat) => {
    const headers = [
      'KPI',
      'Value',
      'Unit',
      'Previous Value',
      'Abs Diff',
      'Pct Change',
      'Data Source',
      'Period',
      'Note',
    ];
    const rows = snapshot.executiveKpis.map((k) => ({
      KPI: k.label,
      Value: k.currentValue,
      Unit: k.unit,
      'Previous Value': k.previousValue,
      'Abs Diff': k.absDiff,
      'Pct Change': k.pctChange !== null ? `${k.pctChange}%` : '—',
      'Data Source': k.dataSource,
      Period: k.reportingPeriod,
      Note: k.note || '',
    }));
    const filterSummary = `Period: ${snapshot.window.startDate} → ${snapshot.window.endDate} | Site: ${filters.siteId} | Dept: ${filters.department}`;
    const res = runAnalyticsExport(format, {
      filenameBase: `workhub-executive-summary-${snapshot.window.startDate}`,
      headers,
      rows,
      branding: {
        companyName,
        reportTitle: 'Executive Analytics Summary',
        headerText: 'Cross-Module Enterprise Operations & Laboratory Overview',
        footerText: 'Generated by WorkHub Enterprise Analytics & Reporting Engine',
        confidentialityLabel: 'Internal',
        preparedBy: actorName,
        reviewedBy: '',
        includePageNumbers: true,
        includeTimestamp: true,
      },
      reportingPeriod: snapshot.window.label,
      filterSummary,
      sourceSummary: 'All WorkHub IndexedDB Stores (16 live modules)',
    });
    const hist: ReportExecutionHistoryRecord = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: filters.siteId !== 'ALL' ? filters.siteId : undefined,
      reportName: 'Executive Analytics Summary',
      dataSource: 'executive-snapshot',
      format,
      rowCount: res.rowCount,
      trigger: 'Manual Export',
      status: 'Completed',
      deliveryStatus: 'Downloaded Locally',
      retryCount: 0,
      filterSummary,
      sourceSummary: 'Executive KPI Snapshot (14 KPIs)',
      checksum: res.checksum,
      executedBy: actorName,
      executedAt: new Date().toISOString(),
    };
    await saveAnalyticsHistory(hist);
    await handleAudit(
      'analytics_export',
      hist.id,
      hist.reportName,
      `Quick Export ${format}`,
      `Rows: ${res.rowCount}, Checksum: ${res.checksum}`
    );
    showNotice(`Exported Executive Summary (${format}, ${res.checksum}).`);
  };

  const totalLiveRecords = snapshot.coverage.reduce((sum, c) => sum + c.totalRecords, 0);

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#172033] dark:text-white tracking-tight">
            Analytics &amp; Reporting Engine
          </h1>
          <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time cross-module intelligence, custom KPIs, branded report exports, and audit-ready traceability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleQuickExportExecutive('PDF')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E1629] hover:bg-slate-800 text-white px-3 py-1.5 text-xs font-semibold transition-colors"
          >
            <FileText className="h-3.5 w-3.5" /> Executive PDF
          </button>
          <button
            type="button"
            onClick={() => handleQuickExportExecutive('Excel')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D625C] text-white px-3 py-1.5 text-xs font-semibold transition-colors"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
          </button>
          <button
            type="button"
            onClick={() => handleQuickExportExecutive('CSV')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192C] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-1.5 text-xs font-semibold transition-colors"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
        </div>
      </div>

      {/* Data Freshness & Coverage Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] px-3.5 py-2 text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
            <Database className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#21C7B7]" />
            Local IndexedDB (Single Source of Truth)
          </span>
          <span>
            Indexed Records: <strong className="font-mono text-[#172033] dark:text-white">{totalLiveRecords.toLocaleString()}</strong> across {snapshot.coverage.length} stores
          </span>
          <span>
            Computed: <strong className="font-mono">{snapshot.generatedAt.slice(0, 19).replace('T', ' ')} UTC</strong>
          </span>
        </div>
        <div className="flex items-center gap-2">
          {toast && (
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" /> {toast}
            </span>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[#0F766E] hover:text-[#0F766E]"
          >
            <RefreshCw className="h-3 w-3" /> Refresh Cache
          </button>
        </div>
      </div>

      {/* Global Filter Bar */}
      <AnalyticsGlobalFilterBar
        filters={filters}
        onChange={setFilters}
        onReset={() => setFilters(makeDefaultFilters())}
        presets={analyticsFilterPresets}
        onSavePreset={handleSavePreset}
        onDeletePreset={handleDeletePreset}
        orgSites={orgSites}
        departments={filterOptions.departments}
        businessUnits={filterOptions.businessUnits}
        activityCategories={filterOptions.activityCategories}
        sampleTypes={filterOptions.sampleTypes}
        parameters={filterOptions.parameters}
        equipment={equipment}
      />

      {/* 10 Navigation Tabs */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex min-w-full sm:min-w-0 items-center gap-1 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#0F766E] text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      {activeTab === 'overview' && (
        <AnalyticsOverviewTab
          snapshot={snapshot}
          onDrilldown={(route: NavModule) => setCurrentModule(route)}
        />
      )}
      {activeTab === 'operational' && <OperationalAnalyticsTab snapshot={snapshot} />}
      {activeTab === 'laboratory' && (
        <LaboratoryAnalyticsTab
          snapshot={snapshot}
          sampleReceivings={sampleReceivings}
          samplingPoints={samplingPoints}
        />
      )}
      {activeTab === 'asset' && <AssetAnalyticsTab snapshot={snapshot} />}
      {activeTab === 'material' && <MaterialAnalyticsTab snapshot={snapshot} />}
      {activeTab === 'quality-hse' && <QualityHseAnalyticsTab snapshot={snapshot} />}
      {activeTab === 'custom-kpi' && (
        <CustomKpiBuilderTab
          dataset={dataset}
          filters={filters}
          kpis={analyticsKpis}
          onSaveKpi={saveAnalyticsKpi}
          onDeleteKpi={deleteAnalyticsKpi}
          actorName={actorName}
          actorEmail={actorEmail}
          onAudit={handleAudit}
        />
      )}
      {activeTab === 'report-builder' && (
        <ReportBuilderTab
          dataset={dataset}
          filters={filters}
          templates={analyticsReportTemplates}
          onSaveTemplate={saveAnalyticsReportTemplate}
          onDeleteTemplate={deleteAnalyticsReportTemplate}
          onSaveHistory={saveAnalyticsHistory}
          actorName={actorName}
          companyName={companyName}
          onAudit={handleAudit}
        />
      )}
      {activeTab === 'schedules' && (
        <ScheduledReportsTab
          dataset={dataset}
          filters={filters}
          templates={analyticsReportTemplates}
          schedules={analyticsSchedules}
          onSaveSchedule={saveAnalyticsSchedule}
          onDeleteSchedule={deleteAnalyticsSchedule}
          onSaveHistory={saveAnalyticsHistory}
          actorName={actorName}
          onAudit={handleAudit}
        />
      )}
      {activeTab === 'history' && (
        <ReportHistoryTab
          history={analyticsHistory}
          onDeleteHistory={deleteAnalyticsHistory}
        />
      )}
    </div>
  );
};
