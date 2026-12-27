import React, { useState, useEffect, useRef } from 'react';
import { CheckCircle2, ImagePlus, Settings, Trash2, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CoaResetRule, CoaTemplateSettings } from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getDefaultCoaSettings, previewCoaNumberFormat } from './coaHelpers';

interface CoaSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  canManage: boolean;
}

export const CoaSettingsModal: React.FC<CoaSettingsModalProps> = ({
  isOpen,
  onClose,
  canManage,
}) => {
  const { coaSettings, userProfile, saveCoaTemplateSettings, appendLimsAuditLog } = useApp();
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<CoaTemplateSettings>(() =>
    getDefaultCoaSettings(
      DEFAULT_ORGANIZATION_ID,
      userProfile?.company || 'WorkHub Laboratory',
      userProfile?.facility || 'Main Testing Laboratory',
      userProfile?.email || ''
    )
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setForm(
      coaSettings ??
        getDefaultCoaSettings(
          DEFAULT_ORGANIZATION_ID,
          userProfile?.company || 'WorkHub Laboratory',
          userProfile?.facility || 'Main Testing Laboratory',
          userProfile?.email || ''
        )
    );
    setFeedback(null);
    setErrorMsg(null);
  }, [isOpen, coaSettings, userProfile]);

  if (!isOpen) return null;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setErrorMsg('Logo image must be 512 KB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, companyLogoDataUrl: String(reader.result || '') }));
      setErrorMsg(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    const updated: CoaTemplateSettings = {
      ...form,
      organizationId: DEFAULT_ORGANIZATION_ID,
      updatedBy: userProfile?.name || 'Administrator',
      updatedAt: new Date().toISOString(),
    };
    await saveCoaTemplateSettings(updated);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: updated.numbering.siteCode,
      entityType: 'coa_settings',
      entityId: DEFAULT_ORGANIZATION_ID,
      entityLabel: updated.organizationName,
      action: 'UPDATE_COA_SETTINGS',
      actor: userProfile?.name || 'Administrator',
      actorEmail: userProfile?.email,
      details: `Updated COA template & numbering (${previewCoaNumberFormat(updated.numbering)}).`,
    });
    setFeedback('COA template and numbering settings saved.');
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const livePreview = previewCoaNumberFormat(form.numbering, 1);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
      <div className="flex w-full max-w-4xl max-h-[90vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#12B8A6]/15 text-[#12B8A6]">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                COA Template &amp; Numbering Settings
              </h2>
              <p className="text-[11px] text-[#718096]">
                Per-organization branding, sequential numbering rules, headers/footers, and display options.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {feedback && (
            <div className="flex items-center gap-2 rounded-lg border border-[#16A085]/35 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}
          {errorMsg && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {/* Company Branding */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#21C7B7]">
              1. Company &amp; Laboratory Branding
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Organization Name *</label>
                <input
                  required
                  disabled={!canManage}
                  value={form.organizationName}
                  onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Laboratory Name *</label>
                <input
                  required
                  disabled={!canManage}
                  value={form.laboratoryName}
                  onChange={(e) => setForm({ ...form, laboratoryName: e.target.value })}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-[#718096] mb-1">Address</label>
                <input
                  disabled={!canManage}
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Contact Email</label>
                <input
                  disabled={!canManage}
                  value={form.contactEmail}
                  onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Contact Phone</label>
                <input
                  disabled={!canManage}
                  value={form.contactPhone}
                  onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                />
              </div>
              <div className="sm:col-span-2 flex items-center gap-3">
                {form.companyLogoDataUrl ? (
                  <img
                    src={form.companyLogoDataUrl}
                    alt="Company logo"
                    className="h-12 w-12 rounded-lg border border-[#E5EAF0] object-contain bg-white p-1"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-lg border border-dashed border-slate-300 flex items-center justify-center text-[10px] text-[#718096]">
                    Logo
                  </div>
                )}
                {canManage && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 font-semibold"
                    >
                      <ImagePlus className="h-3.5 w-3.5" /> Upload Logo (PNG/JPG)
                    </button>
                    {form.companyLogoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, companyLogoDataUrl: undefined })}
                        className="rounded-lg p-1.5 text-[#718096] hover:text-[#E05252]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/png,image/jpeg"
                      className="hidden"
                      onChange={handleLogoUpload}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Numbering Engine */}
          <div className="space-y-3 border-t border-[#E5EAF0] dark:border-slate-800 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#21C7B7]">
                2. Transactional Certificate Numbering
              </h3>
              <span className="rounded-md bg-[#12B8A6]/15 px-2.5 py-1 font-mono text-xs font-bold text-[#0F766E] dark:text-[#21C7B7]">
                Preview: {livePreview}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Prefix</label>
                <input
                  disabled={!canManage}
                  value={form.numbering.prefix}
                  onChange={(e) =>
                    setForm({ ...form, numbering: { ...form.numbering, prefix: e.target.value } })
                  }
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Site Code</label>
                <input
                  disabled={!canManage}
                  value={form.numbering.siteCode}
                  onChange={(e) =>
                    setForm({ ...form, numbering: { ...form.numbering, siteCode: e.target.value } })
                  }
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Separator</label>
                <input
                  disabled={!canManage}
                  maxLength={2}
                  value={form.numbering.separator}
                  onChange={(e) =>
                    setForm({ ...form, numbering: { ...form.numbering, separator: e.target.value } })
                  }
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Digits Padding</label>
                <input
                  type="number"
                  min={2}
                  max={8}
                  disabled={!canManage}
                  value={form.numbering.padding}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      numbering: { ...form.numbering, padding: Number(e.target.value) || 4 },
                    })
                  }
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Suffix</label>
                <input
                  disabled={!canManage}
                  value={form.numbering.suffix || ''}
                  onChange={(e) =>
                    setForm({ ...form, numbering: { ...form.numbering, suffix: e.target.value } })
                  }
                  placeholder="Optional"
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Reset Rule</label>
                <select
                  disabled={!canManage}
                  value={form.numbering.resetRule}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      numbering: { ...form.numbering, resetRule: e.target.value as CoaResetRule },
                    })
                  }
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
                >
                  <option value="yearly">Yearly</option>
                  <option value="monthly">Monthly</option>
                  <option value="never">Never</option>
                </select>
              </div>
            </div>
            <div className="flex flex-wrap gap-4">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={form.numbering.includeYear}
                  onChange={(e) =>
                    setForm({ ...form, numbering: { ...form.numbering, includeYear: e.target.checked } })
                  }
                />
                <span>Include Year</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={form.numbering.includeMonth}
                  onChange={(e) =>
                    setForm({ ...form, numbering: { ...form.numbering, includeMonth: e.target.checked } })
                  }
                />
                <span>Include Month</span>
              </label>
            </div>
          </div>

          {/* Header / Footer / Display Fields */}
          <div className="space-y-3 border-t border-[#E5EAF0] dark:border-slate-800 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#21C7B7]">
              3. Report Text &amp; Display Fields
            </h3>
            <div className="grid grid-cols-1 gap-3">
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Report Header</label>
                <input
                  disabled={!canManage}
                  value={form.reportHeader}
                  onChange={(e) => setForm({ ...form, reportHeader: e.target.value })}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Report Footer</label>
                <input
                  disabled={!canManage}
                  value={form.reportFooter}
                  onChange={(e) => setForm({ ...form, reportFooter: e.target.value })}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#718096] mb-1">Disclaimer Text</label>
                <textarea
                  rows={2}
                  disabled={!canManage}
                  value={form.disclaimerText}
                  onChange={(e) => setForm({ ...form, disclaimerText: e.target.value })}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
              {(
                [
                  ['showMethodRevision', 'Method Revision'],
                  ['showLodLoq', 'LOD / LOQ Column'],
                  ['showRemarks', 'Remarks Column'],
                  ['showSignatureRef', 'Signature References'],
                  ['showInstrumentTag', 'Instrument Tags'],
                  ['showQrVerification', 'QR Verification Code'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-2 rounded-lg border border-[#E5EAF0] dark:border-slate-800 px-3 py-2">
                  <input
                    type="checkbox"
                    disabled={!canManage}
                    checked={form.displayOptions[key]}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        displayOptions: { ...form.displayOptions, [key]: e.target.checked },
                      })
                    }
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-[#E5EAF0] dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-4 py-2 font-semibold"
            >
              Close
            </button>
            {canManage && (
              <button
                type="submit"
                className="rounded-lg bg-[#0F766E] px-4 py-2 font-semibold text-white hover:bg-[#0d645d]"
              >
                Save Configuration
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
