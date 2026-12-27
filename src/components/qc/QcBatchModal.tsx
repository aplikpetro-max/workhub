import React, { useEffect, useState } from 'react';
import { CheckCircle2, Layers, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  FollowUpRecord,
  QcApprovalEntry,
  QcBatchRecord,
  QcBatchStatus,
  QcHoldScope,
} from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { allocateNextQcBatchNumber } from '../../services/db';
import { getTodayDateStr } from '../../utils/operations';
import { generateSignatureRef } from '../analyticalResults/analyticalHelpers';
import {
  getDefaultQcSettings,
  getQcBatchBadgeClasses,
  QcPermissions,
} from './qcHelpers';

interface QcBatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingBatch?: QcBatchRecord | null;
  permissions: QcPermissions;
}

export const QcBatchModal: React.FC<QcBatchModalProps> = ({
  isOpen,
  onClose,
  editingBatch,
  permissions,
}) => {
  const {
    qcSettings,
    qcSamples,
    samplingPoints,
    equipment,
    userProfile,
    saveQcBatch,
    saveFollowUp,
    appendLimsAuditLog,
  } = useApp();

  const settings = qcSettings ?? getDefaultQcSettings(DEFAULT_ORGANIZATION_ID);
  const actor = (userProfile?.name || 'WorkHub User').trim();
  const actorEmail = (userProfile?.email || '').trim();

  const [siteId, setSiteId] = useState(userProfile?.facility || 'Main Lab');
  const [parameterName, setParameterName] = useState('');
  const [method, setMethod] = useState('');
  const [methodRevision, setMethodRevision] = useState('');
  const [instrumentId, setInstrumentId] = useState('');
  const [startDate, setStartDate] = useState(getTodayDateStr());
  const [endDate, setEndDate] = useState('');
  const [holdScope, setHoldScope] = useState<QcHoldScope>(settings.defaultHoldScope);
  const [requiredFreq, setRequiredFreq] = useState(String(settings.defaultQcFrequencyPercent));
  const [associatedSamplingPointIds, setAssociatedSamplingPointIds] = useState<string[]>([]);
  const [associatedQcSampleIds, setAssociatedQcSampleIds] = useState<string[]>([]);
  const [affectedSampleIds, setAffectedSampleIds] = useState<string[]>([]);
  const [holdReason, setHoldReason] = useState('');
  const [investigationFindings, setInvestigationFindings] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [preventiveAction, setPreventiveAction] = useState('');
  const [releaseRemarks, setReleaseRemarks] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (editingBatch) {
      setSiteId(editingBatch.siteId);
      setParameterName(editingBatch.parameterName);
      setMethod(editingBatch.method);
      setMethodRevision(editingBatch.methodRevision || '');
      setInstrumentId(editingBatch.instrumentId || '');
      setStartDate(editingBatch.startDate);
      setEndDate(editingBatch.endDate || '');
      setHoldScope(editingBatch.holdScope);
      setRequiredFreq(String(editingBatch.requiredQcFrequencyPercent ?? settings.defaultQcFrequencyPercent));
      setAssociatedSamplingPointIds(editingBatch.associatedSamplingPointIds || []);
      setAssociatedQcSampleIds(editingBatch.associatedQcSampleIds || []);
      setAffectedSampleIds(editingBatch.affectedSampleIds || []);
      setHoldReason(editingBatch.holdReason || '');
      setInvestigationFindings(editingBatch.investigationFindings || '');
      setRootCause(editingBatch.rootCause || '');
      setCorrectiveAction(editingBatch.correctiveAction || '');
      setPreventiveAction(editingBatch.preventiveAction || '');
      setReleaseRemarks(editingBatch.releaseRemarks || '');
      setNotes(editingBatch.notes || '');
    } else {
      setSiteId(userProfile?.facility || 'Main Lab');
      setParameterName('');
      setMethod('');
      setMethodRevision('');
      setInstrumentId('');
      setStartDate(getTodayDateStr());
      setEndDate('');
      setHoldScope(settings.defaultHoldScope);
      setRequiredFreq(String(settings.defaultQcFrequencyPercent));
      setAssociatedSamplingPointIds([]);
      setAssociatedQcSampleIds([]);
      setAffectedSampleIds([]);
      setHoldReason('');
      setInvestigationFindings('');
      setRootCause('');
      setCorrectiveAction('');
      setPreventiveAction('');
      setReleaseRemarks('');
      setNotes('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingBatch]);

  if (!isOpen) return null;

  const toggleId = (list: string[], id: string, setter: (next: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const evaluateBatchStatusFromQc = (): QcBatchStatus => {
    const linked = qcSamples.filter((s) => associatedQcSampleIds.includes(s.id));
    if (linked.length === 0) return 'In Progress';
    if (linked.some((s) => s.evaluation === 'FAIL')) return 'On Hold';
    if (linked.some((s) => s.evaluation === 'NOT EVALUATED' || s.evaluation === 'PENDING REVIEW')) {
      return 'Awaiting QC Evaluation';
    }
    return 'QC Passed';
  };

  const saveBatchData = async (override?: {
    status?: QcBatchStatus;
    releaseStatus?: QcBatchRecord['releaseStatus'];
    approvalEntry?: QcApprovalEntry;
    extraFollowUpId?: string;
  }) => {
    if (!parameterName.trim() || !method.trim()) {
      setErrorMsg('Test parameter and method are required.');
      return null;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const now = new Date().toISOString();
      const batchNo = editingBatch?.batchNo || (await allocateNextQcBatchNumber(DEFAULT_ORGANIZATION_ID));
      const id = editingBatch?.id || `QCB-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
      const eq = equipment.find((e) => e.id === instrumentId);
      const selectedSampleIds = samplingPoints
        .filter((sp) => associatedSamplingPointIds.includes(sp.id))
        .map((sp) => sp.sampleId || sp.id);

      const nextStatus = override?.status ?? editingBatch?.status ?? 'In Progress';
      const nextReleaseStatus =
        override?.releaseStatus ??
        (nextStatus === 'On Hold' || nextStatus === 'QC Failed'
          ? 'On Hold'
          : editingBatch?.releaseStatus ?? 'Not Released');

      const record: QcBatchRecord = {
        id,
        batchNo,
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: siteId.trim() || 'Main Lab',
        method: method.trim(),
        methodRevision: methodRevision.trim() || undefined,
        parameterName: parameterName.trim(),
        instrumentId: eq?.id,
        instrumentTag: eq?.tagNumber,
        instrumentName: eq?.name,
        analyst: editingBatch?.analyst || actor,
        startDate,
        endDate: endDate || undefined,
        associatedSamplingPointIds,
        associatedSampleIds: Array.from(new Set(selectedSampleIds)),
        associatedQcSampleIds,
        requiredQcFrequencyPercent: Number(requiredFreq) >= 0 ? Number(requiredFreq) : 10,
        status: nextStatus,
        reviewStatus: editingBatch?.reviewStatus ?? 'Pending',
        releaseStatus: nextReleaseStatus,
        holdScope,
        holdReason: holdReason.trim() || undefined,
        heldAt:
          nextStatus === 'On Hold' ? editingBatch?.heldAt || now : editingBatch?.heldAt,
        affectedSampleIds: affectedSampleIds.length > 0 ? affectedSampleIds : undefined,
        linkedFollowUpIds: override?.extraFollowUpId
          ? Array.from(new Set([...(editingBatch?.linkedFollowUpIds || []), override.extraFollowUpId]))
          : editingBatch?.linkedFollowUpIds || [],
        rootCause: rootCause.trim() || undefined,
        correctiveAction: correctiveAction.trim() || undefined,
        preventiveAction: preventiveAction.trim() || undefined,
        investigationFindings: investigationFindings.trim() || undefined,
        releaseRemarks: releaseRemarks.trim() || undefined,
        releasedBy:
          nextReleaseStatus === 'Released' || nextReleaseStatus === 'Released with Exception'
            ? actor
            : editingBatch?.releasedBy,
        releasedAt:
          nextReleaseStatus === 'Released' || nextReleaseStatus === 'Released with Exception'
            ? now
            : editingBatch?.releasedAt,
        releaseSignatureRef:
          override?.approvalEntry?.signatureRef || editingBatch?.releaseSignatureRef,
        approvalHistory: override?.approvalEntry
          ? [...(editingBatch?.approvalHistory || []), override.approvalEntry]
          : editingBatch?.approvalHistory || [],
        notes: notes.trim() || undefined,
        createdBy: editingBatch?.createdBy || actor,
        createdAt: editingBatch?.createdAt || now,
        updatedBy: actor,
        updatedAt: now,
      };

      await saveQcBatch(record);
      await appendLimsAuditLog({
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: record.siteId,
        entityType: 'qc_batch',
        entityId: record.id,
        entityLabel: record.batchNo,
        action: override?.status ? `BATCH_${override.status.toUpperCase().replace(/\s+/g, '_')}` : editingBatch ? 'UPDATE_QC_BATCH' : 'CREATE_QC_BATCH',
        actor,
        actorEmail: actorEmail || undefined,
        previousState: editingBatch?.status,
        newState: `${record.status} (${record.releaseStatus})`,
        details: override?.approvalEntry?.comments || `Scope: ${record.holdScope}, Samples: ${record.associatedSampleIds.length}, QC: ${record.associatedQcSampleIds.length}`,
        signatureRef: override?.approvalEntry?.signatureRef,
      });
      return record;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save QC batch.');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const handleRelease = async (withException: boolean) => {
    if (!permissions.canRelease) {
      setErrorMsg('Only authorized Laboratory Manager / Admin roles can release QC batches.');
      return;
    }
    if (withException && !releaseRemarks.trim()) {
      setErrorMsg('Release remarks are required when releasing with an exception.');
      return;
    }
    const entry: QcApprovalEntry = {
      id: `BREL-${Date.now().toString(36).toUpperCase()}`,
      role: 'Laboratory Manager',
      decision: withException ? 'Exception Approved' : 'Released',
      actor,
      actorEmail: actorEmail || undefined,
      comments: releaseRemarks.trim() || (withException ? 'Released with documented exception.' : 'Batch released after QC verification.'),
      version: 1,
      signatureRef: generateSignatureRef('APR'),
      timestamp: new Date().toISOString(),
    };
    const saved = await saveBatchData({
      status: 'Released',
      releaseStatus: withException ? 'Released with Exception' : 'Released',
      approvalEntry: entry,
    });
    if (saved) onClose();
  };

  const handleCreateBatchCapa = async () => {
    if (!editingBatch) {
      setErrorMsg('Save the batch first before creating a Deviation & CAPA link.');
      return;
    }
    const now = new Date().toISOString();
    const due = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
    const fuId = `CAPA-BATCH-${Date.now().toString(36).toUpperCase()}`;
    const fu: FollowUpRecord = {
      id: fuId,
      relatedActivityId: editingBatch.batchNo,
      relatedActivityTitle: `QC Batch Hold: ${editingBatch.batchNo}`,
      title: `QC Batch Deviation: ${editingBatch.batchNo} (${editingBatch.parameterName})`,
      findingDescription: holdReason || investigationFindings || 'QC failure triggered batch hold.',
      requiredAction: correctiveAction || 'Complete impact assessment, root cause analysis, and retest affected samples before release.',
      pic: editingBatch.analyst || actor,
      department: 'Laboratory QA/QC',
      priority: 'High',
      startDate: getTodayDateStr(),
      dueDate: due,
      progressPercentage: 0,
      status: 'Open',
      latestUpdate: `Created from QC Batch ${editingBatch.batchNo}.`,
      history: [{ id: `H-${Date.now()}`, timestamp: now, author: actor, note: 'Linked from QC Batch Management.', progressPercent: 0, newStatus: 'Open' }],
      createdAt: now,
      updatedAt: now,
    };
    await saveFollowUp(fu);
    await saveBatchData({ extraFollowUpId: fuId });
    onClose();
  };

  const selectedSampleIdList = samplingPoints
    .filter((sp) => associatedSamplingPointIds.includes(sp.id))
    .map((sp) => sp.sampleId || sp.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
      <div className="flex w-full max-w-4xl max-h-[92vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#12B8A6]/15 text-[#12B8A6]">
              <Layers className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#172033] dark:text-white">
                  {editingBatch ? `QC Batch ${editingBatch.batchNo}` : 'Create QC Batch'}
                </h2>
                {editingBatch && (
                  <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${getQcBatchBadgeClasses(editingBatch.status)}`}>
                    {editingBatch.status}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#718096]">
                Group analytical samples and QC controls with configurable hold scope &amp; release authorization.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Test Parameter *</label>
              <input value={parameterName} onChange={(e) => setParameterName(e.target.value)} placeholder="e.g. Oil in Water" className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Test Method *</label>
              <input value={method} onChange={(e) => setMethod(e.target.value)} placeholder="e.g. ASTM D4007" className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Method Revision</label>
              <input value={methodRevision} onChange={(e) => setMethodRevision(e.target.value)} placeholder="e.g. Rev 1.0" className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Instrument</label>
              <select value={instrumentId} onChange={(e) => setInstrumentId(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                <option value="">Select instrument...</option>
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.id}>{eq.tagNumber} — {eq.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Laboratory Site</label>
              <input value={siteId} onChange={(e) => setSiteId(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Hold Scope Policy</label>
              <select value={holdScope} onChange={(e) => setHoldScope(e.target.value as QcHoldScope)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                <option value="batch">This Batch Only (Recommended)</option>
                <option value="method">Method Scope</option>
                <option value="instrument">Instrument Scope</option>
                <option value="method_and_instrument">Method + Instrument Scope</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Start Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">End Date</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Required QC Frequency (%)</label>
              <input type="number" min="0" max="100" value={requiredFreq} onChange={(e) => setRequiredFreq(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-3 space-y-2">
              <div className="text-[11px] font-bold text-[#172033] dark:text-white">
                Associated Routine Samples ({associatedSamplingPointIds.length})
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {samplingPoints.length === 0 ? (
                  <p className="text-[#718096]">No sampling point records available.</p>
                ) : (
                  samplingPoints.map((sp) => {
                    const checked = associatedSamplingPointIds.includes(sp.id);
                    return (
                      <label key={sp.id} className="flex items-center gap-2 rounded px-2 py-1 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(associatedSamplingPointIds, sp.id, setAssociatedSamplingPointIds)}
                          className="rounded border-slate-300 text-[#0F766E]"
                        />
                        <span className="truncate font-mono text-[11px]">{sp.sampleId || sp.id}</span>
                        <span className="truncate text-[#718096] text-[10px]">— {sp.samplingPoint}</span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-3 space-y-2">
              <div className="text-[11px] font-bold text-[#172033] dark:text-white">
                Associated QC Samples ({associatedQcSampleIds.length})
              </div>
              <div className="max-h-40 overflow-y-auto space-y-1">
                {qcSamples.length === 0 ? (
                  <p className="text-[#718096]">No QC samples created yet.</p>
                ) : (
                  qcSamples.map((s) => {
                    const checked = associatedQcSampleIds.includes(s.id);
                    return (
                      <label key={s.id} className="flex items-center gap-2 rounded px-2 py-1 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleId(associatedQcSampleIds, s.id, setAssociatedQcSampleIds)}
                          className="rounded border-slate-300 text-[#0F766E]"
                        />
                        <span className="font-mono text-[11px]">{s.qcId}</span>
                        <span className="truncate text-[#718096] text-[10px]">
                          {s.qcType} · {s.parameterName} ({s.evaluation})
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {selectedSampleIdList.length > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 p-3 space-y-2">
              <div className="text-[11px] font-bold text-amber-800 dark:text-amber-200">
                Impact Assessment — Explicitly Affected Samples (optional; prevents holding unrelated samples)
              </div>
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set(selectedSampleIdList)).map((sid) => (
                  <label key={sid} className="inline-flex items-center gap-1.5 rounded border border-amber-300 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-mono cursor-pointer">
                    <input
                      type="checkbox"
                      checked={affectedSampleIds.includes(sid)}
                      onChange={() => toggleId(affectedSampleIds, sid, setAffectedSampleIds)}
                      className="rounded border-slate-300 text-amber-600"
                    />
                    {sid}
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Investigation / Hold / Release */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4 space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
              Hold, Investigation &amp; Release Authorization
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Hold Reason</label>
                <input value={holdReason} onChange={(e) => setHoldReason(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Release Remarks</label>
                <input value={releaseRemarks} onChange={(e) => setReleaseRemarks(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Root Cause Analysis</label>
                <textarea value={rootCause} onChange={(e) => setRootCause(e.target.value)} rows={2} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Corrective &amp; Preventive Action</label>
                <textarea value={correctiveAction} onChange={(e) => setCorrectiveAction(e.target.value)} rows={2} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={async () => {
                  const evaluated = evaluateBatchStatusFromQc();
                  const saved = await saveBatchData({ status: evaluated });
                  if (saved) onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#12B8A6] px-3 py-1.5 font-semibold text-[#0F766E] hover:bg-[#12B8A6]/10"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Evaluate Batch from QC
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={async () => {
                  const saved = await saveBatchData({ status: 'On Hold', releaseStatus: 'On Hold' });
                  if (saved) onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 px-3 py-1.5 font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50"
              >
                <ShieldAlert className="h-3.5 w-3.5" /> Place On Hold
              </button>
              {editingBatch && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleCreateBatchCapa}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 px-3 py-1.5 font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50"
                >
                  Create Deviation &amp; CAPA
                </button>
              )}
              {permissions.canRelease && (
                <>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleRelease(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Authorize Release
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleRelease(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
                  >
                    Release with Exception
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5 text-xs">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-4 py-2 font-semibold">
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={async () => {
              const saved = await saveBatchData();
              if (saved) onClose();
            }}
            className="rounded-lg bg-[#0F766E] px-4 py-2 font-semibold text-white hover:bg-[#0d645d] disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : editingBatch ? 'Save Batch' : 'Create Batch'}
          </button>
        </div>
      </div>
    </div>
  );
};
