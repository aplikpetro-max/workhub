import React, { useMemo, useState, useEffect } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Edit2,
  Eye,
  FileText,
  FlaskConical,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TestRequestRecord } from '../../types';
import {
  DEFAULT_ORGANIZATION_ID,
  NAV_CONFIG_UPDATED_EVENT,
} from '../../config/navigationConfig';
import { TestCatalogModal } from './TestCatalogModal';
import { TestRequestFormModal } from './TestRequestFormModal';
import { TestRequestDetailModal } from './TestRequestDetailModal';
import {
  TEST_REQUEST_CATEGORIES,
  TEST_REQUEST_PRIORITIES,
  TEST_REQUEST_STATUSES,
  exportTestRequestsToCSV,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
  getTestRequestPermissions,
  isTestRequestOverdue,
} from './testRequestHelpers';

export interface TestRequestsViewProps {
  embedded?: boolean;
  onOpenRegisterTab?: () => void;
}

export const TestRequestsView: React.FC<TestRequestsViewProps> = ({
  embedded = false,
  onOpenRegisterTab,
}) => {
  const {
    language,
    testRequests,
    testCatalog,
    sampleReceivings,
    deleteTestRequest,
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
    () => getTestRequestPermissions(DEFAULT_ORGANIZATION_ID),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [permVersion]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sampleFilter, setSampleFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, priorityFilter, categoryFilter, sampleFilter, pageSize]);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<TestRequestRecord | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const viewingRecord = useMemo(
    () => (viewingId ? testRequests.find((r) => r.id === viewingId) ?? null : null),
    [viewingId, testRequests]
  );

  const metrics = useMemo(() => {
    const total = testRequests.length;
    const draft = testRequests.filter((r) => r.status === 'Draft').length;
    const submitted = testRequests.filter((r) => r.status === 'Submitted').length;
    const activeLab = testRequests.filter(
      (r) => r.status === 'Accepted' || r.status === 'Assigned' || r.status === 'In Progress'
    ).length;
    const completed = testRequests.filter((r) => r.status === 'Completed').length;
    const attention = testRequests.filter(
      (r) => r.status === 'On Hold' || isTestRequestOverdue(r)
    ).length;
    return { total, draft, submitted, activeLab, completed, attention };
  }, [testRequests]);

  const filteredRequests = useMemo(() => {
    return testRequests.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && r.priority !== priorityFilter) return false;
      if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
      if (sampleFilter !== 'ALL' && r.sampleReceivingId !== sampleFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          r.requestNo.toLowerCase().includes(q) ||
          r.sampleId.toLowerCase().includes(q) ||
          r.sampleRegisterNo.toLowerCase().includes(q) ||
          r.samplingPoint.toLowerCase().includes(q) ||
          r.requesterName.toLowerCase().includes(q) ||
          r.assignedLab.toLowerCase().includes(q) ||
          r.parameters.some((p) => p.name.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [testRequests, searchQuery, statusFilter, priorityFilter, categoryFilter, sampleFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRequests = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredRequests.slice(start, start + pageSize);
  }, [filteredRequests, safePage, pageSize]);

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setCategoryFilter('ALL');
    setSampleFilter('ALL');
  };

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    statusFilter !== 'ALL' ||
    priorityFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    sampleFilter !== 'ALL';

  const handleConfirmDelete = async (id: string) => {
    if (!permissions.canManage) return;
    await deleteTestRequest(id);
    setConfirmDeleteId(null);
    if (viewingId === id) setViewingId(null);
  };

  if (!permissions.canView) {
    return (
      <div className="rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-10 text-center space-y-3">
        <Lock className="mx-auto h-8 w-8 text-[#E05252]" />
        <h1 className="text-lg font-bold text-[#172033] dark:text-white">
          {language === 'id' ? 'Akses Dibatasi' : 'Access Restricted'}
        </h1>
        <p className="text-xs text-[#718096] max-w-md mx-auto">
          {language === 'id'
            ? `Peran aktif (${permissions.roleId}) tidak memiliki izin lims.requests.view untuk membuka modul Test Requests.`
            : `The active role (${permissions.roleId}) lacks lims.requests.view permission to access Test Requests.`}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header (standalone only) */}
      {!embedded ? (
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#E5EAF0] dark:border-slate-800 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#12B8A6] text-white shadow-xs">
              <ClipboardCheck className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[24px] font-bold tracking-tight text-[#172033] dark:text-white leading-tight">
                  Test Requests
                </h1>
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Active
                </span>
              </div>
              <p className="text-[13px] text-[#718096] dark:text-slate-400 mt-1">
                {language === 'id'
                  ? 'Registrasi permintaan uji laboratorium yang terhubung langsung ke Sample ID di Sample Management.'
                  : 'Laboratory test request work orders linked directly to existing Sample Management records.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsCatalogOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-1.5 text-xs font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#12B8A6]" />
              <span>Test Catalog ({testCatalog.length})</span>
            </button>

            <button
              type="button"
              onClick={() => exportTestRequestsToCSV(filteredRequests)}
              disabled={filteredRequests.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>

            {permissions.canCreate && (
              <button
                type="button"
                onClick={() => {
                  setEditingRecord(null);
                  setIsFormOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#0fa192] shadow-xs transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>{language === 'id' ? 'Buat Test Request' : 'New Test Request'}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#718096]">
            <span>
              <strong className="text-[#172033] dark:text-white font-mono">{metrics.total}</strong> Total
            </span>
            <span>
              <strong className="text-[#3986D8] font-mono">{metrics.submitted}</strong> Submitted
            </span>
            <span>
              <strong className="text-indigo-600 dark:text-indigo-400 font-mono">{metrics.activeLab}</strong> Active Lab
            </span>
            <span>
              <strong className="text-[#16A085] font-mono">{metrics.completed}</strong> Completed
            </span>
            {metrics.attention > 0 && (
              <span>
                <strong className="text-[#E05252] font-mono">{metrics.attention}</strong> Hold / Overdue
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsCatalogOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
            >
              <BookOpen className="h-3.5 w-3.5 text-[#12B8A6]" />
              <span>Test Catalog ({testCatalog.length})</span>
            </button>
            <button
              type="button"
              onClick={() => exportTestRequestsToCSV(filteredRequests)}
              disabled={filteredRequests.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>CSV</span>
            </button>
            {permissions.canCreate && (
              <button
                type="button"
                onClick={() => {
                  setEditingRecord(null);
                  setIsFormOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0fa192] shadow-xs"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{language === 'id' ? 'Buat Test Request' : 'New Test Request'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Read-only Authorization Notice */}
      {!permissions.canCreate && !permissions.canManage && (
        <div className="flex items-start gap-2.5 rounded-xl border border-[#E5A52B]/35 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
          <Lock className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            {language === 'id'
              ? `Mode Baca Saja (${permissions.roleId}): Anda tidak memiliki izin untuk membuat, mengubah, atau memproses status Test Request.`
              : `Read-Only Mode (${permissions.roleId}): Your active role cannot create, edit, or transition Test Requests.`}
          </span>
        </div>
      )}

      {/* Test Catalog Dependency Prompt (only if catalog is empty) */}
      {testCatalog.length === 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#3986D8]/30 bg-sky-50/70 dark:bg-sky-950/20 px-4 py-3">
          <div className="flex items-start gap-2.5 text-xs text-[#334155] dark:text-slate-300">
            <BookOpen className="h-4 w-4 text-[#3986D8] shrink-0 mt-0.5" />
            <span>
              {language === 'id'
                ? 'Fondasi master data Test Catalog (IndexedDB) sudah dibuat dan siap diisi. Impor parameter aktual dari Lab Templates & Sampling Points atau tambahkan secara manual.'
                : 'The Test Catalog master data store has been created and is ready. Import existing parameters from Lab Templates & Sampling Points or add your own.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsCatalogOpen(true)}
            className="rounded-lg border border-[#3986D8]/40 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-[#3986D8] hover:bg-sky-50 shrink-0"
          >
            {language === 'id' ? 'Buka Test Catalog' : 'Setup Test Catalog'}
          </button>
        </div>
      )}

      {/* KPI Cards (standalone only) */}
      {!embedded && (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#718096]">
              <span>Total</span>
              <ClipboardCheck className="h-4 w-4 text-[#12B8A6]" />
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#172033] dark:text-white">
              {metrics.total}
            </div>
          </div>
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#718096]">
              <span>Draft</span>
              <FileText className="h-4 w-4" />
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#172033] dark:text-white">
              {metrics.draft}
            </div>
          </div>
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#3986D8]">
              <span>Submitted</span>
              <Send className="h-4 w-4" />
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#3986D8]">
              {metrics.submitted}
            </div>
          </div>
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <span>Active Lab</span>
              <FlaskConical className="h-4 w-4" />
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
              {metrics.activeLab}
            </div>
          </div>
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#16A085]">
              <span>Completed</span>
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#16A085]">
              {metrics.completed}
            </div>
          </div>
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#E05252]">
              <span>Hold / Overdue</span>
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#E05252]">
              {metrics.attention}
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              language === 'id'
                ? 'Cari No. Request, Sample ID, pemohon, parameter...'
                : 'Search request no, Sample ID, requester, parameter...'
            }
            className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          {TEST_REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
        >
          <option value="ALL">All Priorities</option>
          {TEST_REQUEST_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
        >
          <option value="ALL">All Categories</option>
          {TEST_REQUEST_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={sampleFilter}
          onChange={(e) => setSampleFilter(e.target.value)}
          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none max-w-[200px]"
        >
          <option value="ALL">All Samples</option>
          {sampleReceivings.map((s) => (
            <option key={s.id} value={s.id}>
              {s.sampleId} ({s.registerNo})
            </option>
          ))}
        </select>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[#718096] hover:text-[#172033] dark:hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Table / Empty / Loading */}
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-12 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="px-6 py-14 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F5F7FA] dark:bg-slate-800 text-[#718096]">
              <ClipboardCheck className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-[#172033] dark:text-white">
                {testRequests.length === 0
                  ? language === 'id'
                    ? 'Belum ada Test Request terdaftar'
                    : 'No Test Requests yet'
                  : language === 'id'
                  ? 'Tidak ada permintaan uji yang cocok'
                  : 'No matching test requests'}
              </h3>
              <p className="text-xs text-[#718096] max-w-md mx-auto">
                {testRequests.length === 0
                  ? sampleReceivings.length === 0
                    ? language === 'id'
                      ? 'Daftarkan sampel di Sample Management terlebih dahulu sebelum membuat Test Request.'
                      : 'Register a sample in Sample Management first before creating a Test Request.'
                    : language === 'id'
                    ? `Terdapat ${sampleReceivings.length} sampel aktif yang siap dibuatkan permintaan pengujian.`
                    : `${sampleReceivings.length} registered sample(s) are ready for test requests.`
                  : language === 'id'
                  ? 'Ubah kata kunci pencarian atau reset filter untuk melihat semua permintaan.'
                  : 'Try adjusting your search query or resetting filters.'}
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-1">
              {testRequests.length === 0 && sampleReceivings.length === 0 ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenRegisterTab ? onOpenRegisterTab() : setCurrentModule('sample-receiving')
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0ea393]"
                >
                  {language === 'id' ? 'Daftar Sampel Baru' : 'Register New Sample'}
                </button>
              ) : testRequests.length === 0 && permissions.canCreate ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRecord(null);
                    setIsFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0ea393]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{language === 'id' ? 'Buat Test Request Pertama' : 'Create First Test Request'}</span>
                </button>
              ) : hasActiveFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3.5 py-1.5 text-xs font-medium"
                >
                  Reset Filters
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[920px]">
              <thead className="bg-[#F5F7FA] dark:bg-slate-900/70 border-b border-[#E5EAF0] dark:border-slate-800 text-[11px] uppercase tracking-wider text-[#718096]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Request No</th>
                  <th className="px-4 py-3 font-semibold">Sample Reference</th>
                  <th className="px-4 py-3 font-semibold">Category & Parameters</th>
                  <th className="px-4 py-3 font-semibold">Requester / Lab</th>
                  <th className="px-4 py-3 font-semibold">Priority</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Due Date</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                {paginatedRequests.map((req) => {
                  const overdue = isTestRequestOverdue(req);
                  const canEdit =
                    (req.status === 'Draft' || req.status === 'Rejected') &&
                    (permissions.canCreate || permissions.canManage);
                  const canDelete =
                    (req.status === 'Draft' || req.status === 'Cancelled') &&
                    permissions.canManage;

                  return (
                    <tr
                      key={req.id}
                      className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setViewingId(req.id)}
                          className="font-mono font-bold text-[#172033] dark:text-white hover:text-[#12B8A6]"
                        >
                          {req.requestNo}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-[#12B8A6]">
                          {req.sampleId}
                        </div>
                        <div className="text-[11px] text-[#718096] truncate max-w-[200px]">
                          {req.sampleRegisterNo} · {req.samplingPoint}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#172033] dark:text-white">
                          {req.category}
                        </div>
                        <div className="text-[11px] text-[#718096]">
                          {req.parameters.length} parameter(s)
                          {req.attachments.length > 0 && ` · ${req.attachments.length} file(s)`}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#172033] dark:text-white">
                          {req.requesterName}
                        </div>
                        <div className="text-[11px] text-[#718096] truncate max-w-[180px]">
                          {req.assignedLab}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getPriorityBadgeClasses(
                            req.priority
                          )}`}
                        >
                          {req.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                            req.status
                          )}`}
                        >
                          {req.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono">
                        <span
                          className={
                            overdue
                              ? 'font-bold text-[#E05252] flex items-center gap-1'
                              : 'text-[#172033] dark:text-slate-300'
                          }
                        >
                          {overdue && <Clock className="h-3 w-3" />}
                          {req.dueDate}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {confirmDeleteId === req.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(req.id)}
                              className="rounded bg-[#E05252] px-2 py-1 text-[10px] font-semibold text-white"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-[#E5EAF0] px-2 py-1 text-[10px]"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingId(req.id)}
                              className="rounded p-1.5 text-[#718096] hover:bg-slate-100 hover:text-[#12B8A6] dark:hover:bg-slate-800"
                              title="View Details & Workflow"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRecord(req);
                                  setIsFormOpen(true);
                                }}
                                className="rounded p-1.5 text-[#718096] hover:bg-slate-100 hover:text-[#12B8A6] dark:hover:bg-slate-800"
                                title="Edit"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(req.id)}
                                className="rounded p-1.5 text-[#718096] hover:bg-rose-50 hover:text-[#E05252] dark:hover:bg-rose-950/40"
                                title="Delete Draft"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer (mirrors Daily Work Log) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E5EAF0] dark:border-slate-800 px-4 py-3 text-xs text-[#718096]">
            <div className="flex items-center gap-2">
              <span className="font-mono">
                {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, filteredRequests.length)} of{' '}
                {filteredRequests.length}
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
          </>
        )}
      </div>

      {/* Modals */}
      <TestRequestFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingRecord(null);
        }}
        editingRecord={editingRecord}
        onOpenCatalog={() => setIsCatalogOpen(true)}
        canSubmit={permissions.canCreate || permissions.canManage}
      />

      <TestRequestDetailModal
        record={viewingRecord}
        onClose={() => setViewingId(null)}
        onEdit={(rec) => {
          setViewingId(null);
          setEditingRecord(rec);
          setIsFormOpen(true);
        }}
        permissions={permissions}
        hideSampleLink={embedded}
      />

      <TestCatalogModal
        isOpen={isCatalogOpen}
        onClose={() => setIsCatalogOpen(false)}
        canManage={permissions.canManageCatalog}
      />
    </div>
  );
};
