import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Filter,
  FlaskConical,
  Layers,
  Link2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import {
  QcAcceptanceCriteria,
  QcBatchRecord,
  QcProficiencyTestRecord,
  QcReportType,
  QcSampleRecord,
} from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import {
  evaluateControlChartSeries,
  evaluateQcSample,
  findMatchingQcCriteria,
  formatQcCriteriaSummary,
  getDefaultQcSettings,
  getQcBatchBadgeClasses,
  getQcEvalBadgeClasses,
  getQcFormulaMode,
  getQcPermissions,
  getQcWorkflowBadgeClasses,
  roundNum,
} from './qcHelpers';
import {
  buildQcReportDataset,
  exportQcReportExcel,
  exportQcReportPdf,
  QC_REPORT_DEFINITIONS,
} from './qcReports';
import { QcSampleModal } from './QcSampleModal';
import { QcBatchModal } from './QcBatchModal';
import { QcCriteriaModal } from './QcCriteriaModal';
import { QcControlChartsPanel } from './QcControlChartsPanel';
import { QcProficiencyModal } from './QcProficiencyModal';
import { QcConfigPanel } from './QcConfigPanel';

type QcTabId =
  | 'dashboard'
  | 'samples'
  | 'batches'
  | 'evaluation'
  | 'charts'
  | 'failures'
  | 'capa'
  | 'pt'
  | 'reports'
  | 'config';

const TABS: readonly { id: QcTabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'QC Dashboard', icon: BarChart3 },
  { id: 'samples', label: 'QC Sample Register', icon: FlaskConical },
  { id: 'batches', label: 'QC Batch Register', icon: Layers },
  { id: 'evaluation', label: 'QC Evaluation', icon: SlidersHorizontal },
  { id: 'charts', label: 'Control Charts', icon: Activity },
  { id: 'failures', label: 'QC Failure Management', icon: AlertOctagon },
  { id: 'capa', label: 'Deviation & CAPA Links', icon: Link2 },
  { id: 'pt', label: 'Proficiency Testing', icon: Award },
  { id: 'reports', label: 'QC Reports', icon: FileSpreadsheet },
  { id: 'config', label: 'QC Configuration', icon: Settings },
];

export const QcManagementView: React.FC = () => {
  const {
    qcSettings,
    qcAcceptanceCriteria,
    qcSamples,
    qcBatches,
    qcControlChartConfigs,
    qcProficiencyTests,
    followUps,
    equipment,
    coaDocuments,
    samplingPoints,
    sampleReceivings,
    limsAuditLogs,
    userProfile,
    saveQcSample,
    deleteQcAcceptanceCriteria,
    deleteQcProficiencyTest,
    appendLimsAuditLog,
    setCurrentModule,
  } = useApp();

  const permissions = useMemo(() => getQcPermissions(DEFAULT_ORGANIZATION_ID), []);
  const settings = qcSettings ?? getDefaultQcSettings(DEFAULT_ORGANIZATION_ID);
  const actor = (userProfile?.name || 'WorkHub User').trim();

  const [activeTab, setActiveTab] = useState<QcTabId>('dashboard');

  // Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [siteFilter, setSiteFilter] = useState('ALL');
  const [sampleTypeFilter, setSampleTypeFilter] = useState('ALL');
  const [parameterFilter, setParameterFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [instrumentFilter, setInstrumentFilter] = useState('ALL');
  const [qcTypeFilter, setQcTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Modals
  const [sampleModalOpen, setSampleModalOpen] = useState(false);
  const [editingSample, setEditingSample] = useState<QcSampleRecord | null>(null);
  const [defaultBatchIdForSample, setDefaultBatchIdForSample] = useState<string | undefined>();

  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<QcBatchRecord | null>(null);

  const [criteriaModalOpen, setCriteriaModalOpen] = useState(false);
  const [editingCriteria, setEditingCriteria] = useState<QcAcceptanceCriteria | null>(null);

  const [ptModalOpen, setPtModalOpen] = useState(false);
  const [editingPt, setEditingPt] = useState<QcProficiencyTestRecord | null>(null);

  const [reevalBusy, setReevalBusy] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  // Dynamic filter dropdown options from actual DB records
  const filterOptions = useMemo(() => {
    const sites = Array.from(new Set(qcSamples.map((s) => s.siteId).filter(Boolean))).sort();
    const sampleTypes = Array.from(new Set(qcSamples.map((s) => s.sampleType).filter(Boolean))).sort();
    const parameters = Array.from(new Set(qcSamples.map((s) => s.parameterName).filter(Boolean))).sort();
    const methods = Array.from(new Set(qcSamples.map((s) => s.method).filter(Boolean))).sort();
    const instruments = Array.from(new Set(qcSamples.map((s) => s.instrumentTag || '').filter(Boolean))).sort();
    const qcTypes = Array.from(
      new Set([
        ...settings.qcTypes.map((t) => t.code),
        ...qcSamples.map((s) => s.qcType),
      ])
    ).sort();
    return { sites, sampleTypes, parameters, methods, instruments, qcTypes };
  }, [qcSamples, settings.qcTypes]);

  const filteredSamples = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return qcSamples.filter((s) => {
      if (dateFrom && s.analysisDate < dateFrom) return false;
      if (dateTo && s.analysisDate > dateTo) return false;
      if (siteFilter !== 'ALL' && s.siteId !== siteFilter) return false;
      if (sampleTypeFilter !== 'ALL' && s.sampleType !== sampleTypeFilter) return false;
      if (parameterFilter !== 'ALL' && s.parameterName !== parameterFilter) return false;
      if (methodFilter !== 'ALL' && s.method !== methodFilter) return false;
      if (instrumentFilter !== 'ALL' && (s.instrumentTag || '') !== instrumentFilter) return false;
      if (qcTypeFilter !== 'ALL' && s.qcType !== qcTypeFilter) return false;
      if (statusFilter !== 'ALL' && s.evaluation !== statusFilter) return false;
      if (q) {
        const hay = `${s.qcId} ${s.qcType} ${s.parameterName} ${s.method} ${s.batchNo || ''} ${s.parentSampleId || ''} ${s.analyst} ${s.instrumentTag || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    qcSamples,
    searchQuery,
    dateFrom,
    dateTo,
    siteFilter,
    sampleTypeFilter,
    parameterFilter,
    methodFilter,
    instrumentFilter,
    qcTypeFilter,
    statusFilter,
  ]);

  const filteredBatches = useMemo(() => {
    return qcBatches.filter((b) => {
      if (dateFrom && b.startDate < dateFrom) return false;
      if (dateTo && b.startDate > dateTo) return false;
      if (siteFilter !== 'ALL' && b.siteId !== siteFilter) return false;
      if (parameterFilter !== 'ALL' && b.parameterName !== parameterFilter) return false;
      if (methodFilter !== 'ALL' && b.method !== methodFilter) return false;
      if (instrumentFilter !== 'ALL' && (b.instrumentTag || '') !== instrumentFilter) return false;
      return true;
    });
  }, [qcBatches, dateFrom, dateTo, siteFilter, parameterFilter, methodFilter, instrumentFilter]);

  // Linked QC Deviations / CAPAs from existing Action Tracker (followUps)
  const linkedQcFollowUps = useMemo(() => {
    const qcRefIds = new Set<string>([
      ...qcSamples.map((s) => s.id),
      ...qcSamples.map((s) => s.qcId),
      ...qcSamples.map((s) => s.linkedFollowUpId || '').filter(Boolean),
      ...qcBatches.map((b) => b.id),
      ...qcBatches.map((b) => b.batchNo),
      ...qcBatches.flatMap((b) => b.linkedFollowUpIds || []).filter(Boolean),
      ...qcProficiencyTests.map((p) => p.id),
      ...qcProficiencyTests.map((p) => p.linkedFollowUpId || '').filter(Boolean),
    ]);
    return followUps.filter(
      (f) =>
        qcRefIds.has(f.id) ||
        (f.relatedActivityId && qcRefIds.has(f.relatedActivityId)) ||
        (f.relatedActivityTitle || '').toLowerCase().includes('qc ')
    );
  }, [followUps, qcSamples, qcBatches, qcProficiencyTests]);

  // 8 Live KPI Cards (Zero Synthetic Data)
  const kpis = useMemo(() => {
    const total = filteredSamples.length;
    const passed = filteredSamples.filter((s) => s.evaluation === 'PASS').length;
    const failed = filteredSamples.filter((s) => s.evaluation === 'FAIL').length;
    const pendingReview = filteredSamples.filter(
      (s) => s.workflowStatus === 'Submitted' || s.workflowStatus === 'Under Review'
    ).length;
    const activeBatches = filteredBatches.filter(
      (b) => b.status !== 'Closed' && b.status !== 'Released'
    ).length;
    const onHoldBatches = filteredBatches.filter(
      (b) => b.status === 'On Hold' || b.status === 'QC Failed' || b.releaseStatus === 'On Hold'
    ).length;
    const failureRate = total > 0 ? roundNum((failed / total) * 100, 1) : 0;
    const openDeviations = linkedQcFollowUps.filter(
      (f) => f.status !== 'Completed' && f.status !== 'Cancelled'
    ).length;
    return {
      total,
      passed,
      failed,
      pendingReview,
      activeBatches,
      onHoldBatches,
      failureRate,
      openDeviations,
    };
  }, [filteredSamples, filteredBatches, linkedQcFollowUps]);

  // 6 Real-Data Chart Datasets
  const chartsData = useMemo(() => {
    // 1. QC Performance Trend (by date)
    const byDate = new Map<string, { date: string; pass: number; warn: number; fail: number }>();
    for (const s of filteredSamples) {
      const entry = byDate.get(s.analysisDate) || { date: s.analysisDate, pass: 0, warn: 0, fail: 0 };
      if (s.evaluation === 'PASS') entry.pass++;
      else if (s.evaluation === 'WARNING') entry.warn++;
      else if (s.evaluation === 'FAIL') entry.fail++;
      byDate.set(s.analysisDate, entry);
    }
    const trend = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));

    // 2. Pass vs Fail Distribution
    const evalCounts = [
      { name: 'PASS', value: filteredSamples.filter((s) => s.evaluation === 'PASS').length, color: '#16A085' },
      { name: 'WARNING', value: filteredSamples.filter((s) => s.evaluation === 'WARNING').length, color: '#E5A52B' },
      { name: 'FAIL', value: filteredSamples.filter((s) => s.evaluation === 'FAIL').length, color: '#E05252' },
      {
        name: 'Other',
        value: filteredSamples.filter(
          (s) => s.evaluation !== 'PASS' && s.evaluation !== 'WARNING' && s.evaluation !== 'FAIL'
        ).length,
        color: '#94A3B8',
      },
    ].filter((d) => d.value > 0);

    // 3. QC Results by Parameter
    const byParam = new Map<string, { name: string; pass: number; fail: number }>();
    for (const s of filteredSamples) {
      const e = byParam.get(s.parameterName) || { name: s.parameterName, pass: 0, fail: 0 };
      if (s.evaluation === 'FAIL') e.fail++;
      else e.pass++;
      byParam.set(s.parameterName, e);
    }
    const byParameter = Array.from(byParam.values()).sort((a, b) => b.pass + b.fail - (a.pass + a.fail)).slice(0, 8);

    // 4. QC Results by Instrument
    const byInst = new Map<string, { name: string; pass: number; fail: number }>();
    for (const s of filteredSamples) {
      const key = s.instrumentTag || 'Unassigned';
      const e = byInst.get(key) || { name: key, pass: 0, fail: 0 };
      if (s.evaluation === 'FAIL') e.fail++;
      else e.pass++;
      byInst.set(key, e);
    }
    const byInstrument = Array.from(byInst.values()).sort((a, b) => b.pass + b.fail - (a.pass + a.fail)).slice(0, 8);

    // 5. QC Failure Trend (only dates with failures or all dates mapped to fail count)
    const failureTrend = trend.map((d) => ({ date: d.date, failures: d.fail }));

    // 6. Control Chart Overview
    const chartOverview = qcControlChartConfigs.map((cfg) => {
      const series = qcSamples.filter(
        (s) =>
          s.parameterName.trim().toLowerCase() === cfg.parameterName.trim().toLowerCase() &&
          s.qcType.trim().toLowerCase() === cfg.qcType.trim().toLowerCase() &&
          (!cfg.instrumentId || s.instrumentId === cfg.instrumentId)
      );
      const ev = evaluateControlChartSeries(series, cfg, cfg.approvalStatus === 'Approved');
      return { cfg, ev };
    });

    return { trend, evalCounts, byParameter, byInstrument, failureTrend, chartOverview };
  }, [filteredSamples, qcControlChartConfigs, qcSamples]);

  const failureItems = useMemo(
    () => filteredSamples.filter((s) => s.evaluation === 'FAIL' || s.isFlaggedFailure),
    [filteredSamples]
  );

  const heldBatches = useMemo(
    () =>
      filteredBatches.filter(
        (b) => b.status === 'On Hold' || b.status === 'QC Failed' || b.releaseStatus === 'On Hold'
      ),
    [filteredBatches]
  );

  // QC Impact Assessment: map each On-Hold / Failed batch to affected samples, parameters, analytical results, pending COAs, and issued COAs
  const impactAssessments = useMemo(() => {
    const isIssuedCoaStatus = (s: string) => s === 'Issued' || s === 'Amended' || s === 'Reissued';

    return heldBatches.map((batch) => {
      const explicitIds = new Set<string>(
        [...(batch.affectedSampleIds || []), ...(batch.associatedSampleIds || [])]
          .map((x) => x.trim().toLowerCase())
          .filter(Boolean)
      );
      const batchMethod = (batch.method || '').trim().toLowerCase();
      const batchParam = (batch.parameterName || '').trim().toLowerCase();
      const batchInstId = batch.instrumentId || '';
      const batchInstTag = (batch.instrumentTag || '').trim().toLowerCase();

      const matchedSampleIdSet = new Set<string>();
      const matchedSpIds = new Set<string>();
      let affectedResultCount = 0;
      const affectedParamNames = new Set<string>();

      for (const sp of samplingPoints) {
        const spIdLow = sp.id.toLowerCase();
        const sampleIdLow = (sp.sampleId || '').toLowerCase();
        const explicitlyLinked = explicitIds.has(spIdLow) || explicitIds.has(sampleIdLow);

        const matchingParams = sp.parameters.filter((p) => {
          const methodHit = batchMethod && (p.method || '').trim().toLowerCase() === batchMethod;
          const paramHit = batchParam && (p.name || '').trim().toLowerCase() === batchParam;
          const instHit =
            (batchInstId && p.instrumentId === batchInstId) ||
            (batchInstTag && (p.instrumentTag || '').trim().toLowerCase() === batchInstTag);
          if (batch.holdScope === 'instrument') return instHit;
          if (batch.holdScope === 'method') return methodHit;
          if (batch.holdScope === 'method_and_instrument') return methodHit && instHit;
          return explicitlyLinked || (paramHit && (methodHit || instHit));
        });

        if (explicitlyLinked || matchingParams.length > 0) {
          matchedSpIds.add(sp.id);
          if (sp.sampleId) matchedSampleIdSet.add(sp.sampleId);
          const counted = matchingParams.length > 0 ? matchingParams : sp.parameters;
          affectedResultCount += counted.length;
          counted.forEach((p) => {
            if (p.name) affectedParamNames.add(p.name);
          });
        }
      }

      const affectedSamples = sampleReceivings.filter(
        (sr) =>
          explicitIds.has(sr.id.toLowerCase()) ||
          explicitIds.has((sr.sampleId || '').toLowerCase()) ||
          (sr.sampleId && matchedSampleIdSet.has(sr.sampleId))
      );

      for (const sr of affectedSamples) {
        if (sr.sampleId) matchedSampleIdSet.add(sr.sampleId);
      }

      const matchedCoas = coaDocuments.filter((c) => {
        if (c.status === 'Cancelled') return false;
        const snapshots = [c.sampleSnapshot, ...(c.additionalSampleSnapshots || [])];
        const sampleMatch = snapshots.some(
          (snap) =>
            matchedSpIds.has(snap.samplingPointId) ||
            matchedSampleIdSet.has(snap.sampleId) ||
            explicitIds.has(snap.samplingPointId.toLowerCase()) ||
            explicitIds.has(snap.sampleId.toLowerCase())
        );
        const resultMatch =
          (batchMethod || batchParam) &&
          c.resultsSnapshot.some((r) => {
            const mHit = batchMethod && (r.method || '').trim().toLowerCase() === batchMethod;
            const pHit = batchParam && (r.parameterName || '').trim().toLowerCase() === batchParam;
            return mHit || pHit;
          });
        return sampleMatch || (batch.holdScope === 'method' && resultMatch);
      });

      const pendingCoas = matchedCoas.filter((c) => !isIssuedCoaStatus(c.status));
      const issuedCoas = matchedCoas.filter((c) => isIssuedCoaStatus(c.status));

      return {
        batch,
        affectedSamplesCount: Math.max(affectedSamples.length, matchedSampleIdSet.size, explicitIds.size),
        affectedSampleIds: Array.from(
          new Set([
            ...Array.from(matchedSampleIdSet),
            ...(batch.affectedSampleIds || []),
            ...(batch.associatedSampleIds || []),
          ])
        ).slice(0, 8),
        affectedParameters: Array.from(affectedParamNames),
        affectedResultCount,
        pendingCoas,
        issuedCoas,
      };
    });
  }, [heldBatches, samplingPoints, sampleReceivings, coaDocuments]);

  const recentQcAudits = useMemo(
    () =>
      limsAuditLogs
        .filter((l) => l.entityType.startsWith('qc_'))
        .slice(0, 15),
    [limsAuditLogs]
  );

  const hasActiveFilters = Boolean(
    searchQuery ||
      dateFrom ||
      dateTo ||
      siteFilter !== 'ALL' ||
      sampleTypeFilter !== 'ALL' ||
      parameterFilter !== 'ALL' ||
      methodFilter !== 'ALL' ||
      instrumentFilter !== 'ALL' ||
      qcTypeFilter !== 'ALL' ||
      statusFilter !== 'ALL'
  );

  const resetFilters = () => {
    setSearchQuery('');
    setDateFrom('');
    setDateTo('');
    setSiteFilter('ALL');
    setSampleTypeFilter('ALL');
    setParameterFilter('ALL');
    setMethodFilter('ALL');
    setInstrumentFilter('ALL');
    setQcTypeFilter('ALL');
    setStatusFilter('ALL');
  };

  const flashBanner = (msg: string) => {
    setBannerMsg(msg);
    window.setTimeout(() => setBannerMsg(null), 4000);
  };

  const handleReevaluateAll = async () => {
    if (!permissions.canReview && !permissions.canApprove) return;
    setReevalBusy(true);
    try {
      let updatedCount = 0;
      for (const sample of qcSamples) {
        if (sample.workflowStatus === 'Approved') continue; // Do not silently mutate approved records
        const matched = findMatchingQcCriteria(sample, qcAcceptanceCriteria);
        const result = evaluateQcSample(sample, matched, settings, actor);
        const updated: QcSampleRecord = {
          ...sample,
          criteriaId: matched?.id,
          criteriaSummary: result.criteriaSummary,
          absoluteDiff: result.absoluteDiff,
          rpdPercent: result.rpdPercent,
          recoveryPercent: result.recoveryPercent,
          evaluation: result.status,
          evaluationReason: result.reason,
          isFlaggedFailure: result.status === 'FAIL',
          evaluationHistory: [...sample.evaluationHistory, result.evaluationRecord],
          updatedAt: new Date().toISOString(),
        };
        await saveQcSample(updated);
        updatedCount++;
      }
      await appendLimsAuditLog({
        organizationId: DEFAULT_ORGANIZATION_ID,
        entityType: 'qc_sample',
        entityId: 'BULK_REEVAL',
        entityLabel: `Bulk Re-evaluation (${updatedCount} records)`,
        action: 'REEVALUATE_QC_SAMPLES',
        actor,
        details: `Re-evaluated ${updatedCount} unapproved QC record(s) against active acceptance criteria.`,
      });
      flashBanner(`Re-evaluated ${updatedCount} unapproved QC record(s). Approved records remained locked.`);
    } finally {
      setReevalBusy(false);
    }
  };

  const handleExportReport = (reportType: QcReportType, format: 'excel' | 'pdf') => {
    const dataset = buildQcReportDataset(reportType, {
      samples: filteredSamples,
      batches: filteredBatches,
      charts: qcControlChartConfigs,
      pts: qcProficiencyTests,
    });
    if (format === 'excel') {
      exportQcReportExcel(dataset, reportType);
    } else {
      exportQcReportPdf(dataset, reportType, settings);
    }
    flashBanner(`Exported ${dataset.title} (${format.toUpperCase()}).`);
  };

  const handleDeleteCriteria = async (c: QcAcceptanceCriteria) => {
    if (!permissions.canManageCriteria) return;
    await deleteQcAcceptanceCriteria(c.id);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'qc_criteria',
      entityId: c.id,
      entityLabel: `${c.qcType} · ${c.parameterName}`,
      action: 'DELETE_QC_CRITERIA',
      actor,
      details: `Removed criteria v${c.version}.`,
    });
    flashBanner(`Removed acceptance criteria for ${c.parameterName} (${c.qcType}).`);
  };

  const handleDeletePt = async (pt: QcProficiencyTestRecord) => {
    if (!permissions.canManagePt) return;
    await deleteQcProficiencyTest(pt.id);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'qc_pt',
      entityId: pt.id,
      entityLabel: `${pt.programName} · ${pt.ptSampleId}`,
      action: 'DELETE_QC_PT',
      actor,
      details: 'Deleted proficiency testing record.',
    });
    flashBanner(`Removed PT record ${pt.ptSampleId}.`);
  };

  const openNewSample = (batchId?: string) => {
    setEditingSample(null);
    setDefaultBatchIdForSample(batchId);
    setSampleModalOpen(true);
  };

  const openEditSample = (sample: QcSampleRecord) => {
    setEditingSample(sample);
    setDefaultBatchIdForSample(undefined);
    setSampleModalOpen(true);
  };

  const openNewBatch = () => {
    setEditingBatch(null);
    setBatchModalOpen(true);
  };

  const openEditBatch = (batch: QcBatchRecord) => {
    setEditingBatch(batch);
    setBatchModalOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-[#172033] dark:text-white">
              Quality Control (QC) Management
            </h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Active
            </span>
          </div>
          <p className="mt-1 text-xs text-[#718096]">
            Configurable multi-industry QC register, analytical batches, acceptance criteria, statistical control charts, failure CAPA, and proficiency testing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permissions.canManageCriteria && (
            <button
              type="button"
              onClick={() => {
                setEditingCriteria(null);
                setCriteriaModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-xs font-semibold text-[#172033] dark:text-white hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#12B8A6]" />
              New Acceptance Criteria
            </button>
          )}
          {permissions.canCreate && (
            <button
              type="button"
              onClick={openNewBatch}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-xs font-semibold text-[#172033] dark:text-white hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
            >
              <Layers className="h-3.5 w-3.5 text-[#3986D8]" />
              Create Batch
            </button>
          )}
          {permissions.canCreate && (
            <button
              type="button"
              onClick={() => openNewSample()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d645d] shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Register QC Sample
            </button>
          )}
        </div>
      </div>

      {bannerMsg && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {bannerMsg}
          </span>
          <button type="button" onClick={() => setBannerMsg(null)} className="text-[11px] underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Multi-Criteria Filter Bar */}
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
            <Filter className="h-3.5 w-3.5 text-[#12B8A6]" />
            <span>Global QC Filters</span>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline"
            >
              <RotateCcw className="h-3 w-3" /> Reset Filters
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2 text-[11px]">
          <div className="relative col-span-2 sm:col-span-1">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#718096]" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search QC ID, param..."
              className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA]/60 dark:bg-slate-900 pl-7 pr-2 py-1.5"
            />
          </div>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            title="Date From"
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            title="Date To"
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
          />
          <select
            value={siteFilter}
            onChange={(e) => setSiteFilter(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
          >
            <option value="ALL">All Sites</option>
            {filterOptions.sites.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={sampleTypeFilter}
            onChange={(e) => setSampleTypeFilter(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
          >
            <option value="ALL">All Sample Types</option>
            {filterOptions.sampleTypes.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={parameterFilter}
            onChange={(e) => setParameterFilter(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
          >
            <option value="ALL">All Parameters</option>
            {filterOptions.parameters.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
          >
            <option value="ALL">All Methods</option>
            {filterOptions.methods.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={instrumentFilter}
            onChange={(e) => setInstrumentFilter(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
          >
            <option value="ALL">All Instruments</option>
            {filterOptions.instruments.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={qcTypeFilter}
            onChange={(e) => setQcTypeFilter(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
          >
            <option value="ALL">All QC Types</option>
            {filterOptions.qcTypes.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
          >
            <option value="ALL">All QC Statuses</option>
            <option value="PASS">PASS</option>
            <option value="WARNING">WARNING</option>
            <option value="FAIL">FAIL</option>
            <option value="NOT EVALUATED">NOT EVALUATED</option>
            <option value="PENDING REVIEW">PENDING REVIEW</option>
          </select>
        </div>
      </div>

      {/* 8 Live KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {[
          { label: 'Total QC Records', value: kpis.total, accent: 'text-[#172033] dark:text-white', icon: FlaskConical, bg: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300' },
          { label: 'QC Passed', value: kpis.passed, accent: 'text-[#16A085]', icon: CheckCircle2, bg: 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600' },
          { label: 'QC Failed', value: kpis.failed, accent: 'text-[#E05252]', icon: AlertOctagon, bg: 'bg-rose-50 dark:bg-rose-500/15 text-rose-600' },
          { label: 'Pending Review', value: kpis.pendingReview, accent: 'text-[#3986D8]', icon: ClipboardCheck, bg: 'bg-sky-50 dark:bg-sky-500/15 text-sky-600' },
          { label: 'Active Batches', value: kpis.activeBatches, accent: 'text-[#0F766E]', icon: Layers, bg: 'bg-teal-50 dark:bg-teal-500/15 text-teal-600' },
          { label: 'On-Hold Batches', value: kpis.onHoldBatches, accent: 'text-[#E05252]', icon: ShieldAlert, bg: 'bg-rose-50 dark:bg-rose-500/15 text-rose-600' },
          { label: 'Failure Rate', value: `${kpis.failureRate}%`, accent: kpis.failureRate > 0 ? 'text-[#E5A52B]' : 'text-[#16A085]', icon: Activity, bg: 'bg-amber-50 dark:bg-amber-500/15 text-amber-600' },
          { label: 'Open Deviations', value: kpis.openDeviations, accent: kpis.openDeviations > 0 ? 'text-[#E5A52B]' : 'text-[#172033] dark:text-white', icon: AlertTriangle, bg: 'bg-amber-50 dark:bg-amber-500/15 text-amber-600' },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5 flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#718096] leading-tight">
                  {card.label}
                </span>
                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${card.bg}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className={`text-xl font-bold tracking-tight font-mono ${card.accent}`}>
                {card.value}
              </div>
            </div>
          );
        })}
      </div>

      {/* 10 Module Tabs */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex min-w-full gap-1 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-[#0E1629] dark:bg-[#0F766E] text-white shadow-xs'
                    : 'text-[#718096] hover:bg-[#F5F7FA] dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== TAB 1: QC DASHBOARD ==================== */}
      {activeTab === 'dashboard' && (
        <div className="space-y-4">
          {qcSamples.length === 0 && qcBatches.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-[#11192C] px-6 py-8 text-center">
              <FlaskConical className="mx-auto h-8 w-8 text-[#12B8A6]/70" />
              <h3 className="mt-2 text-sm font-bold text-[#172033] dark:text-white">
                No QC Records Registered Yet
              </h3>
              <p className="mt-1 text-xs text-[#718096] max-w-lg mx-auto">
                WorkHub displays strictly real laboratory data with zero synthetic QC points. Start by configuring method-specific Acceptance Criteria and registering your first QC Sample or Analytical Batch.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {permissions.canManageCriteria && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCriteria(null);
                      setCriteriaModalOpen(true);
                    }}
                    className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3.5 py-2 text-xs font-semibold"
                  >
                    Configure Acceptance Criteria
                  </button>
                )}
                {permissions.canCreate && (
                  <button
                    type="button"
                    onClick={() => openNewSample()}
                    className="rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d645d]"
                  >
                    Register First QC Sample
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Chart 1: QC Performance Trend */}
            <div className="lg:col-span-2 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">QC Performance Trend</h3>
              <p className="text-[11px] text-[#718096] mb-3">Daily PASS, WARNING, and FAIL counts from recorded QC samples.</p>
              {chartsData.trend.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-xs text-[#718096]">No QC performance data yet.</div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartsData.trend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#718096' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#718096' }} />
                      <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="pass" name="PASS" stroke="#16A085" strokeWidth={2} />
                      <Line type="monotone" dataKey="warn" name="WARNING" stroke="#E5A52B" strokeWidth={2} />
                      <Line type="monotone" dataKey="fail" name="FAIL" stroke="#E05252" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Chart 2: Pass vs Fail Distribution */}
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">QC Pass vs Fail Distribution</h3>
              <p className="text-[11px] text-[#718096] mb-3">Evaluation breakdown across filtered QC samples.</p>
              {chartsData.evalCounts.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-xs text-[#718096]">No QC evaluations yet.</div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={chartsData.evalCounts} dataKey="value" nameKey="name" innerRadius={48} outerRadius={78} paddingAngle={2}>
                        {chartsData.evalCounts.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Chart 3: QC Results by Parameter */}
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">QC Results by Parameter</h3>
              <p className="text-[11px] text-[#718096] mb-3">Top analytical parameters by QC volume.</p>
              {chartsData.byParameter.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-xs text-[#718096]">No parameter data yet.</div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartsData.byParameter} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#718096' }} />
                      <YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 10, fill: '#718096' }} />
                      <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="pass" name="Non-Fail" stackId="a" fill="#16A085" />
                      <Bar dataKey="fail" name="Fail" stackId="a" fill="#E05252" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Chart 4: QC Results by Instrument */}
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">QC Results by Instrument</h3>
              <p className="text-[11px] text-[#718096] mb-3">Equipment-linked QC pass and failure volume.</p>
              {chartsData.byInstrument.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-xs text-[#718096]">No instrument data yet.</div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartsData.byInstrument}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                      <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#718096' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#718096' }} />
                      <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Bar dataKey="pass" name="Non-Fail" fill="#3986D8" />
                      <Bar dataKey="fail" name="Fail" fill="#E05252" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Chart 5: QC Failure Trend */}
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">QC Failure Trend</h3>
              <p className="text-[11px] text-[#718096] mb-3">Daily count of failed QC evaluations requiring investigation.</p>
              {chartsData.failureTrend.length === 0 ? (
                <div className="h-56 flex items-center justify-center text-xs text-[#718096]">No failure trend data yet.</div>
              ) : (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartsData.failureTrend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#718096' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#718096' }} />
                      <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8 }} />
                      <Bar dataKey="failures" name="QC Failures" fill="#E05252" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Chart 6: Control Chart Overview */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="text-sm font-bold text-[#172033] dark:text-white">Control Chart Overview</h3>
                <p className="text-[11px] text-[#718096]">Live status of configured Levey-Jennings and Shewhart statistical control charts.</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('charts')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F766E] hover:underline"
              >
                Open Control Charts <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
            {chartsData.chartOverview.length === 0 ? (
              <p className="text-xs text-[#718096] py-6 text-center">
                No statistical control charts configured yet. Create one in the Control Charts tab from real QC history.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {chartsData.chartOverview.map(({ cfg, ev }) => (
                  <div
                    key={cfg.id}
                    className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 p-3 space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-[#172033] dark:text-white">{cfg.title}</div>
                        <div className="text-[11px] text-[#718096]">{cfg.parameterName} · {cfg.qcType} · {cfg.chartType}</div>
                      </div>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                          cfg.approvalStatus === 'Approved'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-amber-50 border-amber-200 text-amber-700'
                        }`}
                      >
                        {cfg.approvalStatus}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-3 text-[11px] font-mono text-[#718096]">
                      <span>n={ev.count}</span>
                      <span>Mean={ev.mean ?? '-'}</span>
                      <span>SD={ev.sd ?? '-'}</span>
                      <span className={ev.outOfControlCount > 0 ? 'text-rose-600 font-bold' : ''}>
                        OOC={ev.outOfControlCount}
                      </span>
                      <span className={ev.warningCount > 0 ? 'text-amber-600 font-bold' : ''}>
                        Warn={ev.warningCount}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: QC SAMPLE REGISTER ==================== */}
      {activeTab === 'samples' && (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EAF0] dark:border-slate-800 px-4 py-3">
            <h3 className="text-sm font-bold text-[#172033] dark:text-white">
              QC Sample Register ({filteredSamples.length})
            </h3>
            {permissions.canCreate && (
              <button
                type="button"
                onClick={() => openNewSample()}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0d645d]"
              >
                <Plus className="h-3.5 w-3.5" /> Register QC Sample
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
                <tr>
                  <th className="px-4 py-2.5">QC ID</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Parameter / Method</th>
                  <th className="px-3 py-2.5">Batch</th>
                  <th className="px-3 py-2.5">Result / Calc</th>
                  <th className="px-3 py-2.5">Instrument</th>
                  <th className="px-3 py-2.5">Evaluation</th>
                  <th className="px-3 py-2.5">Workflow</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                {filteredSamples.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-10 text-center text-[#718096]">
                      No QC sample records match the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredSamples.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono font-bold text-[#172033] dark:text-white">{s.qcId}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{s.analysisDate}</td>
                      <td className="px-3 py-2.5 font-medium">{s.qcType}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-[#172033] dark:text-white">{s.parameterName}</div>
                        <div className="text-[10px] text-[#718096]">{s.method || '-'} · {s.sampleType}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">{s.batchNo || 'Standalone'}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">
                        {s.rpdPercent !== null && s.rpdPercent !== undefined
                          ? `RPD ${s.rpdPercent}%`
                          : s.recoveryPercent !== null && s.recoveryPercent !== undefined
                          ? `Rec ${s.recoveryPercent}%`
                          : s.measuredValue !== null && s.measuredValue !== undefined
                          ? `${s.measuredValue} ${s.unit}`
                          : '-'}
                      </td>
                      <td className="px-3 py-2.5 text-[11px]">{s.instrumentTag || '-'}</td>
                      <td className="px-3 py-2.5">
                        <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold ${getQcEvalBadgeClasses(s.evaluation)}`}>
                          {s.evaluation}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${getQcWorkflowBadgeClasses(s.workflowStatus)}`}>
                          {s.workflowStatus}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => openEditSample(s)}
                          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 3: QC BATCH REGISTER ==================== */}
      {activeTab === 'batches' && (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EAF0] dark:border-slate-800 px-4 py-3">
            <h3 className="text-sm font-bold text-[#172033] dark:text-white">
              QC Analytical Batch Register ({filteredBatches.length})
            </h3>
            {permissions.canCreate && (
              <button
                type="button"
                onClick={openNewBatch}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0d645d]"
              >
                <Plus className="h-3.5 w-3.5" /> Create Analytical Batch
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
                <tr>
                  <th className="px-4 py-2.5">Batch No</th>
                  <th className="px-3 py-2.5">Parameter / Method</th>
                  <th className="px-3 py-2.5">Instrument</th>
                  <th className="px-3 py-2.5">Start Date</th>
                  <th className="px-3 py-2.5">Samples</th>
                  <th className="px-3 py-2.5">QC Samples</th>
                  <th className="px-3 py-2.5">Hold Scope</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Release</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                {filteredBatches.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-4 py-10 text-center text-[#718096]">
                      No analytical QC batches created yet.
                    </td>
                  </tr>
                ) : (
                  filteredBatches.map((b) => (
                    <tr key={b.id} className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono font-bold text-[#172033] dark:text-white">{b.batchNo}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold">{b.parameterName}</div>
                        <div className="text-[10px] text-[#718096]">{b.method}</div>
                      </td>
                      <td className="px-3 py-2.5 text-[11px]">{b.instrumentTag || '-'}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{b.startDate}</td>
                      <td className="px-3 py-2.5 font-mono">{b.associatedSampleIds.length}</td>
                      <td className="px-3 py-2.5 font-mono">{b.associatedQcSampleIds.length}</td>
                      <td className="px-3 py-2.5 capitalize text-[11px]">{(b.holdScope || 'batch').replace(/_/g, ' ')}</td>
                      <td className="px-3 py-2.5">
                        <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold ${getQcBatchBadgeClasses(b.status)}`}>
                          {b.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[11px] font-semibold">{b.releaseStatus}</td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5">
                        {permissions.canCreate && (
                          <button
                            type="button"
                            onClick={() => openNewSample(b.id)}
                            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-teal-50 dark:hover:bg-teal-950/30"
                          >
                            + QC
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditBatch(b)}
                          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
                        >
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: QC EVALUATION & CRITERIA ENGINE ==================== */}
      {activeTab === 'evaluation' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EAF0] dark:border-slate-800 px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                  QC Acceptance Criteria Engine ({qcAcceptanceCriteria.length})
                </h3>
                <p className="text-[11px] text-[#718096]">
                  No hardcoded universal acceptance limits. Rules are versioned and matched by specificity (Instrument &gt; Method Rev &gt; Method &gt; Site &gt; Sample Type).
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {(permissions.canReview || permissions.canApprove) && qcSamples.length > 0 && (
                  <button
                    type="button"
                    disabled={reevalBusy}
                    onClick={handleReevaluateAll}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-[#F5F7FA] dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${reevalBusy ? 'animate-spin' : ''}`} />
                    Re-evaluate Unapproved
                  </button>
                )}
                {permissions.canManageCriteria && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCriteria(null);
                      setCriteriaModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0d645d]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Criteria
                  </button>
                )}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
                  <tr>
                    <th className="px-4 py-2.5">QC Type</th>
                    <th className="px-3 py-2.5">Parameter</th>
                    <th className="px-3 py-2.5">Scope</th>
                    <th className="px-3 py-2.5">Configured Rule</th>
                    <th className="px-3 py-2.5">Effective Date</th>
                    <th className="px-3 py-2.5">Ver</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                  {qcAcceptanceCriteria.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-[#718096]">
                        No acceptance criteria configured yet. Add method-specific criteria before evaluating QC samples.
                      </td>
                    </tr>
                  ) : (
                    qcAcceptanceCriteria.map((c) => {
                      const mode = getQcFormulaMode(c.qcType, settings);
                      const instTag = c.instrumentId
                        ? equipment.find((e) => e.id === c.instrumentId)?.tagNumber || c.instrumentId
                        : '';
                      return (
                        <tr key={c.id} className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-2.5 font-semibold">{c.qcType}</td>
                          <td className="px-3 py-2.5 font-medium text-[#172033] dark:text-white">{c.parameterName}</td>
                          <td className="px-3 py-2.5 text-[11px] text-[#718096]">
                            {[c.siteId || 'ALL', c.sampleType || 'ALL', c.method || 'Any method', instTag].filter(Boolean).join(' · ')}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px]">{formatQcCriteriaSummary(c, mode)}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap">{c.effectiveDate}</td>
                          <td className="px-3 py-2.5 font-mono">v{c.version}</td>
                          <td className="px-3 py-2.5">
                            <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${c.active ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-100 border-slate-200 text-slate-500'}`}>
                              {c.active ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5">
                            {permissions.canManageCriteria && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCriteria(c);
                                    setCriteriaModalOpen(true);
                                  }}
                                  className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCriteria(c)}
                                  className="rounded-lg border border-rose-200 dark:border-rose-500/30 p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                                  title="Delete Criteria"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
            <h4 className="text-xs font-bold text-[#172033] dark:text-white mb-2">Recent QC Audit Events</h4>
            {recentQcAudits.length === 0 ? (
              <p className="text-xs text-[#718096]">No QC audit trail entries recorded yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-60 overflow-y-auto text-[11px]">
                {recentQcAudits.map((log) => (
                  <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5EAF0] dark:border-slate-800 px-3 py-2">
                    <div>
                      <span className="font-mono font-bold text-[#0F766E] mr-2">{log.action}</span>
                      <span className="font-medium text-[#172033] dark:text-white">{log.entityLabel}</span>
                      {log.details && <span className="text-[#718096] ml-2">— {log.details}</span>}
                    </div>
                    <span className="text-[10px] text-[#718096] whitespace-nowrap">
                      {log.actor} · {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 5: CONTROL CHARTS ==================== */}
      {activeTab === 'charts' && <QcControlChartsPanel permissions={permissions} />}

      {/* ==================== TAB 6: QC FAILURE MANAGEMENT ==================== */}
      {activeTab === 'failures' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
            <div className="border-b border-[#E5EAF0] dark:border-slate-800 px-4 py-3">
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                Failed / Flagged QC Samples ({failureItems.length})
              </h3>
              <p className="text-[11px] text-[#718096]">Open a record to document root cause, corrective action, retest status, or create a linked CAPA in Action Tracker.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
                  <tr>
                    <th className="px-4 py-2.5">QC ID</th>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Type / Parameter</th>
                    <th className="px-3 py-2.5">Failure Reason</th>
                    <th className="px-3 py-2.5">Batch</th>
                    <th className="px-3 py-2.5">CAPA Link</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                  {failureItems.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-[#718096]">
                        No QC failures or flagged records.
                      </td>
                    </tr>
                  ) : (
                    failureItems.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-2.5 font-mono font-bold text-rose-600">{s.qcId}</td>
                        <td className="px-3 py-2.5">{s.analysisDate}</td>
                        <td className="px-3 py-2.5">
                          <div className="font-semibold">{s.parameterName}</div>
                          <div className="text-[10px] text-[#718096]">{s.qcType}</div>
                        </td>
                        <td className="px-3 py-2.5 text-[11px] max-w-xs">{s.evaluationReason}</td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">{s.batchNo || '-'}</td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          {s.linkedFollowUpId ? (
                            <span className="text-[#0F766E] font-semibold">{s.linkedFollowUpId}</span>
                          ) : (
                            <span className="text-amber-600">Not Created</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => openEditSample(s)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                          >
                            Investigate
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
            <div className="border-b border-[#E5EAF0] dark:border-slate-800 px-4 py-3">
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                On-Hold &amp; Failed Analytical Batches ({heldBatches.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
                  <tr>
                    <th className="px-4 py-2.5">Batch No</th>
                    <th className="px-3 py-2.5">Parameter / Method</th>
                    <th className="px-3 py-2.5">Hold Scope</th>
                    <th className="px-3 py-2.5">Hold Reason</th>
                    <th className="px-3 py-2.5">Affected Samples</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                  {heldBatches.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#718096]">
                        No analytical batches currently on hold.
                      </td>
                    </tr>
                  ) : (
                    heldBatches.map((b) => (
                      <tr key={b.id}>
                        <td className="px-4 py-2.5 font-mono font-bold text-rose-600">{b.batchNo}</td>
                        <td className="px-3 py-2.5">{b.parameterName} · {b.method}</td>
                        <td className="px-3 py-2.5 capitalize">{(b.holdScope || 'batch').replace(/_/g, ' ')}</td>
                        <td className="px-3 py-2.5 text-[11px]">{b.holdReason || '-'}</td>
                        <td className="px-3 py-2.5 font-mono">
                          {b.affectedSampleIds?.length || b.associatedSampleIds.length}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => openEditBatch(b)}
                            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold"
                          >
                            Review &amp; Release
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          {/* QC Impact Assessment Panel */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EAF0] dark:border-slate-800 px-4 py-3">
              <div>
                <h3 className="text-sm font-bold text-[#172033] dark:text-white flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-rose-600" />
                  QC Impact Assessment ({impactAssessments.length})
                </h3>
                <p className="text-[11px] text-[#718096]">
                  Traces affected samples, analytical results, reports awaiting approval, and already-issued COAs. Issued certificates are flagged for authorized amendment review only (never auto-invalidated).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCurrentModule('deviation-capa')}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
                >
                  <AlertOctagon className="h-3.5 w-3.5" /> Deviation &amp; CAPA
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentModule('follow-up')}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-semibold hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Action Tracker
                </button>
              </div>
            </div>
            {impactAssessments.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-[#718096]">
                No active QC holds or failed batches requiring impact assessment.
              </div>
            ) : (
              <div className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                {impactAssessments.map((item) => (
                  <div key={item.batch.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-rose-600">{item.batch.batchNo}</span>
                        <span className="font-semibold text-[#172033] dark:text-white">
                          {item.batch.parameterName} · {item.batch.method || 'Any method'}
                        </span>
                        <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] capitalize text-[#718096]">
                          Scope: {(item.batch.holdScope || 'batch').replace(/_/g, ' ')}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setCurrentModule('certificate-of-analysis')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#12B8A6]/40 bg-[#12B8A6]/10 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] dark:text-teal-300 hover:bg-[#12B8A6]/20"
                      >
                        Review in COA <ExternalLink className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                      <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/60 dark:bg-slate-900/40 p-2.5">
                        <div className="text-[#718096] text-[10px] uppercase font-semibold">Affected Samples</div>
                        <div className="font-mono font-bold text-sm mt-0.5">{item.affectedSamplesCount}</div>
                      </div>
                      <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/60 dark:bg-slate-900/40 p-2.5">
                        <div className="text-[#718096] text-[10px] uppercase font-semibold">Analytical Results</div>
                        <div className="font-mono font-bold text-sm mt-0.5">{item.affectedResultCount}</div>
                      </div>
                      <div className="rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/20 p-2.5">
                        <div className="text-amber-700 dark:text-amber-300 text-[10px] uppercase font-semibold">Pending COA Reports</div>
                        <div className="font-mono font-bold text-sm text-amber-700 dark:text-amber-300 mt-0.5">{item.pendingCoas.length}</div>
                      </div>
                      <div className="rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50/60 dark:bg-rose-950/20 p-2.5">
                        <div className="text-rose-700 dark:text-rose-300 text-[10px] uppercase font-semibold">Issued COAs (Assess)</div>
                        <div className="font-mono font-bold text-sm text-rose-700 dark:text-rose-300 mt-0.5">{item.issuedCoas.length}</div>
                      </div>
                    </div>
                    {(item.affectedSampleIds.length > 0 || item.affectedParameters.length > 0 || item.issuedCoas.length > 0 || item.pendingCoas.length > 0) && (
                      <div className="flex flex-wrap gap-2 text-[11px] text-[#718096]">
                        {item.affectedSampleIds.length > 0 && (
                          <span>
                            <strong className="text-[#172033] dark:text-slate-200">Samples:</strong> {item.affectedSampleIds.join(', ')}
                          </span>
                        )}
                        {item.affectedParameters.length > 0 && (
                          <span>
                            <strong className="text-[#172033] dark:text-slate-200">Params:</strong> {item.affectedParameters.slice(0, 6).join(', ')}
                          </span>
                        )}
                        {item.pendingCoas.length > 0 && (
                          <span className="text-amber-700 dark:text-amber-300">
                            <strong>Pending COAs:</strong> {item.pendingCoas.map((c) => c.certificateNo).join(', ')}
                          </span>
                        )}
                        {item.issuedCoas.length > 0 && (
                          <span className="text-rose-700 dark:text-rose-300">
                            <strong>Issued COAs:</strong> {item.issuedCoas.map((c) => `${c.certificateNo} (v${c.version})`).join(', ')} — evaluate for Amendment
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 7: DEVIATION & CAPA LINKS ==================== */}
      {activeTab === 'capa' && (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EAF0] dark:border-slate-800 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                Linked Deviation &amp; CAPA Actions ({linkedQcFollowUps.length})
              </h3>
              <p className="text-[11px] text-[#718096]">
                Reuses existing Action Tracker (followUps) records — zero duplicate deviation tables.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCurrentModule('follow-up')}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
            >
              Open Action Tracker <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
                <tr>
                  <th className="px-4 py-2.5">Action ID</th>
                  <th className="px-3 py-2.5">Title</th>
                  <th className="px-3 py-2.5">Related QC Ref</th>
                  <th className="px-3 py-2.5">PIC</th>
                  <th className="px-3 py-2.5">Due Date</th>
                  <th className="px-3 py-2.5">Priority</th>
                  <th className="px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                {linkedQcFollowUps.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-[#718096]">
                      No QC-linked Deviation / CAPA actions yet. Create one directly from a failed QC Sample, On-Hold Batch, or Unsatisfactory PT record.
                    </td>
                  </tr>
                ) : (
                  linkedQcFollowUps.map((f) => (
                    <tr key={f.id}>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#0F766E]">{f.id}</td>
                      <td className="px-3 py-2.5 font-semibold">{f.title}</td>
                      <td className="px-3 py-2.5 text-[11px] text-[#718096]">{f.relatedActivityTitle || f.relatedActivityId || '-'}</td>
                      <td className="px-3 py-2.5">{f.pic}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">{f.dueDate}</td>
                      <td className="px-3 py-2.5">{f.priority}</td>
                      <td className="px-3 py-2.5 font-semibold">{f.status}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 8: PROFICIENCY TESTING ==================== */}
      {activeTab === 'pt' && (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EAF0] dark:border-slate-800 px-4 py-3">
            <div>
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                Inter-Laboratory Proficiency Testing ({qcProficiencyTests.length})
              </h3>
              <p className="text-[11px] text-[#718096]">External PT provider z-score tracking, report uploads, and CAPA links.</p>
            </div>
            {permissions.canManagePt && (
              <button
                type="button"
                onClick={() => {
                  setEditingPt(null);
                  setPtModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0d645d]"
              >
                <Plus className="h-3.5 w-3.5" /> Register PT Round
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
                <tr>
                  <th className="px-4 py-2.5">Submission</th>
                  <th className="px-3 py-2.5">Program / Provider</th>
                  <th className="px-3 py-2.5">PT Sample</th>
                  <th className="px-3 py-2.5">Parameter</th>
                  <th className="px-3 py-2.5">Lab / Assigned / σp</th>
                  <th className="px-3 py-2.5">z-Score</th>
                  <th className="px-3 py-2.5">Evaluation</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                {qcProficiencyTests.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-[#718096]">
                      No proficiency testing records registered yet.
                    </td>
                  </tr>
                ) : (
                  qcProficiencyTests.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-2.5 whitespace-nowrap">{p.submissionDate}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold">{p.programName}</div>
                        <div className="text-[10px] text-[#718096]">{p.provider}</div>
                      </td>
                      <td className="px-3 py-2.5 font-mono">{p.ptSampleId}</td>
                      <td className="px-3 py-2.5">{p.parameterName}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">
                        {p.labResult ?? '-'} / {p.assignedValue ?? '-'} / {p.proficiencySd ?? '-'} {p.unit}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-bold">{p.zScore ?? '-'}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-bold ${
                            p.evaluation === 'Satisfactory'
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : p.evaluation === 'Questionable'
                              ? 'bg-amber-50 border-amber-200 text-amber-700'
                              : p.evaluation === 'Unsatisfactory'
                              ? 'bg-rose-50 border-rose-200 text-rose-700'
                              : 'bg-slate-100 border-slate-200 text-slate-600'
                          }`}
                        >
                          {p.evaluation}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1.5">
                        {permissions.canManagePt && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPt(p);
                                setPtModalOpen(true);
                              }}
                              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeletePt(p)}
                              className="rounded-lg border border-rose-200 dark:border-rose-500/30 p-1 text-rose-600 hover:bg-rose-50"
                              title="Delete PT Record"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== TAB 9: QC REPORTS ==================== */}
      {activeTab === 'reports' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {QC_REPORT_DEFINITIONS.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#12B8A6]" />
                  <h4 className="text-sm font-bold text-[#172033] dark:text-white">{r.label}</h4>
                </div>
                <p className="mt-1 text-xs text-[#718096]">{r.description}</p>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-[#E5EAF0] dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleExportReport(r.id, 'excel')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> Excel
                </button>
                <button
                  type="button"
                  onClick={() => handleExportReport(r.id, 'pdf')}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0E1629] dark:bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                >
                  <Download className="h-3.5 w-3.5" /> PDF
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ==================== TAB 10: QC CONFIGURATION ==================== */}
      {activeTab === 'config' && <QcConfigPanel permissions={permissions} />}

      {/* Modals */}
      <QcSampleModal
        isOpen={sampleModalOpen}
        onClose={() => setSampleModalOpen(false)}
        editingSample={editingSample}
        permissions={permissions}
        defaultBatchId={defaultBatchIdForSample}
      />
      <QcBatchModal
        isOpen={batchModalOpen}
        onClose={() => setBatchModalOpen(false)}
        editingBatch={editingBatch}
        permissions={permissions}
      />
      <QcCriteriaModal
        isOpen={criteriaModalOpen}
        onClose={() => setCriteriaModalOpen(false)}
        editingCriteria={editingCriteria}
      />
      <QcProficiencyModal
        isOpen={ptModalOpen}
        onClose={() => setPtModalOpen(false)}
        editingPt={editingPt}
      />
    </div>
  );
};
