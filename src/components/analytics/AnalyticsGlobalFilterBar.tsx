import React, { useState } from 'react';
import {
  Filter,
  RotateCcw,
  Save,
  Trash2,
  ChevronDown,
  ChevronUp,
  Calendar,
} from 'lucide-react';
import type {
  AnalyticsDatePreset,
  AnalyticsFilterPresetRecord,
  AnalyticsFilterState,
  EquipmentRecord,
  OrgSiteRecord,
} from '../../types';
import { resolveDatePreset } from '../../services/analytics/dateUtils';

const DATE_PRESETS: { key: AnalyticsDatePreset; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'this_week', label: 'This Week' },
  { key: 'last_week', label: 'Last Week' },
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'this_quarter', label: 'This Quarter' },
  { key: 'this_year', label: 'This Year' },
  { key: 'custom', label: 'Custom' },
];

interface Props {
  filters: AnalyticsFilterState;
  onChange: (next: AnalyticsFilterState) => void;
  onReset: () => void;
  presets: AnalyticsFilterPresetRecord[];
  onSavePreset: (name: string) => Promise<void>;
  onDeletePreset: (id: string) => Promise<void>;
  orgSites: OrgSiteRecord[];
  departments: string[];
  businessUnits: string[];
  activityCategories: string[];
  sampleTypes: string[];
  parameters: string[];
  equipment: EquipmentRecord[];
}

export const AnalyticsGlobalFilterBar: React.FC<Props> = ({
  filters,
  onChange,
  onReset,
  presets,
  onSavePreset,
  onDeletePreset,
  orgSites,
  departments,
  businessUnits,
  activityCategories,
  sampleTypes,
  parameters,
  equipment,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [savingPreset, setSavingPreset] = useState(false);

  const window = resolveDatePreset(
    filters.datePreset,
    filters.startDate,
    filters.endDate,
    filters.timezone
  );

  const activeFilterCount = [
    filters.siteId !== 'ALL',
    filters.department !== 'ALL',
    filters.businessUnit !== 'ALL',
    filters.activityCategory !== 'ALL',
    filters.sampleType !== 'ALL',
    filters.testParameter !== 'ALL',
    filters.equipmentId !== 'ALL',
    filters.status !== 'ALL',
    filters.priority !== 'ALL',
  ].filter(Boolean).length;

  const set = <K extends keyof AnalyticsFilterState>(key: K, value: AnalyticsFilterState[K]) => {
    onChange({ ...filters, [key]: value });
  };

  const handleSavePreset = async () => {
    if (!presetName.trim()) return;
    setSavingPreset(true);
    try {
      await onSavePreset(presetName.trim());
      setPresetName('');
    } finally {
      setSavingPreset(false);
    }
  };

  return (
    <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5 space-y-3">
      {/* Top row: date presets + active context + controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 mr-1">
            <Calendar className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#21C7B7]" />
            Period:
          </span>
          {DATE_PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => set('datePreset', p.key)}
              className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                filters.datePreset === p.key
                  ? 'bg-[#0F766E] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Filter className="h-3.5 w-3.5 text-[#0F766E]" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-white"
            title="Reset all filters"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Custom date inputs when selected */}
      {filters.datePreset === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <label className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            From:
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => set('startDate', e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1 text-xs"
            />
          </label>
          <label className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            To:
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => set('endDate', e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1 text-xs"
            />
          </label>
          <label className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            TZ:
            <select
              value={filters.timezone}
              onChange={(e) => set('timezone', e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2 py-1 text-xs"
            >
              <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
              <option value="Asia/Makassar">Asia/Makassar (WITA)</option>
              <option value="Asia/Jayapura">Asia/Jayapura (WIT)</option>
              <option value="UTC">UTC</option>
              <option value="America/New_York">America/New_York</option>
              <option value="Europe/London">Europe/London</option>
            </select>
          </label>
        </div>
      )}

      {/* Active filter summary line */}
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>
          Active Range:{' '}
          <strong className="font-mono text-slate-700 dark:text-slate-200">
            {window.startDate} → {window.endDate}
          </strong>{' '}
          ({window.days}d · {filters.timezone})
        </span>
        {filters.siteId !== 'ALL' && <span className="rounded bg-[#0F766E]/10 px-1.5 py-0.5 text-[#0F766E]">Site: {filters.siteId}</span>}
        {filters.department !== 'ALL' && <span className="rounded bg-[#0F766E]/10 px-1.5 py-0.5 text-[#0F766E]">Dept: {filters.department}</span>}
        {filters.sampleType !== 'ALL' && <span className="rounded bg-[#0F766E]/10 px-1.5 py-0.5 text-[#0F766E]">Sample: {filters.sampleType}</span>}
        {filters.testParameter !== 'ALL' && <span className="rounded bg-[#0F766E]/10 px-1.5 py-0.5 text-[#0F766E]">Param: {filters.testParameter}</span>}
      </div>

      {/* Expanded multi-dimension filters + saved presets */}
      {expanded && (
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <select
              value={filters.siteId}
              onChange={(e) => set('siteId', e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Sites / Facilities</option>
              {orgSites.map((s) => (
                <option key={s.id} value={s.code}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>

            <select
              value={filters.department}
              onChange={(e) => set('department', e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>

            <select
              value={filters.businessUnit}
              onChange={(e) => set('businessUnit', e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Business Units</option>
              {businessUnits.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>

            <select
              value={filters.activityCategory}
              onChange={(e) => set('activityCategory', e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Activity Categories</option>
              {activityCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            <select
              value={filters.sampleType}
              onChange={(e) => set('sampleType', e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Sample Types</option>
              {sampleTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>

            <select
              value={filters.testParameter}
              onChange={(e) => set('testParameter', e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Test Parameters</option>
              {parameters.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>

            <select
              value={filters.equipmentId}
              onChange={(e) => set('equipmentId', e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Equipment</option>
              {equipment.map((eq) => (
                <option key={eq.id} value={eq.id}>
                  {eq.tagNumber} — {eq.name}
                </option>
              ))}
            </select>

            <select
              value={filters.status}
              onChange={(e) => set('status', e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="Open">Open</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Overdue">Overdue</option>
              <option value="Pending">Pending</option>
              <option value="Closed">Closed</option>
            </select>

            <select
              value={filters.priority}
              onChange={(e) => set('priority', e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1.5 text-xs"
            >
              <option value="ALL">All Priorities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
              <option value="Routine">Routine</option>
              <option value="Urgent">Urgent</option>
            </select>
          </div>

          {/* Save & Load filter presets */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500">Saved Presets:</span>
              {presets.length === 0 ? (
                <span className="text-[11px] text-slate-400">None yet</span>
              ) : (
                presets.map((p) => (
                  <span
                    key={p.id}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2 py-0.5 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => onChange({ ...p.filters, organizationId: filters.organizationId })}
                      className="font-medium text-slate-700 dark:text-slate-200 hover:text-[#0F766E]"
                    >
                      {p.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePreset(p.id)}
                      className="text-slate-400 hover:text-rose-500"
                      aria-label={`Delete preset ${p.name}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Preset name..."
                className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1 text-xs w-40"
              />
              <button
                type="button"
                disabled={!presetName.trim() || savingPreset}
                onClick={handleSavePreset}
                className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] disabled:opacity-50 px-2.5 py-1 text-xs font-semibold text-white"
              >
                <Save className="h-3 w-3" />
                Save Filter
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
