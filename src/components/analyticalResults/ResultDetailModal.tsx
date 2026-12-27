import React, { useState, useRef, useEffect } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  History,
  Lock,
  Paperclip,
  RotateCcw,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  FollowUpRecord,
  PointParameter,
  ResultRevisionEntry,
} from '../../types';
import { getTodayDateStr } from '../../utils/operations';
import { formatFileSize } from '../testRequests/testRequestHelpers';
import {
  AnalyticalResultPermissions,
  FlattenedAnalyticalResult,
  generateSignatureRef,
  getApprovalBadgeClasses,
  getEvaluationBadgeClasses,
  getReviewBadgeClasses,
  getWorkflowBadgeClasses,
  readRawAttachmentFile,
} from './analyticalHelpers';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';

interface ResultDetailModalProps {
  item: FlattenedAnalyticalResult | null;
  onClose: () => void;
  permissions: AnalyticalResultPermissions;
}

export const ResultDetailModal: React.FC<ResultDetailModalProps> = ({
  item,
  onClose,
  permissions,
}) => {
  const {
    language,
    userProfile,
    equipment,
    testRequests,
    coaDocuments,
    saveSamplingPoint,
    saveFollowUp,
    saveCoaDocument,
    appendLimsAuditLog,
    setCurrentModule,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [instrumentId, setInstrumentId] = useState('');
  const [methodRevision, setMethodRevision] = useState('');
  const [calculationDetails, setCalculationDetails] = useState('');
  const [linkedTestRequestId, setLinkedTestRequestId] = useState('');
  const [rawValueInput, setRawValueInput] = useState('');
  const [decimalPrecisionInput, setDecimalPrecisionInput] = useState('');
  const [lodInput, setLodInput] = useState('');
  const [loqInput, setLoqInput] = useState('');
  const [remarks, setRemarks] = useState('');
  const [actionRemarks, setActionRemarks] = useState('');

  // Mandatory Revision mode (for Approved or locked results)
  const [showRevisionForm, setShowRevisionForm] = useState(false);
  const [revNewValue, setRevNewValue] = useState('');
  const [revNewTextValue, setRevNewTextValue] = useState('');
  const [revReason, setRevReason] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!item) return;
    setInstrumentId(item.param.instrumentId || '');
    setMethodRevision(item.param.methodRevision || '');
    setCalculationDetails(item.param.calculationDetails || '');
    setLinkedTestRequestId(item.param.linkedTestRequestId || item.linkedTestRequest?.id || '');
    setRawValueInput(item.rawValue !== null && item.rawValue !== undefined ? String(item.rawValue) : '');
    setDecimalPrecisionInput(item.decimalPrecision !== undefined ? String(item.decimalPrecision) : '');
    setLodInput(item.lod || '');
    setLoqInput(item.loq || '');
    setRemarks(item.param.remarks || '');
    setActionRemarks('');
    setShowRevisionForm(false);
    setRevNewValue(item.numericValue !== null ? String(item.numericValue) : '');
    setRevNewTextValue(item.textValue || '');
    setRevReason('');
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [item]);

  if (!item) return null;

  const actorName = (userProfile?.name || 'WorkHub User').trim();
  const actorEmail = (userProfile?.email || '').trim();
  const isApproved = item.approvalStatus === 'Approved';

  const sameIdentity = (otherName?: string, otherEmail?: string) => {
    if (!otherName) return false;
    const nameMatch = otherName.trim().toLowerCase() === actorName.toLowerCase();
    const emailMatch =
      Boolean(otherEmail && actorEmail) &&
      otherEmail!.trim().toLowerCase() === actorEmail.toLowerCase();
    return nameMatch || emailMatch;
  };

  // Prevent unauthorized self-approval
  const isSelfReviewBlocked = sameIdentity(
    item.param.submittedBy || item.analyst,
    item.param.submittedByEmail
  );
  const isSelfApproveBlocked =
    sameIdentity(item.param.submittedBy || item.analyst, item.param.submittedByEmail) ||
    sameIdentity(item.param.reviewedBy, item.param.reviewedByEmail);

  const flashSuccess = (msg: string) => {
    setSuccessMsg(msg);
    window.setTimeout(() => setSuccessMsg(null), 3000);
  };

  const updateParameter = async (patch: Partial<PointParameter>, successText: string) => {
    setErrorMsg(null);
    setIsSaving(true);
    try {
      const sp = item.samplingPointGroup;
      const updatedParams = sp.parameters.map((p, idx) =>
        idx === item.paramIndex
          ? {
              ...p,
              resultId: p.resultId || item.resultId,
              specEvaluation: item.evaluation,
              ...patch,
            }
          : p
      );

      await saveSamplingPoint({
        ...sp,
        parameters: updatedParams,
        updatedAt: new Date().toISOString(),
      });
      flashSuccess(successText);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update result.');
    } finally {
      setIsSaving(false);
    }
  };

  const buildMetadataPatch = (): Partial<PointParameter> => {
    const eq = equipment.find((e) => e.id === instrumentId);
    const tr = testRequests.find((t) => t.id === linkedTestRequestId);
    const rawNum =
      rawValueInput.trim() !== '' && !Number.isNaN(Number(rawValueInput))
        ? Number(rawValueInput)
        : undefined;
    const precNum =
      decimalPrecisionInput.trim() !== '' && !Number.isNaN(Number(decimalPrecisionInput))
        ? Math.min(Math.max(Math.round(Number(decimalPrecisionInput)), 0), 8)
        : undefined;
    return {
      instrumentId: instrumentId || undefined,
      instrumentTag: eq?.tagNumber,
      instrumentName: eq?.name,
      calibrationStatusAtTest: eq?.calibrationStatus || item.param.calibrationStatusAtTest,
      linkedTestRequestId: linkedTestRequestId || undefined,
      linkedTestRequestNo: tr?.requestNo,
      methodRevision: methodRevision.trim() || undefined,
      rawValue: rawNum,
      decimalPrecision: precNum,
      lod: lodInput.trim() || undefined,
      loq: loqInput.trim() || undefined,
      calculationDetails: calculationDetails.trim() || undefined,
      remarks: remarks.trim() || undefined,
    };
  };

  const logResultAudit = async (
    action: string,
    previousState: string,
    newState: string,
    details: string,
    signatureRef?: string
  ) => {
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: item.site,
      entityType: 'analytical_result',
      entityId: item.resultId,
      entityLabel: `${item.sampleId} · ${item.parameterName} (v${item.version})`,
      action,
      actor: actorName,
      actorEmail: actorEmail || undefined,
      actorRole: permissions.roleId,
      previousState,
      newState,
      details,
      signatureRef,
    });
  };

  const handleSaveMetadata = async () => {
    if (isApproved) return;
    await updateParameter(
      buildMetadataPatch(),
      language === 'id' ? 'Metadata hasil disimpan.' : 'Result metadata saved.'
    );
  };

  const handleAnalystSubmit = async () => {
    if (!permissions.canSubmit) return;
    const sig = generateSignatureRef('SUB');
    await updateParameter(
      {
        ...buildMetadataPatch(),
        workflowStatus: 'Submitted',
        reviewStatus: 'Pending Review',
        approvalStatus: 'Not Submitted',
        submittedBy: actorName,
        submittedByEmail: actorEmail || undefined,
        submittedAt: new Date().toISOString(),
        resultSignatureRef: sig,
        version: item.version,
      },
      language === 'id'
        ? 'Hasil berhasil diajukan untuk Technical Review.'
        : 'Result submitted for Technical Review.'
    );
    await logResultAudit(
      'SUBMIT_RESULT',
      item.workflowStatus,
      'Submitted',
      actionRemarks.trim() || `Submitted v${item.version} for technical review.`,
      sig
    );
    setActionRemarks('');
  };

  const handleReviewerReturn = async () => {
    if (!permissions.canReview) return;
    if (!actionRemarks.trim()) {
      setErrorMsg('Please enter remarks explaining why this result is returned for revision.');
      return;
    }
    const sig = generateSignatureRef('REV');
    await updateParameter(
      {
        workflowStatus: 'Revision Required',
        reviewStatus: 'Returned for Revision',
        approvalStatus: 'Not Submitted',
        reviewedBy: actorName,
        reviewedByEmail: actorEmail || undefined,
        reviewedAt: new Date().toISOString(),
        reviewRemarks: actionRemarks.trim(),
        reviewSignatureRef: sig,
      },
      'Result returned to Analyst for revision.'
    );
    await logResultAudit(
      'RETURN_FOR_REVISION',
      item.workflowStatus,
      'Revision Required',
      actionRemarks.trim(),
      sig
    );
    setActionRemarks('');
  };

  const handleReviewerApprove = async () => {
    if (!permissions.canReview) return;
    if (isSelfReviewBlocked) {
      setErrorMsg('Self-review blocked: the submitter/analyst cannot review their own result.');
      return;
    }
    const sig = generateSignatureRef('REV');
    await updateParameter(
      {
        ...buildMetadataPatch(),
        workflowStatus: 'Awaiting Final Approval',
        reviewStatus: 'Reviewed',
        approvalStatus: 'Pending Approval',
        reviewedBy: actorName,
        reviewedByEmail: actorEmail || undefined,
        reviewedAt: new Date().toISOString(),
        reviewRemarks: actionRemarks.trim() || 'Technical review verified.',
        reviewSignatureRef: sig,
      },
      'Technical review approved. Ready for Laboratory Manager approval.'
    );
    await logResultAudit(
      'TECHNICAL_REVIEW_APPROVED',
      item.workflowStatus,
      'Awaiting Final Approval',
      actionRemarks.trim() || 'Technical review verified.',
      sig
    );
    setActionRemarks('');
  };

  const handleManagerApprove = async () => {
    if (!permissions.canApprove) return;
    if (isSelfApproveBlocked) {
      setErrorMsg(
        'Self-approval blocked: the Laboratory Manager must differ from the submitter and technical reviewer.'
      );
      return;
    }
    const sig = generateSignatureRef('APR');
    await updateParameter(
      {
        workflowStatus: 'Approved',
        approvalStatus: 'Approved',
        approvedBy: actorName,
        approvedByEmail: actorEmail || undefined,
        approvedAt: new Date().toISOString(),
        approvalRemarks: actionRemarks.trim() || 'Final approval granted.',
        approvalSignatureRef: sig,
      },
      'Result approved and locked against silent edits. Eligible for Certificate of Analysis.'
    );
    await logResultAudit(
      'FINAL_APPROVAL',
      item.workflowStatus,
      'Approved',
      actionRemarks.trim() || `Approved v${item.version} (${item.displayValue} ${item.unit}).`,
      sig
    );
    setActionRemarks('');
  };

  const handleManagerReject = async () => {
    if (!permissions.canApprove) return;
    if (!actionRemarks.trim()) {
      setErrorMsg('Please enter documented rejection reasons.');
      return;
    }
    const sig = generateSignatureRef('APR');
    await updateParameter(
      {
        workflowStatus: 'Rejected',
        reviewStatus: 'Returned for Revision',
        approvalStatus: 'Rejected',
        approvedBy: actorName,
        approvedByEmail: actorEmail || undefined,
        approvedAt: new Date().toISOString(),
        approvalRemarks: actionRemarks.trim(),
        approvalSignatureRef: sig,
      },
      'Result rejected with documented reason.'
    );
    await logResultAudit(
      'REJECT_RESULT',
      item.workflowStatus,
      'Rejected',
      actionRemarks.trim(),
      sig
    );
    setActionRemarks('');
  };

  const handleCreateRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissions.canRevise && !permissions.canApprove) return;
    if (!revReason.trim()) {
      setErrorMsg('A documented revision reason is mandatory.');
      return;
    }

    const nextNumeric =
      revNewValue.trim() !== '' && !Number.isNaN(Number(revNewValue))
        ? Number(revNewValue)
        : null;
    const prevVal = item.textValue || item.numericValue;
    const nextVal = revNewTextValue.trim() ? revNewTextValue.trim() : nextNumeric;
    const nextVersion = item.version + 1;

    const affectedCoas = coaDocuments.filter(
      (c) =>
        (c.status === 'Issued' || c.status === 'Amended' || c.status === 'Reissued') &&
        c.resultsSnapshot.some((r) => r.resultId === item.resultId)
    );

    const revEntry: ResultRevisionEntry = {
      id: `REV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      version: nextVersion,
      previousValue: prevVal,
      newValue: nextVal,
      unit: item.unit,
      reason: revReason.trim(),
      modifiedBy: actorName,
      modifiedByEmail: actorEmail || undefined,
      modifiedAt: new Date().toISOString(),
      previousSpecText: item.specText,
      previousEvaluation: item.evaluation,
      previousReviewStatus: item.reviewStatus,
      previousReviewedBy: item.param.reviewedBy,
      previousReviewedAt: item.param.reviewedAt,
      previousApprovalStatus: item.approvalStatus,
      previousApprovedBy: item.param.approvedBy,
      previousApprovedAt: item.param.approvedAt,
      linkedCoaNumbers: affectedCoas.map((c) => c.certificateNo),
    };

    // Recompute basic param status so Testing & Analysis stays synchronized
    let updatedStatus = item.param.status;
    if (nextNumeric !== null) {
      if (
        (item.param.minSpec !== undefined && nextNumeric < item.param.minSpec) ||
        (item.param.maxSpec !== undefined && nextNumeric > item.param.maxSpec)
      ) {
        updatedStatus = 'Out of Spec';
      } else {
        updatedStatus = 'In Spec';
      }
    }

    await updateParameter(
      {
        value: nextNumeric,
        textValue: revNewTextValue.trim() || undefined,
        notAnalyzed: nextNumeric === null && !revNewTextValue.trim(),
        status: nextNumeric === null && !revNewTextValue.trim() ? 'Not Analyzed' : updatedStatus,
        version: nextVersion,
        revisions: [...(item.param.revisions || []), revEntry],
        // Force full re-review and re-approval cycle
        workflowStatus: 'Draft',
        reviewStatus: 'Draft',
        approvalStatus: 'Not Submitted',
        reviewedBy: undefined,
        reviewedByEmail: undefined,
        reviewedAt: undefined,
        reviewRemarks: undefined,
        reviewSignatureRef: undefined,
        approvedBy: undefined,
        approvedByEmail: undefined,
        approvedAt: undefined,
        approvalRemarks: undefined,
        approvalSignatureRef: undefined,
      },
      affectedCoas.length > 0
        ? `Revision v${nextVersion} created. Flagged ${affectedCoas.length} issued COA(s) for amendment review.`
        : `Revision v${nextVersion} created. Re-review and re-approval required.`
    );

    // Flag previously issued COAs without overwriting their immutable snapshot
    for (const coa of affectedCoas) {
      await saveCoaDocument({
        ...coa,
        needsReviewFlag: true,
        needsReviewReason: `Source result ${item.parameterName} revised to v${nextVersion}: ${revReason.trim()}`,
        updatedAt: new Date().toISOString(),
      });
    }

    await logResultAudit(
      'CREATE_REVISION',
      `${item.displayValue} ${item.unit} (v${item.version})`,
      `${nextVal ?? 'N/A'} ${item.unit} (v${nextVersion})`,
      `Reason: ${revReason.trim()}${
        affectedCoas.length > 0 ? ` · Flagged COAs: ${affectedCoas.map((c) => c.certificateNo).join(', ')}` : ''
      }`
    );

    setShowRevisionForm(false);
    setRevReason('');
  };

  const handleUploadRaw = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !permissions.canAttach) return;
    setErrorMsg(null);
    try {
      const added = await Promise.all(
        files.map((f) => readRawAttachmentFile(f, actorName))
      );
      await updateParameter(
        {
          rawAttachments: [...(item.param.rawAttachments || []), ...added],
        },
        `Attached ${added.length} raw data file(s).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDeleteRaw = async (attId: string) => {
    if (!permissions.canAttach || isApproved) return;
    await updateParameter(
      {
        rawAttachments: (item.param.rawAttachments || []).filter((a) => a.id !== attId),
      },
      'Attachment removed.'
    );
  };

  const handleEscalateOOS = async () => {
    const now = new Date().toISOString();
    const due = new Date();
    due.setDate(due.getDate() + 3);
    const fuId = `ACT-OOS-${Date.now().toString(36).toUpperCase()}`;
    const newFollowUp: FollowUpRecord = {
      id: fuId,
      relatedActivityId: item.resultId,
      relatedActivityTitle: `OOS: ${item.sampleId} · ${item.parameterName}`,
      title: `OOS Investigation: ${item.parameterName} (${item.sampleId})`,
      findingDescription: `Analytical result ${item.displayValue} ${item.unit} evaluated as FAIL against specification (${item.specText}). ${item.evaluationReason}`,
      requiredAction: 'Perform root cause investigation, verify raw data and instrument calibration, and determine re-test/CAPA requirements.',
      pic: actorName,
      department: 'Laboratory / Quality',
      priority: 'High',
      startDate: getTodayDateStr(),
      dueDate: due.toISOString().split('T')[0],
      progressPercentage: 0,
      status: 'Open',
      latestUpdate: `Escalated from Analytical Results (${item.resultId}).`,
      history: [
        {
          id: `H-${Date.now()}`,
          timestamp: now,
          author: actorName,
          note: `Auto-created OOS deviation follow-up for ${item.resultId}.`,
          progressPercent: 0,
          newStatus: 'Open',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    await saveFollowUp(newFollowUp);
    await updateParameter(
      { linkedFollowUpId: fuId },
      `Created OOS Follow-Up (${fuId}) in Action Tracker.`
    );
  };

  const matchingSampleRequests = testRequests.filter(
    (tr) =>
      tr.sampleId.toLowerCase() === item.sampleId.toLowerCase() ||
      (item.linkedSampleReceiving && tr.sampleReceivingId === item.linkedSampleReceiving.id)
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
      <div className="flex w-full max-w-5xl max-h-[92vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                {item.parameterName}
              </h2>
              <span className="font-mono text-xs text-[#718096]">v{item.version}</span>
              <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${getEvaluationBadgeClasses(item.evaluation)}`}>
                {item.evaluation}
              </span>
              <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getWorkflowBadgeClasses(item.workflowStatus)}`}>
                {item.workflowStatus}
              </span>
              <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getReviewBadgeClasses(item.reviewStatus)}`}>
                Review: {item.reviewStatus}
              </span>
              <span className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${getApprovalBadgeClasses(item.approvalStatus)}`}>
                {item.approvalStatus}
              </span>
            </div>
            <p className="mt-1 font-mono text-[11px] text-[#718096]">
              {item.resultId} · Sample {item.sampleId} · Customer: {item.customer} · {item.samplingPoint}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-[#E05252]/35 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-[#16A085]/35 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* OOS Deviation Alert */}
          {item.evaluation === 'FAIL' && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/25 px-4 py-3">
              <div className="flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
                <AlertTriangle className="h-4.5 w-4.5 text-[#E05252] shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Out of Specification (FAIL) — Action Required</p>
                  <p className="mt-0.5">{item.evaluationReason} Results are never auto-approved.</p>
                </div>
              </div>
              {item.param.linkedFollowUpId ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setCurrentModule('follow-up');
                  }}
                  className="rounded-lg border border-rose-300 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 shrink-0"
                >
                  Open {item.param.linkedFollowUpId}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSaving || !permissions.canSubmit}
                  onClick={handleEscalateOOS}
                  className="rounded-lg bg-[#E05252] px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40 shrink-0"
                >
                  Create OOS Follow-Up
                </button>
              )}
            </div>
          )}

          {/* Result Value & Spec Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-900/50 p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                Analytical Value
              </span>
              <p className="mt-1 text-2xl font-bold font-mono text-[#172033] dark:text-white">
                {item.displayValue}{' '}
                <span className="text-sm font-normal text-[#718096]">{item.unit}</span>
              </p>
              <p className="mt-1 text-[11px] text-[#718096]">
                Method: <span className="font-mono">{item.method}</span>
                {item.methodRevision !== '-' ? ` (${item.methodRevision})` : ''}
              </p>
            </div>
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-900/50 p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                Specification &amp; Evaluation
              </span>
              <p className="mt-1 font-mono text-sm font-semibold text-[#172033] dark:text-white">
                {item.specText}
              </p>
              <p className="mt-1 text-[11px] text-[#718096]">{item.evaluationReason}</p>
            </div>
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-900/50 p-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                Sample &amp; Analyst
              </span>
              <p className="mt-1 text-sm font-semibold text-[#172033] dark:text-white">
                {item.sampleId} ({item.sampleType})
              </p>
              <p className="mt-1 text-[11px] text-[#718096]">
                {item.analyst} · {item.testDate} {item.testTime}
              </p>
            </div>
          </div>

          {/* Metadata & Traceability Links */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
                Traceability, Instrument &amp; Calculation Details
              </h3>
              {isApproved ? (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <Lock className="h-3.5 w-3.5" /> Locked (Approved)
                </span>
              ) : (
                permissions.canSubmit && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleSaveMetadata}
                    className="rounded-lg border border-[#12B8A6]/40 px-3 py-1 text-[11px] font-semibold text-[#0F766E] dark:text-[#21C7B7] hover:bg-[#12B8A6]/10"
                  >
                    Save Details
                  </button>
                )
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">
                  Sample Condition / Received
                </label>
                <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/60 dark:bg-slate-900/40 px-2.5 py-1.5 text-[#172033] dark:text-slate-200">
                  {item.linkedSampleReceiving?.condition || 'N/A'} ·{' '}
                  {item.linkedSampleReceiving?.receivedDate || item.samplingPointGroup.sampleDate}
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">
                  Instrument (Calibration Status Check)
                </label>
                <select
                  disabled={isApproved || !permissions.canSubmit}
                  value={instrumentId}
                  onChange={(e) => setInstrumentId(e.target.value)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 disabled:opacity-60"
                >
                  <option value="">-- Not Linked --</option>
                  {equipment.map((eq) => (
                    <option key={eq.id} value={eq.id}>
                      {eq.tagNumber} — {eq.name} ({eq.calibrationStatus || eq.status})
                    </option>
                  ))}
                </select>
                {item.calibrationStatusAtTest === 'Overdue' && (
                  <p className="mt-1 text-[10px] font-semibold text-[#E05252]">
                    Warning: Linked instrument calibration is OVERDUE.
                  </p>
                )}
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">
                  Linked Test Request
                </label>
                <select
                  disabled={isApproved || !permissions.canSubmit}
                  value={linkedTestRequestId}
                  onChange={(e) => setLinkedTestRequestId(e.target.value)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 disabled:opacity-60"
                >
                  <option value="">-- None --</option>
                  {(matchingSampleRequests.length > 0 ? matchingSampleRequests : testRequests).map(
                    (tr) => (
                      <option key={tr.id} value={tr.id}>
                        {tr.requestNo} · {tr.sampleId} ({tr.status})
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">
                  Raw Result (Before Calculation)
                </label>
                <input
                  type="number"
                  step="any"
                  disabled={isApproved || !permissions.canSubmit}
                  value={rawValueInput}
                  onChange={(e) => setRawValueInput(e.target.value)}
                  placeholder="Optional raw reading"
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">
                  Decimal Precision
                </label>
                <input
                  type="number"
                  min={0}
                  max={8}
                  disabled={isApproved || !permissions.canSubmit}
                  value={decimalPrecisionInput}
                  onChange={(e) => setDecimalPrecisionInput(e.target.value)}
                  placeholder="e.g. 2"
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 disabled:opacity-60"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[#718096] mb-1">LOD</label>
                  <input
                    disabled={isApproved || !permissions.canSubmit}
                    value={lodInput}
                    onChange={(e) => setLodInput(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#718096] mb-1">LOQ</label>
                  <input
                    disabled={isApproved || !permissions.canSubmit}
                    value={loqInput}
                    onChange={(e) => setLoqInput(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 disabled:opacity-60"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">
                  Method Revision
                </label>
                <input
                  disabled={isApproved || !permissions.canSubmit}
                  value={methodRevision}
                  onChange={(e) => setMethodRevision(e.target.value)}
                  placeholder="e.g. 2023 Rev A"
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">
                  Calculation Details / Formula Notes
                </label>
                <input
                  disabled={isApproved || !permissions.canSubmit}
                  value={calculationDetails}
                  onChange={(e) => setCalculationDetails(e.target.value)}
                  placeholder="e.g. Dilution factor × reading..."
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Remarks</label>
                <input
                  disabled={isApproved || !permissions.canSubmit}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 disabled:opacity-60"
                />
              </div>
            </div>
          </div>

          {/* Raw Data Attachments */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
                <Paperclip className="h-3.5 w-3.5 text-[#12B8A6]" />
                <span>Raw Data &amp; Supporting Files ({(item.param.rawAttachments || []).length})</span>
              </h3>
              {permissions.canAttach && !isApproved && (
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
                  >
                    <Upload className="h-3 w-3" />
                    <span>Upload Raw File (Excel/CSV/PDF)</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".xlsx,.xls,.csv,.pdf,.txt,.dat,.raw,.json,.png,.jpg,.jpeg"
                    className="hidden"
                    onChange={handleUploadRaw}
                  />
                </>
              )}
            </div>
            {(item.param.rawAttachments || []).length === 0 ? (
              <p className="text-xs text-[#718096] italic">
                No raw data attachments uploaded. Uploaded files are preserved with metadata and are never auto-approved.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(item.param.rawAttachments || []).map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#E5EAF0] dark:border-slate-800 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#172033] dark:text-white">
                        {att.name}
                      </p>
                      <p className="text-[10px] text-[#718096]">
                        {att.category || 'File'} · {formatFileSize(att.size)} · {att.uploadedBy}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={att.dataUrl}
                        download={att.name}
                        className="rounded p-1 text-[#12B8A6] hover:bg-[#12B8A6]/10"
                        title="Download Original"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </a>
                      {permissions.canAttach && !isApproved && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRaw(att.id)}
                          className="rounded p-1 text-[#718096] hover:text-[#E05252]"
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

          {/* 3-Tier Workflow Actions (Analyst -> Reviewer -> Lab Manager) */}
          <div className="rounded-xl border border-[#12B8A6]/35 bg-[#12B8A6]/[0.04] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#21C7B7]">
                <ShieldCheck className="h-4 w-4" />
                <span>Review &amp; Approval Workflow (Active User: {actorName})</span>
              </h3>
              {(permissions.canRevise || permissions.canApprove) && !showRevisionForm && (
                <button
                  type="button"
                  onClick={() => setShowRevisionForm(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-[#172033] dark:text-slate-200 hover:border-[#12B8A6]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Create New Revision</span>
                </button>
              )}
            </div>

            {!isApproved && (
              <textarea
                rows={2}
                value={actionRemarks}
                onChange={(e) => setActionRemarks(e.target.value)}
                placeholder="Remarks for submission, return, technical review, or final approval/rejection..."
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              />
            )}

            <div className="flex flex-wrap items-center gap-2">
              {(item.reviewStatus === 'Draft' || item.reviewStatus === 'Returned for Revision') &&
                !isApproved &&
                permissions.canSubmit && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleAnalystSubmit}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#3986D8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Submit for Technical Review</span>
                  </button>
                )}

              {item.reviewStatus === 'Pending Review' && permissions.canReview && (
                <>
                  <button
                    type="button"
                    disabled={isSaving || isSelfReviewBlocked}
                    onClick={handleReviewerApprove}
                    title={
                      isSelfReviewBlocked
                        ? 'Self-review blocked: submitter cannot review their own result.'
                        : undefined
                    }
                    className="rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0d645d] disabled:opacity-40"
                  >
                    Approve Technical Review
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleReviewerReturn}
                    className="rounded-lg border border-[#E5A52B] bg-white dark:bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300"
                  >
                    Return for Revision
                  </button>
                </>
              )}

              {item.approvalStatus === 'Pending Approval' && permissions.canApprove && (
                <>
                  <button
                    type="button"
                    disabled={isSaving || isSelfApproveBlocked}
                    onClick={handleManagerApprove}
                    title={
                      isSelfApproveBlocked
                        ? 'Self-approval blocked: manager must differ from submitter and reviewer.'
                        : undefined
                    }
                    className="rounded-lg bg-[#16A085] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
                  >
                    Final Manager Approval
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleManagerReject}
                    className="rounded-lg bg-[#E05252] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Reject Result
                  </button>
                </>
              )}
            </div>

            {((item.reviewStatus === 'Pending Review' && permissions.canReview && isSelfReviewBlocked) ||
              (item.approvalStatus === 'Pending Approval' &&
                permissions.canApprove &&
                isSelfApproveBlocked)) && (
              <p className="text-[11px] text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Segregation of duties enforced: update the active user profile name/email to a different Reviewer or Laboratory Manager to complete the next sign-off step.
                </span>
              </p>
            )}

            {/* Mandatory Revision Form */}
            {showRevisionForm && (
              <form
                onSubmit={handleCreateRevision}
                className="mt-3 rounded-xl border border-[#E5A52B]/40 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <p className="text-xs font-bold text-[#172033] dark:text-white">
                  Create Revision v{item.version + 1} (Preserves original v{item.version} &amp; resets approvals)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] text-[#718096] mb-1">
                      New Numeric Value ({item.unit})
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={revNewValue}
                      onChange={(e) => setRevNewValue(e.target.value)}
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#718096] mb-1">
                      Or Qualitative / Text Value
                    </label>
                    <input
                      value={revNewTextValue}
                      onChange={(e) => setRevNewTextValue(e.target.value)}
                      placeholder="Optional text result"
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-[#718096] mb-1">
                    Documented Revision Reason *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={revReason}
                    onChange={(e) => setRevReason(e.target.value)}
                    placeholder="Explain why the result value is being revised..."
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRevisionForm(false)}
                    className="rounded-lg border border-[#E5EAF0] px-3 py-1.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="rounded-lg bg-[#E5A52B] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                  >
                    Save Revision v{item.version + 1}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Revision & Sign-off History */}
          <div className="space-y-2.5">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
              <History className="h-3.5 w-3.5 text-[#3986D8]" />
              <span>Revision, Review &amp; Approval History</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
              <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 p-3">
                <p className="text-[10px] font-bold uppercase text-[#718096]">Submitted (Analyst)</p>
                <p className="mt-1 font-semibold">{item.param.submittedBy || '-'}</p>
                <p className="text-[10px] font-mono text-[#718096]">
                  {item.param.submittedAt ? new Date(item.param.submittedAt).toLocaleString() : 'Not submitted'}
                </p>
                {item.param.resultSignatureRef && (
                  <p className="mt-1 font-mono text-[10px] text-[#12B8A6]">{item.param.resultSignatureRef}</p>
                )}
              </div>
              <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 p-3">
                <p className="text-[10px] font-bold uppercase text-[#718096]">Technical Review</p>
                <p className="mt-1 font-semibold">{item.param.reviewedBy || '-'}</p>
                <p className="text-[10px] font-mono text-[#718096]">
                  {item.param.reviewedAt ? new Date(item.param.reviewedAt).toLocaleString() : 'Pending'}
                </p>
                {item.param.reviewSignatureRef && (
                  <p className="mt-1 font-mono text-[10px] text-[#12B8A6]">{item.param.reviewSignatureRef}</p>
                )}
                {item.param.reviewRemarks && (
                  <p className="mt-1 text-[11px] text-[#4A5568] dark:text-slate-300">{item.param.reviewRemarks}</p>
                )}
              </div>
              <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 p-3">
                <p className="text-[10px] font-bold uppercase text-[#718096]">Manager Approval</p>
                <p className="mt-1 font-semibold">{item.param.approvedBy || '-'}</p>
                <p className="text-[10px] font-mono text-[#718096]">
                  {item.param.approvedAt ? new Date(item.param.approvedAt).toLocaleString() : 'Pending'}
                </p>
                {item.param.approvalSignatureRef && (
                  <p className="mt-1 font-mono text-[10px] text-[#16A085]">{item.param.approvalSignatureRef}</p>
                )}
                {item.param.approvalRemarks && (
                  <p className="mt-1 text-[11px] text-[#4A5568] dark:text-slate-300">{item.param.approvalRemarks}</p>
                )}
              </div>
            </div>

            {item.param.revisions && item.param.revisions.length > 0 && (
              <div className="space-y-1.5 pt-2">
                {[...item.param.revisions].reverse().map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-amber-800 dark:text-amber-300">
                        Revision v{rev.version}: {String(rev.previousValue ?? 'N/A')} →{' '}
                        {String(rev.newValue ?? 'N/A')} {rev.unit}
                      </span>
                      <span className="font-mono text-[10px] text-[#718096]">
                        {new Date(rev.modifiedAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1 text-[#334155] dark:text-slate-300">Reason: {rev.reason}</p>
                    <p className="text-[10px] text-[#718096]">
                      Modified by {rev.modifiedBy}
                      {rev.previousApprovedBy ? ` · Prior approval: ${rev.previousApprovedBy}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
