import React, { useMemo, useState, useEffect } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  FileBadge2,
  FileText,
  Plus,
  Search,
} from 'lucide-react';
import {
  CoaDocument,
  SamplingPointGroup,
} from '../../types';
import { FlattenedAnalyticalResult } from '../analyticalResults/analyticalHelpers';
import { getCoaStatusBadgeClasses } from './coaHelpers';

export type TrackerStageFilter =
  | 'ALL_IN_PROCESS'
  | 'PENDING_REVIEW'
  | 'PENDING_APPROVAL'
  | 'REVISION_REJECTED'
  | 'APPROVED'
  | 'COA_LINKED'
  | 'DRAFT_UNSUBMITTED';

type ReportPipelineStage =
  | 'Draft'
  | 'Pending Review'
  | 'Pending Approval'
  | 'Revision / Rejected'
  | 'Approved'
  | 'COA Linked';

interface ReportPipelineRow {
  sp: SamplingPointGroup;
  sampleId: string;
  stage: ReportPipelineStage;
  stageRank: number; // 0=Draft/Rev, 1=Pending Review, 2=Pending Approval, 3=Approved, 4=COA Linked
  hasRevisionOrReject: boolean;
  totalParams: number;
  reviewedCount: number;
  pendingReviewCount: number;
  pendingApprovalCount: number;
  approvedCount: number;
  hasOos: boolean;
  inApprovalProcess: boolean;
  linkedCoa?: CoaDocument;
  preparedBy?: string;
  reviewedBy?: string;
  approvedBy?: string;
  lastActivityAt: string;
}

interface ReportApprovalTrackerPanelProps {
  language: string;
  samplingPoints: readonly SamplingPointGroup[];
  allResults: readonly FlattenedAnalyticalResult[];
  coaDocuments: readonly CoaDocument[];
  canGenerateCoa: boolean;
  onOpenReport: (samplingPointId: string) => void;
  onOpenCoa: (coaId: string) => void;
  onGenerateCoaForSample: (samplingPointId: string) => void;
  onOpenAnalyticalResults: () => void;
}

const STEP_LABELS = ['Review', 'Approval', 'Approved', 'COA'] as const;

export const ReportApprovalTrackerPanel: React.FC<ReportApprovalTrackerPanelProps> = ({
  language,
  samplingPoints,
  allResults,
  coaDocuments,
  canGenerateCoa,
  onOpenReport,
  onOpenCoa,
  onGenerateCoaForSample,
  onOpenAnalyticalResults,
}) => {
  const [stageFilter, setStageFilter] = useState<TrackerStageFilter>('ALL_IN_PROCESS');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const allRows: ReportPipelineRow[] = useMemo(() => {
    const resultsBySp = new Map<string, FlattenedAnalyticalResult[]>();
    for (const r of allResults) {
      const id = r.samplingPointGroup.id;
      const list = resultsBySp.get(id) || [];
      list.push(r);
      resultsBySp.set(id, list);
    }

    const coaBySp = new Map<string, CoaDocument>();
    // coaDocuments is already sorted newest first; keep the newest non-cancelled COA if available
    for (const c of coaDocuments) {
      const spId = c.sampleSnapshot.samplingPointId;
      const existing = coaBySp.get(spId);
      if (!existing) {
        coaBySp.set(spId, c);
      } else if (existing.status === 'Cancelled' && c.status !== 'Cancelled') {
        coaBySp.set(spId, c);
      }
    }

    const rows: ReportPipelineRow[] = samplingPoints.map((sp) => {
      const spResults = (resultsBySp.get(sp.id) || []).filter((r) => !r.param.notAnalyzed);
      const totalParams = spResults.length;
      const reviewedCount = spResults.filter((r) => r.reviewStatus === 'Reviewed').length;
      const pendingReviewCount = spResults.filter(
        (r) => r.reviewStatus === 'Pending Review' || r.workflowStatus === 'Submitted'
      ).length;
      const pendingApprovalCount = spResults.filter(
        (r) => r.approvalStatus === 'Pending Approval'
      ).length;
      const approvedCount = spResults.filter(
        (r) => r.approvalStatus === 'Approved'
      ).length;
      const hasRevisionOrReject = spResults.some(
        (r) =>
          r.workflowStatus === 'Revision Required' ||
          r.reviewStatus === 'Returned for Revision' ||
          r.approvalStatus === 'Rejected'
      );
      const hasOos =
        sp.overallStatus === 'Out of Spec' || spResults.some((r) => r.evaluation === 'FAIL');

      const wf = sp.approvals?.workflowStatus;
      const linkedCoa = coaBySp.get(sp.id);

      const hasAnySignature = Boolean(
        sp.approvals?.preparedBy?.name ||
          sp.approvals?.acknowledgedBy?.name ||
          sp.approvals?.approvedBy?.name
      );
      const hasAnyParamWorkflow = spResults.some(
        (r) => r.reviewStatus !== 'Draft' || r.approvalStatus !== 'Not Submitted'
      );

      const inApprovalProcess = Boolean(
        (wf && wf !== 'Draft') || hasAnySignature || hasAnyParamWorkflow || linkedCoa
      );

      let stage: ReportPipelineStage = 'Draft';
      let stageRank = 0;

      if (linkedCoa && linkedCoa.status !== 'Cancelled') {
        stage = 'COA Linked';
        stageRank = 4;
      } else if (
        wf === 'Approved' ||
        (totalParams > 0 && approvedCount === totalParams)
      ) {
        stage = 'Approved';
        stageRank = 3;
      } else if (wf === 'Pending Approval' || pendingApprovalCount > 0) {
        stage = 'Pending Approval';
        stageRank = 2;
      } else if (hasRevisionOrReject) {
        stage = 'Revision / Rejected';
        stageRank = 0;
      } else if (wf === 'Pending Review' || pendingReviewCount > 0) {
        stage = 'Pending Review';
        stageRank = 1;
      }

      const firstParam = spResults[0]?.param;
      const preparedBy = sp.approvals?.preparedBy?.name || firstParam?.submittedBy || sp.testedBy;
      const reviewedBy = sp.approvals?.acknowledgedBy?.name || firstParam?.reviewedBy;
      const approvedBy = sp.approvals?.approvedBy?.name || firstParam?.approvedBy;

      const lastActivityAt =
        linkedCoa?.updatedAt ||
        sp.updatedAt ||
        sp.createdAt ||
        `${sp.sampleDate}T00:00:00`;

      return {
        sp,
        sampleId: sp.sampleId || sp.id,
        stage,
        stageRank,
        hasRevisionOrReject,
        totalParams,
        reviewedCount,
        pendingReviewCount,
        pendingApprovalCount,
        approvedCount,
        hasOos,
        inApprovalProcess,
        linkedCoa,
        preparedBy,
        reviewedBy,
        approvedBy,
        lastActivityAt,
      };
    });

    return rows.sort((a, b) => {
      // Prioritize active in-flight stages first, then newest activity
      const priority = (r: ReportPipelineRow) => {
        if (r.stage === 'Pending Approval') return 0;
        if (r.stage === 'Revision / Rejected') return 1;
        if (r.stage === 'Pending Review') return 2;
        if (r.stage === 'Approved') return 3;
        if (r.stage === 'COA Linked') return 4;
        return 5;
      };
      const diff = priority(a) - priority(b);
      if (diff !== 0) return diff;
      return b.lastActivityAt.localeCompare(a.lastActivityAt);
    });
  }, [samplingPoints, allResults, coaDocuments]);

  const counts = useMemo(
    () => ({
      inProcess: allRows.filter((r) => r.inApprovalProcess).length,
      pendingReview: allRows.filter((r) => r.stage === 'Pending Review').length,
      pendingApproval: allRows.filter((r) => r.stage === 'Pending Approval').length,
      revisionRejected: allRows.filter((r) => r.stage === 'Revision / Rejected').length,
      approved: allRows.filter((r) => r.stage === 'Approved').length,
      coaLinked: allRows.filter((r) => r.stage === 'COA Linked').length,
      draftUnsubmitted: allRows.filter((r) => !r.inApprovalProcess).length,
    }),
    [allRows]
  );

  const filteredRows = useMemo(() => {
    return allRows.filter((r) => {
      if (stageFilter === 'ALL_IN_PROCESS' && !r.inApprovalProcess) return false;
      if (stageFilter === 'PENDING_REVIEW' && r.stage !== 'Pending Review') return false;
      if (stageFilter === 'PENDING_APPROVAL' && r.stage !== 'Pending Approval') return false;
      if (stageFilter === 'REVISION_REJECTED' && r.stage !== 'Revision / Rejected') return false;
      if (stageFilter === 'APPROVED' && r.stage !== 'Approved') return false;
      if (stageFilter === 'COA_LINKED' && r.stage !== 'COA Linked') return false;
      if (stageFilter === 'DRAFT_UNSUBMITTED' && r.inApprovalProcess) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.sampleId.toLowerCase().includes(q) ||
          r.sp.samplingPoint.toLowerCase().includes(q) ||
          (r.preparedBy || '').toLowerCase().includes(q) ||
          (r.reviewedBy || '').toLowerCase().includes(q) ||
          (r.approvedBy || '').toLowerCase().includes(q) ||
          (r.linkedCoa?.certificateNo || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allRows, stageFilter, searchQuery]);

  useEffect(() => {
    setPage(1);
  }, [stageFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const getStageBadge = (row: ReportPipelineRow) => {
    switch (row.stage) {
      case 'COA Linked':
        return {
          label: row.linkedCoa ? `COA: ${row.linkedCoa.status}` : 'COA Linked',
          classes: row.linkedCoa
            ? getCoaStatusBadgeClasses(row.linkedCoa.status)
            : 'bg-teal-50 dark:bg-teal-500/15 border-teal-200 dark:border-teal-500/30 text-teal-700 dark:text-teal-300',
        };
      case 'Approved':
        return {
          label: language === 'id' ? 'Approved (Siap COA)' : 'Approved (Ready)',
          classes:
            'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
        };
      case 'Pending Approval':
        return {
          label: language === 'id' ? 'Menunggu Approval' : 'Pending Approval',
          classes:
            'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300',
        };
      case 'Pending Review':
        return {
          label: language === 'id' ? 'Menunggu Review' : 'Pending Review',
          classes:
            'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300',
        };
      case 'Revision / Rejected':
        return {
          label: language === 'id' ? 'Revisi / Ditolak' : 'Revision / Rejected',
          classes:
            'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300',
        };
      default:
        return {
          label: language === 'id' ? 'Draft (Belum Diajukan)' : 'Draft',
          classes:
            'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300',
        };
    }
  };

  const renderProgressStepper = (row: ReportPipelineRow) => {
    const activeIndex =
      row.stage === 'COA Linked'
        ? 4
        : row.stage === 'Approved'
        ? 3
        : row.stage === 'Pending Approval'
        ? 1
        : row.stage === 'Pending Review'
        ? 0
        : row.stage === 'Revision / Rejected'
        ? 0
        : -1;

    return (
      <div className="flex items-center gap-1 mt-1.5">
        {STEP_LABELS.map((label, idx) => {
          const isDone =
            row.stage === 'COA Linked' ||
            (row.stage === 'Approved' && idx <= 2) ||
            (row.stage === 'Pending Approval' && idx === 0);
          const isCurrent =
            (row.stage === 'Pending Review' && idx === 0) ||
            (row.stage === 'Pending Approval' && idx === 1) ||
            (row.stage === 'Approved' && idx === 3);
          const isProblem = row.stage === 'Revision / Rejected' && idx === activeIndex;

          const dotClass = isDone
            ? 'bg-emerald-500 text-white border-emerald-500'
            : isProblem
            ? 'bg-rose-500 text-white border-rose-500'
            : isCurrent
            ? row.stage === 'Pending Approval'
              ? 'bg-indigo-600 text-white border-indigo-600'
              : row.stage === 'Approved'
              ? 'bg-teal-600 text-white border-teal-600'
              : 'bg-amber-500 text-white border-amber-500'
            : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-400';

          const lineClass = isDone
            ? 'bg-emerald-400'
            : 'bg-slate-200 dark:bg-slate-700';

          return (
            <React.Fragment key={label}>
              <div className="flex flex-col items-center">
                <span
                  className={`flex h-3.5 w-3.5 items-center justify-center rounded-full border text-[8px] font-bold ${dotClass}`}
                  title={label}
                >
                  {isDone ? <Check className="h-2 w-2 stroke-[3]" /> : idx + 1}
                </span>
                <span className="text-[9px] text-[#718096] leading-none mt-0.5">{label}</span>
              </div>
              {idx < STEP_LABELS.length - 1 && (
                <div className={`h-[2px] w-4 -mt-2.5 rounded-full ${lineClass}`} />
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  const filterButtons: Array<{
    id: TrackerStageFilter;
    label: string;
    count: number;
    activeClass: string;
  }> = [
    {
      id: 'ALL_IN_PROCESS',
      label: language === 'id' ? 'Semua Proses' : 'All In Process',
      count: counts.inProcess,
      activeClass: 'bg-[#10172A] dark:bg-[#12B8A6] text-white border-transparent',
    },
    {
      id: 'PENDING_REVIEW',
      label: language === 'id' ? 'Menunggu Review' : 'Pending Review',
      count: counts.pendingReview,
      activeClass: 'bg-amber-600 text-white border-transparent',
    },
    {
      id: 'PENDING_APPROVAL',
      label: language === 'id' ? 'Menunggu Approval' : 'Pending Approval',
      count: counts.pendingApproval,
      activeClass: 'bg-indigo-600 text-white border-transparent',
    },
    ...(counts.revisionRejected > 0
      ? [
          {
            id: 'REVISION_REJECTED' as TrackerStageFilter,
            label: language === 'id' ? 'Revisi / Ditolak' : 'Revision',
            count: counts.revisionRejected,
            activeClass: 'bg-rose-600 text-white border-transparent',
          },
        ]
      : []),
    {
      id: 'APPROVED',
      label: language === 'id' ? 'Approved (Belum COA)' : 'Approved (No COA)',
      count: counts.approved,
      activeClass: 'bg-emerald-600 text-white border-transparent',
    },
    {
      id: 'COA_LINKED',
      label: language === 'id' ? 'Sudah Ada COA' : 'COA Linked',
      count: counts.coaLinked,
      activeClass: 'bg-teal-600 text-white border-transparent',
    },
    ...(counts.draftUnsubmitted > 0
      ? [
          {
            id: 'DRAFT_UNSUBMITTED' as TrackerStageFilter,
            label: language === 'id' ? 'Draft' : 'Draft',
            count: counts.draftUnsubmitted,
            activeClass: 'bg-slate-600 text-white border-transparent',
          },
        ]
      : []),
  ];

  return (
    <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-[#E5EAF0] dark:border-slate-800 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#12B8A6]/15 text-[#12B8A6]">
              <ClipboardCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">
                {language === 'id'
                  ? 'Monitoring Status Approval Report'
                  : 'Report Approval Status Monitor'}
              </h3>
              <p className="text-[11px] text-[#718096] dark:text-slate-400">
                {language === 'id'
                  ? 'Pantau progres seluruh laporan uji mulai dari Review, Approval, hingga penerbitan Certificate of Analysis.'
                  : 'Track every laboratory report live across Review, Approval, and Certificate of Analysis issuance.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAnalyticalResults}
            className="self-start md:self-auto inline-flex items-center gap-1 text-[11px] font-semibold text-[#12B8A6] hover:underline"
          >
            {language === 'id' ? 'Buka Analytical Results' : 'Open Analytical Results'}
            <ExternalLink className="h-3 w-3" />
          </button>
        </div>

        {/* Filter Pills & Search */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap gap-1.5">
            {filterButtons.map((btn) => {
              const active = stageFilter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => setStageFilter(btn.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? btn.activeClass
                      : 'border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900/60 text-[#4A5568] dark:text-slate-300 hover:border-[#12B8A6]'
                  }`}
                >
                  <span>{btn.label}</span>
                  <span
                    className={`rounded px-1 py-0.2 font-mono text-[10px] ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-white dark:bg-slate-800 text-[#172033] dark:text-slate-200'
                    }`}
                  >
                    {btn.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full xl:w-64 shrink-0">
            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === 'id'
                  ? 'Cari sample ID, titik, penanda tangan...'
                  : 'Search sample ID, point, signer...'
              }
              className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      {paginatedRows.length === 0 ? (
        <div className="py-10 text-center text-xs text-[#718096] space-y-1.5">
          <ClipboardCheck className="mx-auto h-6 w-6 opacity-40" />
          <p className="font-semibold text-[#172033] dark:text-white">
            {stageFilter === 'ALL_IN_PROCESS'
              ? language === 'id'
                ? 'Belum ada laporan yang masuk ke proses approval.'
                : 'No reports have entered the approval process yet.'
              : language === 'id'
              ? 'Tidak ada laporan pada filter status ini.'
              : 'No reports match this status filter.'}
          </p>
          {stageFilter === 'ALL_IN_PROCESS' && counts.draftUnsubmitted > 0 && (
            <button
              type="button"
              onClick={() => setStageFilter('DRAFT_UNSUBMITTED')}
              className="text-[11px] font-semibold text-[#12B8A6] hover:underline"
            >
              {language === 'id'
                ? `Lihat ${counts.draftUnsubmitted} report berstatus Draft`
                : `View ${counts.draftUnsubmitted} Draft report(s)`}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[940px]">
              <thead className="bg-[#F5F7FA] dark:bg-slate-900/70 border-b border-[#E5EAF0] dark:border-slate-800 text-[10px] uppercase tracking-wider text-[#718096]">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Sample / Report</th>
                  <th className="px-4 py-2.5 font-semibold">Parameters</th>
                  <th className="px-4 py-2.5 font-semibold">
                    {language === 'id' ? 'Status & Progres Approval' : 'Approval Progress'}
                  </th>
                  <th className="px-4 py-2.5 font-semibold">
                    {language === 'id' ? 'Penanda Tangan / PIC' : 'Signers'}
                  </th>
                  <th className="px-4 py-2.5 font-semibold">COA</th>
                  <th className="px-4 py-2.5 text-right font-semibold">
                    {language === 'id' ? 'Aksi' : 'Action'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                {paginatedRows.map((row) => {
                  const badge = getStageBadge(row);
                  return (
                    <tr
                      key={row.sp.id}
                      className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-2.5 align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono font-bold text-[#172033] dark:text-white">
                            {row.sampleId}
                          </span>
                          {row.hasOos && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-rose-50 dark:bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                              <AlertTriangle className="h-2.5 w-2.5" /> OOS
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#718096] mt-0.5">
                          {row.sp.samplingPoint} · {row.sp.sampleDate}
                        </div>
                      </td>

                      <td className="px-4 py-2.5 align-top whitespace-nowrap">
                        <div className="font-mono font-semibold text-[#172033] dark:text-slate-100">
                          {row.approvedCount}/{row.totalParams}{' '}
                          <span className="text-[10px] font-normal text-[#718096]">approved</span>
                        </div>
                        {row.pendingReviewCount > 0 && (
                          <div className="text-[10px] text-amber-700 dark:text-amber-300">
                            {row.pendingReviewCount} pending review
                          </div>
                        )}
                        {row.pendingApprovalCount > 0 && (
                          <div className="text-[10px] text-indigo-700 dark:text-indigo-300">
                            {row.pendingApprovalCount} pending approval
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-2.5 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                        {renderProgressStepper(row)}
                      </td>

                      <td className="px-4 py-2.5 align-top text-[11px] space-y-0.5">
                        <div className="text-[#4A5568] dark:text-slate-300 truncate max-w-[200px]">
                          <span className="text-[#718096]">P:</span> {row.preparedBy || '-'}
                        </div>
                        <div className="text-[#4A5568] dark:text-slate-300 truncate max-w-[200px]">
                          <span className="text-[#718096]">R:</span>{' '}
                          {row.reviewedBy || (
                            <span className="italic text-slate-400">
                              {row.sp.approvals?.reviewerEmail || '-'}
                            </span>
                          )}
                        </div>
                        <div className="text-[#4A5568] dark:text-slate-300 truncate max-w-[200px]">
                          <span className="text-[#718096]">A:</span>{' '}
                          {row.approvedBy || (
                            <span className="italic text-slate-400">
                              {row.sp.approvals?.approverEmail || '-'}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-2.5 align-top whitespace-nowrap">
                        {row.linkedCoa ? (
                          <button
                            type="button"
                            onClick={() => onOpenCoa(row.linkedCoa!.id)}
                            className="inline-flex flex-col items-start text-left group"
                          >
                            <span className="font-mono font-bold text-[#12B8A6] group-hover:underline inline-flex items-center gap-1">
                              <FileBadge2 className="h-3 w-3" />
                              {row.linkedCoa.certificateNo}
                            </span>
                            <span className="text-[10px] text-[#718096]">
                              {row.linkedCoa.status} · v{row.linkedCoa.version}
                            </span>
                          </button>
                        ) : row.stage === 'Approved' ? (
                          <span className="inline-flex rounded bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                            {language === 'id' ? 'Belum diterbitkan' : 'Not generated'}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#718096]">—</span>
                        )}
                      </td>

                      <td className="px-4 py-2.5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenReport(row.sp.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold hover:border-[#12B8A6] hover:text-[#12B8A6]"
                          >
                            <FileText className="h-3 w-3" />
                            {language === 'id' ? 'Lihat Report' : 'Report'}
                          </button>
                          {row.stage === 'Approved' && !row.linkedCoa && canGenerateCoa && (
                            <button
                              type="button"
                              onClick={() => onGenerateCoaForSample(row.sp.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0d645d]"
                            >
                              <Plus className="h-3 w-3" />
                              COA
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#E5EAF0] dark:border-slate-800 px-4 py-2.5 text-[11px] text-[#718096]">
              <span>
                {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, filteredRows.length)}{' '}
                of {filteredRows.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-0.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2 py-1 font-semibold disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Prev
                </button>
                <span className="font-mono px-1">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-0.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2 py-1 font-semibold disabled:opacity-40"
                >
                  Next <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
