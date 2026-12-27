import React, { useEffect, useState } from 'react';
import { History, Plus, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { QcAcceptanceCriteria, QcTypeCode, SampleType } from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getTodayDateStr } from '../../utils/operations';
import {
  formatQcCriteriaSummary,
  getDefaultQcSettings,
  getQcFormulaMode,
} from './qcHelpers';

interface QcCriteriaModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingCriteria?: QcAcceptanceCriteria | null;
}

export const QcCriteriaModal: React.FC<QcCriteriaModalProps> = ({
  isOpen,
  onClose,
  editingCriteria,
}) => {
  const {
    qcSettings,
    equipment,
    userProfile,
    saveQcAcceptanceCriteria,
    appendLimsAuditLog,
  } = useApp();

  const settings = qcSettings ?? getDefaultQcSettings(DEFAULT_ORGANIZATION_ID);
  const activeTypes = settings.qcTypes.filter((t) => t.active);

  const [qcType, setQcType] = useState<QcTypeCode>('Blank');
  const [parameterName, setParameterName] = useState('');
  const [siteId, setSiteId] = useState('ALL');
  const [sampleType, setSampleType] = useState<SampleType | 'ALL'>('ALL');
  const [method, setMethod] = useState('');
  const [methodRevision, setMethodRevision] = useState('');
  const [instrumentId, setInstrumentId] = useState('');
  const [unit, setUnit] = useState('ppm');
  const [effectiveDate, setEffectiveDate] = useState(getTodayDateStr());
  const [active, setActive] = useState(true);

  const [maxBlankLimit, setMaxBlankLimit] = useState('');
  const [maxRpdPercent, setMaxRpdPercent] = useState('');
  const [maxAbsDiff, setMaxAbsDiff] = useState('');
  const [nearZeroThreshold, setNearZeroThreshold] = useState('');
  const [recoveryMinPercent, setRecoveryMinPercent] = useState('');
  const [recoveryMaxPercent, setRecoveryMaxPercent] = useState('');
  const [warningRecoveryMinPercent, setWarningRecoveryMinPercent] = useState('');
  const [warningRecoveryMaxPercent, setWarningRecoveryMaxPercent] = useState('');
  const [useCertifiedUncertainty, setUseCertifiedUncertainty] = useState(true);
  const [crmCertificateRef, setCrmCertificateRef] = useState('');
  const [crmExpiryDate, setCrmExpiryDate] = useState('');
  const [minValue, setMinValue] = useState('');
  const [maxValue, setMaxValue] = useState('');
  const [notes, setNotes] = useState('');
  const [revisionReason, setRevisionReason] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setRevisionReason('');
    if (editingCriteria) {
      setQcType(editingCriteria.qcType);
      setParameterName(editingCriteria.parameterName);
      setSiteId(editingCriteria.siteId || 'ALL');
      setSampleType(editingCriteria.sampleType || 'ALL');
      setMethod(editingCriteria.method || '');
      setMethodRevision(editingCriteria.methodRevision || '');
      setInstrumentId(editingCriteria.instrumentId || '');
      setUnit(editingCriteria.unit);
      setEffectiveDate(editingCriteria.effectiveDate);
      setActive(editingCriteria.active);
      setMaxBlankLimit(editingCriteria.maxBlankLimit !== undefined ? String(editingCriteria.maxBlankLimit) : '');
      setMaxRpdPercent(editingCriteria.maxRpdPercent !== undefined ? String(editingCriteria.maxRpdPercent) : '');
      setMaxAbsDiff(editingCriteria.maxAbsDiff !== undefined ? String(editingCriteria.maxAbsDiff) : '');
      setNearZeroThreshold(editingCriteria.nearZeroThreshold !== undefined ? String(editingCriteria.nearZeroThreshold) : '');
      setRecoveryMinPercent(editingCriteria.recoveryMinPercent !== undefined ? String(editingCriteria.recoveryMinPercent) : '');
      setRecoveryMaxPercent(editingCriteria.recoveryMaxPercent !== undefined ? String(editingCriteria.recoveryMaxPercent) : '');
      setWarningRecoveryMinPercent(editingCriteria.warningRecoveryMinPercent !== undefined ? String(editingCriteria.warningRecoveryMinPercent) : '');
      setWarningRecoveryMaxPercent(editingCriteria.warningRecoveryMaxPercent !== undefined ? String(editingCriteria.warningRecoveryMaxPercent) : '');
      setUseCertifiedUncertainty(Boolean(editingCriteria.useCertifiedUncertainty));
      setCrmCertificateRef(editingCriteria.crmCertificateRef || '');
      setCrmExpiryDate(editingCriteria.crmExpiryDate || '');
      setMinValue(editingCriteria.minValue !== undefined ? String(editingCriteria.minValue) : '');
      setMaxValue(editingCriteria.maxValue !== undefined ? String(editingCriteria.maxValue) : '');
      setNotes(editingCriteria.notes || '');
    } else {
      setQcType(activeTypes[0]?.code || 'Blank');
      setParameterName('');
      setSiteId('ALL');
      setSampleType('ALL');
      setMethod('');
      setMethodRevision('');
      setInstrumentId('');
      setUnit('ppm');
      setEffectiveDate(getTodayDateStr());
      setActive(true);
      setMaxBlankLimit('');
      setMaxRpdPercent('');
      setMaxAbsDiff('');
      setNearZeroThreshold('');
      setRecoveryMinPercent('');
      setRecoveryMaxPercent('');
      setWarningRecoveryMinPercent('');
      setWarningRecoveryMaxPercent('');
      setUseCertifiedUncertainty(true);
      setCrmCertificateRef('');
      setCrmExpiryDate('');
      setMinValue('');
      setMaxValue('');
      setNotes('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingCriteria]);

  if (!isOpen) return null;

  const mode = getQcFormulaMode(qcType, settings);
  const parseOpt = (v: string): number | undefined => {
    const t = v.trim();
    if (!t) return undefined;
    const n = Number(t);
    return Number.isFinite(n) ? n : undefined;
  };

  const handleSave = async () => {
    if (!parameterName.trim()) {
      setErrorMsg('Test parameter name is required.');
      return;
    }
    if (!unit.trim()) {
      setErrorMsg('Unit is required.');
      return;
    }
    if (editingCriteria && !revisionReason.trim()) {
      setErrorMsg('A reason for changing existing acceptance criteria is required for version history.');
      return;
    }

    const eq = equipment.find((e) => e.id === instrumentId);
    const now = new Date().toISOString();
    const actor = userProfile?.name || 'WorkHub User';
    const nextVersion = editingCriteria ? editingCriteria.version + 1 : 1;

    const draft: QcAcceptanceCriteria = {
      id: editingCriteria?.id || `QCCR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: siteId.trim() || 'ALL',
      qcType,
      parameterName: parameterName.trim(),
      sampleType,
      method: method.trim() || undefined,
      methodRevision: methodRevision.trim() || undefined,
      instrumentId: instrumentId || undefined,
      instrumentTag: eq?.tagNumber,
      unit: unit.trim(),
      effectiveDate: effectiveDate || getTodayDateStr(),
      version: nextVersion,
      active,
      maxBlankLimit: mode === 'blank' ? parseOpt(maxBlankLimit) : undefined,
      maxContaminationLimit: mode === 'blank' ? parseOpt(maxBlankLimit) : undefined,
      maxRpdPercent: mode === 'duplicate' ? parseOpt(maxRpdPercent) : undefined,
      maxAbsDiff: mode === 'duplicate' ? parseOpt(maxAbsDiff) : undefined,
      nearZeroThreshold: mode === 'duplicate' ? parseOpt(nearZeroThreshold) : undefined,
      recoveryMinPercent:
        mode === 'crm' || mode === 'spike' || mode === 'recovery' ? parseOpt(recoveryMinPercent) : undefined,
      recoveryMaxPercent:
        mode === 'crm' || mode === 'spike' || mode === 'recovery' ? parseOpt(recoveryMaxPercent) : undefined,
      warningRecoveryMinPercent:
        mode === 'crm' || mode === 'spike' || mode === 'recovery' ? parseOpt(warningRecoveryMinPercent) : undefined,
      warningRecoveryMaxPercent:
        mode === 'crm' || mode === 'spike' || mode === 'recovery' ? parseOpt(warningRecoveryMaxPercent) : undefined,
      useCertifiedUncertainty: mode === 'crm' ? useCertifiedUncertainty : undefined,
      crmCertificateRef: mode === 'crm' ? crmCertificateRef.trim() || undefined : undefined,
      crmExpiryDate: mode === 'crm' ? crmExpiryDate || undefined : undefined,
      minValue: mode === 'range' ? parseOpt(minValue) : undefined,
      maxValue: mode === 'range' ? parseOpt(maxValue) : undefined,
      notes: notes.trim() || undefined,
      revisions: [
        ...(editingCriteria?.revisions || []),
        {
          version: nextVersion,
          summary: '',
          changedBy: actor,
          changedAt: now,
          reason: editingCriteria ? revisionReason.trim() : 'Initial acceptance criteria created.',
        },
      ],
      createdBy: editingCriteria?.createdBy || actor,
      createdAt: editingCriteria?.createdAt || now,
      updatedBy: actor,
      updatedAt: now,
    };

    const summary = formatQcCriteriaSummary(draft, mode);
    draft.revisions[draft.revisions.length - 1].summary = summary;

    setIsSaving(true);
    setErrorMsg(null);
    try {
      await saveQcAcceptanceCriteria(draft);
      await appendLimsAuditLog({
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: draft.siteId,
        entityType: 'qc_criteria',
        entityId: draft.id,
        entityLabel: `${draft.qcType} · ${draft.parameterName} (v${draft.version})`,
        action: editingCriteria ? 'UPDATE_QC_CRITERIA' : 'CREATE_QC_CRITERIA',
        actor,
        actorEmail: userProfile?.email,
        newState: summary,
        details: editingCriteria ? revisionReason.trim() : `Effective ${draft.effectiveDate}`,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save acceptance criteria.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
      <div className="flex w-full max-w-2xl max-h-[90vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#12B8A6]/15 text-[#12B8A6]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                {editingCriteria ? `Edit Acceptance Criteria (v${editingCriteria.version} → v${editingCriteria.version + 1})` : 'New QC Acceptance Criteria'}
              </h2>
              <p className="text-[11px] text-[#718096]">
                Configure method-specific QC limits. No universal limits are hardcoded.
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">QC Type *</label>
              <select
                value={qcType}
                onChange={(e) => setQcType(e.target.value)}
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              >
                {activeTypes.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Test Parameter *</label>
              <input
                value={parameterName}
                onChange={(e) => setParameterName(e.target.value)}
                placeholder="e.g. Oil in Water, pH, Conductivity"
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Unit *</label>
              <input
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="e.g. ppm, mg/L, %, pH"
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Effective Date *</label>
              <input
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Method (Optional Scope)</label>
              <input
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                placeholder="e.g. ASTM D4007, ISO 17025 SOP"
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Method Revision</label>
              <input
                value={methodRevision}
                onChange={(e) => setMethodRevision(e.target.value)}
                placeholder="e.g. Rev 2.0"
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Laboratory Site Scope</label>
              <input
                value={siteId}
                onChange={(e) => setSiteId(e.target.value)}
                placeholder="ALL or specific site"
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Instrument Scope (Optional)</label>
              <select
                value={instrumentId}
                onChange={(e) => setInstrumentId(e.target.value)}
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              >
                <option value="">Any Instrument</option>
                {equipment.map((eq) => (
                  <option key={eq.id} value={eq.id}>
                    {eq.tagNumber} — {eq.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#718096] mb-1">Sample Type Scope</label>
              <select
                value={sampleType}
                onChange={(e) => setSampleType(e.target.value as SampleType | 'ALL')}
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              >
                <option value="ALL">All Sample Types</option>
                <option value="Liquid">Liquid</option>
                <option value="Gas">Gas</option>
                <option value="Chemical">Chemical</option>
                <option value="Deposit">Deposit</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2 font-medium text-[#172033] dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F766E]"
                />
                Rule Active
              </label>
            </div>
          </div>

          {/* Formula-Specific Limits */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-3">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#0F766E]">
              Configured Limits — {mode.toUpperCase()} Formula
            </div>

            {mode === 'blank' && (
              <div>
                <label className="block text-[11px] font-medium text-[#718096] mb-1">
                  Maximum Permitted Blank / Contamination Limit ({unit})
                </label>
                <input
                  type="number"
                  step="any"
                  value={maxBlankLimit}
                  onChange={(e) => setMaxBlankLimit(e.target.value)}
                  placeholder="Enter method blank limit"
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                />
              </div>
            )}

            {mode === 'duplicate' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Max RPD (%)</label>
                  <input
                    type="number"
                    step="any"
                    value={maxRpdPercent}
                    onChange={(e) => setMaxRpdPercent(e.target.value)}
                    placeholder="e.g. 20"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Near-Zero Threshold ({unit})</label>
                  <input
                    type="number"
                    step="any"
                    value={nearZeroThreshold}
                    onChange={(e) => setNearZeroThreshold(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Max |Diff| Near Zero ({unit})</label>
                  <input
                    type="number"
                    step="any"
                    value={maxAbsDiff}
                    onChange={(e) => setMaxAbsDiff(e.target.value)}
                    placeholder="Method-specific"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                  />
                </div>
              </div>
            )}

            {(mode === 'crm' || mode === 'spike' || mode === 'recovery') && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">Min Recovery (%)</label>
                    <input
                      type="number"
                      step="any"
                      value={recoveryMinPercent}
                      onChange={(e) => setRecoveryMinPercent(e.target.value)}
                      placeholder="e.g. 85"
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">Max Recovery (%)</label>
                    <input
                      type="number"
                      step="any"
                      value={recoveryMaxPercent}
                      onChange={(e) => setRecoveryMaxPercent(e.target.value)}
                      placeholder="e.g. 115"
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">Warn Low (%)</label>
                    <input
                      type="number"
                      step="any"
                      value={warningRecoveryMinPercent}
                      onChange={(e) => setWarningRecoveryMinPercent(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">Warn High (%)</label>
                    <input
                      type="number"
                      step="any"
                      value={warningRecoveryMaxPercent}
                      onChange={(e) => setWarningRecoveryMaxPercent(e.target.value)}
                      placeholder="Optional"
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                    />
                  </div>
                </div>
                {mode === 'crm' && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-medium text-[#718096] mb-1">CRM Certificate Ref</label>
                      <input
                        value={crmCertificateRef}
                        onChange={(e) => setCrmCertificateRef(e.target.value)}
                        placeholder="Optional ref"
                        className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#718096] mb-1">CRM Expiry Date</label>
                      <input
                        type="date"
                        value={crmExpiryDate}
                        onChange={(e) => setCrmExpiryDate(e.target.value)}
                        className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                      />
                    </div>
                    <label className="inline-flex items-center gap-2 pb-1.5 text-[11px] font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useCertifiedUncertainty}
                        onChange={(e) => setUseCertifiedUncertainty(e.target.checked)}
                        className="rounded border-slate-300 text-[#0F766E]"
                      />
                      Accept within certified ±U
                    </label>
                  </div>
                )}
              </div>
            )}

            {mode === 'range' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Min Value ({unit})</label>
                  <input
                    type="number"
                    step="any"
                    value={minValue}
                    onChange={(e) => setMinValue(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Max Value ({unit})</label>
                  <input
                    type="number"
                    step="any"
                    value={maxValue}
                    onChange={(e) => setMaxValue(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
                  />
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#718096] mb-1">Notes / SOP Reference</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Document source standard or method clause..."
              className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
            />
          </div>

          {editingCriteria && (
            <>
              <div>
                <label className="block text-[11px] font-semibold text-amber-700 dark:text-amber-300 mb-1">
                  Revision Reason (Required) *
                </label>
                <input
                  value={revisionReason}
                  onChange={(e) => setRevisionReason(e.target.value)}
                  placeholder="Why is this acceptance criteria being updated?"
                  className="w-full rounded-lg border border-amber-300 dark:border-amber-600 bg-amber-50/40 dark:bg-amber-950/20 px-3 py-1.5"
                />
              </div>

              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#172033] dark:text-slate-200">
                  <History className="h-3.5 w-3.5 text-[#0F766E]" />
                  Criteria Version History ({editingCriteria.revisions.length})
                </div>
                <div className="space-y-1.5 max-h-32 overflow-y-auto">
                  {[...editingCriteria.revisions].reverse().map((r) => (
                    <div key={r.version} className="text-[11px] rounded bg-slate-50 dark:bg-slate-900/50 px-2.5 py-1.5 border border-[#E5EAF0] dark:border-slate-800">
                      <span className="font-mono font-bold text-[#0F766E]">v{r.version}</span>{' '}
                      <span className="font-medium">{r.summary}</span>
                      <div className="text-[#718096]">
                        {r.reason} · {r.changedBy} · {new Date(r.changedAt).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5 text-xs">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-4 py-2 font-semibold">
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 font-semibold text-white hover:bg-[#0d645d] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {isSaving ? 'Saving...' : editingCriteria ? 'Save New Version' : 'Create Acceptance Criteria'}
          </button>
        </div>
      </div>
    </div>
  );
};
