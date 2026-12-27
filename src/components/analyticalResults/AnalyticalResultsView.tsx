import React, { useMemo, useState, useEffect } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileBadge2,
  FileSpreadsheet,
  FlaskConical,
  History,
  LineChart,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_ORGANIZATION_ID,
  NAV_CONFIG_UPDATED_EVENT,
} from '../../config/navigationConfig';
import {
  exportAnalyticalResultsToExcel,
  exportAnalyticalResultsToPDF,
  flattenSamplingPointsToResults,
  getAnalyticalResultPermissions,
  getEvaluationBadgeClasses,
  getWorkflowBadgeClasses,
} from './analyticalHelpers';
import { SpecificationManagerModal } from './SpecificationManagerModal';
import { ResultDetailModal } from './ResultDetailModal';
import { ResultTrendingPanel } from './ResultTrendingPanel';

const PAGE_SIZE = 15;

type SortKey = 'date' | 'sampleId' | 'parameter' | 'value' | 'evaluation' | 'workflow';

export const AnalyticalResultsView: React.FC = () => {
  const {
    language,
    samplingPoints,
    specRules,
    sampleReceivings,
    testRequests,
    equipment,
    limsAuditLogs,
    setCurrentModule,
    isLoading,
  } = useApp();

  const [permVersion, setPermVersion] = useState(0);
  useEffect(() => {
    const onNavUpdate = () => setPermVersion((v) => v + 1);
    window.addEventListener(NAV_CONFIG_UPDATED_EVENT, onNavUpdate);
    return () => window.removeEventListener(NAV_CONFIG_UPDATED_EVENT, onNavUpdate);
  }, []);

  const permissions = useMemo(
    () => getAnalyticalResultPermissions(DEFAULT_ORGANIZATION_ID),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [permVersion]
  );

  const [activeTab, setActiveTab] = useState<'register' | 'queue' | 'trending' | 'history'>('register');
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sampleTypeFilter, setSampleTypeFilter] = useState('ALL');
  const [pointFilter, setPointFilter] = useState('ALL');
  const [sampleFilter, setSampleFilter] = useState('ALL');
  const [paramFilter, setParamFilter] = useState('ALL');
  const [analystFilter, setAnalystFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [siteFilter, setSiteFilter] = useState('ALL');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [selectedResultId, setSelectedResultId] = useState<string | null>(null);
  const [isSpecModalOpen, setIsSpecModalOpen] = useState(false);

  // Derived strictly from existing samplingPoints (zero duplicate storage)
  const allResults = useMemo(
    () =>
      flattenSamplingPointsToResults(
        samplingPoints,
        specRules,
        sampleReceivings,
        testRequests,
        equipment
      ),
    [samplingPoints, specRules, sampleReceivings, testRequests, equipment]
  );

  const selectedResult = useMemo(
    () => (selectedResultId ? allResults.find((r) => r.resultId === selectedResultId) ?? null : null),
    [selectedResultId, allResults]
  );

  const filterOptions = useMemo(() => {
    const samples = new Set<string>();
    const sampleTypes = new Set<string>();
    const points = new Set<string>();
    const params = new Set<string>();
    const analysts = new Set<string>();
    const sites = new Set<string>();
    for (const r of allResults) {
      samples.add(r.sampleId);
      sampleTypes.add(String(r.sampleType));
      points.add(r.samplingPoint);
      params.add(r.parameterName);
      if (r.analyst && r.analyst !== '-') analysts.add(r.analyst);
      if (r.site && r.site !== '-') sites.add(r.site);
    }
    return {
      samples: Array.from(samples).sort(),
      sampleTypes: Array.from(sampleTypes).sort(),
      points: Array.from(points).sort(),
      params: Array.from(params).sort(),
      analysts: Array.from(analysts).sort(),
      sites: Array.from(sites).sort(),
    };
  }, [allResults]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'date' ? 'desc' : 'asc');
    }
  };

  const filteredResults = useMemo(() => {
    const matched = allResults.filter((r) => {
      if (startDate && r.testDate < startDate) return false;
      if (endDate && r.testDate > endDate) return false;
      if (sampleTypeFilter !== 'ALL' && String(r.sampleType) !== sampleTypeFilter) return false;
      if (pointFilter !== 'ALL' && r.samplingPoint !== pointFilter) return false;
      if (sampleFilter !== 'ALL' && r.sampleId !== sampleFilter) return false;
      if (paramFilter !== 'ALL' && r.parameterName !== paramFilter) return false;
      if (analystFilter !== 'ALL' && r.analyst !== analystFilter) return false;
      if (siteFilter !== 'ALL' && r.site !== siteFilter) return false;
      if (statusFilter !== 'ALL') {
        if (
          statusFilter === 'PASS' ||
          statusFilter === 'FAIL' ||
          statusFilter === 'WARNING' ||
          statusFilter === 'NOT EVALUATED'
        ) {
          if (r.evaluation !== statusFilter) return false;
        } else if (statusFilter === 'Pending Review') {
          if (r.reviewStatus !== 'Pending Review') return false;
        } else if (statusFilter === 'Pending Approval') {
          if (r.approvalStatus !== 'Pending Approval') return false;
        } else if (statusFilter === 'Approved') {
          if (r.approvalStatus !== 'Approved') return false;
        } else if (statusFilter === 'Rejected') {
          if (r.approvalStatus !== 'Rejected') return false;
        } else if (statusFilter === 'Revision Required') {
          if (r.workflowStatus !== 'Revision Required') return false;
        } else if (statusFilter === 'Revised') {
          if (!r.isRevised) return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          r.resultId.toLowerCase().includes(q) ||
          r.sampleId.toLowerCase().includes(q) ||
          r.customer.toLowerCase().includes(q) ||
          r.testRequestNo.toLowerCase().includes(q) ||
          r.samplingPoint.toLowerCase().includes(q) ||
          r.parameterName.toLowerCase().includes(q) ||
          r.method.toLowerCase().includes(q) ||
          r.analyst.toLowerCase().includes(q) ||
          r.site.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return matched.sort((a, b) => {
      switch (sortKey) {
        case 'sampleId':
          return a.sampleId.localeCompare(b.sampleId) * dir;
        case 'parameter':
          return a.parameterName.localeCompare(b.parameterName) * dir;
        case 'value':
          return ((a.numericValue ?? -Infinity) - (b.numericValue ?? -Infinity)) * dir;
        case 'evaluation':
          return a.evaluation.localeCompare(b.evaluation) * dir;
        case 'workflow':
          return a.workflowStatus.localeCompare(b.workflowStatus) * dir;
        case 'date':
        default:
          return `${a.testDate}T${a.testTime}`.localeCompare(`${b.testDate}T${b.testTime}`) * dir;
      }
    });
  }, [
    allResults,
    searchQuery,
    startDate,
    endDate,
    sampleTypeFilter,
    pointFilter,
    sampleFilter,
    paramFilter,
    analystFilter,
    statusFilter,
    siteFilter,
    sortKey,
    sortDir,
  ]);

  const reviewQueue = useMemo(
    () =>
      allResults.filter(
        (r) =>
          r.reviewStatus === 'Pending Review' ||
          r.approvalStatus === 'Pending Approval' ||
          r.workflowStatus === 'Revision Required'
      ),
    [allResults]
  );

  const resultAuditLogs = useMemo(
    () =>
      limsAuditLogs.filter(
        (l) => l.entityType === 'analytical_result' || l.entityType === 'spec_rule'
      ),
    [limsAuditLogs]
  );

  const revisionEvents = useMemo(() => {
    const entries: Array<{
      id: string;
      resultId: string;
      sampleId: string;
      parameterName: string;
      version: number;
      previousValue: string;
      newValue: string;
      unit: string;
      reason: string;
      modifiedBy: string;
      modifiedAt: string;
      linkedCoaNumbers?: string[];
    }> = [];
    for (const r of allResults) {
      for (const rev of r.param.revisions || []) {
        entries.push({
          id: rev.id,
          resultId: r.resultId,
          sampleId: r.sampleId,
          parameterName: r.parameterName,
          version: rev.version,
          previousValue: String(rev.previousValue ?? 'N/A'),
          newValue: String(rev.newValue ?? 'N/A'),
          unit: rev.unit,
          reason: rev.reason,
          modifiedBy: rev.modifiedBy,
          modifiedAt: rev.modifiedAt,
          linkedCoaNumbers: rev.linkedCoaNumbers,
        });
      }
    }
    return entries.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  }, [allResults]);

  useEffect(() => {
    setPage(1);
  }, [
    searchQuery,
    startDate,
    endDate,
    sampleTypeFilter,
    pointFilter,
    sampleFilter,
    paramFilter,
    analystFilter,
    statusFilter,
    siteFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredResults.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedResults = filteredResults.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const kpis = useMemo(() => {
    const base = allResults.filter((r) => {
      if (startDate && r.testDate < startDate) return false;
      if (endDate && r.testDate > endDate) return false;
      if (siteFilter !== 'ALL' && r.site !== siteFilter) return false;
      return true;
    });
    return {
      total: base.length,
      pass: base.filter((r) => r.evaluation === 'PASS').length,
      fail: base.filter((r) => r.evaluation === 'FAIL').length,
      pendingReview: base.filter((r) => r.reviewStatus === 'Pending Review').length,
      pendingApproval: base.filter((r) => r.approvalStatus === 'Pending Approval').length,
      approved: base.filter((r) => r.approvalStatus === 'Approved').length,
      revised: base.filter((r) => r.isRevised).length,
    };
  }, [allResults, startDate, endDate, siteFilter]);

  const resetFilters = () => {
    setSearchQuery('');
    setStartDate('');
    setEndDate('');
    setSampleTypeFilter('ALL');
    setPointFilter('ALL');
    setSampleFilter('ALL');
    setParamFilter('ALL');
    setAnalystFilter('ALL');
    setStatusFilter('ALL');
    setSiteFilter('ALL');
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim() || startDate || endDate) ||
    sampleTypeFilter !== 'ALL' ||
    pointFilter !== 'ALL' ||
    sampleFilter !== 'ALL' ||
    paramFilter !== 'ALL' ||
    analystFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    siteFilter !== 'ALL';

  if (!permissions.canView) {
    return (
      <div className="rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-10 text-center space-y-3">
        <Lock className="mx-auto h-8 w-8 text-[#E05252]" />
        <h1 className="text-lg font-bold text-[#172033] dark:text-white">Access Restricted</h1>
        <p className="text-xs text-[#718096]">
          The active role ({permissions.roleId}) lacks <span className="font-mono">lims.results.view</span> permission.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#E5EAF0] dark:border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#12B8A6] text-white shadow-xs">
            <LineChart className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[24px] font-bold tracking-tight text-[#172033] dark:text-white leading-tight">
                Analytical Results
              </h1>
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                Active
              </span>
            </div>
            <p className="text-[13px] text-[#718096] dark:text-slate-400 mt-1">
              {language === 'id'
                ? 'Register terpusat hasil uji dari Testing & Analysis, evaluasi spesifikasi dinamis, approval 3 tingkat, revisi berversi, dan integrasi COA.'
                : 'Centralized results register backed directly by Testing & Analysis with configurable specs, 3-tier approvals, versioned revisions, and COA integration.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentModule('certificate-of-analysis')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#12B8A6]/40 bg-[#12B8A6]/10 px-3 py-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#21C7B7] hover:bg-[#12B8A6]/20"
          >
            <FileBadge2 className="h-3.5 w-3.5" />
            <span>COA Module ({kpis.approved} Eligible)</span>
          </button>
          <button
            type="button"
            onClick={() => setIsSpecModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-1.5 text-xs font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#12B8A6]" />
            <span>Specs ({specRules.length})</span>
          </button>
          <button
            type="button"
            onClick={() => exportAnalyticalResultsToExcel(filteredResults)}
            disabled={filteredResults.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 disabled:opacity-40"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() => exportAnalyticalResultsToPDF(filteredResults)}
            disabled={filteredResults.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#10172A] dark:bg-[#12B8A6] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Role Notice if read-only */}
      {!permissions.canSubmit && !permissions.canReview && !permissions.canApprove && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#E5A52B]/35 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <Lock className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Read-Only Mode ({permissions.roleId}): You can inspect results, trends, and exports, but cannot submit, review, approve, or revise results.
          </span>
        </div>
      )}

      {/* 7 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#718096]">
            <span>Total</span>
            <FlaskConical className="h-3.5 w-3.5 text-[#12B8A6]" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#172033] dark:text-white">
            {kpis.total}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#16A085]">
            <span>Pass</span>
            <CheckCircle2 className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#16A085]">
            {kpis.pass}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#E05252]">
            <span>Out of Spec</span>
            <AlertTriangle className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#E05252]">
            {kpis.fail}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#3986D8]">
            <span>Pend. Review</span>
            <Clock className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#3986D8]">
            {kpis.pendingReview}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <span>Pend. Approval</span>
            <ShieldCheck className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
            {kpis.pendingApproval}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            <span>Approved</span>
            <Lock className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
            {kpis.approved}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#E5A52B]">
            <span>Revised</span>
            <History className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono tabular-nums text-[#E5A52B]">
            {kpis.revised}
          </div>
        </div>
      </div>

      {/* View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-1 gap-1">
          {(
            [
              { id: 'register', label: 'Results Register', icon: Table2 },
              { id: 'queue', label: `Review Queue (${reviewQueue.length})`, icon: ShieldCheck },
              { id: 'trending', label: 'Result Trending', icon: LineChart },
              { id: 'history', label: `History & Audit (${revisionEvents.length + resultAuditLogs.length})`, icon: History },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#718096] hover:text-[#172033] dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setCurrentModule('lab-monitoring')}
          className="text-xs font-semibold text-[#12B8A6] hover:underline"
        >
          Open Testing &amp; Analysis (Enter New Results) →
        </button>
      </div>

      {activeTab === 'trending' && <ResultTrendingPanel results={allResults} />}

      {activeTab === 'queue' && (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
          {reviewQueue.length === 0 ? (
            <div className="py-14 text-center text-xs text-[#718096]">
              <ShieldCheck className="mx-auto mb-2 h-7 w-7 opacity-40" />
              <p className="font-semibold text-[#172033] dark:text-white">Review queue is clear.</p>
              <p className="mt-1">No analytical results are currently awaiting review, approval, or revision.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[900px]">
                <thead className="bg-[#F5F7FA] dark:bg-slate-900/70 border-b border-[#E5EAF0] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#718096]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Sample / Result</th>
                    <th className="px-4 py-3 font-semibold">Parameter</th>
                    <th className="px-4 py-3 font-semibold">Result / Spec</th>
                    <th className="px-4 py-3 font-semibold">Evaluation</th>
                    <th className="px-4 py-3 font-semibold">Workflow Stage</th>
                    <th className="px-4 py-3 font-semibold">Analyst</th>
                    <th className="px-4 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                  {reviewQueue.map((r) => (
                    <tr key={r.resultId} className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-bold text-[#12B8A6]">{r.sampleId}</div>
                        <div className="font-mono text-[10px] text-[#718096]">{r.samplingPoint} · v{r.version}</div>
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[#172033] dark:text-white">
                        {r.parameterName}
                      </td>
                      <td className="px-4 py-2.5 font-mono">
                        {r.displayValue} {r.unit}
                        <div className="text-[10px] text-[#718096]">Spec: {r.specText}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${getEvaluationBadgeClasses(r.evaluation)}`}>
                          {r.evaluation}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${getWorkflowBadgeClasses(r.workflowStatus)}`}>
                          {r.workflowStatus}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-[#4A5568] dark:text-slate-300">{r.analyst}</td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedResultId(r.resultId)}
                          className="rounded-lg bg-[#0F766E] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0d645d]"
                        >
                          Review / Sign Off
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-white">
              Version Revisions ({revisionEvents.length})
            </h3>
            {revisionEvents.length === 0 ? (
              <p className="text-xs text-[#718096] py-6 text-center">No result revisions recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {revisionEvents.map((rev) => (
                  <div key={rev.id} className="rounded-lg border border-amber-200 dark:border-amber-800/50 bg-amber-50/40 dark:bg-amber-950/20 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedResultId(rev.resultId)}
                        className="font-mono font-bold text-[#12B8A6] hover:underline"
                      >
                        {rev.sampleId} · {rev.parameterName} (v{rev.version})
                      </button>
                      <span className="font-mono text-[10px] text-[#718096]">
                        {new Date(rev.modifiedAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px]">
                      {rev.previousValue} → {rev.newValue} {rev.unit}
                    </p>
                    <p className="mt-0.5 text-[#4A5568] dark:text-slate-300">Reason: {rev.reason}</p>
                    <p className="mt-0.5 text-[10px] text-[#718096]">
                      By {rev.modifiedBy}
                      {rev.linkedCoaNumbers && rev.linkedCoaNumbers.length > 0
                        ? ` · Flagged COAs: ${rev.linkedCoaNumbers.join(', ')}`
                        : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-white">
              Local Audit Events ({resultAuditLogs.length})
            </h3>
            {resultAuditLogs.length === 0 ? (
              <p className="text-xs text-[#718096] py-6 text-center">No workflow audit events recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {resultAuditLogs.map((log) => (
                  <div key={log.id} className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#0F766E] dark:text-[#21C7B7]">
                        {log.action}
                      </span>
                      <span className="font-mono text-[10px] text-[#718096]">
                        {new Date(log.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-0.5 font-semibold text-[#172033] dark:text-white">{log.entityLabel}</p>
                    <p className="text-[11px] text-[#4A5568] dark:text-slate-300">{log.details}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-[#718096]">
                      {log.actor} ({log.actorRole || 'user'})
                      {log.signatureRef ? ` · ${log.signatureRef}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'register' && (
        <>
          {/* Filters */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Result ID, Sample ID, Customer, TR No., parameter, method, analyst..."
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
                />
              </div>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-1.5 text-xs"
                title="From Date"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-1.5 text-xs"
                title="To Date"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-1.5 text-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="PASS">PASS</option>
                <option value="FAIL">FAIL (OOS)</option>
                <option value="WARNING">WARNING</option>
                <option value="NOT EVALUATED">NOT EVALUATED</option>
                <option value="Pending Review">Pending Review</option>
                <option value="Revision Required">Revision Required</option>
                <option value="Pending Approval">Pending Approval</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Revised">Revised</option>
              </select>
              <button
                type="button"
                onClick={() => setShowAdvancedFilters((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  showAdvancedFilters
                    ? 'border-[#12B8A6] bg-[#12B8A6]/10 text-[#0F766E] dark:text-[#21C7B7]'
                    : 'border-[#E5EAF0] dark:border-slate-700 text-[#718096]'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" /> Filters
              </button>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 px-2 py-1.5 text-xs text-[#718096] hover:text-[#172033]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset
                </button>
              )}
            </div>

            {showAdvancedFilters && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2 border-t border-[#E5EAF0] dark:border-slate-800">
                <select
                  value={sampleTypeFilter}
                  onChange={(e) => setSampleTypeFilter(e.target.value)}
                  className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-1.5 text-xs"
                >
                  <option value="ALL">All Sample Types</option>
                  {filterOptions.sampleTypes.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                <select
                  value={pointFilter}
                  onChange={(e) => setPointFilter(e.target.value)}
                  className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-1.5 text-xs"
                >
                  <option value="ALL">All Sampling Points</option>
                  {filterOptions.points.map((pt) => (
                    <option key={pt} value={pt}>{pt}</option>
                  ))}
                </select>
                <select
                  value={sampleFilter}
                  onChange={(e) => setSampleFilter(e.target.value)}
                  className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-1.5 text-xs"
                >
                  <option value="ALL">All Samples</option>
                  {filterOptions.samples.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <select
                  value={paramFilter}
                  onChange={(e) => setParamFilter(e.target.value)}
                  className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-1.5 text-xs"
                >
                  <option value="ALL">All Parameters</option>
                  {filterOptions.params.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <select
                  value={analystFilter}
                  onChange={(e) => setAnalystFilter(e.target.value)}
                  className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-1.5 text-xs"
                >
                  <option value="ALL">All Analysts</option>
                  {filterOptions.analysts.map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
                <select
                  value={siteFilter}
                  onChange={(e) => setSiteFilter(e.target.value)}
                  className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-1.5 text-xs"
                >
                  <option value="ALL">All Sites</option>
                  {filterOptions.sites.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Table */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
            {isLoading ? (
              <div className="p-6 space-y-3">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div
                    key={i}
                    className="h-11 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
                  />
                ))}
              </div>
            ) : pagedResults.length === 0 ? (
              <div className="py-14 text-center text-xs text-[#718096] space-y-2">
                <FlaskConical className="mx-auto h-7 w-7 opacity-40" />
                <p className="font-semibold text-[#172033] dark:text-white">
                  {allResults.length === 0
                    ? 'No analytical results recorded yet.'
                    : 'No results match your current filters.'}
                </p>
                {allResults.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setCurrentModule('lab-monitoring')}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Enter Results in Testing &amp; Analysis
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[1280px]">
                  <thead className="bg-[#F5F7FA] dark:bg-slate-900/70 border-b border-[#E5EAF0] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#718096]">
                    <tr>
                      <th className="px-3.5 py-3 font-semibold">
                        <button type="button" onClick={() => toggleSort('sampleId')} className="inline-flex items-center gap-1 hover:text-[#172033]">
                          Result / Sample <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3.5 py-3 font-semibold">Customer / TR No.</th>
                      <th className="px-3.5 py-3 font-semibold">Point / Type</th>
                      <th className="px-3.5 py-3 font-semibold">
                        <button type="button" onClick={() => toggleSort('parameter')} className="inline-flex items-center gap-1 hover:text-[#172033]">
                          Parameter / Method <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3.5 py-3 font-semibold">
                        <button type="button" onClick={() => toggleSort('value')} className="inline-flex items-center gap-1 hover:text-[#172033]">
                          Result <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3.5 py-3 font-semibold">Specification</th>
                      <th className="px-3.5 py-3 font-semibold">
                        <button type="button" onClick={() => toggleSort('evaluation')} className="inline-flex items-center gap-1 hover:text-[#172033]">
                          Evaluation <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3.5 py-3 font-semibold">
                        <button type="button" onClick={() => toggleSort('date')} className="inline-flex items-center gap-1 hover:text-[#172033]">
                          Analyst / Date <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3.5 py-3 font-semibold">
                        <button type="button" onClick={() => toggleSort('workflow')} className="inline-flex items-center gap-1 hover:text-[#172033]">
                          Workflow <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </th>
                      <th className="px-3.5 py-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                    {pagedResults.map((r) => (
                      <tr
                        key={r.resultId}
                        className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedResultId(r.resultId)}
                            className="font-mono font-bold text-[#12B8A6] hover:underline block"
                          >
                            {r.sampleId}
                          </button>
                          <span className="font-mono text-[10px] text-[#718096]">
                            {r.resultId.slice(-14)} · v{r.version}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-medium text-[#172033] dark:text-slate-200 max-w-[140px] truncate">
                            {r.customer}
                          </div>
                          <div className="font-mono text-[10px] text-[#718096]">
                            {r.testRequestNo !== '-' ? r.testRequestNo : 'No TR linked'}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-medium text-[#172033] dark:text-white max-w-[155px] truncate">
                            {r.samplingPoint}
                          </div>
                          <div className="text-[11px] text-[#718096]">{r.sampleType}</div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-semibold text-[#172033] dark:text-white">
                            {r.parameterName}
                          </div>
                          <div className="font-mono text-[10px] text-[#718096]">{r.method}</div>
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap font-mono font-bold text-[#172033] dark:text-white">
                          {r.displayValue}{' '}
                          <span className="font-normal text-[#718096]">{r.unit}</span>
                        </td>
                        <td className="px-3.5 py-2.5 font-mono text-[11px] text-[#718096]">
                          {r.specText}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${getEvaluationBadgeClasses(
                              r.evaluation
                            )}`}
                          >
                            {r.evaluation}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <div className="text-[#172033] dark:text-slate-200">{r.analyst}</div>
                          <div className="font-mono text-[10px] text-[#718096]">{r.testDate}</div>
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold ${getWorkflowBadgeClasses(
                              r.workflowStatus
                            )}`}
                          >
                            {r.workflowStatus}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedResultId(r.resultId)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-[#172033] dark:text-slate-200 hover:border-[#12B8A6] hover:text-[#12B8A6]"
                          >
                            <Eye className="h-3 w-3" />
                            <span>Inspect</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {filteredResults.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5EAF0] dark:border-slate-800 px-4 py-3 text-xs text-[#718096]">
                <span>
                  Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(currentPage * PAGE_SIZE, filteredResults.length)} of{' '}
                  {filteredResults.length} result(s)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 p-1.5 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <span className="px-2 font-mono font-semibold text-[#172033] dark:text-white">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 p-1.5 disabled:opacity-40"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Modals */}
      <SpecificationManagerModal
        isOpen={isSpecModalOpen}
        onClose={() => setIsSpecModalOpen(false)}
        canManage={permissions.canManageSpecs}
        availableParameters={filterOptions.params}
      />

      <ResultDetailModal
        item={selectedResult}
        onClose={() => setSelectedResultId(null)}
        permissions={permissions}
      />
    </div>
  );
};
