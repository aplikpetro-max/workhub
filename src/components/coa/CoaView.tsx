import React, { useMemo, useState, useEffect } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Eye,
  FileBadge2,
  GitBranch,
  History,
  LayoutDashboard,
  Lock,
  Plus,
  QrCode,
  Search,
  Send,
  Settings,
  Table2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CoaDocument } from '../../types';
import {
  DEFAULT_ORGANIZATION_ID,
  NAV_CONFIG_UPDATED_EVENT,
} from '../../config/navigationConfig';
import { flattenSamplingPointsToResults } from '../analyticalResults/analyticalHelpers';
import {
  getCoaEligibleSampleGroups,
  getCoaPermissions,
  getCoaStatusBadgeClasses,
} from './coaHelpers';
import { CoaGenerateModal } from './CoaGenerateModal';
import { CoaDetailModal } from './CoaDetailModal';
import { CoaSettingsModal } from './CoaSettingsModal';
import { ReportApprovalTrackerPanel } from './ReportApprovalTrackerPanel';
import { LabReportModal } from '../labMonitoring/LabReportModal';

type CoaTab =
  | 'dashboard'
  | 'register'
  | 'awaiting'
  | 'ready'
  | 'issued'
  | 'revisions'
  | 'distribution';

export const CoaView: React.FC = () => {
  const {
    language,
    samplingPoints,
    specRules,
    sampleReceivings,
    testRequests,
    equipment,
    coaDocuments,
    coaDistributionLogs,
    setCurrentModule,
  } = useApp();

  const [permVersion, setPermVersion] = useState(0);
  useEffect(() => {
    const onNavUpdate = () => setPermVersion((v) => v + 1);
    window.addEventListener(NAV_CONFIG_UPDATED_EVENT, onNavUpdate);
    return () => window.removeEventListener(NAV_CONFIG_UPDATED_EVENT, onNavUpdate);
  }, []);

  const permissions = useMemo(
    () => getCoaPermissions(DEFAULT_ORGANIZATION_ID),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [permVersion]
  );

  const [activeTab, setActiveTab] = useState<CoaTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [generateSpId, setGenerateSpId] = useState<string | undefined>(undefined);
  const [reportModalSpId, setReportModalSpId] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedCoaId, setSelectedCoaId] = useState<string | null>(null);
  const [qrLookupInput, setQrLookupInput] = useState('');
  const [showQrLookup, setShowQrLookup] = useState(false);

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

  const eligibleCount = useMemo(
    () => getCoaEligibleSampleGroups(allResults, coaDocuments).length,
    [allResults, coaDocuments]
  );

  const selectedCoa = useMemo(
    () => (selectedCoaId ? coaDocuments.find((d) => d.id === selectedCoaId) ?? null : null),
    [selectedCoaId, coaDocuments]
  );

  const isAwaitingStage = (status: CoaDocument['status']) =>
    status === 'Draft' ||
    status === 'Awaiting Review' ||
    status === 'Under Review' ||
    status === 'Revision Required' ||
    status === 'Awaiting Final Approval' ||
    status === 'Awaiting Approval';

  const isReadyStage = (status: CoaDocument['status']) =>
    status === 'Approved' || status === 'Ready to Issue';

  const kpis = useMemo(
    () => ({
      total: coaDocuments.length,
      awaiting: coaDocuments.filter((d) => isAwaitingStage(d.status)).length,
      ready: coaDocuments.filter((d) => isReadyStage(d.status)).length,
      issued: coaDocuments.filter((d) => d.status === 'Issued').length,
      revised: coaDocuments.filter((d) => d.status === 'Amended' || d.status === 'Reissued' || d.version > 1).length,
      cancelled: coaDocuments.filter((d) => d.status === 'Cancelled' || d.status === 'Rejected').length,
    }),
    [coaDocuments]
  );

  const filteredCoas = useMemo(() => {
    return coaDocuments.filter((c) => {
      if (activeTab === 'awaiting' && !isAwaitingStage(c.status)) return false;
      if (activeTab === 'ready' && !isReadyStage(c.status)) return false;
      if (activeTab === 'issued' && c.status !== 'Issued' && c.status !== 'Amended' && c.status !== 'Reissued') return false;
      if (activeTab === 'register' && statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const extraMatch = Boolean(
          c.additionalSampleSnapshots?.some(
            (s) =>
              s.sampleId.toLowerCase().includes(q) ||
              s.customer.toLowerCase().includes(q) ||
              s.samplingPoint.toLowerCase().includes(q)
          )
        );
        return (
          c.certificateNo.toLowerCase().includes(q) ||
          c.sampleSnapshot.sampleId.toLowerCase().includes(q) ||
          c.sampleSnapshot.customer.toLowerCase().includes(q) ||
          c.sampleSnapshot.samplingPoint.toLowerCase().includes(q) ||
          extraMatch
        );
      }
      return true;
    });
  }, [coaDocuments, activeTab, statusFilter, searchQuery]);

  const revisionRows = useMemo(() => {
    const list: Array<{
      coa: CoaDocument;
      rev: CoaDocument['revisions'][number];
    }> = [];
    for (const coa of coaDocuments) {
      for (const rev of coa.revisions) {
        if (rev.action !== 'Original') list.push({ coa, rev });
      }
    }
    return list.sort((a, b) => b.rev.revisedAt.localeCompare(a.rev.revisedAt));
  }, [coaDocuments]);

  const handleOpenQrLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = qrLookupInput.trim();
    if (!raw) return;
    const match = raw.match(/verify_coa=([a-zA-Z0-9_-]+)/);
    const token = match ? match[1] : raw;
    const url = `${window.location.origin}/?verify_coa=${encodeURIComponent(token)}`;
    window.location.href = url;
  };

  if (!permissions.canView) {
    return (
      <div className="rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-10 text-center space-y-3">
        <Lock className="mx-auto h-8 w-8 text-[#E05252]" />
        <h1 className="text-lg font-bold text-[#172033] dark:text-white">Access Restricted</h1>
        <p className="text-xs text-[#718096]">
          The active role ({permissions.roleId}) lacks <span className="font-mono">lims.coa.view</span> permission.
        </p>
      </div>
    );
  }

  const renderCoaTable = (rows: readonly CoaDocument[], emptyText: string) => (
    <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
      {rows.length === 0 ? (
        <div className="py-12 text-center text-xs text-[#718096] space-y-2">
          <FileBadge2 className="mx-auto h-7 w-7 opacity-40" />
          <p className="font-semibold text-[#172033] dark:text-white">{emptyText}</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[920px]">
            <thead className="bg-[#F5F7FA] dark:bg-slate-900/70 border-b border-[#E5EAF0] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#718096]">
              <tr>
                <th className="px-4 py-3 font-semibold">Certificate No.</th>
                <th className="px-4 py-3 font-semibold">Sample / Customer</th>
                <th className="px-4 py-3 font-semibold">Parameters</th>
                <th className="px-4 py-3 font-semibold">Issue Date</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Flags</th>
                <th className="px-4 py-3 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
              {rows.map((c) => (
                <tr key={c.id} className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSelectedCoaId(c.id)}
                      className="font-mono font-bold text-[#12B8A6] hover:underline block"
                    >
                      {c.certificateNo}
                    </button>
                    <span className="font-mono text-[10px] text-[#718096]">
                      v{c.version}{c.previousCertificateNo ? ` · from ${c.previousCertificateNo}` : ''}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold text-[#172033] dark:text-white">
                      <span>{c.sampleSnapshot.sampleId}</span>
                      {c.additionalSampleSnapshots && c.additionalSampleSnapshots.length > 0 && (
                        <span className="rounded bg-teal-50 dark:bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-bold text-[#0F766E] dark:text-teal-300">
                          +{c.additionalSampleSnapshots.length} sample(s)
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[#718096]">{c.sampleSnapshot.customer} · {c.sampleSnapshot.sampleType}</div>
                  </td>
                  <td className="px-4 py-2.5 font-mono">
                    {c.resultsSnapshot.length}{' '}
                    {isAwaitingStage(c.status) || c.status === 'Rejected' ? 'param(s)' : 'approved'}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[#718096]">{c.issueDate || 'Pending'}</td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${getCoaStatusBadgeClasses(c.status)}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {c.hasOosResults && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                          <AlertTriangle className="h-3 w-3" /> OOS
                        </span>
                      )}
                      {c.needsReviewFlag && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                          Review
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedCoaId(c.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:border-[#12B8A6] hover:text-[#12B8A6]"
                    >
                      <Eye className="h-3 w-3" /> Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-[#E5EAF0] dark:border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#10172A] dark:bg-[#12B8A6] text-white shadow-xs">
            <FileBadge2 className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[24px] font-bold tracking-tight text-[#172033] dark:text-white leading-tight">
                Certificate of Analysis
              </h1>
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                Active
              </span>
            </div>
            <p className="text-[13px] text-[#718096] dark:text-slate-400 mt-1">
              {language === 'id'
                ? 'Penerbitan COA resmi dari hasil uji yang sudah disetujui, penomoran transaksional, PDF ber-QR verifikasi, kontrol revisi, dan riwayat distribusi.'
                : 'Controlled Certificates of Analysis built from approved analytical results with transactional numbering, PDF/QR verification, revisions, and distribution tracking.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowQrLookup((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-1.5 text-xs font-semibold"
          >
            <QrCode className="h-3.5 w-3.5 text-[#12B8A6]" /> Verify QR
          </button>
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-1.5 text-xs font-semibold"
          >
            <Settings className="h-3.5 w-3.5 text-[#12B8A6]" /> Template &amp; Numbering
          </button>
          <button
            type="button"
            disabled={!permissions.canGenerate}
            onClick={() => setIsGenerateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0d645d] disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" /> Generate COA ({eligibleCount})
          </button>
        </div>
      </div>

      {showQrLookup && (
        <form onSubmit={handleOpenQrLookup} className="rounded-xl border border-[#12B8A6]/40 bg-[#12B8A6]/[0.05] p-3.5 flex flex-wrap items-center gap-2">
          <QrCode className="h-4 w-4 text-[#12B8A6]" />
          <input
            value={qrLookupInput}
            onChange={(e) => setQrLookupInput(e.target.value)}
            placeholder="Paste verification token or full QR URL (?verify_coa=...)"
            className="flex-1 min-w-[220px] rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono"
          />
          <button type="submit" className="rounded-lg bg-[#10172A] px-3.5 py-1.5 text-xs font-semibold text-white">
            Open Public Verification
          </button>
        </form>
      )}

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#718096]">
            <span>Total COAs</span><FileBadge2 className="h-3.5 w-3.5 text-[#12B8A6]" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono">{kpis.total}</div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#E5A52B]">
            <span>Awaiting Approval</span><Clock className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono text-[#E5A52B]">{kpis.awaiting}</div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#21C7B7]">
            <span>Ready to Issue</span><CheckCircle2 className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono text-[#0F766E] dark:text-[#21C7B7]">{kpis.ready}</div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#16A085]">
            <span>Issued</span><Send className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono text-[#16A085]">{kpis.issued}</div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#3986D8]">
            <span>Revised</span><GitBranch className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono text-[#3986D8]">{kpis.revised}</div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#E05252]">
            <span>Cancelled / Rej.</span><Ban className="h-3.5 w-3.5" />
          </div>
          <div className="mt-1.5 text-xl font-bold font-mono text-[#E05252]">{kpis.cancelled}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-1 gap-1">
          {(
            [
              ['dashboard', 'Dashboard', LayoutDashboard],
              ['register', 'Register', Table2],
              ['awaiting', `Awaiting (${kpis.awaiting})`, Clock],
              ['ready', `Ready (${kpis.ready})`, CheckCircle2],
              ['issued', `Issued (${kpis.issued})`, Send],
              ['revisions', `Revisions (${revisionRows.length})`, GitBranch],
              ['distribution', `Distribution (${coaDistributionLogs.length})`, History],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                activeTab === id
                  ? 'bg-[#0F766E] text-white'
                  : 'text-[#718096] hover:text-[#172033] dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setCurrentModule('analytical-results')}
          className="text-xs font-semibold text-[#12B8A6] hover:underline"
        >
          Open Analytical Results (Approve Results) →
        </button>
      </div>

      {/* Dashboard Tab */}
      {activeTab === 'dashboard' && (
        <div className="space-y-4">
          <ReportApprovalTrackerPanel
            language={language}
            samplingPoints={samplingPoints}
            allResults={allResults}
            coaDocuments={coaDocuments}
            canGenerateCoa={permissions.canGenerate}
            onOpenReport={(spId) => setReportModalSpId(spId)}
            onOpenCoa={(coaId) => setSelectedCoaId(coaId)}
            onGenerateCoaForSample={(spId) => {
              setGenerateSpId(spId);
              setIsGenerateOpen(true);
            }}
            onOpenAnalyticalResults={() => setCurrentModule('analytical-results')}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-white">
              Recent Certificates
            </h3>
            {renderCoaTable(coaDocuments.slice(0, 5), 'No certificates generated yet.')}
          </div>
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-white">
              Pending Certificate Approvals
            </h3>
            {renderCoaTable(
              coaDocuments.filter((c) => isAwaitingStage(c.status)).slice(0, 5),
              'No certificates awaiting approval.'
            )}
          </div>
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-white">
              Recently Revised Certificates
            </h3>
            {revisionRows.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#718096]">No certificate revisions or cancellations recorded.</p>
            ) : (
              <div className="space-y-2">
                {revisionRows.slice(0, 5).map(({ coa, rev }) => (
                  <div key={rev.id} className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 p-3 text-xs">
                    <div className="flex justify-between gap-2">
                      <button type="button" onClick={() => setSelectedCoaId(coa.id)} className="font-mono font-bold text-[#12B8A6] hover:underline">
                        {rev.newCertificateNo} ({rev.action} v{rev.version})
                      </button>
                      <span className="font-mono text-[10px] text-[#718096]">{rev.revisedAt.split('T')[0]}</span>
                    </div>
                    <p className="text-[11px] text-[#718096] mt-0.5">{rev.reason}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-white">
              Recent Distribution History
            </h3>
            {coaDistributionLogs.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#718096]">No distribution events yet.</p>
            ) : (
              <div className="space-y-2">
                {coaDistributionLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#E5EAF0] dark:border-slate-800 p-3 text-xs">
                    <div>
                      <div className="font-mono font-bold">{log.certificateNo} · {log.channel}</div>
                      <div className="text-[11px] text-[#718096]">{log.recipient || 'Direct'} · {log.sentBy}</div>
                    </div>
                    <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${log.status === 'Failed' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                      {log.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        </div>
      )}

      {(activeTab === 'register' || activeTab === 'awaiting' || activeTab === 'ready' || activeTab === 'issued') && (
        <div className="space-y-3">
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search certificate number, sample ID, customer..."
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs"
              />
            </div>
            {activeTab === 'register' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1.5 text-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Awaiting Review">Awaiting Review</option>
                <option value="Under Review">Under Review</option>
                <option value="Revision Required">Revision Required</option>
                <option value="Awaiting Final Approval">Awaiting Final Approval</option>
                <option value="Awaiting Approval">Awaiting Approval</option>
                <option value="Approved">Approved</option>
                <option value="Ready to Issue">Ready to Issue</option>
                <option value="Issued">Issued</option>
                <option value="Amended">Amended</option>
                <option value="Reissued">Reissued</option>
                <option value="Rejected">Rejected</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            )}
          </div>
          {renderCoaTable(filteredCoas, 'No certificates match this view.')}
        </div>
      )}

      {activeTab === 'revisions' && (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
          {revisionRows.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#718096]">No certificate revisions or cancellations recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[780px]">
                <thead className="bg-[#F5F7FA] dark:bg-slate-900/70 text-[10px] uppercase tracking-wider text-[#718096]">
                  <tr>
                    <th className="px-4 py-3">Certificate</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Prior No.</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Revised By</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                  {revisionRows.map(({ coa, rev }) => (
                    <tr key={rev.id}>
                      <td className="px-4 py-2.5">
                        <button type="button" onClick={() => setSelectedCoaId(coa.id)} className="font-mono font-bold text-[#12B8A6] hover:underline">
                          {rev.newCertificateNo} (v{rev.version})
                        </button>
                      </td>
                      <td className="px-4 py-2.5 font-semibold">{rev.action}</td>
                      <td className="px-4 py-2.5 font-mono text-[#718096]">{rev.previousCertificateNo}</td>
                      <td className="px-4 py-2.5">{rev.reason}</td>
                      <td className="px-4 py-2.5 text-[#718096]">{rev.revisedBy}</td>
                      <td className="px-4 py-2.5 font-mono text-[#718096]">{new Date(rev.revisedAt).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'distribution' && (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
          {coaDistributionLogs.length === 0 ? (
            <p className="py-12 text-center text-xs text-[#718096]">No downloads, prints, or emails logged yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[780px]">
                <thead className="bg-[#F5F7FA] dark:bg-slate-900/70 text-[10px] uppercase tracking-wider text-[#718096]">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Certificate</th>
                    <th className="px-4 py-3">Channel</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Sent By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                  {coaDistributionLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-2.5 font-mono text-[11px]">{new Date(l.sentAt).toLocaleString()}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-[#12B8A6]">
                        {l.certificateNo} (v{l.certificateVersion})
                      </td>
                      <td className="px-4 py-2.5 font-semibold">{l.channel}</td>
                      <td className="px-4 py-2.5">{l.recipient || '-'}</td>
                      <td className="px-4 py-2.5">
                        <span className={`rounded px-2 py-0.5 text-[10px] font-bold ${l.status === 'Failed' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          {l.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-[#718096]">{l.sentBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <CoaGenerateModal
        isOpen={isGenerateOpen}
        onClose={() => {
          setIsGenerateOpen(false);
          setGenerateSpId(undefined);
        }}
        allResults={allResults}
        initialSamplingPointId={generateSpId}
        onCreated={(created) => setSelectedCoaId(created.id)}
      />

      <LabReportModal
        isOpen={reportModalSpId !== null}
        initialRecordIds={reportModalSpId ? [reportModalSpId] : []}
        onClose={() => setReportModalSpId(null)}
      />

      <CoaDetailModal
        coa={selectedCoa}
        onClose={() => setSelectedCoaId(null)}
        permissions={permissions}
        allResults={allResults}
        onSelectCoa={(next) => setSelectedCoaId(next.id)}
      />

      <CoaSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        canManage={permissions.canManageSettings}
      />
    </div>
  );
};
