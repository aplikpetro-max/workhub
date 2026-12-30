import React, { useState, useMemo, useEffect } from 'react';
import {
  PackageCheck,
  Plus,
  Search,
  FileSpreadsheet,
  Download,
  QrCode,
  Edit2,
  Trash2,
  CheckCircle2,
  Clock,
  FlaskConical,
  Printer,
  X,
  ClipboardCheck,
  BookOpen,
  Eye,
  AlertTriangle,
  MapPin,
  LayoutGrid,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  SampleReceivingRecord,
  SampleReceivingStatus,
  SamplingPointGroup,
  TestRequestRecord,
} from '../../types';
import {
  DEFAULT_ORGANIZATION_ID,
  NAV_CONFIG_UPDATED_EVENT,
} from '../../config/navigationConfig';
import {
  exportSampleReceivingToCSV,
  exportSampleReceivingToExcel,
} from '../inventory/inventoryHelpers';
import { SampleReceivingModal } from './SampleReceivingModal';
import { SampleDetailModal } from './SampleDetailModal';
import { BarcodeStrip, QrImage } from '../inventory/QrBarcodeLabelsTab';
import { TestRequestsView } from '../testRequests/TestRequestsView';
import { TestCatalogModal } from '../testRequests/TestCatalogModal';
import { TestRequestDetailModal } from '../testRequests/TestRequestDetailModal';
import { TestRequestFormModal } from '../testRequests/TestRequestFormModal';
import {
  getStatusBadgeClasses,
  getTestRequestPermissions,
  isTestRequestOverdue,
} from '../testRequests/testRequestHelpers';

export type SampleManagementTab = 'register' | 'requests' | 'summary';

export interface SampleReceivingViewProps {
  initialTab?: SampleManagementTab;
}

export const SampleReceivingView: React.FC<SampleReceivingViewProps> = ({
  initialTab = 'register',
}) => {
  const {
    sampleReceivings,
    testRequests,
    testCatalog,
    samplingPoints,
    saveSampleReceiving,
    deleteSampleReceiving,
    setCurrentModule,
    language,
  } = useApp();

  const [activeTab, setActiveTab] = useState<SampleManagementTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [permVersion, setPermVersion] = useState(0);
  useEffect(() => {
    const onNavUpdate = () => setPermVersion((v) => v + 1);
    window.addEventListener(NAV_CONFIG_UPDATED_EVENT, onNavUpdate);
    return () => window.removeEventListener(NAV_CONFIG_UPDATED_EVENT, onNavUpdate);
  }, []);

  const permissions = useMemo(
    () => getTestRequestPermissions(DEFAULT_ORGANIZATION_ID),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [permVersion]
  );

  // Filters for Register & Logbook tab
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedPriority, setSelectedPriority] = useState('ALL');
  const [selectedCondition, setSelectedCondition] = useState('ALL');
  const [selectedLinkFilter, setSelectedLinkFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [
    searchQuery,
    selectedStatus,
    selectedType,
    selectedPriority,
    selectedCondition,
    selectedLinkFilter,
    pageSize,
  ]);

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SampleReceivingRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [labelPreviewItem, setLabelPreviewItem] = useState<SampleReceivingRecord | null>(null);
  const [detailSampleId, setDetailSampleId] = useState<string | null>(null);

  // Integrated Test Request modals triggered from Register/Summary/Detail views
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [isTrFormOpen, setIsTrFormOpen] = useState(false);
  const [editingTr, setEditingTr] = useState<TestRequestRecord | null>(null);
  const [preselectedSampleId, setPreselectedSampleId] = useState<string | undefined>(undefined);
  const [viewingTrId, setViewingTrId] = useState<string | null>(null);

  // Lookup maps for O(1) enrichment across samples, test requests, and lab results
  const requestsBySampleId = useMemo(() => {
    const map = new Map<string, TestRequestRecord[]>();
    for (const tr of testRequests) {
      const list = map.get(tr.sampleReceivingId) || [];
      list.push(tr);
      map.set(tr.sampleReceivingId, list);
    }
    return map;
  }, [testRequests]);

  const samplingPointById = useMemo(() => {
    const byId = new Map<string, SamplingPointGroup>();
    const bySampleId = new Map<string, SamplingPointGroup>();
    for (const sp of samplingPoints) {
      byId.set(sp.id, sp);
      if (sp.sampleId?.trim()) {
        bySampleId.set(sp.sampleId.trim().toLowerCase(), sp);
      }
    }
    return { byId, bySampleId };
  }, [samplingPoints]);

  const getLinkedSamplingPoint = (sr: SampleReceivingRecord): SamplingPointGroup | null => {
    if (sr.linkedSamplingPointId) {
      const hit = samplingPointById.byId.get(sr.linkedSamplingPointId);
      if (hit) return hit;
    }
    if (sr.sampleId?.trim()) {
      const hit = samplingPointById.bySampleId.get(sr.sampleId.trim().toLowerCase());
      if (hit) return hit;
    }
    return null;
  };

  const getLinkedRequests = (sr: SampleReceivingRecord): TestRequestRecord[] => {
    return requestsBySampleId.get(sr.id) || [];
  };

  const detailSample = useMemo(
    () => (detailSampleId ? sampleReceivings.find((s) => s.id === detailSampleId) ?? null : null),
    [detailSampleId, sampleReceivings]
  );

  const viewingTr = useMemo(
    () => (viewingTrId ? testRequests.find((r) => r.id === viewingTrId) ?? null : null),
    [viewingTrId, testRequests]
  );

  // Unified lifecycle KPIs
  const metrics = useMemo(() => {
    const totalSamples = sampleReceivings.length;
    const pendingReg = sampleReceivings.filter((s) => s.status === 'Pending Registration').length;
    const registered = sampleReceivings.filter((s) => s.status === 'Registered').length;
    const inAnalysis = sampleReceivings.filter((s) => s.status === 'In Analysis').length;
    const completed = sampleReceivings.filter(
      (s) => s.status === 'Completed' || s.status === 'Dispatched' || s.status === 'Delivered'
    ).length;
    const draftOrSubmittedTr = testRequests.filter(
      (r) => r.status === 'Draft' || r.status === 'Submitted'
    ).length;
    const holdOrOverdueTr = testRequests.filter(
      (r) => r.status === 'On Hold' || isTestRequestOverdue(r)
    ).length;
    const conditionIssues = sampleReceivings.filter(
      (s) => s.condition !== 'OK' && s.condition !== 'Intact Seal'
    ).length;
    const unlinkedSamples = sampleReceivings.filter((s) => !requestsBySampleId.has(s.id)).length;
    return {
      totalSamples,
      pendingReg,
      draftOrSubmittedTr,
      registered,
      inAnalysis,
      completed,
      holdOrOverdueTr,
      conditionIssues,
      unlinkedSamples,
      attentionTotal: holdOrOverdueTr + conditionIssues,
    };
  }, [sampleReceivings, testRequests, requestsBySampleId]);

  const filteredItems = useMemo(() => {
    return sampleReceivings.filter((s) => {
      const linkedTrs = requestsBySampleId.get(s.id) || [];
      const linkedSp = getLinkedSamplingPoint(s);

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          s.registerNo.toLowerCase().includes(q) ||
          s.sampleId.toLowerCase().includes(q) ||
          s.samplingPoint.toLowerCase().includes(q) ||
          s.originFacility.toLowerCase().includes(q) ||
          s.submittedBy.toLowerCase().includes(q) ||
          s.receivedBy.toLowerCase().includes(q) ||
          (s.storageLocation && s.storageLocation.toLowerCase().includes(q)) ||
          (s.transportRef && s.transportRef.toLowerCase().includes(q)) ||
          s.requestedParameters.some((p) => p.toLowerCase().includes(q)) ||
          linkedTrs.some((tr) => tr.requestNo.toLowerCase().includes(q));
        if (!hit) return false;
      }
      if (selectedStatus !== 'ALL' && s.status !== selectedStatus) return false;
      if (selectedType !== 'ALL' && s.sampleType !== selectedType) return false;
      if (selectedPriority !== 'ALL' && s.priority !== selectedPriority) return false;
      if (selectedCondition === 'GOOD' && s.condition !== 'OK' && s.condition !== 'Intact Seal') {
        return false;
      }
      if (selectedCondition === 'ISSUE' && (s.condition === 'OK' || s.condition === 'Intact Seal')) {
        return false;
      }
      if (selectedLinkFilter === 'HAS_TR' && linkedTrs.length === 0) return false;
      if (selectedLinkFilter === 'NO_TR' && linkedTrs.length > 0) return false;
      if (selectedLinkFilter === 'HAS_LAB' && !linkedSp) return false;
      if (selectedLinkFilter === 'NO_LAB' && linkedSp) return false;
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    sampleReceivings,
    requestsBySampleId,
    samplingPointById,
    searchQuery,
    selectedStatus,
    selectedType,
    selectedPriority,
    selectedCondition,
    selectedLinkFilter,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, safePage, pageSize]);

  // Summary / Chain of Custody aggregations
  const summaryData = useMemo(() => {
    const byType = new Map<string, number>();
    const byStorage = new Map<string, { total: number; active: number; issue: number }>();
    const bySource = { dailyRoutine: 0, additionalJob: 0, manual: 0 };

    for (const s of sampleReceivings) {
      const t = s.sampleType === 'Other' ? s.otherSampleType || 'Other' : s.sampleType;
      byType.set(t, (byType.get(t) || 0) + 1);

      const loc = s.storageLocation?.trim() || (language === 'id' ? 'Belum Ditentukan' : 'Unspecified');
      const cur = byStorage.get(loc) || { total: 0, active: 0, issue: 0 };
      cur.total += 1;
      if (s.status !== 'Completed' && s.status !== 'Dispatched' && s.status !== 'Delivered' && s.status !== 'Rejected') {
        cur.active += 1;
      }
      if (s.condition !== 'OK' && s.condition !== 'Intact Seal') {
        cur.issue += 1;
      }
      byStorage.set(loc, cur);

      const sp = getLinkedSamplingPoint(s);
      if (sp) {
        if (sp.jobType === 'Additional Job') bySource.additionalJob += 1;
        else bySource.dailyRoutine += 1;
      } else {
        bySource.manual += 1;
      }
    }

    const followUpSamples = sampleReceivings.filter(
      (s) =>
        s.status === 'Pending Registration' ||
        (s.condition !== 'OK' && s.condition !== 'Intact Seal') ||
        !requestsBySampleId.has(s.id)
    );

    const attentionRequests = testRequests.filter(
      (r) => r.status === 'On Hold' || isTestRequestOverdue(r)
    );

    return {
      byType: Array.from(byType.entries()).sort((a, b) => b[1] - a[1]),
      byStorage: Array.from(byStorage.entries()).sort((a, b) => b[1].total - a[1].total),
      bySource,
      followUpSamples,
      attentionRequests,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sampleReceivings, testRequests, requestsBySampleId, samplingPointById, language]);

  const handleStatusChange = async (
    item: SampleReceivingRecord,
    newStatus: SampleReceivingStatus
  ) => {
    await saveSampleReceiving({
      ...item,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    });
  };

  const getStatusBadgeStyle = (status: SampleReceivingStatus) => {
    switch (status) {
      case 'Pending Registration':
        return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300';
      case 'Registered':
      case 'Received':
      case 'Awaiting Testing':
        return 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300';
      case 'Accepted':
        return 'bg-cyan-50 dark:bg-cyan-500/15 border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-300';
      case 'In Analysis':
      case 'Partially Tested':
        return 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300';
      case 'Testing Completed':
      case 'Completed':
      case 'Reported':
        return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300';
      case 'Selected for Reporting':
      case 'Dispatched':
        return 'bg-teal-50 dark:bg-teal-500/15 border-teal-200 dark:border-teal-500/30 text-teal-700 dark:text-teal-300';
      case 'Delivered':
        return 'bg-orange-50 dark:bg-orange-500/15 border-orange-200 dark:border-orange-500/30 text-orange-700 dark:text-orange-300';
      case 'Archived':
        return 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';
      case 'Rejected':
        return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300';
    }
  };

  const handlePrintSingleLabel = () => {
    document.body.classList.add('printing-inventory-doc');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('printing-inventory-doc');
      }, 300);
    }, 100);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedStatus('ALL');
    setSelectedType('ALL');
    setSelectedPriority('ALL');
    setSelectedCondition('ALL');
    setSelectedLinkFilter('ALL');
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedStatus !== 'ALL' ||
    selectedType !== 'ALL' ||
    selectedPriority !== 'ALL' ||
    selectedCondition !== 'ALL' ||
    selectedLinkFilter !== 'ALL';

  const openCreateTrForSample = (sample?: SampleReceivingRecord) => {
    setEditingTr(null);
    setPreselectedSampleId(sample?.id);
    setIsTrFormOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Unified Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#E5EAF0] dark:border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#12B8A6] text-white shadow-xs">
            <PackageCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[24px] font-bold tracking-tight text-[#172033] dark:text-white leading-tight">
                Sample Management
              </h1>
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                {language === 'id' ? 'Terpadu' : 'Integrated'}
              </span>
            </div>
            <p className="text-[13px] text-[#718096] dark:text-slate-400 mt-1">
              {language === 'id'
                ? 'Pusat registrasi sampel masuk, logbook, Test Requests, Test Catalog, Chain of Custody, dan pelacakan hasil uji.'
                : 'Unified sample intake logbook, Test Requests, Test Catalog, chain of custody, and end-to-end test tracking.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsCatalogOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#12B8A6]" />
            <span>Test Catalog ({testCatalog.length})</span>
          </button>

          {activeTab !== 'requests' && (
            <>
              <button
                type="button"
                onClick={() => exportSampleReceivingToExcel(filteredItems)}
                disabled={filteredItems.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 disabled:opacity-40"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                <span>Excel</span>
              </button>

              <button
                type="button"
                onClick={() => exportSampleReceivingToCSV(filteredItems)}
                disabled={filteredItems.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </button>
            </>
          )}

          {permissions.canCreate && activeTab !== 'requests' && (
            <button
              type="button"
              onClick={() => openCreateTrForSample()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#12B8A6]/40 bg-[#12B8A6]/10 px-3 py-1.5 text-xs font-semibold text-[#0d8b7d] dark:text-teal-300 hover:bg-[#12B8A6]/20"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              <span>{language === 'id' ? 'Buat Test Request' : 'New Request'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#0fa192] shadow-xs transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>{language === 'id' ? 'Terima & Register Sampel' : 'Receive & Register Sample'}</span>
          </button>
        </div>
      </div>

      {/* Unified KPI Strip */}
      <div className="no-print grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('register');
            resetFilters();
          }}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-teal-400 transition-colors"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <span>{language === 'id' ? 'Total Sampel' : 'Total Samples'}</span>
            <PackageCheck className="h-4 w-4 text-teal-500" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {metrics.totalSamples}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('register');
            resetFilters();
            setSelectedStatus('Pending Registration');
          }}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-amber-400 transition-colors"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            <span>Pending / Draft</span>
            <Clock className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {metrics.pendingReg + metrics.draftOrSubmittedTr}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('register');
            resetFilters();
            setSelectedStatus('Registered');
          }}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-sky-400 transition-colors"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            <span>Registered</span>
            <QrCode className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-sky-600 dark:text-sky-400">
            {metrics.registered}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('register');
            resetFilters();
            setSelectedStatus('In Analysis');
          }}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-indigo-400 transition-colors"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <span>In Analysis</span>
            <FlaskConical className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
            {metrics.inAnalysis}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('register');
            resetFilters();
            setSelectedStatus('Completed');
          }}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-emerald-400 transition-colors"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <span>Completed / Sent</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {metrics.completed}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('summary')}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-rose-400 transition-colors"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            <span>Hold / Issue</span>
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400">
            {metrics.attentionTotal}
          </div>
        </button>
      </div>

      {/* Unified Module Tabs */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'register'
                ? 'bg-[#12B8A6] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <PackageCheck className="h-3.5 w-3.5" />
            <span>
              {language === 'id' ? 'Logbook & Register' : 'Sample Logbook'} ({sampleReceivings.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('requests')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'requests'
                ? 'bg-[#12B8A6] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ClipboardCheck className="h-3.5 w-3.5" />
            <span>Test Requests ({testRequests.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('summary')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'summary'
                ? 'bg-[#12B8A6] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>
              {language === 'id' ? 'Penyimpanan & Tindak Lanjut' : 'Custody & Follow-Up'}
              {summaryData.followUpSamples.length + summaryData.attentionRequests.length > 0
                ? ` (${summaryData.followUpSamples.length + summaryData.attentionRequests.length})`
                : ''}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setCurrentModule('lab-monitoring')}
          className="text-xs font-semibold text-[#12B8A6] hover:underline"
        >
          {language === 'id' ? 'Buka Testing & Analysis →' : 'Open Testing & Analysis →'}
        </button>
      </div>

      {/* TAB 1: LOGBOOK & REGISTER SAMPEL */}
      {activeTab === 'register' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[230px]">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  language === 'id'
                    ? 'Cari REG, Sample ID, TR, sampling point, parameter, pengirim...'
                    : 'Search REG, Sample ID, TR, sampling point, parameter, sender...'
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">Semua Status</option>
              <option value="Pending Registration">Pending Registration</option>
              <option value="Registered">Registered</option>
              <option value="Received">Received</option>
              <option value="Accepted">Accepted</option>
              <option value="Awaiting Testing">Awaiting Testing</option>
              <option value="In Analysis">In Analysis</option>
              <option value="Partially Tested">Partially Tested</option>
              <option value="Testing Completed">Testing Completed</option>
              <option value="Completed">Completed</option>
              <option value="Selected for Reporting">Selected for Reporting</option>
              <option value="Reported">Reported</option>
              <option value="Dispatched">Dispatched</option>
              <option value="Delivered">Delivered</option>
              <option value="Archived">Archived</option>
              <option value="Rejected">Rejected</option>
            </select>

            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">Semua Tipe</option>
              <option value="Liquid">Liquid</option>
              <option value="Gas">Gas</option>
              <option value="Chemical">Chemical</option>
              <option value="Deposit">Deposit</option>
              <option value="Other">Other</option>
            </select>

            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">Semua Prioritas</option>
              <option value="Routine">Routine</option>
              <option value="Urgent">Urgent</option>
              <option value="Critical">Critical</option>
            </select>

            <select
              value={selectedCondition}
              onChange={(e) => setSelectedCondition(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">Semua Kondisi</option>
              <option value="GOOD">OK / Intact Seal</option>
              <option value="ISSUE">Ada Masalah Wadah</option>
            </select>

            <select
              value={selectedLinkFilter}
              onChange={(e) => setSelectedLinkFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">Semua Tautan</option>
              <option value="HAS_TR">Ada Test Request</option>
              <option value="NO_TR">Belum Ada Request</option>
              <option value="HAS_LAB">Ada Hasil Lab</option>
              <option value="NO_LAB">Belum Ada Hasil Lab</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-teal-600"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Unified Register Table */}
          <div className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[980px]">
                <thead className="bg-teal-700 text-white text-[11px] font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Register No / Sample ID / TR</th>
                    <th className="py-3 px-4">Waktu Terima</th>
                    <th className="py-3 px-4">Sampling Point &amp; Asal</th>
                    <th className="py-3 px-4">Tipe &amp; Wadah</th>
                    <th className="py-3 px-4">Parameter Uji</th>
                    <th className="py-3 px-4">Kondisi &amp; Simpan</th>
                    <th className="py-3 px-4">Status Sampel &amp; Uji</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-14 text-center">
                        <PackageCheck className="h-8 w-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                          {sampleReceivings.length === 0
                            ? 'Belum ada sampel yang diterima / diregister'
                            : 'Tidak ada data sampel yang cocok'}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Klik <strong>Terima &amp; Register Sampel</strong> atau input di <strong>Testing &amp; Analysis</strong>.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    paginatedItems.map((s) => {
                      const linkedTrs = getLinkedRequests(s);
                      const primaryTr = linkedTrs[0];
                      const linkedSp = getLinkedSamplingPoint(s);
                      const isConditionOk = s.condition === 'OK' || s.condition === 'Intact Seal';

                      return (
                        <tr
                          key={s.id}
                          className="hover:bg-teal-50/30 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-4 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setDetailSampleId(s.id)}
                              className="font-mono font-bold text-teal-600 dark:text-teal-400 hover:underline text-left"
                            >
                              {s.registerNo}
                            </button>
                            <div className="font-mono text-[11px] text-slate-500 flex items-center gap-1.5">
                              <span>{s.sampleId}</span>
                              {s.priority !== 'Routine' && (
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                    s.priority === 'Critical'
                                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  {s.priority}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              {primaryTr ? (
                                <button
                                  type="button"
                                  onClick={() => setViewingTrId(primaryTr.id)}
                                  className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-teal-100 dark:hover:bg-teal-900/40 hover:text-teal-700 dark:hover:text-teal-300"
                                  title="Buka Detail & Workflow Test Request"
                                >
                                  <ClipboardCheck className="h-2.5 w-2.5" />
                                  <span>{primaryTr.requestNo}</span>
                                  {linkedTrs.length > 1 && <span>+{linkedTrs.length - 1}</span>}
                                </button>
                              ) : (
                                permissions.canCreate && (
                                  <button
                                    type="button"
                                    onClick={() => openCreateTrForSample(s)}
                                    className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                                  >
                                    <Plus className="h-2.5 w-2.5" />
                                    <span>Buat TR</span>
                                  </button>
                                )
                              )}
                              {(linkedSp || s.classification) && (
                                <span className="rounded bg-teal-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-teal-700 dark:text-teal-300">
                                  {s.classification || (linkedSp?.jobType === 'Additional Job' ? 'Non-Routine' : 'Routine')}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap text-slate-600 dark:text-slate-300">
                            <div>{s.receivedDate}</div>
                            <div className="text-slate-400">{s.receivedTime}</div>
                            {s.samplingDate && s.samplingDate !== s.receivedDate && (
                              <div className="text-[10px] text-slate-400">
                                Spl: {s.samplingDate}
                              </div>
                            )}
                          </td>

                          <td className="py-3 px-4 min-w-[180px]">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {s.samplingPoint}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {s.originFacility} · {s.submittedBy}
                            </div>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              {s.sampleType === 'Other' ? s.otherSampleType || 'Other' : s.sampleType}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {s.qty} {s.unit} · {s.containerType}
                            </div>
                          </td>

                          <td className="py-3 px-4 max-w-[200px]">
                            {s.requestedParameters.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {s.requestedParameters.slice(0, 3).map((p) => (
                                  <span
                                    key={p}
                                    className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-700 dark:text-slate-300"
                                  >
                                    {p}
                                  </span>
                                ))}
                                {s.requestedParameters.length > 3 && (
                                  <span className="text-[10px] text-slate-400">
                                    +{s.requestedParameters.length - 3}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap text-[11px]">
                            <div
                              className={`font-semibold ${
                                isConditionOk
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              {s.condition}
                            </div>
                            <div className="text-slate-500">{s.storageLocation || '-'}</div>
                          </td>

                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="flex flex-col gap-1 items-start">
                              <select
                                value={s.status}
                                onChange={(e) =>
                                  handleStatusChange(s, e.target.value as SampleReceivingStatus)
                                }
                                aria-label={`Status ${s.registerNo}`}
                                className={`rounded-md border px-2 py-1 text-[10px] font-bold cursor-pointer focus:outline-none ${getStatusBadgeStyle(
                                  s.status
                                )}`}
                              >
                                <option value="Pending Registration">Pending Registration</option>
                                <option value="Registered">Registered</option>
                                <option value="Received">Received</option>
                                <option value="Accepted">Accepted</option>
                                <option value="Awaiting Testing">Awaiting Testing</option>
                                <option value="In Analysis">In Analysis</option>
                                <option value="Partially Tested">Partially Tested</option>
                                <option value="Testing Completed">Testing Completed</option>
                                <option value="Completed">Completed</option>
                                <option value="Selected for Reporting">Selected for Reporting</option>
                                <option value="Reported">Reported</option>
                                <option value="Dispatched">Dispatched</option>
                                <option value="Delivered">Delivered</option>
                                <option value="Archived">Archived</option>
                                <option value="Rejected">Rejected</option>
                              </select>
                              {primaryTr && (
                                <button
                                  type="button"
                                  onClick={() => setViewingTrId(primaryTr.id)}
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                                    primaryTr.status
                                  )}`}
                                  title="Status Test Request"
                                >
                                  TR: {primaryTr.status}
                                </button>
                              )}
                              {s.status === 'Pending Registration' && (
                                <button
                                  type="button"
                                  onClick={() => handleStatusChange(s, 'Registered')}
                                  className="text-[10px] font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                                >
                                  Register Sekarang →
                                </button>
                              )}
                            </div>
                          </td>

                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setDetailSampleId(s.id)}
                                className="rounded p-1 text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-slate-800"
                                title="Detail Sampel & Hasil Uji"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setLabelPreviewItem(s)}
                                className="rounded p-1 text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-slate-800"
                                title="Cetak Label QR"
                              >
                                <QrCode className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItem(s);
                                  setIsModalOpen(true);
                                }}
                                className="rounded p-1 text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-slate-800"
                                title="Edit"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingId(s.id)}
                                className="rounded p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                                title="Hapus"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer (mirrors Daily Work Log) */}
            {filteredItems.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E5EAF0] dark:border-slate-800 px-4 py-3 text-xs text-[#718096]">
                <div className="flex items-center gap-2">
                  <span className="font-mono">
                    {(safePage - 1) * pageSize + 1}–
                    {Math.min(safePage * pageSize, filteredItems.length)} of{' '}
                    {filteredItems.length}
                  </span>
                  <span>·</span>
                  <select
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                    className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-0.5 text-xs text-[#172033] dark:text-slate-200"
                  >
                    <option value={10}>10 / page</option>
                    <option value={25}>25 / page</option>
                    <option value={50}>50 / page</option>
                  </select>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </button>
                  <span className="px-2 font-mono text-xs text-[#172033] dark:text-slate-200">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 disabled:opacity-40"
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: FULL INTEGRATED TEST REQUESTS */}
      {activeTab === 'requests' && (
        <TestRequestsView
          embedded
          onOpenRegisterTab={() => {
            setEditingItem(null);
            setIsModalOpen(true);
          }}
        />
      )}

      {/* TAB 3: CHAIN OF CUSTODY, STORAGE & ACTION QUEUE */}
      {activeTab === 'summary' && (
        <div className="space-y-4">
          {/* Distribution cards */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Source breakdown */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {language === 'id' ? 'Sumber Sampel Masuk' : 'Sample Intake Sources'}
              </h3>
              <div className="space-y-2.5 text-xs">
                {[
                  { label: 'Daily Routine (Testing & Analysis)', value: summaryData.bySource.dailyRoutine, color: 'bg-teal-500' },
                  { label: 'Additional Job (Testing & Analysis)', value: summaryData.bySource.additionalJob, color: 'bg-amber-500' },
                  { label: 'Input Manual (Sample Management)', value: summaryData.bySource.manual, color: 'bg-sky-500' },
                ].map((row) => {
                  const pct =
                    sampleReceivings.length > 0
                      ? Math.round((row.value / sampleReceivings.length) * 100)
                      : 0;
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-700 dark:text-slate-300">{row.label}</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {row.value} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className={`h-full rounded-full ${row.color}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sample Type breakdown */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {language === 'id' ? 'Distribusi Tipe Sampel' : 'By Sample Type'}
              </h3>
              {summaryData.byType.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada data sampel.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {summaryData.byType.map(([type, count]) => {
                    const pct = Math.round((count / Math.max(1, sampleReceivings.length)) * 100);
                    return (
                      <div key={type} className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab('register');
                            resetFilters();
                            if (['Liquid', 'Gas', 'Chemical', 'Deposit', 'Other'].includes(type)) {
                              setSelectedType(type);
                            }
                          }}
                          className="text-slate-700 dark:text-slate-300 hover:text-teal-600 font-medium truncate"
                        >
                          {type}
                        </button>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="w-20 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <span
                              className="block h-full rounded-full bg-[#12B8A6]"
                              style={{ width: `${pct}%` }}
                            />
                          </span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white w-8 text-right">
                            {count}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Storage locations */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-teal-600" />
                <span>{language === 'id' ? 'Lokasi Penyimpanan (Chain of Custody)' : 'Storage Locations'}</span>
              </h3>
              {summaryData.byStorage.length === 0 ? (
                <p className="text-xs text-slate-400">Belum ada lokasi penyimpanan tercatat.</p>
              ) : (
                <div className="space-y-2 text-xs max-h-48 overflow-y-auto pr-1">
                  {summaryData.byStorage.map(([loc, info]) => (
                    <div
                      key={loc}
                      className="flex items-center justify-between rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                          {loc}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {info.active} aktif{info.issue > 0 ? ` · ${info.issue} kondisi bermasalah` : ''}
                        </div>
                      </div>
                      <span className="font-mono text-sm font-bold text-teal-600 dark:text-teal-400">
                        {info.total}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Actionable Follow-up Queue */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                <span>
                  {language === 'id'
                    ? 'Perlu Tindak Lanjut (Pending / Kondisi Bermasalah / Belum Ada TR / Overdue)'
                    : 'Action Required (Pending / Condition Issues / Unlinked / Overdue)'}
                </span>
              </h3>
              <span className="font-mono text-xs font-bold text-slate-500">
                {summaryData.followUpSamples.length + summaryData.attentionRequests.length}
              </span>
            </div>

            {summaryData.followUpSamples.length === 0 && summaryData.attentionRequests.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                <CheckCircle2 className="h-7 w-7 mx-auto text-emerald-500 mb-2" />
                {language === 'id'
                  ? 'Semua sampel dan permintaan uji sudah terdaftar, terhubung, dan dalam kondisi baik.'
                  : 'All samples and test requests are registered, linked, and in good standing.'}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {summaryData.attentionRequests.map((tr) => (
                  <div
                    key={tr.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                          {tr.requestNo}
                        </span>
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(tr.status)}`}>
                          {tr.status}
                        </span>
                        {isTestRequestOverdue(tr) && (
                          <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                            Overdue · {tr.dueDate}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {tr.sampleRegisterNo} · {tr.sampleId} · {tr.samplingPoint}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewingTrId(tr.id)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-slate-800"
                    >
                      Tinjau Request →
                    </button>
                  </div>
                ))}

                {summaryData.followUpSamples.map((s) => {
                  const hasTr = requestsBySampleId.has(s.id);
                  const badCondition = s.condition !== 'OK' && s.condition !== 'Intact Seal';
                  return (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {s.registerNo}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500">{s.sampleId}</span>
                          {s.status === 'Pending Registration' && (
                            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                              Pending Register
                            </span>
                          )}
                          {badCondition && (
                            <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400">
                              {s.condition}
                            </span>
                          )}
                          {!hasTr && (
                            <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                              Belum Ada TR
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {s.samplingPoint} · {s.originFacility}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {!hasTr && permissions.canCreate && (
                          <button
                            type="button"
                            onClick={() => openCreateTrForSample(s)}
                            className="rounded-lg bg-[#12B8A6] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0fa192]"
                          >
                            + Buat Test Request
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDetailSampleId(s.id)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Detail
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sample Add / Edit Modal */}
      <SampleReceivingModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingItem(null);
        }}
        itemToEdit={editingItem}
        existingItems={sampleReceivings}
        onSave={saveSampleReceiving}
      />

      {/* Unified Sample Detail Modal */}
      <SampleDetailModal
        sample={detailSample}
        linkedRequests={detailSample ? getLinkedRequests(detailSample) : []}
        linkedSamplingPoint={detailSample ? getLinkedSamplingPoint(detailSample) : null}
        language={language}
        onClose={() => setDetailSampleId(null)}
        onEditSample={(s) => {
          setDetailSampleId(null);
          setEditingItem(s);
          setIsModalOpen(true);
        }}
        onPrintLabel={(s) => {
          setDetailSampleId(null);
          setLabelPreviewItem(s);
        }}
        onCreateRequestForSample={(s) => {
          setDetailSampleId(null);
          openCreateTrForSample(s);
        }}
        onViewRequest={(tr) => {
          setDetailSampleId(null);
          setViewingTrId(tr.id);
        }}
        onOpenAnalyticalResults={() => {
          setDetailSampleId(null);
          setCurrentModule('analytical-results');
        }}
        onOpenTestingAnalysis={() => {
          setDetailSampleId(null);
          setCurrentModule('lab-monitoring');
        }}
      />

      {/* Integrated Test Request Modals (accessible from Register/Summary/Detail tabs) */}
      <TestRequestFormModal
        isOpen={isTrFormOpen}
        onClose={() => {
          setIsTrFormOpen(false);
          setEditingTr(null);
          setPreselectedSampleId(undefined);
        }}
        editingRecord={editingTr}
        preselectedSampleReceivingId={preselectedSampleId}
        onOpenCatalog={() => setIsCatalogOpen(true)}
        canSubmit={permissions.canCreate || permissions.canManage}
      />

      <TestRequestDetailModal
        record={viewingTr}
        onClose={() => setViewingTrId(null)}
        onEdit={(rec) => {
          setViewingTrId(null);
          setEditingTr(rec);
          setPreselectedSampleId(undefined);
          setIsTrFormOpen(true);
        }}
        permissions={permissions}
        hideSampleLink
      />

      <TestCatalogModal
        isOpen={isCatalogOpen}
        onClose={() => setIsCatalogOpen(false)}
        canManage={permissions.canManageCatalog}
      />

      {/* Single Sample QR Label Modal */}
      {labelPreviewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="no-print flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Label QR Sampel — {labelPreviewItem.registerNo}
              </h3>
              <button
                type="button"
                onClick={() => setLabelPreviewItem(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              id="inventory-print-root"
              className="rounded-xl border-2 border-slate-900 bg-white text-slate-900 p-4 space-y-2"
            >
              <div className="flex items-start gap-3">
                <QrImage
                  payload={`WORKHUB|SAMPLE|${labelPreviewItem.registerNo}|${labelPreviewItem.sampleId}|${labelPreviewItem.samplingPoint}|${labelPreviewItem.receivedDate}`}
                  size={92}
                />
                <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                  <div className="font-mono font-bold text-sm text-teal-800">
                    {labelPreviewItem.registerNo}
                  </div>
                  <div className="font-bold text-slate-900 truncate">
                    {labelPreviewItem.sampleId}
                  </div>
                  <div className="text-[11px] text-slate-700 leading-snug">
                    {labelPreviewItem.samplingPoint} ({labelPreviewItem.originFacility})
                  </div>
                  <div className="text-[10px] text-slate-600">
                    {labelPreviewItem.sampleType} · {labelPreviewItem.qty} {labelPreviewItem.unit} · {labelPreviewItem.priority}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500">
                    Recv: {labelPreviewItem.receivedDate} {labelPreviewItem.receivedTime}
                  </div>
                  {labelPreviewItem.storageLocation && (
                    <div className="text-[10px] text-slate-600">
                      Storage: {labelPreviewItem.storageLocation}
                    </div>
                  )}
                </div>
              </div>
              <div className="pt-2 border-t border-dashed border-slate-400">
                <BarcodeStrip code={labelPreviewItem.registerNo} />
              </div>
            </div>

            <div className="no-print flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setLabelPreviewItem(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={handlePrintSingleLabel}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Cetak Label</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              Hapus Registrasi Sampel?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Data penerimaan sampel ini akan dihapus permanen dari database lokal.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteSampleReceiving(deletingId);
                  setDeletingId(null);
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
