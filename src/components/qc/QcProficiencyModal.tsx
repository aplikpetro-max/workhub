import React, { useEffect, useMemo, useState } from 'react';
import { Award, Paperclip, ShieldAlert, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FollowUpRecord, QcAttachment, QcProficiencyTestRecord } from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getTodayDateStr } from '../../utils/operations';
import { calculatePtZScore } from './qcHelpers';

interface QcProficiencyModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingPt?: QcProficiencyTestRecord | null;
}

export const QcProficiencyModal: React.FC<QcProficiencyModalProps> = ({
  isOpen,
  onClose,
  editingPt,
}) => {
  const { userProfile, saveQcProficiencyTest, saveFollowUp, appendLimsAuditLog } = useApp();
  const actor = (userProfile?.name || 'WorkHub User').trim();

  const [programName, setProgramName] = useState('');
  const [provider, setProvider] = useState('');
  const [ptSampleId, setPtSampleId] = useState('');
  const [parameterName, setParameterName] = useState('');
  const [method, setMethod] = useState('');
  const [siteId, setSiteId] = useState(userProfile?.facility || 'Main Lab');
  const [submissionDate, setSubmissionDate] = useState(getTodayDateStr());
  const [unit, setUnit] = useState('ppm');
  const [labResult, setLabResult] = useState('');
  const [assignedValue, setAssignedValue] = useState('');
  const [proficiencySd, setProficiencySd] = useState('');
  const [satisfactoryLimit, setSatisfactoryLimit] = useState('2');
  const [questionableLimit, setQuestionableLimit] = useState('3');
  const [providerReportRef, setProviderReportRef] = useState('');
  const [providerEvaluationText, setProviderEvaluationText] = useState('');
  const [correctiveAction, setCorrectiveAction] = useState('');
  const [attachment, setAttachment] = useState<QcAttachment | undefined>();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (editingPt) {
      setProgramName(editingPt.programName);
      setProvider(editingPt.provider);
      setPtSampleId(editingPt.ptSampleId);
      setParameterName(editingPt.parameterName);
      setMethod(editingPt.method);
      setSiteId(editingPt.siteId);
      setSubmissionDate(editingPt.submissionDate);
      setUnit(editingPt.unit);
      setLabResult(editingPt.labResult !== null && editingPt.labResult !== undefined ? String(editingPt.labResult) : '');
      setAssignedValue(editingPt.assignedValue !== null && editingPt.assignedValue !== undefined ? String(editingPt.assignedValue) : '');
      setProficiencySd(editingPt.proficiencySd !== null && editingPt.proficiencySd !== undefined ? String(editingPt.proficiencySd) : '');
      setSatisfactoryLimit(String(editingPt.satisfactoryLimit || 2));
      setQuestionableLimit(String(editingPt.questionableLimit || 3));
      setProviderReportRef(editingPt.providerReportRef || '');
      setProviderEvaluationText(editingPt.providerEvaluationText || '');
      setCorrectiveAction(editingPt.correctiveAction || '');
      setAttachment(editingPt.providerReportAttachment);
    } else {
      setProgramName('');
      setProvider('');
      setPtSampleId('');
      setParameterName('');
      setMethod('');
      setSiteId(userProfile?.facility || 'Main Lab');
      setSubmissionDate(getTodayDateStr());
      setUnit('ppm');
      setLabResult('');
      setAssignedValue('');
      setProficiencySd('');
      setSatisfactoryLimit('2');
      setQuestionableLimit('3');
      setProviderReportRef('');
      setProviderEvaluationText('');
      setCorrectiveAction('');
      setAttachment(undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingPt]);

  const parseOpt = (v: string): number | null => {
    const t = v.trim();
    if (!t) return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  };

  const zEval = useMemo(
    () =>
      calculatePtZScore(
        parseOpt(labResult),
        parseOpt(assignedValue),
        parseOpt(proficiencySd),
        Number(satisfactoryLimit) || 2,
        Number(questionableLimit) || 3
      ),
    [labResult, assignedValue, proficiencySd, satisfactoryLimit, questionableLimit]
  );

  if (!isOpen) return null;

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setErrorMsg('Provider report attachment must be 1 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({
          id: `PTR-${Date.now().toString(36).toUpperCase()}`,
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl: reader.result as string,
          uploadedBy: actor,
          uploadedAt: new Date().toISOString(),
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = async (createCapa = false) => {
    if (!programName.trim() || !provider.trim() || !ptSampleId.trim() || !parameterName.trim()) {
      setErrorMsg('Program, Provider, PT Sample ID, and Parameter are required.');
      return;
    }
    const now = new Date().toISOString();
    let linkedFollowUpId = editingPt?.linkedFollowUpId;
    if (createCapa && !linkedFollowUpId) {
      linkedFollowUpId = `CAPA-PT-${Date.now().toString(36).toUpperCase()}`;
      const fu: FollowUpRecord = {
        id: linkedFollowUpId,
        relatedActivityId: ptSampleId.trim(),
        relatedActivityTitle: `PT Performance: ${programName.trim()}`,
        title: `PT Action: ${ptSampleId.trim()} — ${parameterName.trim()} (${zEval.evaluation})`,
        findingDescription: `Proficiency test z-score: ${zEval.zScore ?? 'N/A'} (${zEval.evaluation}). Provider: ${provider.trim()}.`,
        requiredAction: correctiveAction.trim() || 'Investigate bias/precision discrepancy and verify method calibration.',
        pic: actor,
        department: 'Laboratory QA/QC',
        priority: zEval.evaluation === 'Unsatisfactory' ? 'High' : 'Medium',
        startDate: getTodayDateStr(),
        dueDate: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
        progressPercentage: 0,
        status: 'Open',
        latestUpdate: 'Linked from Inter-Laboratory Proficiency Testing.',
        history: [{ id: `H-${Date.now()}`, timestamp: now, author: actor, note: 'Created from PT evaluation.', progressPercent: 0, newStatus: 'Open' }],
        createdAt: now,
        updatedAt: now,
      };
      await saveFollowUp(fu);
    }

    const rec: QcProficiencyTestRecord = {
      id: editingPt?.id || `QCPT-${Date.now().toString(36).toUpperCase()}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: siteId.trim() || 'Main Lab',
      programName: programName.trim(),
      provider: provider.trim(),
      ptSampleId: ptSampleId.trim(),
      parameterName: parameterName.trim(),
      method: method.trim(),
      assignedAnalyst: editingPt?.assignedAnalyst || actor,
      submissionDate,
      unit: unit.trim(),
      labResult: parseOpt(labResult),
      assignedValue: parseOpt(assignedValue),
      proficiencySd: parseOpt(proficiencySd),
      zScore: zEval.zScore,
      satisfactoryLimit: Number(satisfactoryLimit) || 2,
      questionableLimit: Number(questionableLimit) || 3,
      evaluation: zEval.evaluation,
      providerEvaluationText: providerEvaluationText.trim() || undefined,
      providerReportRef: providerReportRef.trim() || undefined,
      providerReportAttachment: attachment,
      correctiveAction: correctiveAction.trim() || undefined,
      linkedFollowUpId,
      history: [
        ...(editingPt?.history || []),
        {
          id: `PTH-${Date.now().toString(36).toUpperCase()}`,
          action: editingPt ? 'Updated PT Record' : 'Registered PT Program',
          previousStatus: editingPt?.evaluation,
          newStatus: zEval.evaluation,
          note: zEval.zScore !== null ? `z-score = ${zEval.zScore}` : 'Awaiting provider assigned value / σp',
          actor,
          timestamp: now,
        },
      ],
      createdBy: editingPt?.createdBy || actor,
      createdAt: editingPt?.createdAt || now,
      updatedBy: actor,
      updatedAt: now,
    };

    await saveQcProficiencyTest(rec);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: rec.siteId,
      entityType: 'qc_pt',
      entityId: rec.id,
      entityLabel: `${rec.programName} (${rec.ptSampleId})`,
      action: editingPt ? 'UPDATE_PT_RECORD' : 'CREATE_PT_RECORD',
      actor,
      newState: `${rec.evaluation}${rec.zScore !== null ? ` (z=${rec.zScore})` : ''}`,
      details: `Provider: ${rec.provider}`,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
      <div className="flex w-full max-w-2xl max-h-[90vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#12B8A6]/15 text-[#12B8A6]">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                {editingPt ? `PT Record — ${editingPt.ptSampleId}` : 'Register Proficiency Testing (PT)'}
              </h2>
              <p className="text-[11px] text-[#718096]">
                Assigned value and σp must come strictly from the official PT provider report.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#718096] hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-rose-700">{errorMsg}</div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">PT Program Name *</label>
              <input value={programName} onChange={(e) => setProgramName(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">PT Provider *</label>
              <input value={provider} onChange={(e) => setProvider(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">PT Sample ID *</label>
              <input value={ptSampleId} onChange={(e) => setPtSampleId(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Test Parameter *</label>
              <input value={parameterName} onChange={(e) => setParameterName(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Method</label>
              <input value={method} onChange={(e) => setMethod(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Submission Date</label>
              <input type="date" value={submissionDate} onChange={(e) => setSubmissionDate(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
          </div>

          <div className="rounded-xl border border-[#12B8A6]/30 bg-[#12B8A6]/5 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
                Z-Score Evaluation (Provider Data Only)
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                zEval.evaluation === 'Satisfactory'
                  ? 'bg-emerald-100 text-emerald-700'
                  : zEval.evaluation === 'Questionable'
                  ? 'bg-amber-100 text-amber-700'
                  : zEval.evaluation === 'Unsatisfactory'
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-slate-100 text-slate-600'
              }`}>
                {zEval.evaluation}{zEval.zScore !== null ? ` (z = ${zEval.zScore})` : ''}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Lab Result</label>
                <input type="number" step="any" value={labResult} onChange={(e) => setLabResult(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Assigned Value</label>
                <input type="number" step="any" value={assignedValue} onChange={(e) => setAssignedValue(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Provider σp</label>
                <input type="number" step="any" value={proficiencySd} onChange={(e) => setProficiencySd(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Unit</label>
                <input value={unit} onChange={(e) => setUnit(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Satisfactory |z| ≤</label>
                <input type="number" step="any" value={satisfactoryLimit} onChange={(e) => setSatisfactoryLimit(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Questionable |z| ≤</label>
                <input type="number" step="any" value={questionableLimit} onChange={(e) => setQuestionableLimit(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Provider Report Ref</label>
              <input value={providerReportRef} onChange={(e) => setProviderReportRef(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Upload Provider Report (≤ 1 MB)</label>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 font-medium cursor-pointer hover:bg-slate-50">
                <Paperclip className="h-3.5 w-3.5 text-[#0F766E]" />
                {attachment ? attachment.name : 'Choose File'}
                <input type="file" onChange={handleUpload} className="hidden" />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#718096] mb-1">Provider Evaluation Summary</label>
            <input value={providerEvaluationText} onChange={(e) => setProviderEvaluationText(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#718096] mb-1">Corrective Action</label>
            <textarea value={correctiveAction} onChange={(e) => setCorrectiveAction(e.target.value)} rows={2} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
          </div>
        </div>

        <div className="flex flex-wrap justify-between gap-2 border-t border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5 text-xs">
          <div>
            {!editingPt?.linkedFollowUpId && (zEval.evaluation === 'Unsatisfactory' || zEval.evaluation === 'Questionable') && (
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700"
              >
                <ShieldAlert className="h-3.5 w-3.5" /> Save &amp; Create CAPA
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-[#E5EAF0] px-4 py-2 font-semibold">Cancel</button>
            <button type="button" onClick={() => handleSave(false)} className="rounded-lg bg-[#0F766E] px-4 py-2 font-semibold text-white hover:bg-[#0d645d]">Save PT Record</button>
          </div>
        </div>
      </div>
    </div>
  );
};
