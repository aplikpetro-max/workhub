import React, { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit3,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Gauge,
  Save,
  X,
  ShieldCheck,
} from 'lucide-react';
import type {
  AnalyticsDataSourceKey,
  AnalyticsDatePreset,
  AnalyticsFieldCondition,
  AnalyticsFilterState,
  CustomKpiAggregation,
  CustomKpiDefinition,
} from '../../types';
import {
  ANALYTICS_SOURCE_SCHEMAS,
  getAuthorizedDataSources,
  getAuthorizedFieldsForSource,
} from '../../services/analytics/analyticsSchemas';
import { validateSafeFormula } from '../../services/analytics/formulaEngine';
import {
  AnalyticsDataset,
  evaluateCustomKpi,
} from '../../services/analytics/analyticsEngine';
import {
  DEFAULT_ORGANIZATION_ID,
  getActivePreviewPermissions,
  loadLocalTenantNavProfile,
} from '../../config/navigationConfig';

interface Props {
  dataset: AnalyticsDataset;
  filters: AnalyticsFilterState;
  kpis: CustomKpiDefinition[];
  onSaveKpi: (kpi: CustomKpiDefinition) => Promise<void>;
  onDeleteKpi: (id: string) => Promise<void>;
  actorName: string;
  actorEmail?: string;
  onAudit: (
    entityType: 'analytics_kpi',
    entityId: string,
    entityLabel: string,
    action: string,
    details: string
  ) => Promise<void>;
}

const AGGREGATIONS: { value: CustomKpiAggregation; label: string }[] = [
  { value: 'COUNT', label: 'COUNT (Records)' },
  { value: 'SUM', label: 'SUM (Numeric Field)' },
  { value: 'AVERAGE', label: 'AVERAGE (Numeric Field)' },
  { value: 'MIN', label: 'MIN (Numeric Field)' },
  { value: 'MAX', label: 'MAX (Numeric Field)' },
  { value: 'MEDIAN', label: 'MEDIAN (Numeric Field)' },
  { value: 'PERCENTAGE', label: 'PERCENTAGE (Filtered / Total in Period)' },
  { value: 'RATIO', label: 'RATIO (Field A / Field B or Total)' },
  { value: 'FORMULA', label: 'FORMULA (Safe Arithmetic Expression)' },
];

const PERIOD_OPTIONS: { value: AnalyticsDatePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'this_week', label: 'This Week' },
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'this_quarter', label: 'This Quarter' },
  { value: 'this_year', label: 'This Year' },
];

const OPERATORS: { value: AnalyticsFieldCondition['operator']; label: string }[] = [
  { value: 'eq', label: '=' },
  { value: 'neq', label: '!=' },
  { value: 'contains', label: 'contains' },
  { value: 'gt', label: '>' },
  { value: 'gte', label: '>=' },
  { value: 'lt', label: '<' },
  { value: 'lte', label: '<=' },
];

const ROLE_OPTIONS = ['Executive', 'Lab Manager', 'Analyst', 'Operations', 'HSE', 'Admin'];

const makeBlankKpi = (defaultSource: AnalyticsDataSourceKey): CustomKpiDefinition => {
  const schema = ANALYTICS_SOURCE_SCHEMAS[defaultSource];
  const firstField = schema.fields[0]?.key || 'id';
  const now = new Date().toISOString();
  return {
    id: `kpi-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    organizationId: DEFAULT_ORGANIZATION_ID,
    name: '',
    description: '',
    dataSource: defaultSource,
    dataField: firstField,
    aggregation: 'COUNT',
    formula: '(count / total_in_period) * 100',
    filters: [],
    unit: 'count',
    decimalPrecision: 1,
    reportingPeriod: 'this_month',
    visualization: 'number',
    allowedRoles: ['Executive', 'Lab Manager', 'Admin'],
    active: true,
    createdBy: '',
    createdAt: now,
    updatedAt: now,
  };
};

export const CustomKpiBuilderTab: React.FC<Props> = ({
  dataset,
  filters,
  kpis,
  onSaveKpi,
  onDeleteKpi,
  actorName,
  onAudit,
}) => {
  const userPermissions = useMemo(
    () => getActivePreviewPermissions(loadLocalTenantNavProfile(DEFAULT_ORGANIZATION_ID)),
    []
  );
  const authorizedSources = useMemo(
    () => getAuthorizedDataSources(userPermissions),
    [userPermissions]
  );

  const [editing, setEditing] = useState<CustomKpiDefinition | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const allowedFormulaVars = useMemo(() => {
    const vars = ['count', 'total_in_period', 'total_all', 'sum_field', 'avg_field'];
    if (editing?.secondaryDataField) {
      vars.push('sum_secondary', 'avg_secondary');
    }
    return vars;
  }, [editing?.secondaryDataField]);

  const formulaValidation = useMemo(() => {
    if (!editing || editing.aggregation !== 'FORMULA') return null;
    return validateSafeFormula(editing.formula || '', allowedFormulaVars);
  }, [editing, allowedFormulaVars]);

  const selectedSourceFields = useMemo(() => {
    if (!editing) return [];
    return getAuthorizedFieldsForSource(editing.dataSource, userPermissions);
  }, [editing, userPermissions]);

  const numericFields = useMemo(
    () => selectedSourceFields.filter((f) => f.type === 'number'),
    [selectedSourceFields]
  );

  const handleOpenNew = () => {
    const fallbackSource = authorizedSources[0]?.key || 'activities';
    setFormError(null);
    setEditing(makeBlankKpi(fallbackSource));
  };

  const handleEdit = (kpi: CustomKpiDefinition) => {
    setFormError(null);
    setEditing({ ...kpi, filters: [...kpi.filters], allowedRoles: [...kpi.allowedRoles] });
  };

  const handleSourceChange = (nextSource: AnalyticsDataSourceKey) => {
    if (!editing) return;
    const fields = getAuthorizedFieldsForSource(nextSource, userPermissions);
    setEditing({
      ...editing,
      dataSource: nextSource,
      dataField: fields[0]?.key || 'id',
      secondaryDataField: undefined,
      filters: [],
    });
  };

  const addCondition = () => {
    if (!editing) return;
    const defaultField = selectedSourceFields[0]?.key || 'status';
    setEditing({
      ...editing,
      filters: [
        ...editing.filters,
        { id: `c-${Date.now()}`, field: defaultField, operator: 'eq', value: '' },
      ],
    });
  };

  const updateCondition = (id: string, patch: Partial<AnalyticsFieldCondition>) => {
    if (!editing) return;
    setEditing({
      ...editing,
      filters: editing.filters.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const removeCondition = (id: string) => {
    if (!editing) return;
    setEditing({
      ...editing,
      filters: editing.filters.filter((c) => c.id !== id),
    });
  };

  const toggleRole = (role: string) => {
    if (!editing) return;
    const exists = editing.allowedRoles.includes(role);
    setEditing({
      ...editing,
      allowedRoles: exists
        ? editing.allowedRoles.filter((r) => r !== role)
        : [...editing.allowedRoles, role],
    });
  };

  const handleSave = async () => {
    if (!editing) return;
    if (!editing.name.trim()) {
      setFormError('KPI name is required.');
      return;
    }
    if (editing.aggregation === 'FORMULA' && (!formulaValidation || !formulaValidation.valid)) {
      setFormError(formulaValidation?.error || 'Invalid formula.');
      return;
    }
    const isNew = !kpis.some((k) => k.id === editing.id);
    setSaving(true);
    setFormError(null);
    try {
      const now = new Date().toISOString();
      const toSave: CustomKpiDefinition = {
        ...editing,
        name: editing.name.trim(),
        description: editing.description.trim(),
        organizationId: DEFAULT_ORGANIZATION_ID,
        createdBy: editing.createdBy || actorName,
        updatedAt: now,
      };
      await onSaveKpi(toSave);
      await onAudit(
        'analytics_kpi',
        toSave.id,
        toSave.name,
        isNew ? 'KPI Created' : 'KPI Updated',
        `Source: ${toSave.dataSource}, Aggregation: ${toSave.aggregation}`
      );
      setEditing(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save KPI definition.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (kpi: CustomKpiDefinition) => {
    await onDeleteKpi(kpi.id);
    await onAudit('analytics_kpi', kpi.id, kpi.name, 'KPI Deleted', `Removed KPI from ${kpi.dataSource}`);
    setConfirmDeleteId(null);
  };

  const evaluatedList = useMemo(
    () =>
      kpis.map((kpi) => ({
        kpi,
        result: evaluateCustomKpi(kpi, dataset, filters),
      })),
    [kpis, dataset, filters]
  );

  const previewEval = useMemo(() => {
    if (!editing) return null;
    if (editing.aggregation === 'FORMULA' && (!formulaValidation || !formulaValidation.valid)) {
      return null;
    }
    return evaluateCustomKpi(editing, dataset, filters);
  }, [editing, formulaValidation, dataset, filters]);

  return (
    <div className="space-y-5">
      {/* Header & Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
        <div>
          <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
            <Gauge className="h-4.5 w-4.5 text-[#0F766E] dark:text-[#21C7B7]" />
            Custom KPI Builder
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Build organization-scoped KPIs using authorized WorkHub stores and a safe recursive-descent arithmetic parser (zero dynamic code execution).
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenNew}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D625C] text-white px-3.5 py-2 text-xs font-semibold transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          New Custom KPI
        </button>
      </div>

      {/* Editor Panel */}
      {editing && (
        <div className="rounded-xl border-2 border-[#0F766E]/40 bg-white dark:bg-[#11192C] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#172033] dark:text-white">
              {kpis.some((k) => k.id === editing.id) ? 'Edit Custom KPI' : 'Create Custom KPI'}
            </h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-md p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              <XCircle className="h-4 w-4 shrink-0" />
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                KPI Name *
              </label>
              <input
                type="text"
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="e.g., Monthly OOS Rate"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Authorized Data Source
              </label>
              <select
                value={editing.dataSource}
                onChange={(e) => handleSourceChange(e.target.value as AnalyticsDataSourceKey)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#0F766E] focus:outline-none"
              >
                {authorizedSources.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.group} — {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Aggregation Method
              </label>
              <select
                value={editing.aggregation}
                onChange={(e) =>
                  setEditing({ ...editing, aggregation: e.target.value as CustomKpiAggregation })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#0F766E] focus:outline-none"
              >
                {AGGREGATIONS.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Primary Field
              </label>
              <select
                value={editing.dataField}
                onChange={(e) => setEditing({ ...editing, dataField: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#0F766E] focus:outline-none"
              >
                {(
                  ['SUM', 'AVERAGE', 'MIN', 'MAX', 'MEDIAN'].includes(editing.aggregation) &&
                  numericFields.length > 0
                    ? numericFields
                    : selectedSourceFields
                ).map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label} ({f.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Secondary Field (Optional, for Ratio / Formula)
              </label>
              <select
                value={editing.secondaryDataField || ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    secondaryDataField: e.target.value || undefined,
                  })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#0F766E] focus:outline-none"
              >
                <option value="">None</option>
                {selectedSourceFields.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label} ({f.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Reporting Period
              </label>
              <select
                value={editing.reportingPeriod}
                onChange={(e) =>
                  setEditing({ ...editing, reportingPeriod: e.target.value as AnalyticsDatePreset })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#0F766E] focus:outline-none"
              >
                {PERIOD_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Description
              </label>
              <input
                type="text"
                value={editing.description}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                placeholder="Explain how this KPI is calculated and interpreted."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#0F766E] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Unit
                </label>
                <input
                  type="text"
                  value={editing.unit}
                  onChange={(e) => setEditing({ ...editing, unit: e.target.value })}
                  placeholder="%"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#0F766E] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Decimals
                </label>
                <input
                  type="number"
                  min={0}
                  max={4}
                  value={editing.decimalPrecision}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      decimalPrecision: Math.min(4, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#0F766E] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Safe Formula Editor */}
          {editing.aggregation === 'FORMULA' && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-[#172033] dark:text-white flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E]" />
                  Safe Arithmetic Formula
                </label>
                {formulaValidation && (
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                      formulaValidation.valid ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {formulaValidation.valid ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Valid expression
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="h-3.5 w-3.5" /> {formulaValidation.error}
                      </>
                    )}
                  </span>
                )}
              </div>
              <input
                type="text"
                value={editing.formula || ''}
                onChange={(e) => setEditing({ ...editing, formula: e.target.value })}
                placeholder="(count / total_in_period) * 100"
                className="w-full font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs focus:border-[#0F766E] focus:outline-none"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold text-slate-500">Insert variable:</span>
                {allowedFormulaVars.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() =>
                      setEditing({
                        ...editing,
                        formula: `${editing.formula ? editing.formula + ' ' : ''}${v}`,
                      })
                    }
                    className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-[#0F766E] dark:text-[#21C7B7] hover:bg-slate-100"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Thresholds */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                Target Value (&gt;=)
              </label>
              <input
                type="number"
                step="any"
                value={editing.targetValue ?? ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    targetValue: e.target.value === '' ? undefined : Number(e.target.value),
                  })
                }
                placeholder="Optional"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-amber-700 dark:text-amber-400 mb-1">
                Warning Threshold (&lt;=)
              </label>
              <input
                type="number"
                step="any"
                value={editing.warningThreshold ?? ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    warningThreshold: e.target.value === '' ? undefined : Number(e.target.value),
                  })
                }
                placeholder="Optional"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-rose-700 dark:text-rose-400 mb-1">
                Critical Threshold (&lt;=)
              </label>
              <input
                type="number"
                step="any"
                value={editing.criticalThreshold ?? ''}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    criticalThreshold: e.target.value === '' ? undefined : Number(e.target.value),
                  })
                }
                placeholder="Optional"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          {/* Filter Conditions */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Filter Conditions ({editing.filters.length})
              </span>
              <button
                type="button"
                onClick={addCondition}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline"
              >
                <Plus className="h-3 w-3" /> Add Condition
              </button>
            </div>
            {editing.filters.map((cond) => (
              <div key={cond.id} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={cond.field}
                  onChange={(e) => updateCondition(cond.id, { field: e.target.value })}
                  className="col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                >
                  {selectedSourceFields.map((f) => (
                    <option key={f.key} value={f.key}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <select
                  value={cond.operator}
                  onChange={(e) =>
                    updateCondition(cond.id, {
                      operator: e.target.value as AnalyticsFieldCondition['operator'],
                    })
                  }
                  className="col-span-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                >
                  {OPERATORS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={cond.value}
                  onChange={(e) => updateCondition(cond.id, { value: e.target.value })}
                  placeholder="Value..."
                  className="col-span-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => removeCondition(cond.id)}
                  className="col-span-1 flex justify-center text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          {/* Allowed Role Tags */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              Audience Role Tags (metadata — server enforcement required in production)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {ROLE_OPTIONS.map((role) => {
                const active = editing.allowedRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleRole(role)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-[#0F766E] bg-[#0F766E]/10 text-[#0F766E] dark:text-[#21C7B7]'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {role}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Preview & Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 pt-3.5">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Live preview:{' '}
              <span className="font-mono font-bold text-[#172033] dark:text-white">
                {previewEval?.value !== null && previewEval?.value !== undefined
                  ? `${previewEval.value} ${editing.unit}`
                  : previewEval?.error || '—'}
              </span>
              {previewEval && (
                <span className="ml-2 text-[11px] text-slate-400">
                  ({previewEval.rowCount} matching rows)
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D625C] disabled:opacity-50 text-white px-4 py-1.5 text-xs font-semibold"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving…' : 'Save KPI'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* KPI Cards Grid */}
      {evaluatedList.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11192C] p-10 text-center">
          <Gauge className="h-8 w-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            No custom KPIs configured yet
          </p>
          <p className="text-xs text-slate-400 mt-1">
            Create your first KPI to monitor any authorized WorkHub module using live IndexedDB records.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {evaluatedList.map(({ kpi, result }) => {
            const badgeStyle =
              result.status === 'on_target'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
                : result.status === 'warning'
                ? 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900'
                : result.status === 'critical'
                ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900'
                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

            const statusLabel =
              result.status === 'on_target'
                ? 'On Target'
                : result.status === 'warning'
                ? 'Warning'
                : result.status === 'critical'
                ? 'Critical'
                : 'Neutral';

            const schemaLabel = ANALYTICS_SOURCE_SCHEMAS[kpi.dataSource]?.label || kpi.dataSource;

            return (
              <div
                key={kpi.id}
                className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#172033] dark:text-white">{kpi.name}</h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">{schemaLabel}</p>
                    </div>
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${badgeStyle}`}>
                      {statusLabel}
                    </span>
                  </div>

                  {kpi.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">{kpi.description}</p>
                  )}

                  <div className="mt-3 flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold font-mono tabular-nums text-[#172033] dark:text-white">
                      {result.value !== null ? result.value.toLocaleString() : '—'}
                    </span>
                    <span className="text-xs text-slate-400">{kpi.unit}</span>
                  </div>

                  {result.error && (
                    <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">{result.error}</p>
                  )}

                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-slate-400">
                    <span>Agg: {kpi.aggregation}</span>
                    <span>Period: {kpi.reportingPeriod}</span>
                    <span>Rows: {result.rowCount}</span>
                    {kpi.targetValue !== undefined && <span>Target: &gt;={kpi.targetValue}</span>}
                  </div>
                  {kpi.aggregation === 'FORMULA' && kpi.formula && (
                    <div className="mt-1.5 rounded bg-slate-50 dark:bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-500 break-all">
                      {kpi.formula}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-2.5">
                  <span className="text-[10px] text-slate-400 truncate max-w-[160px]">
                    {kpi.allowedRoles.join(', ') || 'All roles'}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleEdit(kpi)}
                      className="rounded-md p-1.5 text-slate-400 hover:text-[#0F766E] hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Edit KPI"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    {confirmDeleteId === kpi.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDelete(kpi)}
                          className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-500"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(kpi.id)}
                        className="rounded-md p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="Delete KPI"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
