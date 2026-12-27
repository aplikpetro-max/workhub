import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Link2,
  Paperclip,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  FollowUpRecord,
  QcApprovalEntry,
  QcAttachment,
  QcBatchRecord,
  QcSampleRecord,
  QcTypeCode,
} from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { allocateNextQcSampleId } from '../../services/db';
import { getTodayDateStr } from '../../utils/operations';
import { generateSignatureRef } from '../analyticalResults/analyticalHelpers';
import {
  evaluateQcSample,
  findMatchingQcCriteria,
  getDefaultQcSettings,
  getQcEvalBadgeClasses,
  getQcFormulaMode,
  getQcWorkflowBadgeClasses,
  QcPermissions,
} from './qcHelpers';

interface QcSampleModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingSample?: QcSampleRecord | null;
  permissions: QcPermissions;
  defaultBatchId?: string;
}

export const QcSampleModal: React.FC<QcSampleModalProps> = ({
  isOpen,
  onClose,
  editingSample,
  permissions,
  defaultBatchId,
}) => {
  const {
    qcSettings,
    qcAcceptanceCriteria,
    qcBatches,
    sampleReceivings,
    testRequests,
    equipment,
    materialInventory,
    userProfile,
    saveQcSample,
    saveQcBatch,
    saveFollowUp,
    appendLimsAuditLog,
  } = useApp();

  const settings = qcSettings ?? getDefaultQcSettings(DEFAULT_ORGANIZATION_ID);
  const activeTypes = settings.qcTypes.filter((t) => t.active);
  const actor = (userProfile?.name || 'WorkHub User').trim();
  const actorEmail = (userProfile?.email || '').trim();

  const [tab, setTab] = useState<'details' | 'evaluation' | 'workflow' | 'failure'>('details');
  const [qcType, setQcType] = useState<QcTypeCode>('Blank');
  const [isStandalone, setIsStandalone] = useState(true);
  const [batchId, setBatchId] = useState('');
  const [parentSampleReceivingId, setParentSampleReceivingId] = useState('');
  const [testRequestId, setTestRequestId] = useState('');
  const [reagentMaterialId, setReagentMaterialId] = useState('');
  const [siteId, setSiteId] = useState(userProfile?.facility || 'Main Lab');
  const [sampleType, setSampleType] = useState('Liquid');
  const [parameterName, setParameterName] = useState('');
  const [method, setMethod] = useState('');
  const [methodRevision, setMethodRevision] = useState('');
  const [instrumentId, setInstrumentId] = useState('');
  const [analysisDate, setAnalysisDate] = useState(getTodayDateStr());
  const [analysisTime, setAnalysisTime] = useState('09:00');
  const [unit, setUnit] = useState('ppm');

  const [measuredValue, setMeasuredValue] = useState('');
  const [referenceValue, setReferenceValue] = useState('');
  const [referenceUnit, setReferenceUnit] = useState('ppm');
  const [duplicateValue1, setDuplicateValue1] = useState('');
  const [duplicateValue2, setDuplicateValue2] = useState('');
  const [certifiedUncertainty, setCertifiedUncertainty] = useState('');
  const [certificateRef, setCertificateRef] = useState('');
  const [crmExpiryDate, setCrmExpiryDate] = useState('');
  const [originalSampleValue, setOriginalSampleValue] = useState('');
  const [spikedSampleValue, setSpikedSampleValue] = useState('');
  const [addedConcentration, setAddedConcentration] = useState('');
  const [addedConcentrationUnit, setAddedConcentrationUnit] = useState('ppm');
  const [dilutionFactor, setDilutionFactor] = useState('1');
  const [remarks, setRemarks] = useState('');
  const [attachments, setAttachments] = useState<QcAttachment[]>([]);

  // Failure / investigation / workflow comments
  const [workflowComment, setWorkflowComment] = useState('');
  const [rootCause, setRootCause] = useState('');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [preventiveAction, setPreventiveAction] = useState('');
  const [exceptionReason, setExceptionReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setTab('details');
    setErrorMsg(null);
    setWorkflowComment('');
    if (editingSample) {
      setQcType(editingSample.qcType);
      setIsStandalone(editingSample.isStandalone);
      setBatchId(editingSample.batchId || '');
      setParentSampleReceivingId(editingSample.parentSampleReceivingId || '');
      setTestRequestId(editingSample.testRequestId || '');
      setReagentMaterialId(editingSample.reagentMaterialId || '');
      setSiteId(editingSample.siteId);
      setSampleType(editingSample.sampleType || 'Liquid');
      setParameterName(editingSample.parameterName);
      setMethod(editingSample.method || '');
      setMethodRevision(editingSample.methodRevision || '');
      setInstrumentId(editingSample.instrumentId || '');
      setAnalysisDate(editingSample.analysisDate);
      setAnalysisTime(editingSample.analysisTime || '09:00');
      setUnit(editingSample.unit);
      setMeasuredValue(editingSample.measuredValue !== null && editingSample.measuredValue !== undefined ? String(editingSample.measuredValue) : '');
      setReferenceValue(editingSample.referenceValue !== null && editingSample.referenceValue !== undefined ? String(editingSample.referenceValue) : '');
      setReferenceUnit(editingSample.referenceUnit || editingSample.unit);
      setDuplicateValue1(editingSample.duplicateValue1 !== null && editingSample.duplicateValue1 !== undefined ? String(editingSample.duplicateValue1) : '');
      setDuplicateValue2(editingSample.duplicateValue2 !== null && editingSample.duplicateValue2 !== undefined ? String(editingSample.duplicateValue2) : '');
      setCertifiedUncertainty(editingSample.certifiedUncertainty !== null && editingSample.certifiedUncertainty !== undefined ? String(editingSample.certifiedUncertainty) : '');
      setCertificateRef(editingSample.certificateRef || '');
      setCrmExpiryDate(editingSample.crmExpiryDate || '');
      setOriginalSampleValue(editingSample.originalSampleValue !== null && editingSample.originalSampleValue !== undefined ? String(editingSample.originalSampleValue) : '');
      setSpikedSampleValue(editingSample.spikedSampleValue !== null && editingSample.spikedSampleValue !== undefined ? String(editingSample.spikedSampleValue) : '');
      setAddedConcentration(editingSample.addedConcentration !== null && editingSample.addedConcentration !== undefined ? String(editingSample.addedConcentration) : '');
      setAddedConcentrationUnit(editingSample.addedConcentrationUnit || editingSample.unit);
      setDilutionFactor(String(editingSample.dilutionFactor || 1));
      setRemarks(editingSample.remarks || '');
      setAttachments(editingSample.attachments || []);
      setRootCause(editingSample.rootCause || '');
      setCorrectiveAction(editingSample.correctiveAction || '');
      setPreventiveAction(editingSample.preventiveAction || '');
      setExceptionReason(editingSample.exceptionReason || '');
    } else {
      const defType = activeTypes[0]?.code || 'Blank';
      setQcType(defType);
      setIsStandalone(!defaultBatchId);
      setBatchId(defaultBatchId || '');
      setParentSampleReceivingId('');
      setTestRequestId('');
      setReagentMaterialId('');
      setSiteId(userProfile?.facility || 'Main Lab');
      setSampleType('Liquid');
      setParameterName('');
      setMethod('');
      setMethodRevision('');
      setInstrumentId('');
      setAnalysisDate(getTodayDateStr());
      setAnalysisTime('09:00');
      setUnit('ppm');
      setMeasuredValue('');
      setReferenceValue('');
      setReferenceUnit('ppm');
      setDuplicateValue1('');
      setDuplicateValue2('');
      setCertifiedUncertainty('');
      setCertificateRef('');
      setCrmExpiryDate('');
      setOriginalSampleValue('');
      setSpikedSampleValue('');
      setAddedConcentration('');
      setAddedConcentrationUnit('ppm');
      setDilutionFactor('1');
      setRemarks('');
      setAttachments([]);
      setRootCause('');
      setCorrectiveAction('');
      setPreventiveAction('');
      setExceptionReason('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingSample, defaultBatchId]);

  const parseOpt = (v: string): number | null => {
    const t = v.trim();
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };

  const mode = getQcFormulaMode(qcType, settings);
  const selectedEquipment = equipment.find((e) => e.id === instrumentId);

  const previewEvaluation = useMemo(() => {
    const draftInput = {
      qcType,
      parameterName: parameterName.trim(),
      sampleType,
      method: method.trim(),
      methodRevision: methodRevision.trim(),
      instrumentId: instrumentId || undefined,
      siteId,
      analysisDate,
      unit: unit.trim() || 'ppm',
      measuredValue: parseOpt(measuredValue),
      referenceValue: parseOpt(referenceValue),
      referenceUnit: referenceUnit.trim() || unit.trim() || 'ppm',
      duplicateValue1: parseOpt(duplicateValue1),
      duplicateValue2: parseOpt(duplicateValue2),
      certifiedUncertainty: parseOpt(certifiedUncertainty),
      crmExpiryDate: crmExpiryDate || undefined,
      originalSampleValue: parseOpt(originalSampleValue),
      spikedSampleValue: parseOpt(spikedSampleValue),
      addedConcentration: parseOpt(addedConcentration),
      addedConcentrationUnit: addedConcentrationUnit.trim() || unit.trim() || 'ppm',
      dilutionFactor: Number(dilutionFactor) > 0 ? Number(dilutionFactor) : 1,
    };
    const matched = parameterName.trim()
      ? findMatchingQcCriteria(draftInput, qcAcceptanceCriteria)
      : undefined;
    const result = evaluateQcSample(draftInput, matched, settings, actor);
    return { matched, result };
  }, [
    qcType, parameterName, sampleType, method, methodRevision, instrumentId,
    siteId, analysisDate, unit, measuredValue, referenceValue, referenceUnit,
    duplicateValue1, duplicateValue2, certifiedUncertainty, crmExpiryDate,
    originalSampleValue, spikedSampleValue, addedConcentration, addedConcentrationUnit,
    dilutionFactor, qcAcceptanceCriteria, settings, actor,
  ]);

  if (!isOpen) return null;

  const isSameAsCreator =
    Boolean(editingSample) &&
    settings.requireSelfApprovalBlock &&
    ((editingSample?.analystEmail && actorEmail && editingSample.analystEmail.toLowerCase() === actorEmail.toLowerCase()) ||
      editingSample?.analyst.toLowerCase() === actor.toLowerCase());

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setErrorMsg('Attachment must be 1 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachments((prev) => [
          ...prev,
          {
            id: `QCA-${Date.now().toString(36).toUpperCase()}`,
            name: file.name,
            type: file.type,
            size: file.size,
            dataUrl: reader.result as string,
            uploadedBy: actor,
            uploadedAt: new Date().toISOString(),
          },
        ]);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const persistSample = async (
    nextWorkflowStatus?: QcSampleRecord['workflowStatus'],
    approvalEntry?: QcApprovalEntry,
    extraOverrides?: Partial<QcSampleRecord>
  ) => {
    if (!parameterName.trim()) {
      setErrorMsg('Test parameter is required.');
      return null;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const now = new Date().toISOString();
      const parentSr = sampleReceivings.find((s) => s.id === parentSampleReceivingId);
      const linkedTr = testRequests.find((t) => t.id === testRequestId);
      const linkedBatch = qcBatches.find((b) => b.id === batchId);
      const linkedReagent = materialInventory.find((m) => m.id === reagentMaterialId);

      const qcId = editingSample?.qcId || (await allocateNextQcSampleId(DEFAULT_ORGANIZATION_ID));
      const id = editingSample?.id || `QCS-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

      const { matched, result } = previewEvaluation;
      const isFailure = result.status === 'FAIL';

      const record: QcSampleRecord = {
        id,
        qcId,
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: siteId.trim() || 'Main Lab',
        qcType,
        isStandalone,
        batchId: linkedBatch?.id,
        batchNo: linkedBatch?.batchNo,
        parentSampleReceivingId: parentSr?.id,
        parentSampleId: parentSr?.sampleId,
        parentSamplingPointId: parentSr?.linkedSamplingPointId,
        sampleType: parentSr?.sampleType || sampleType,
        testRequestId: linkedTr?.id,
        testRequestNo: linkedTr?.requestNo,
        reagentMaterialId: linkedReagent?.id,
        reagentName: linkedReagent?.material,
        reagentLot: linkedReagent?.batchOrLot,
        parameterName: parameterName.trim(),
        method: method.trim() || 'Unspecified Method',
        methodRevision: methodRevision.trim() || undefined,
        analyst: editingSample?.analyst || actor,
        analystEmail: editingSample?.analystEmail || actorEmail || undefined,
        instrumentId: selectedEquipment?.id,
        instrumentTag: selectedEquipment?.tagNumber,
        instrumentName: selectedEquipment?.name,
        calibrationStatusAtTest: selectedEquipment?.calibrationStatus,
        analysisDate,
        analysisTime,
        referenceValue: parseOpt(referenceValue),
        referenceUnit: referenceUnit.trim() || unit.trim(),
        measuredValue: parseOpt(measuredValue),
        unit: unit.trim(),
        duplicateValue1: parseOpt(duplicateValue1),
        duplicateValue2: parseOpt(duplicateValue2),
        certifiedUncertainty: parseOpt(certifiedUncertainty),
        certificateRef: certificateRef.trim() || undefined,
        crmExpiryDate: crmExpiryDate || undefined,
        originalSampleValue: parseOpt(originalSampleValue),
        spikedSampleValue: parseOpt(spikedSampleValue),
        addedConcentration: parseOpt(addedConcentration),
        addedConcentrationUnit: addedConcentrationUnit.trim() || unit.trim(),
        dilutionFactor: Number(dilutionFactor) > 0 ? Number(dilutionFactor) : 1,
        absoluteDiff: result.absoluteDiff,
        rpdPercent: result.rpdPercent,
        recoveryPercent: result.recoveryPercent,
        criteriaId: matched?.id,
        criteriaSummary: result.criteriaSummary,
        evaluation: result.status,
        evaluationReason: result.reason,
        evaluationHistory: [
          ...(editingSample?.evaluationHistory || []),
          result.evaluationRecord,
        ],
        workflowStatus: nextWorkflowStatus ?? editingSample?.workflowStatus ?? 'Draft',
        version: editingSample ? editingSample.version + 1 : 1,
        approvalHistory: approvalEntry
          ? [...(editingSample?.approvalHistory || []), approvalEntry]
          : editingSample?.approvalHistory || [],
        remarks: remarks.trim() || undefined,
        attachments,
        isFlaggedFailure: editingSample?.isFlaggedFailure || isFailure,
        linkedFollowUpId: editingSample?.linkedFollowUpId,
        rootCause: rootCause.trim() || undefined,
        correctiveAction: correctiveAction.trim() || undefined,
        preventiveAction: preventiveAction.trim() || undefined,
        retestRequested: editingSample?.retestRequested,
        retestQcSampleId: editingSample?.retestQcSampleId,
        exceptionApprovedBy: editingSample?.exceptionApprovedBy,
        exceptionApprovedAt: editingSample?.exceptionApprovedAt,
        exceptionReason: exceptionReason.trim() || editingSample?.exceptionReason,
        createdBy: editingSample?.createdBy || actor,
        createdAt: editingSample?.createdAt || now,
        updatedBy: actor,
        updatedAt: now,
        ...extraOverrides,
      };

      await saveQcSample(record);

      // Update associated batch links & auto-hold policy on QC failure
      if (linkedBatch) {
        const hasLink = linkedBatch.associatedQcSampleIds.includes(record.id);
        const shouldHold =
          isFailure &&
          settings.autoHoldBatchOnQcFail &&
          linkedBatch.status !== 'On Hold' &&
          linkedBatch.status !== 'Released' &&
          linkedBatch.status !== 'Closed';

        if (!hasLink || shouldHold) {
          const nextBatch: QcBatchRecord = {
            ...linkedBatch,
            associatedQcSampleIds: hasLink
              ? linkedBatch.associatedQcSampleIds
              : [...linkedBatch.associatedQcSampleIds, record.id],
            status: shouldHold ? 'On Hold' : linkedBatch.status,
            releaseStatus: shouldHold ? 'On Hold' : linkedBatch.releaseStatus,
            holdReason: shouldHold
              ? `Auto-hold triggered by failed QC sample ${record.qcId} (${record.qcType}: ${record.parameterName}).`
              : linkedBatch.holdReason,
            heldAt: shouldHold ? now : linkedBatch.heldAt,
            updatedBy: actor,
            updatedAt: now,
          };
          await saveQcBatch(nextBatch);
        }
      }

      await appendLimsAuditLog({
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: record.siteId,
        entityType: 'qc_sample',
        entityId: record.id,
        entityLabel: `${record.qcId} (${record.qcType})`,
        action: approvalEntry ? `QC_${approvalEntry.decision.toUpperCase().replace(/\s+/g, '_')}` : editingSample ? 'UPDATE_QC_SAMPLE' : 'CREATE_QC_SAMPLE',
        actor,
        actorEmail: actorEmail || undefined,
        previousState: editingSample?.workflowStatus,
        newState: `${record.evaluation} · ${record.workflowStatus}`,
        details: result.reason,
        signatureRef: approvalEntry?.signatureRef,
      });

      return record;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save QC sample.');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateDeviation = async () => {
    if (!editingSample) {
      setErrorMsg('Save the QC sample first before creating a linked Deviation & CAPA.');
      return;
    }
    const now = new Date().toISOString();
    const due = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
    const fuId = `CAPA-QC-${Date.now().toString(36).toUpperCase()}`;
    const followUp: FollowUpRecord = {
      id: fuId,
      relatedActivityId: editingSample.qcId,
      relatedActivityTitle: `QC Failure: ${editingSample.qcId} (${editingSample.qcType})`,
      title: `QC Deviation: ${editingSample.qcId} — ${editingSample.parameterName} (${editingSample.qcType})`,
      findingDescription: editingSample.evaluationReason || 'QC acceptance criteria failed.',
      requiredAction: correctiveAction.trim() || 'Investigate root cause, assess impacted batch/samples, retest if required, and request Laboratory Manager release.',
      pic: editingSample.analyst || actor,
      department: 'Laboratory QA/QC',
      priority: 'High',
      startDate: getTodayDateStr(),
      dueDate: due,
      progressPercentage: 0,
      status: 'Open',
      latestUpdate: `Linked from QC Management (${editingSample.qcId}).`,
      history: [
        {
          id: `H-${Date.now()}`,
          timestamp: now,
          author: actor,
          note: `Deviation & CAPA initiated for failed QC ${editingSample.qcId}.`,
          progressPercent: 0,
          newStatus: 'Open',
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    await saveFollowUp(followUp);
    await persistSample(undefined, undefined, { linkedFollowUpId: fuId, isFlaggedFailure: true });
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: editingSample.siteId,
      entityType: 'qc_sample',
      entityId: editingSample.id,
      entityLabel: editingSample.qcId,
      action: 'CREATE_QC_DEVIATION_CAPA',
      actor,
      details: `Linked Action Tracker / CAPA record ${fuId}.`,
    });
    onClose();
  };

  const handleWorkflowAction = async (
    role: QcApprovalEntry['role'],
    decision: QcApprovalEntry['decision'],
    targetStatus: QcSampleRecord['workflowStatus']
  ) => {
    if ((role === 'Reviewer' || role === 'Laboratory Manager') && isSameAsCreator) {
      setErrorMsg('Segregation of duties: the analyst who created this QC sample cannot self-review or self-approve it.');
      return;
    }
    if (decision === 'Exception Approved' && !exceptionReason.trim()) {
      setErrorMsg('Provide an exception justification before approving an exception.');
      return;
    }
    const entry: QcApprovalEntry = {
      id: `QCAPR-${Date.now().toString(36).toUpperCase()}`,
      role,
      decision,
      actor,
      actorEmail: actorEmail || undefined,
      comments: workflowComment.trim() || `${decision} by ${role}`,
      version: editingSample ? editingSample.version + 1 : 1,
      signatureRef: generateSignatureRef(role === 'Analyst' ? 'SUB' : role === 'Reviewer' ? 'REV' : 'APR'),
      timestamp: new Date().toISOString(),
    };
    const saved = await persistSample(
      targetStatus,
      entry,
      decision === 'Exception Approved'
        ? {
            exceptionApprovedBy: actor,
            exceptionApprovedAt: new Date().toISOString(),
            exceptionReason: exceptionReason.trim(),
          }
        : undefined
    );
    if (saved) onClose();
  };

  const { matched, result } = previewEvaluation;
  const calibrationOverdue = selectedEquipment?.calibrationStatus === 'Overdue';
  const isApproved = editingSample?.workflowStatus === 'Approved';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
      <div className="flex w-full max-w-4xl max-h-[92vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#12B8A6]/15 text-[#12B8A6]">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-[#172033] dark:text-white truncate">
                  {editingSample ? `${editingSample.qcId} — ${editingSample.qcType}` : 'Register QC Sample'}
                </h2>
                <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${getQcEvalBadgeClasses(result.status)}`}>
                  {result.status}
                </span>
                {editingSample && (
                  <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getQcWorkflowBadgeClasses(editingSample.workflowStatus)}`}>
                    {editingSample.workflowStatus} · v{editingSample.version}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#718096]">
                {matched ? `Matched criteria: ${matched.qcType} v${matched.version} (${result.criteriaSummary})` : 'No matching acceptance criteria configured yet'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex border-b border-[#E5EAF0] dark:border-slate-800 px-5 gap-4 text-xs overflow-x-auto">
          {([
            ['details', 'Measurement & Links'],
            ['evaluation', `Evaluation Log (${editingSample?.evaluationHistory.length || 0})`],
            ['workflow', `Approval Workflow (${editingSample?.approvalHistory.length || 0})`],
            ['failure', 'Failure / CAPA'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`py-2.5 border-b-2 font-semibold whitespace-nowrap transition-colors ${
                tab === key
                  ? 'border-[#0F766E] text-[#0F766E] dark:text-[#21C7B7]'
                  : 'border-transparent text-[#718096] hover:text-[#172033] dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {calibrationOverdue && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 flex items-center gap-2 text-amber-800 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>Instrument <strong>{selectedEquipment?.tagNumber}</strong> has <strong>Overdue</strong> calibration status.</span>
            </div>
          )}

          {tab === 'details' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">QC Type *</label>
                  <select
                    value={qcType}
                    onChange={(e) => setQcType(e.target.value)}
                    disabled={isApproved}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  >
                    {activeTypes.map((t) => (
                      <option key={t.code} value={t.code}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Test Parameter *</label>
                  <input
                    value={parameterName}
                    onChange={(e) => setParameterName(e.target.value)}
                    disabled={isApproved}
                    placeholder="e.g. Oil in Water, pH"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Unit *</label>
                  <input
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    disabled={isApproved}
                    placeholder="e.g. ppm, mg/L, %"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Method</label>
                  <input
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    placeholder="e.g. ASTM D4007"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Method Revision</label>
                  <input
                    value={methodRevision}
                    onChange={(e) => setMethodRevision(e.target.value)}
                    placeholder="e.g. Rev 1.0"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Site</label>
                  <input
                    value={siteId}
                    onChange={(e) => setSiteId(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Analysis Date</label>
                  <input
                    type="date"
                    value={analysisDate}
                    onChange={(e) => setAnalysisDate(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Analysis Time</label>
                  <input
                    type="time"
                    value={analysisTime}
                    onChange={(e) => setAnalysisTime(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Instrument (Existing Registry)</label>
                  <select
                    value={instrumentId}
                    onChange={(e) => setInstrumentId(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  >
                    <option value="">Select instrument...</option>
                    {equipment.map((eq) => (
                      <option key={eq.id} value={eq.id}>
                        {eq.tagNumber} — {eq.name} ({eq.calibrationStatus || 'No cal'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Links */}
              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200 inline-flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5 text-[#0F766E]" />
                    Batch, Sample &amp; Reagent Links (No Duplicates)
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isStandalone}
                      onChange={(e) => setIsStandalone(e.target.checked)}
                      className="rounded border-slate-300 text-[#0F766E]"
                    />
                    Standalone QC (no customer sample required)
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#718096] mb-1">QC Batch</label>
                    <select
                      value={batchId}
                      onChange={(e) => setBatchId(e.target.value)}
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                    >
                      <option value="">Unbatched</option>
                      {qcBatches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.batchNo} ({b.status})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#718096] mb-1">Parent Sample</label>
                    <select
                      value={parentSampleReceivingId}
                      onChange={(e) => {
                        setParentSampleReceivingId(e.target.value);
                        if (e.target.value) setIsStandalone(false);
                      }}
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                    >
                      <option value="">None / Standalone</option>
                      {sampleReceivings.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.sampleId} ({s.sampleType})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#718096] mb-1">Test Request</label>
                    <select
                      value={testRequestId}
                      onChange={(e) => setTestRequestId(e.target.value)}
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                    >
                      <option value="">None</option>
                      {testRequests.map((tr) => (
                        <option key={tr.id} value={tr.id}>
                          {tr.requestNo} — {tr.sampleId}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#718096] mb-1">Standard / Reagent Lot</label>
                    <select
                      value={reagentMaterialId}
                      onChange={(e) => setReagentMaterialId(e.target.value)}
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                    >
                      <option value="">None</option>
                      {materialInventory.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.material}{m.batchOrLot ? ` (${m.batchOrLot})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Dynamic Formula Inputs */}
              <div className="rounded-xl border border-[#12B8A6]/30 bg-[#12B8A6]/5 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                    Measurement Inputs — {mode.toUpperCase()} Calculation
                  </span>
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${getQcEvalBadgeClasses(result.status)}`}>
                    {result.status}
                  </span>
                </div>

                {(mode === 'blank' || mode === 'range') && (
                  <div className="max-w-xs">
                    <label className="block text-[11px] text-[#718096] mb-1">Measured Value ({unit}) *</label>
                    <input
                      type="number"
                      step="any"
                      value={measuredValue}
                      onChange={(e) => setMeasuredValue(e.target.value)}
                      disabled={isApproved}
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                    />
                  </div>
                )}

                {mode === 'duplicate' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#718096] mb-1">Duplicate Result 1 (X1)</label>
                      <input type="number" step="any" value={duplicateValue1} onChange={(e) => setDuplicateValue1(e.target.value)} disabled={isApproved} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#718096] mb-1">Duplicate Result 2 (X2)</label>
                      <input type="number" step="any" value={duplicateValue2} onChange={(e) => setDuplicateValue2(e.target.value)} disabled={isApproved} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono" />
                    </div>
                    <div className="rounded-lg bg-white dark:bg-slate-900 border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 flex flex-col justify-center">
                      <span className="text-[10px] text-[#718096]">Calculated |Diff| / RPD</span>
                      <span className="font-mono font-bold text-[#172033] dark:text-white">
                        {result.absoluteDiff ?? '-'} {unit} · {result.rpdPercent !== null ? `${result.rpdPercent}%` : '-'}
                      </span>
                    </div>
                  </div>
                )}

                {(mode === 'crm' || mode === 'recovery') && (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#718096] mb-1">Reference / Certified Value</label>
                      <input type="number" step="any" value={referenceValue} onChange={(e) => setReferenceValue(e.target.value)} disabled={isApproved} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#718096] mb-1">Reference Unit</label>
                      <input value={referenceUnit} onChange={(e) => setReferenceUnit(e.target.value)} disabled={isApproved} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#718096] mb-1">Measured Value ({unit})</label>
                      <input type="number" step="any" value={measuredValue} onChange={(e) => setMeasuredValue(e.target.value)} disabled={isApproved} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono" />
                    </div>
                    <div className="rounded-lg bg-white dark:bg-slate-900 border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 flex flex-col justify-center">
                      <span className="text-[10px] text-[#718096]">Calculated Recovery</span>
                      <span className="font-mono font-bold text-[#172033] dark:text-white">
                        {result.recoveryPercent !== null ? `${result.recoveryPercent}%` : '-'}
                      </span>
                    </div>
                    {mode === 'crm' && (
                      <>
                        <div>
                          <label className="block text-[11px] text-[#718096] mb-1">Certified ±Uncertainty</label>
                          <input type="number" step="any" value={certifiedUncertainty} onChange={(e) => setCertifiedUncertainty(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono" />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#718096] mb-1">Certificate Reference</label>
                          <input value={certificateRef} onChange={(e) => setCertificateRef(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#718096] mb-1">CRM Expiry Date</label>
                          <input type="date" value={crmExpiryDate} onChange={(e) => setCrmExpiryDate(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
                        </div>
                      </>
                    )}
                  </div>
                )}

                {mode === 'spike' && (
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#718096] mb-1">Original Result</label>
                      <input type="number" step="any" value={originalSampleValue} onChange={(e) => setOriginalSampleValue(e.target.value)} disabled={isApproved} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#718096] mb-1">Spiked Result</label>
                      <input type="number" step="any" value={spikedSampleValue} onChange={(e) => setSpikedSampleValue(e.target.value)} disabled={isApproved} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#718096] mb-1">Added Conc.</label>
                      <input type="number" step="any" value={addedConcentration} onChange={(e) => setAddedConcentration(e.target.value)} disabled={isApproved} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#718096] mb-1">Dilution Factor</label>
                      <input type="number" step="any" min="0.001" value={dilutionFactor} onChange={(e) => setDilutionFactor(e.target.value)} disabled={isApproved} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
                    </div>
                    <div className="rounded-lg bg-white dark:bg-slate-900 border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 flex flex-col justify-center">
                      <span className="text-[10px] text-[#718096]">Spike Recovery</span>
                      <span className="font-mono font-bold text-[#172033] dark:text-white">
                        {result.recoveryPercent !== null ? `${result.recoveryPercent}%` : '-'}
                      </span>
                    </div>
                  </div>
                )}

                <div className="text-[11px] text-[#4A5568] dark:text-slate-300 bg-white/80 dark:bg-slate-900/60 rounded-lg px-3 py-2 border border-[#E5EAF0] dark:border-slate-800">
                  <strong>Live Evaluation Note:</strong> {result.reason}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Remarks</label>
                  <textarea
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    rows={2}
                    placeholder="Analyst notes or observations..."
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Supporting Evidence (max 1 MB)</label>
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Paperclip className="h-3.5 w-3.5 text-[#0F766E]" />
                    Attach File
                    <input type="file" onChange={handleFileUpload} className="hidden" />
                  </label>
                  {attachments.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {attachments.map((a) => (
                        <div key={a.id} className="flex items-center justify-between text-[11px] bg-slate-50 dark:bg-slate-900 px-2 py-1 rounded border border-[#E5EAF0] dark:border-slate-800">
                          <span className="truncate">{a.name}</span>
                          <span className="text-[#718096] shrink-0 ml-2">{Math.ceil(a.size / 1024)} KB</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {tab === 'evaluation' && (
            <div className="space-y-2.5">
              {(editingSample?.evaluationHistory || []).length === 0 ? (
                <p className="text-center py-8 text-[#718096]">Save this QC record to capture its immutable evaluation history.</p>
              ) : (
                [...(editingSample?.evaluationHistory || [])].reverse().map((ev) => (
                  <div key={ev.id} className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-3 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${getQcEvalBadgeClasses(ev.status)}`}>
                        {ev.status}
                      </span>
                      <span className="text-[10px] font-mono text-[#718096]">
                        {ev.ruleVersion} · {new Date(ev.evaluatedAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#172033] dark:text-slate-200">{ev.reason}</p>
                    <p className="text-[10px] text-[#718096]">
                      Evaluated by: {ev.evaluatedBy} · Inputs: {JSON.stringify(ev.inputValues)}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'workflow' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                  3-Tier Approval Workflow: Analyst → Reviewer → Laboratory Manager
                </div>
                <textarea
                  value={workflowComment}
                  onChange={(e) => setWorkflowComment(e.target.value)}
                  rows={2}
                  placeholder="Comments / verification notes for this decision..."
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                />
                {isSameAsCreator && (
                  <div className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    Segregation of duties active: you cannot self-review or self-approve a QC sample you entered.
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  {permissions.canSubmit && (!editingSample || editingSample.workflowStatus === 'Draft' || editingSample.workflowStatus === 'Revision Required') && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleWorkflowAction('Analyst', 'Submitted', 'Submitted')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#3986D8] px-3 py-1.5 text-white font-semibold hover:bg-sky-700 disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Submit (Analyst)
                    </button>
                  )}
                  {permissions.canReview && editingSample && editingSample.workflowStatus === 'Submitted' && (
                    <>
                      <button
                        type="button"
                        disabled={isSaving || isSameAsCreator}
                        onClick={() => handleWorkflowAction('Reviewer', 'Reviewed', 'Reviewed')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-white font-semibold hover:bg-[#0d645d] disabled:opacity-40"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Verify &amp; Review
                      </button>
                      <button
                        type="button"
                        disabled={isSaving || isSameAsCreator}
                        onClick={() => handleWorkflowAction('Reviewer', 'Revision Required', 'Revision Required')}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 px-3 py-1.5 text-amber-700 dark:text-amber-300 font-semibold hover:bg-amber-50 disabled:opacity-40"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Return for Revision
                      </button>
                    </>
                  )}
                  {permissions.canApprove && editingSample && (editingSample.workflowStatus === 'Reviewed' || editingSample.workflowStatus === 'Submitted') && (
                    <>
                      <button
                        type="button"
                        disabled={isSaving || isSameAsCreator}
                        onClick={() => handleWorkflowAction('Laboratory Manager', 'Approved', 'Approved')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-white font-semibold hover:bg-emerald-700 disabled:opacity-40"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" /> Approve (Lab Manager)
                      </button>
                      <button
                        type="button"
                        disabled={isSaving || isSameAsCreator}
                        onClick={() => handleWorkflowAction('Laboratory Manager', 'Rejected', 'Rejected')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-white font-semibold hover:bg-rose-700 disabled:opacity-40"
                      >
                        Reject
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                {(editingSample?.approvalHistory || []).map((a) => (
                  <div key={a.id} className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 p-3 flex flex-wrap justify-between gap-2">
                    <div>
                      <div className="font-bold text-[#172033] dark:text-white">
                        {a.decision} <span className="text-[#718096] font-normal">({a.role} · v{a.version})</span>
                      </div>
                      <div className="text-[11px] text-[#718096]">{a.comments}</div>
                    </div>
                    <div className="text-right text-[10px] font-mono text-[#718096]">
                      <div>{a.actor} · {a.signatureRef}</div>
                      <div>{new Date(a.timestamp).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'failure' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Root Cause Analysis</label>
                  <textarea value={rootCause} onChange={(e) => setRootCause(e.target.value)} rows={3} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Corrective Action</label>
                  <textarea value={correctiveAction} onChange={(e) => setCorrectiveAction(e.target.value)} rows={3} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Preventive Action</label>
                  <textarea value={preventiveAction} onChange={(e) => setPreventiveAction(e.target.value)} rows={2} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
                </div>
              </div>

              {editingSample?.linkedFollowUpId ? (
                <div className="rounded-lg border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 px-3 py-2 text-sky-800 dark:text-sky-200 text-[11px]">
                  Linked Deviation &amp; CAPA (Action Tracker): <strong className="font-mono">{editingSample.linkedFollowUpId}</strong>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleCreateDeviation}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
                >
                  <ShieldAlert className="h-4 w-4" />
                  Create Deviation &amp; CAPA in Action Tracker
                </button>
              )}

              {permissions.canApprove && (result.status === 'FAIL' || editingSample?.isFlaggedFailure) && (
                <div className="rounded-xl border border-amber-300 bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-2">
                  <div className="text-[11px] font-bold text-amber-800 dark:text-amber-200">
                    Laboratory Manager Exception Approval
                  </div>
                  <input
                    value={exceptionReason}
                    onChange={(e) => setExceptionReason(e.target.value)}
                    placeholder="Document justification for accepting exception..."
                    className="w-full rounded-lg border border-amber-300 bg-white dark:bg-slate-900 px-3 py-1.5"
                  />
                  <button
                    type="button"
                    disabled={isSaving || isSameAsCreator}
                    onClick={() => handleWorkflowAction('Laboratory Manager', 'Exception Approved', 'Approved')}
                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-white font-semibold hover:bg-amber-700 disabled:opacity-40"
                  >
                    Authorize QC Exception
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5 text-xs">
          <span className="text-[11px] text-[#718096]">
            {editingSample ? `Failed QC results are preserved permanently for auditability.` : 'Evaluation runs dynamically against configured acceptance criteria.'}
          </span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-4 py-2 font-semibold">
              Close
            </button>
            {!isApproved && (
              <button
                type="button"
                disabled={isSaving}
                onClick={async () => {
                  const saved = await persistSample();
                  if (saved) onClose();
                }}
                className="rounded-lg bg-[#0F766E] px-4 py-2 font-semibold text-white hover:bg-[#0d645d] disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : editingSample ? 'Save & Re-Evaluate' : 'Save QC Sample'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
