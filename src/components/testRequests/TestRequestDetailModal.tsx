import React, { useState, useRef } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Edit2,
  FlaskConical,
  History,
  Paperclip,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TestRequestRecord, TestRequestStatus } from '../../types';
import {
  ALLOWED_STATUS_TRANSITIONS,
  DEFAULT_LAB_UNITS,
  PRIMARY_WORKFLOW_STEPS,
  STATUSES_REQUIRING_REMARKS,
  TestRequestPermissionFlags,
  formatFileSize,
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
  isTestRequestOverdue,
  readAttachmentFile,
} from './testRequestHelpers';

interface TestRequestDetailModalProps {
  record: TestRequestRecord | null;
  onClose: () => void;
  onEdit: (record: TestRequestRecord) => void;
  permissions: TestRequestPermissionFlags;
  hideSampleLink?: boolean;
}

export const TestRequestDetailModal: React.FC<TestRequestDetailModalProps> = ({
  record,
  onClose,
  onEdit,
  permissions,
  hideSampleLink,
}) => {
  const { language, userProfile, saveTestRequest, setCurrentModule } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedNextStatus, setSelectedNextStatus] = useState<TestRequestStatus | ''>('');
  const [transitionRemarks, setTransitionRemarks] = useState('');
  const [assignLabInput, setAssignLabInput] = useState('');
  const [assignAnalystInput, setAssignAnalystInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!record) return null;

  const overdue = isTestRequestOverdue(record);
  const availableTransitions = ALLOWED_STATUS_TRANSITIONS[record.status].filter((target) => {
    // Requesters with canCreate can submit Draft -> Submitted; lab workflow requires canManage
    if (record.status === 'Draft' && target === 'Submitted') {
      return permissions.canCreate || permissions.canManage;
    }
    return permissions.canManage;
  });

  const canEditRecord =
    (record.status === 'Draft' || record.status === 'Rejected') &&
    (permissions.canCreate || permissions.canManage);

  const canModifyAttachments =
    record.status !== 'Completed' &&
    record.status !== 'Cancelled' &&
    (permissions.canCreate || permissions.canManage);

  const activeStepIndex = PRIMARY_WORKFLOW_STEPS.indexOf(record.status);

  const handleTransitionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNextStatus) return;
    setErrorMsg(null);

    const requiresRemarks = STATUSES_REQUIRING_REMARKS.includes(selectedNextStatus);
    if (requiresRemarks && !transitionRemarks.trim()) {
      setErrorMsg(
        language === 'id'
          ? `Catatan / alasan wajib diisi untuk status "${selectedNextStatus}".`
          : `Remarks are required when changing status to "${selectedNextStatus}".`
      );
      return;
    }

    setIsProcessing(true);
    try {
      const now = new Date().toISOString();
      const updated: TestRequestRecord = {
        ...record,
        status: selectedNextStatus,
        assignedLab:
          selectedNextStatus === 'Assigned' && assignLabInput.trim()
            ? assignLabInput.trim()
            : record.assignedLab,
        assignedAnalyst:
          selectedNextStatus === 'Assigned'
            ? assignAnalystInput.trim() || record.assignedAnalyst
            : record.assignedAnalyst,
        history: [
          ...record.history,
          {
            id: `HIS-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
            previousStatus: record.status,
            newStatus: selectedNextStatus,
            user: userProfile?.name || 'WorkHub User',
            userEmail: userProfile?.email || undefined,
            timestamp: now,
            remarks:
              transitionRemarks.trim() ||
              `Status changed from ${record.status} to ${selectedNextStatus}.`,
          },
        ],
        updatedAt: now,
      };
      await saveTestRequest(updated);
      setSelectedNextStatus('');
      setTransitionRemarks('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update status.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleAddAttachment = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErrorMsg(null);
    try {
      const added = await Promise.all(
        files.map((f) => readAttachmentFile(f, userProfile?.name || 'WorkHub User'))
      );
      await saveTestRequest({
        ...record,
        attachments: [...record.attachments, ...added],
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveAttachment = async (attId: string) => {
    if (!canModifyAttachments) return;
    await saveTestRequest({
      ...record,
      attachments: record.attachments.filter((a) => a.id !== attId),
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
      <div className="flex w-full max-w-4xl max-h-[92vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-base font-bold text-[#172033] dark:text-white">
                {record.requestNo}
              </span>
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getStatusBadgeClasses(
                  record.status
                )}`}
              >
                {record.status}
              </span>
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getPriorityBadgeClasses(
                  record.priority
                )}`}
              >
                {record.priority}
              </span>
              {overdue && (
                <span className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  <Clock className="h-3 w-3" />
                  Overdue
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#718096] dark:text-slate-400">
              {record.category} · {record.assignedLab} · Due {record.dueDate}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {canEditRecord && (
              <button
                type="button"
                onClick={() => onEdit(record)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>{language === 'id' ? 'Edit' : 'Edit'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Workflow Stepper */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-900/50 p-3.5">
            <div className="flex items-center justify-between overflow-x-auto gap-1 pb-1">
              {PRIMARY_WORKFLOW_STEPS.map((step, idx) => {
                const done = activeStepIndex !== -1 && idx < activeStepIndex;
                const current = record.status === step;
                return (
                  <React.Fragment key={step}>
                    <div
                      className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap ${
                        current
                          ? 'bg-[#0F766E] text-white'
                          : done
                          ? 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                          : 'bg-white dark:bg-slate-900 text-[#718096] border border-[#E5EAF0] dark:border-slate-800'
                      }`}
                    >
                      {done && <CheckCircle2 className="h-3 w-3" />}
                      <span>{step}</span>
                    </div>
                    {idx < PRIMARY_WORKFLOW_STEPS.length - 1 && (
                      <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
            {(record.status === 'On Hold' ||
              record.status === 'Rejected' ||
              record.status === 'Cancelled') && (
              <p className="mt-2 text-[11px] font-medium text-[#718096] dark:text-slate-300">
                {language === 'id' ? 'Status khusus saat ini:' : 'Current exception state:'}{' '}
                <span className="font-bold text-[#172033] dark:text-white">{record.status}</span>
              </p>
            )}
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-[#E05252]/35 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Metadata Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <h3 className="font-bold uppercase tracking-wider text-[11px] text-[#718096]">
                  {language === 'id' ? 'Referensi Sampel' : 'Linked Sample Reference'}
                </h3>
                {!hideSampleLink && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setCurrentModule('sample-receiving');
                    }}
                    className="text-[11px] font-semibold text-[#12B8A6] hover:underline"
                  >
                    {language === 'id' ? 'Lihat di Sample Mgmt →' : 'Open Sample Mgmt →'}
                  </button>
                )}
              </div>
              <dl className="grid grid-cols-2 gap-y-2 gap-x-3">
                <div>
                  <dt className="text-[#718096]">Sample ID</dt>
                  <dd className="font-mono font-semibold text-[#12B8A6]">{record.sampleId}</dd>
                </div>
                <div>
                  <dt className="text-[#718096]">Register No</dt>
                  <dd className="font-mono font-semibold text-[#172033] dark:text-white">
                    {record.sampleRegisterNo}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#718096]">Sampling Point</dt>
                  <dd className="font-medium text-[#172033] dark:text-white">
                    {record.samplingPoint}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#718096]">Facility / Type</dt>
                  <dd className="font-medium text-[#172033] dark:text-white">
                    {record.originFacility} · {record.sampleType}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4 space-y-2.5 text-xs">
              <h3 className="font-bold uppercase tracking-wider text-[11px] text-[#718096]">
                {language === 'id' ? 'Pemohon & Penugasan' : 'Requester & Assignment'}
              </h3>
              <dl className="grid grid-cols-2 gap-y-2 gap-x-3">
                <div>
                  <dt className="text-[#718096]">Requester</dt>
                  <dd className="font-medium text-[#172033] dark:text-white">
                    {record.requesterName}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#718096]">Department</dt>
                  <dd className="font-medium text-[#172033] dark:text-white">
                    {record.requesterDepartment || '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#718096]">Assigned Lab</dt>
                  <dd className="font-medium text-[#172033] dark:text-white">
                    {record.assignedLab}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#718096]">Analyst</dt>
                  <dd className="font-medium text-[#172033] dark:text-white">
                    {record.assignedAnalyst || '-'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {record.remarks && (
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/50 dark:bg-slate-900/40 px-4 py-3 text-xs">
              <span className="font-bold uppercase tracking-wider text-[10px] text-[#718096] block mb-1">
                {language === 'id' ? 'Catatan Permintaan' : 'Request Remarks'}
              </span>
              <p className="text-[#172033] dark:text-slate-200 whitespace-pre-wrap">
                {record.remarks}
              </p>
            </div>
          )}

          {/* Parameters Table */}
          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
              <FlaskConical className="h-3.5 w-3.5 text-[#12B8A6]" />
              <span>
                {language === 'id'
                  ? `Parameter Pengujian (${record.parameters.length})`
                  : `Requested Test Parameters (${record.parameters.length})`}
              </span>
            </h3>
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[480px]">
                <thead className="bg-[#F5F7FA] dark:bg-slate-900/70 text-[11px] uppercase tracking-wider text-[#718096]">
                  <tr>
                    <th className="px-3.5 py-2 font-semibold">#</th>
                    <th className="px-3.5 py-2 font-semibold">Parameter</th>
                    <th className="px-3.5 py-2 font-semibold">Method</th>
                    <th className="px-3.5 py-2 font-semibold">Unit</th>
                    <th className="px-3.5 py-2 font-semibold">Spec Range</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                  {record.parameters.map((p, idx) => (
                    <tr key={`${p.name}-${idx}`}>
                      <td className="px-3.5 py-2 font-mono text-[#718096]">{idx + 1}</td>
                      <td className="px-3.5 py-2 font-medium text-[#172033] dark:text-white">
                        {p.name}
                        {p.code && (
                          <span className="ml-2 font-mono text-[10px] text-[#718096]">
                            [{p.code}]
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2 font-mono text-[#718096]">{p.method || '-'}</td>
                      <td className="px-3.5 py-2 text-[#718096]">{p.unit}</td>
                      <td className="px-3.5 py-2 font-mono text-[#718096]">
                        {p.minSpec !== undefined || p.maxSpec !== undefined
                          ? `${p.minSpec ?? '-'} – ${p.maxSpec ?? '-'}`
                          : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Attachments */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
                <Paperclip className="h-3.5 w-3.5 text-[#12B8A6]" />
                <span>
                  {language === 'id'
                    ? `Lampiran (${record.attachments.length})`
                    : `Attachments (${record.attachments.length})`}
                </span>
              </h3>
              {canModifyAttachments && (
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
                  >
                    <Upload className="h-3 w-3" />
                    <span>{language === 'id' ? 'Tambah File' : 'Add File'}</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={handleAddAttachment}
                  />
                </>
              )}
            </div>
            {record.attachments.length === 0 ? (
              <p className="text-xs text-[#718096] italic">
                {language === 'id' ? 'Tidak ada lampiran.' : 'No attachments uploaded.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {record.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E5EAF0] dark:border-slate-800 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#172033] dark:text-white">
                        {att.name}
                      </p>
                      <p className="text-[10px] text-[#718096]">
                        {formatFileSize(att.size)} · {att.uploadedBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={att.dataUrl}
                        download={att.name}
                        className="rounded p-1 text-[#12B8A6] hover:bg-[#12B8A6]/10"
                        title="Download"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                      {canModifyAttachments && (
                        <button
                          type="button"
                          onClick={() => handleRemoveAttachment(att.id)}
                          className="rounded p-1 text-[#718096] hover:text-[#E05252]"
                          title="Remove"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Workflow Transition Actions */}
          {availableTransitions.length > 0 && (
            <form
              onSubmit={handleTransitionSubmit}
              className="rounded-xl border border-[#12B8A6]/35 bg-[#12B8A6]/[0.04] p-4 space-y-3"
            >
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#21C7B7]">
                {language === 'id' ? 'Ubah Status Workflow' : 'Workflow Status Transition'}
              </h3>

              <div className="flex flex-wrap gap-2">
                {availableTransitions.map((next) => (
                  <button
                    key={next}
                    type="button"
                    onClick={() => {
                      setSelectedNextStatus(next);
                      setErrorMsg(null);
                      if (next === 'Assigned') {
                        setAssignLabInput(record.assignedLab);
                        setAssignAnalystInput(record.assignedAnalyst || '');
                      }
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      selectedNextStatus === next
                        ? 'border-[#0F766E] bg-[#0F766E] text-white'
                        : 'border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#172033] dark:text-slate-200 hover:border-[#12B8A6]'
                    }`}
                  >
                    → {next}
                  </button>
                ))}
              </div>

              {selectedNextStatus && (
                <div className="space-y-3 pt-2 border-t border-[#12B8A6]/20">
                  {selectedNextStatus === 'Assigned' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-[#718096] mb-1">
                          Assigned Laboratory
                        </label>
                        <input
                          list="detail-lab-units"
                          value={assignLabInput}
                          onChange={(e) => setAssignLabInput(e.target.value)}
                          className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                        />
                        <datalist id="detail-lab-units">
                          {DEFAULT_LAB_UNITS.map((lab) => (
                            <option key={lab} value={lab} />
                          ))}
                        </datalist>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[#718096] mb-1">
                          Assigned Analyst
                        </label>
                        <input
                          value={assignAnalystInput}
                          onChange={(e) => setAssignAnalystInput(e.target.value)}
                          placeholder="Enter analyst name"
                          className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">
                      {language === 'id' ? 'Catatan Transisi' : 'Transition Remarks'}
                      {STATUSES_REQUIRING_REMARKS.includes(selectedNextStatus) && ' *'}
                    </label>
                    <textarea
                      rows={2}
                      value={transitionRemarks}
                      onChange={(e) => setTransitionRemarks(e.target.value)}
                      placeholder={
                        STATUSES_REQUIRING_REMARKS.includes(selectedNextStatus)
                          ? 'Required reason for this status change...'
                          : 'Optional remarks for the audit history...'
                      }
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNextStatus('');
                        setTransitionRemarks('');
                      }}
                      className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isProcessing}
                      className="rounded-lg bg-[#0F766E] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0d645d] disabled:opacity-40"
                    >
                      {language === 'id'
                        ? `Konfirmasi → ${selectedNextStatus}`
                        : `Confirm → ${selectedNextStatus}`}
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}

          {/* Immutable Request History */}
          <div className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
              <History className="h-3.5 w-3.5 text-[#3986D8]" />
              <span>
                {language === 'id'
                  ? `Riwayat Status (${record.history.length})`
                  : `Status Transition History (${record.history.length})`}
              </span>
            </h3>
            <div className="space-y-2">
              {[...record.history].reverse().map((h) => (
                <div
                  key={h.id}
                  className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-slate-900/40 px-3.5 py-2.5 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {h.previousStatus ? (
                        <>
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                              h.previousStatus
                            )}`}
                          >
                            {h.previousStatus}
                          </span>
                          <ArrowRight className="h-3 w-3 text-[#718096]" />
                        </>
                      ) : (
                        <span className="text-[10px] font-semibold uppercase text-[#718096]">
                          Created →
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                          h.newStatus
                        )}`}
                      >
                        {h.newStatus}
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#718096]">
                      {new Date(h.timestamp).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-[#4A5568] dark:text-slate-300">{h.remarks}</p>
                  <p className="text-[10px] text-[#718096]">
                    By <span className="font-semibold text-[#172033] dark:text-slate-200">{h.user}</span>
                    {h.userEmail ? ` (${h.userEmail})` : ''}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
