import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit2,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  LabMonitoringCategory,
  SampleType,
  SpecificationRule,
} from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getTodayDateStr } from '../../utils/operations';
import { formatSpecRuleText } from './analyticalHelpers';

interface SpecificationManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  canManage: boolean;
  availableParameters: readonly string[];
}

export const SpecificationManagerModal: React.FC<SpecificationManagerModalProps> = ({
  isOpen,
  onClose,
  canManage,
  availableParameters,
}) => {
  const { language, specRules, userProfile, saveSpecRule, deleteSpecRule } = useApp();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [parameterName, setParameterName] = useState('');
  const [sampleType, setSampleType] = useState<SampleType | 'ALL'>('ALL');
  const [category, setCategory] = useState<LabMonitoringCategory | 'ALL'>('ALL');
  const [siteScope, setSiteScope] = useState('');
  const [customerScope, setCustomerScope] = useState('');
  const [productScope, setProductScope] = useState('');
  const [method, setMethod] = useState('');
  const [unit, setUnit] = useState('');
  const [ruleType, setRuleType] = useState<'range' | 'exact' | 'text'>('range');
  const [minLimit, setMinLimit] = useState('');
  const [minInclusive, setMinInclusive] = useState(true);
  const [maxLimit, setMaxLimit] = useState('');
  const [maxInclusive, setMaxInclusive] = useState(true);
  const [exactValue, setExactValue] = useState('');
  const [textSpec, setTextSpec] = useState('');
  const [warningMargin, setWarningMargin] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(getTodayDateStr());
  const [revision, setRevision] = useState('Rev 1.0');
  const [notes, setNotes] = useState('');
  const [active, setActive] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const sortedRules = useMemo(
    () =>
      [...specRules].sort(
        (a, b) =>
          a.parameterName.localeCompare(b.parameterName) ||
          b.effectiveDate.localeCompare(a.effectiveDate)
      ),
    [specRules]
  );

  if (!isOpen) return null;

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const resetForm = () => {
    setEditingId(null);
    setParameterName('');
    setSampleType('ALL');
    setCategory('ALL');
    setSiteScope('');
    setCustomerScope('');
    setProductScope('');
    setMethod('');
    setUnit('');
    setRuleType('range');
    setMinLimit('');
    setMinInclusive(true);
    setMaxLimit('');
    setMaxInclusive(true);
    setExactValue('');
    setTextSpec('');
    setWarningMargin('');
    setEffectiveDate(getTodayDateStr());
    setRevision('Rev 1.0');
    setNotes('');
    setActive(true);
  };

  const startEdit = (rule: SpecificationRule) => {
    setEditingId(rule.id);
    setParameterName(rule.parameterName);
    setSampleType(rule.sampleType || 'ALL');
    setCategory(rule.category || 'ALL');
    setSiteScope(rule.siteId || '');
    setCustomerScope(rule.customer || '');
    setProductScope(rule.productName || '');
    setMethod(rule.method || '');
    setUnit(rule.unit);
    setRuleType(rule.ruleType);
    setMinLimit(rule.minLimit !== undefined ? String(rule.minLimit) : '');
    setMinInclusive(rule.minInclusive);
    setMaxLimit(rule.maxLimit !== undefined ? String(rule.maxLimit) : '');
    setMaxInclusive(rule.maxInclusive);
    setExactValue(rule.exactValue !== undefined ? String(rule.exactValue) : '');
    setTextSpec(rule.textSpec || '');
    setWarningMargin(rule.warningMarginPercent !== undefined ? String(rule.warningMarginPercent) : '');
    setEffectiveDate(rule.effectiveDate);
    setRevision(rule.revision);
    setNotes(rule.notes || '');
    setActive(rule.active);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !parameterName.trim()) return;
    const now = new Date().toISOString();
    const existing = editingId ? specRules.find((r) => r.id === editingId) : undefined;
    const rule: SpecificationRule = {
      id:
        editingId ||
        `SPEC-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      organizationId: existing?.organizationId || DEFAULT_ORGANIZATION_ID,
      siteId: siteScope.trim() || existing?.siteId || undefined,
      customer: customerScope.trim() || undefined,
      productName: productScope.trim() || undefined,
      parameterName: parameterName.trim(),
      sampleType,
      category,
      method: method.trim() || undefined,
      unit: unit.trim() || '-',
      ruleType,
      minLimit: ruleType === 'range' && minLimit.trim() !== '' ? Number(minLimit) : undefined,
      minInclusive,
      maxLimit: ruleType === 'range' && maxLimit.trim() !== '' ? Number(maxLimit) : undefined,
      maxInclusive,
      exactValue: ruleType === 'exact' && exactValue.trim() !== '' ? Number(exactValue) : undefined,
      textSpec: ruleType === 'text' ? textSpec.trim() : undefined,
      warningMarginPercent:
        ruleType === 'range' && warningMargin.trim() !== '' ? Number(warningMargin) : undefined,
      effectiveDate: effectiveDate || getTodayDateStr(),
      revision: revision.trim() || 'Rev 1.0',
      active,
      notes: notes.trim() || undefined,
      createdBy: existing?.createdBy || userProfile?.name || 'WorkHub User',
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };
    await saveSpecRule(rule);
    resetForm();
    flash(
      language === 'id'
        ? `Aturan spesifikasi "${rule.parameterName}" disimpan.`
        : `Specification rule "${rule.parameterName}" saved.`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
      <div className="flex w-full max-w-5xl max-h-[90vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#12B8A6]/15 text-[#12B8A6]">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                Specification Management
              </h2>
              <p className="text-[11px] text-[#718096] dark:text-slate-400">
                {language === 'id'
                  ? 'Konfigurasi batas min/max, inklusif/eksklusif, nilai pasti, teks kualitatif, revisi, dan tanggal berlaku. Tidak ada batas industri hardcoded.'
                  : 'Configure min/max, inclusive/exclusive bounds, exact/text specs, revisions, and effective dates. Zero hardcoded industry limits.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {feedback && (
            <div className="flex items-center gap-2 rounded-lg border border-[#16A085]/30 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs font-medium text-[#0F766E] dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {canManage ? (
            <form
              onSubmit={handleSave}
              className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/60 dark:bg-slate-900/40 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
                  {editingId ? 'Edit Specification Rule' : 'Add Specification Rule'}
                </h3>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs text-[#718096] hover:text-[#172033]"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    Parameter Name *
                  </label>
                  <input
                    required
                    list="spec-param-suggestions"
                    value={parameterName}
                    onChange={(e) => setParameterName(e.target.value)}
                    placeholder="e.g. pH, TDS, MEG Content"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
                  />
                  <datalist id="spec-param-suggestions">
                    {availableParameters.map((p) => (
                      <option key={p} value={p} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    Rule Type
                  </label>
                  <select
                    value={ruleType}
                    onChange={(e) => setRuleType(e.target.value as 'range' | 'exact' | 'text')}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
                  >
                    <option value="range">Numeric Range (Min / Max)</option>
                    <option value="exact">Exact Numeric Value</option>
                    <option value="text">Text / Qualitative Spec</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    Unit
                  </label>
                  <input
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="e.g. %, ppm, -"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    Sample Type Scope
                  </label>
                  <select
                    value={sampleType}
                    onChange={(e) => setSampleType(e.target.value as SampleType | 'ALL')}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
                  >
                    <option value="ALL">All Sample Types</option>
                    <option value="Gas">Gas</option>
                    <option value="Liquid">Liquid</option>
                    <option value="Chemical">Chemical</option>
                    <option value="Deposit">Deposit</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    Site Scope (Optional)
                  </label>
                  <input
                    value={siteScope}
                    onChange={(e) => setSiteScope(e.target.value)}
                    placeholder="e.g. Well TB-04 / ORF"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    Customer Scope (Optional)
                  </label>
                  <input
                    value={customerScope}
                    onChange={(e) => setCustomerScope(e.target.value)}
                    placeholder="All customers if blank"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    Product / Stream (Optional)
                  </label>
                  <input
                    value={productScope}
                    onChange={(e) => setProductScope(e.target.value)}
                    placeholder="Optional product label"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>

                {ruleType === 'range' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-medium text-[#718096] mb-1">
                        Min Limit & Boundary
                      </label>
                      <div className="flex gap-1.5">
                        <select
                          value={minInclusive ? 'inc' : 'exc'}
                          onChange={(e) => setMinInclusive(e.target.value === 'inc')}
                          className="w-16 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-1.5 text-xs font-mono"
                        >
                          <option value="inc">&gt;=</option>
                          <option value="exc">&gt;</option>
                        </select>
                        <input
                          type="number"
                          step="any"
                          value={minLimit}
                          onChange={(e) => setMinLimit(e.target.value)}
                          placeholder="Optional"
                          className="flex-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#718096] mb-1">
                        Max Limit & Boundary
                      </label>
                      <div className="flex gap-1.5">
                        <select
                          value={maxInclusive ? 'inc' : 'exc'}
                          onChange={(e) => setMaxInclusive(e.target.value === 'inc')}
                          className="w-16 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-1.5 text-xs font-mono"
                        >
                          <option value="inc">&lt;=</option>
                          <option value="exc">&lt;</option>
                        </select>
                        <input
                          type="number"
                          step="any"
                          value={maxLimit}
                          onChange={(e) => setMaxLimit(e.target.value)}
                          placeholder="Optional"
                          className="flex-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#718096] mb-1">
                        Warning Band (%)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="49"
                        step="any"
                        value={warningMargin}
                        onChange={(e) => setWarningMargin(e.target.value)}
                        placeholder="e.g. 10 (optional)"
                        className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </>
                )}

                {ruleType === 'exact' && (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">
                      Expected Exact Numeric Value *
                    </label>
                    <input
                      required
                      type="number"
                      step="any"
                      value={exactValue}
                      onChange={(e) => setExactValue(e.target.value)}
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                    />
                  </div>
                )}

                {ruleType === 'text' && (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">
                      Expected Text / Qualitative Result *
                    </label>
                    <input
                      required
                      value={textSpec}
                      onChange={(e) => setTextSpec(e.target.value)}
                      placeholder="e.g. Clear & Bright, Negative, Pass"
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    Effective Date
                  </label>
                  <input
                    type="date"
                    value={effectiveDate}
                    onChange={(e) => setEffectiveDate(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    Revision
                  </label>
                  <input
                    value={revision}
                    onChange={(e) => setRevision(e.target.value)}
                    placeholder="Rev 1.0"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    Category Scope
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as LabMonitoringCategory | 'ALL')}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  >
                    <option value="ALL">All Categories</option>
                    <option value="Liquid">Liquid</option>
                    <option value="Chemical">Chemical</option>
                    <option value="Gas">Gas</option>
                    <option value="WellTest">WellTest</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    Method (Optional)
                  </label>
                  <input
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    placeholder="e.g. ASTM D1293"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex items-end gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs pb-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={(e) => setActive(e.target.checked)}
                    />
                    <span>Active</span>
                  </label>
                  <button
                    type="submit"
                    className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0ea393]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{editingId ? 'Update' : 'Save Rule'}</span>
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="rounded-lg border border-[#E5A52B]/30 bg-amber-50/70 dark:bg-amber-950/20 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              Read-only mode: the active role lacks <span className="font-mono">lims.results.spec.manage</span> permission.
            </div>
          )}

          {/* Rules Table */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 overflow-x-auto">
            {sortedRules.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#718096]">
                <SlidersHorizontal className="mx-auto mb-2 h-6 w-6 opacity-40" />
                <p>No configurable specification rules defined yet.</p>
                <p className="mt-1 text-[11px]">
                  Results will use existing min/max limits from Testing &amp; Analysis when available, or show as <span className="font-mono">NOT EVALUATED</span>.
                </p>
              </div>
            ) : (
              <table className="w-full text-left text-xs min-w-[700px]">
                <thead className="bg-[#F5F7FA] dark:bg-slate-900/70 text-[11px] uppercase tracking-wider text-[#718096]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Parameter</th>
                    <th className="px-3.5 py-2.5 font-semibold">Scope</th>
                    <th className="px-3.5 py-2.5 font-semibold">Specification</th>
                    <th className="px-3.5 py-2.5 font-semibold">Warning %</th>
                    <th className="px-3.5 py-2.5 font-semibold">Effective / Rev</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                    {canManage && <th className="px-3.5 py-2.5 text-right font-semibold">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                  {sortedRules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40">
                      <td className="px-3.5 py-2.5 font-semibold text-[#172033] dark:text-white">
                        {rule.parameterName}
                      </td>
                      <td className="px-3.5 py-2.5 text-[#718096]">
                        <div>{rule.sampleType || 'ALL'} · {rule.category || 'ALL'}</div>
                        {(rule.siteId || rule.customer || rule.productName) && (
                          <div className="text-[10px] text-slate-400">
                            {[rule.siteId, rule.customer, rule.productName].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[#172033] dark:text-slate-200">
                        {formatSpecRuleText(rule)}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[#718096]">
                        {rule.warningMarginPercent ? `${rule.warningMarginPercent}%` : '-'}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[#718096]">
                        {rule.effectiveDate} · {rule.revision}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                            rule.active
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {rule.active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      {canManage && (
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEdit(rule)}
                            className="rounded p-1 text-[#718096] hover:text-[#12B8A6] mr-1"
                            title="Edit"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSpecRule(rule.id)}
                            className="rounded p-1 text-[#718096] hover:text-[#E05252]"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
