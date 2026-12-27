import React, { useEffect, useState } from 'react';
import { Plus, Save, Settings, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { QcHoldScope, QcOrgSettings, QcTypeConfig } from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getDefaultQcSettings, QcPermissions } from './qcHelpers';

interface QcConfigPanelProps {
  permissions: QcPermissions;
}

export const QcConfigPanel: React.FC<QcConfigPanelProps> = ({ permissions }) => {
  const { qcSettings, userProfile, saveQcOrgSettings, appendLimsAuditLog } = useApp();
  const [draft, setDraft] = useState<QcOrgSettings>(() =>
    qcSettings ? { ...qcSettings } : getDefaultQcSettings(DEFAULT_ORGANIZATION_ID)
  );
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeMode, setNewTypeMode] = useState<QcTypeConfig['formulaMode']>('range');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(qcSettings ? { ...qcSettings } : getDefaultQcSettings(DEFAULT_ORGANIZATION_ID));
  }, [qcSettings]);

  const handleSave = async () => {
    const actor = userProfile?.name || 'WorkHub User';
    const next: QcOrgSettings = {
      ...draft,
      updatedBy: actor,
      updatedAt: new Date().toISOString(),
    };
    await saveQcOrgSettings(next);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'qc_settings',
      entityId: DEFAULT_ORGANIZATION_ID,
      entityLabel: 'Organization QC Policy',
      action: 'UPDATE_QC_SETTINGS',
      actor,
      details: `Hold scope=${next.defaultHoldScope}, COA block=${next.blockCoaOnActiveQcHold}, QC freq=${next.defaultQcFrequencyPercent}%, types=${next.qcTypes.length}.`,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleAddType = () => {
    const clean = newTypeName.trim();
    if (!clean) return;
    if (draft.qcTypes.some((t) => t.code.toLowerCase() === clean.toLowerCase())) return;
    setDraft((prev) => ({
      ...prev,
      qcTypes: [
        ...prev.qcTypes,
        {
          code: clean,
          label: clean,
          formulaMode: newTypeMode,
          requiresParentSample: newTypeMode === 'duplicate' || newTypeMode === 'spike',
          requiresReferenceValue: newTypeMode === 'crm' || newTypeMode === 'spike' || newTypeMode === 'recovery',
          active: true,
          isBuiltIn: false,
        },
      ],
    }));
    setNewTypeName('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#12B8A6]/15 text-[#12B8A6]">
            <Settings className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-[#172033] dark:text-white">
              Organization QC Configuration
            </h3>
            <p className="text-xs text-[#718096]">
              Multi-industry configurable QC types, hold scope, statistical rules, and COA release policy.
            </p>
          </div>
        </div>
        {permissions.canManageConfig && (
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0d645d]"
          >
            <Save className="h-3.5 w-3.5" />
            {savedNotice ? 'Configuration Saved' : 'Save QC Policy'}
          </button>
        )}
      </div>

      {/* Policy Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-3">
          <h4 className="font-bold text-[#172033] dark:text-white">Batch Hold &amp; COA Release Policy</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-[#718096] mb-1">Default Hold Scope</label>
              <select
                value={draft.defaultHoldScope}
                onChange={(e) => setDraft({ ...draft, defaultHoldScope: e.target.value as QcHoldScope })}
                disabled={!permissions.canManageConfig}
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              >
                <option value="batch">Batch Only (Targeted)</option>
                <option value="method">Same Test Method</option>
                <option value="instrument">Same Instrument</option>
                <option value="method_and_instrument">Method + Instrument</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[#718096] mb-1">Default QC Frequency (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={draft.defaultQcFrequencyPercent}
                disabled={!permissions.canManageConfig}
                onChange={(e) => setDraft({ ...draft, defaultQcFrequencyPercent: Number(e.target.value) || 0 })}
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-mono"
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            {([
              ['autoHoldBatchOnQcFail', 'Automatically place associated batch On Hold when a QC sample fails'],
              ['blockCoaOnActiveQcHold', 'Restrict Certificate of Analysis (COA) issuance for samples affected by an active QC Hold'],
              ['allowManagerCoaHoldOverride', 'Allow authorized Laboratory Manager override with mandatory reason'],
              ['requireSelfApprovalBlock', 'Prevent analyst self-review and self-approval (segregation of duties)'],
              ['requireDeviationOnFailure', 'Recommend creating Deviation & CAPA on QC failure'],
              ['notifyOnFailure', 'Trigger WorkHub notification alerts on QC failure / On-Hold batches'],
            ] as const).map(([key, label]) => (
              <label key={key} className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(draft[key])}
                  disabled={!permissions.canManageConfig}
                  onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
                  className="mt-0.5 rounded border-slate-300 text-[#0F766E]"
                />
                <span className="text-[#4A5568] dark:text-slate-300">{label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Control Chart Rules */}
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-3">
          <h4 className="font-bold text-[#172033] dark:text-white">Default Control Chart Rules (Configurable)</h4>
          <p className="text-[11px] text-[#718096]">
            Clinical Westgard rules are NOT enforced automatically across industrial methods. Enable only rules appropriate to your laboratory.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] text-[#718096] mb-1">Warning SD (×σ)</label>
              <input type="number" step="0.5" min="1" value={draft.defaultChartRules.warningSdMultiplier} onChange={(e) => setDraft({ ...draft, defaultChartRules: { ...draft.defaultChartRules, warningSdMultiplier: Number(e.target.value) || 2 } })} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
            </div>
            <div>
              <label className="block text-[11px] text-[#718096] mb-1">Action SD (×σ)</label>
              <input type="number" step="0.5" min="1" value={draft.defaultChartRules.actionSdMultiplier} onChange={(e) => setDraft({ ...draft, defaultChartRules: { ...draft.defaultChartRules, actionSdMultiplier: Number(e.target.value) || 3 } })} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
            </div>
            <div>
              <label className="block text-[11px] text-[#718096] mb-1">Min Baseline Pts</label>
              <input type="number" min="2" value={draft.defaultChartRules.minBaselinePoints} onChange={(e) => setDraft({ ...draft, defaultChartRules: { ...draft.defaultChartRules, minBaselinePoints: Number(e.target.value) || 5 } })} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
            </div>
            <div>
              <label className="block text-[11px] text-[#718096] mb-1">Shift Count (N pts)</label>
              <input type="number" min="3" value={draft.defaultChartRules.shiftConsecutiveCount} onChange={(e) => setDraft({ ...draft, defaultChartRules: { ...draft.defaultChartRules, shiftConsecutiveCount: Number(e.target.value) || 7 } })} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
            </div>
            <div>
              <label className="block text-[11px] text-[#718096] mb-1">Trend Count (N pts)</label>
              <input type="number" min="3" value={draft.defaultChartRules.trendConsecutiveCount} onChange={(e) => setDraft({ ...draft, defaultChartRules: { ...draft.defaultChartRules, trendConsecutiveCount: Number(e.target.value) || 6 } })} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-mono" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            {([
              ['enable2SdWarning', 'Warning Limit Rule'],
              ['enable3SdAction', 'Action Limit Rule'],
              ['enableShiftRule', 'Shift Detection'],
              ['enableTrendRule', 'Trend Detection'],
            ] as const).map(([k, lbl]) => (
              <label key={k} className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.defaultChartRules[k]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      defaultChartRules: { ...draft.defaultChartRules, [k]: e.target.checked },
                    })
                  }
                  className="rounded border-slate-300 text-[#0F766E]"
                />
                <span>{lbl}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      {/* Configurable QC Types */}
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-bold text-[#172033] dark:text-white">Configurable QC Sample Types</h4>
          {permissions.canManageConfig && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
                placeholder="Custom QC type name..."
                className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
              />
              <select
                value={newTypeMode}
                onChange={(e) => setNewTypeMode(e.target.value as QcTypeConfig['formulaMode'])}
                className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
              >
                <option value="range">Range Check</option>
                <option value="blank">Blank Limit</option>
                <option value="duplicate">Duplicate RPD</option>
                <option value="recovery">Recovery %</option>
                <option value="crm">CRM Recovery</option>
                <option value="spike">Spike Recovery</option>
              </select>
              <button
                type="button"
                onClick={handleAddType}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 text-white font-semibold hover:bg-[#0d645d]"
              >
                <Plus className="h-3.5 w-3.5" /> Add Type
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="border-b border-[#E5EAF0] dark:border-slate-800 text-[#718096]">
              <tr>
                <th className="py-2 pr-3">Code / Label</th>
                <th className="py-2 pr-3">Formula Mode</th>
                <th className="py-2 pr-3">Requires Parent</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
              {draft.qcTypes.map((t, idx) => (
                <tr key={t.code}>
                  <td className="py-2 pr-3 font-semibold text-[#172033] dark:text-white">{t.label}</td>
                  <td className="py-2 pr-3 font-mono uppercase">{t.formulaMode}</td>
                  <td className="py-2 pr-3">{t.requiresParentSample ? 'Yes' : 'Optional'}</td>
                  <td className="py-2 pr-3">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={t.active}
                        disabled={!permissions.canManageConfig}
                        onChange={(e) => {
                          const next = [...draft.qcTypes];
                          next[idx] = { ...t, active: e.target.checked };
                          setDraft({ ...draft, qcTypes: next });
                        }}
                        className="rounded border-slate-300 text-[#0F766E]"
                      />
                      <span>{t.active ? 'Active' : 'Inactive'}</span>
                    </label>
                  </td>
                  <td className="py-2 text-right">
                    {!t.isBuiltIn && permissions.canManageConfig && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            qcTypes: draft.qcTypes.filter((x) => x.code !== t.code),
                          })
                        }
                        className="text-rose-600 hover:text-rose-700"
                        title="Remove custom QC type"
                      >
                        <Trash2 className="h-3.5 w-3.5 inline" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-2 text-xs">
        <label className="block font-bold text-[#172033] dark:text-white">Default QC Report Footer</label>
        <input
          value={draft.defaultReportFooter}
          disabled={!permissions.canManageConfig}
          onChange={(e) => setDraft({ ...draft, defaultReportFooter: e.target.value })}
          className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
        />
      </div>
    </div>
  );
};
