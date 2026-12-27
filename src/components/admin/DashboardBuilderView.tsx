import React, { useMemo, useState } from 'react';
import {
  LayoutGrid,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  Save,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { DashboardLayoutRecord, DashboardWidgetDef } from '../../types';

const ROLE_PROFILES: DashboardLayoutRecord['roleProfile'][] = [
  'Executive',
  'Lab Manager',
  'Maintenance',
  'HSE',
];

const DEFAULT_WIDGETS: DashboardWidgetDef[] = [
  { id: 'w-act', key: 'activities', title: 'Daily Work Log Entries', sourceModule: 'daily-log', size: 'sm', visible: true, order: 1 },
  { id: 'w-actn', key: 'followUps', title: 'Open Action Items', sourceModule: 'follow-up', size: 'sm', visible: true, order: 2 },
  { id: 'w-smp', key: 'sampleReceivings', title: 'Registered Samples', sourceModule: 'sample-receiving', size: 'sm', visible: true, order: 3 },
  { id: 'w-qc', key: 'qcSamples', title: 'QC Samples Tracked', sourceModule: 'qc-management', size: 'sm', visible: true, order: 4 },
  { id: 'w-eqp', key: 'equipment', title: 'Equipment Assets', sourceModule: 'equipment-instruments', size: 'md', visible: true, order: 5 },
  { id: 'w-dev', key: 'deviations', title: 'Deviation & CAPA Cases', sourceModule: 'deviation-capa', size: 'md', visible: true, order: 6 },
  { id: 'w-hse', key: 'hse', title: 'HSE Observations', sourceModule: 'hse', size: 'md', visible: true, order: 7 },
  { id: 'w-doc', key: 'controlledDocuments', title: 'Controlled Documents', sourceModule: 'document-control', size: 'lg', visible: true, order: 8 },
];

export const DashboardBuilderView: React.FC = () => {
  const {
    dashboardLayouts,
    saveDashboardLayout,
    activities,
    followUps,
    sampleReceivings,
    qcSamples,
    equipment,
    deviations,
    hse,
    controlledDocuments,
    userProfile,
    language,
    appendLimsAuditLog,
  } = useApp();

  const [roleProfile, setRoleProfile] = useState<DashboardLayoutRecord['roleProfile']>('Executive');
  const [draftWidgets, setDraftWidgets] = useState<DashboardWidgetDef[] | null>(null);
  const [savedNotice, setSavedNotice] = useState('');

  const storedLayout = dashboardLayouts.find((l) => l.roleProfile === roleProfile);
  const widgets = useMemo(() => {
    const base = draftWidgets ?? storedLayout?.widgets ?? DEFAULT_WIDGETS;
    return [...base].sort((a, b) => a.order - b.order);
  }, [draftWidgets, storedLayout]);

  const realMetrics = useMemo<Record<string, { value: number; subtitle: string }>>(
    () => ({
      activities: { value: activities.length, subtitle: 'Recorded in Daily Work Log' },
      followUps: {
        value: followUps.filter((f) => f.status !== 'Completed' && f.status !== 'Cancelled').length,
        subtitle: `of ${followUps.length} total action items`,
      },
      sampleReceivings: { value: sampleReceivings.length, subtitle: 'Sample Management records' },
      qcSamples: {
        value: qcSamples.length,
        subtitle: `${qcSamples.filter((q) => q.evaluation === 'FAIL').length} flagged FAIL`,
      },
      equipment: {
        value: equipment.length,
        subtitle: `${equipment.filter((e) => e.calibrationStatus === 'Overdue').length} overdue calibration`,
      },
      deviations: {
        value: deviations.length,
        subtitle: `${deviations.filter((d) => d.status !== 'Closed').length} open cases`,
      },
      hse: {
        value: hse.length,
        subtitle: `${hse.filter((h) => h.status === 'Open').length} open observations`,
      },
      controlledDocuments: {
        value: controlledDocuments.length,
        subtitle: `${controlledDocuments.filter((d) => d.status === 'Approved').length} approved docs`,
      },
    }),
    [activities, followUps, sampleReceivings, qcSamples, equipment, deviations, hse, controlledDocuments]
  );

  const handleSelectProfile = (p: DashboardLayoutRecord['roleProfile']) => {
    setRoleProfile(p);
    setDraftWidgets(null);
    setSavedNotice('');
  };

  const mutateWidgets = (fn: (list: DashboardWidgetDef[]) => DashboardWidgetDef[]) => {
    setDraftWidgets(
      fn(widgets.map((w) => ({ ...w }))).map((w, idx) => ({ ...w, order: idx + 1 }))
    );
    setSavedNotice('');
  };

  const move = (idx: number, dir: -1 | 1) => {
    mutateWidgets((list) => {
      const target = idx + dir;
      if (target < 0 || target >= list.length) return list;
      const copy = [...list];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const handleSave = async () => {
    const now = new Date().toISOString();
    const record: DashboardLayoutRecord = {
      id: storedLayout?.id || `DBL-${roleProfile.replace(/\s+/g, '-').toUpperCase()}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      roleProfile,
      widgets: widgets.map((w, idx) => ({ ...w, order: idx + 1 })),
      updatedBy: userProfile.name || 'Admin',
      updatedAt: now,
    };
    await saveDashboardLayout(record);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'dashboard_layout',
      entityId: record.id,
      entityLabel: `Dashboard Layout · ${roleProfile}`,
      action: 'Saved Dashboard Layout',
      actor: userProfile.name || 'Admin',
      actorEmail: userProfile.email,
      details: `${record.widgets.filter((w) => w.visible).length}/${record.widgets.length} widgets visible.`,
    });
    setDraftWidgets(null);
    setSavedNotice(
      language === 'id'
        ? `Tata letak profil ${roleProfile} berhasil disimpan.`
        : `Layout for ${roleProfile} saved.`
    );
  };

  const handleReset = () => {
    setDraftWidgets(DEFAULT_WIDGETS.map((w) => ({ ...w })));
    setSavedNotice('');
  };

  const spanClass = (size: DashboardWidgetDef['size']) => {
    if (size === 'lg') return 'md:col-span-2 lg:col-span-4';
    if (size === 'md') return 'md:col-span-2 lg:col-span-2';
    return 'md:col-span-1 lg:col-span-1';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-[#0F766E]/10 text-[#0F766E] dark:text-[#21C7B7] flex items-center justify-center">
            <LayoutGrid className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#172033] dark:text-white tracking-tight">
              {language === 'id' ? 'Perancang Dashboard (Dashboard Builder)' : 'Dashboard Builder'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'id'
                ? 'Atur widget KPI per profil peran dengan ukuran grid, visibilitas, urutan, dan pratinjau data real.'
                : 'Customize KPI widgets per role profile with grid sizes, visibility toggles, ordering, and live real-data preview.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Default
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D6660] px-4 py-2 text-sm font-semibold text-white"
          >
            <Save className="h-4 w-4" />
            Save Layout
          </button>
        </div>
      </div>

      {/* Role selector */}
      <div className="flex flex-wrap gap-1.5">
        {ROLE_PROFILES.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => handleSelectProfile(p)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              roleProfile === p
                ? 'bg-[#0F766E] text-white'
                : 'bg-white dark:bg-[#11192C] border border-[#E5EAF0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {savedNotice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-900/20 dark:border-emerald-800 px-4 py-2 text-xs text-emerald-800 dark:text-emerald-200">
          {savedNotice}
        </div>
      )}

      {/* Widget configuration list */}
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Widget Configuration — {roleProfile}
        </div>
        <div className="space-y-2">
          {widgets.map((w, idx) => (
            <div
              key={w.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() =>
                    mutateWidgets((list) =>
                      list.map((item, i) => (i === idx ? { ...item, visible: !item.visible } : item))
                    )
                  }
                  className={`p-1 rounded ${w.visible ? 'text-[#0F766E]' : 'text-slate-400'}`}
                  title={w.visible ? 'Hide widget' : 'Show widget'}
                >
                  {w.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
                <div className="min-w-0">
                  <div className={`text-xs font-semibold truncate ${w.visible ? 'text-slate-800 dark:text-slate-100' : 'text-slate-400 line-through'}`}>
                    {w.title}
                  </div>
                  <div className="text-[10px] font-mono text-slate-400">{w.sourceModule}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={w.size}
                  onChange={(e) =>
                    mutateWidgets((list) =>
                      list.map((item, i) =>
                        i === idx ? { ...item, size: e.target.value as DashboardWidgetDef['size'] } : item
                      )
                    )
                  }
                  className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2 py-1 text-xs"
                >
                  <option value="sm">Small (1 col)</option>
                  <option value="md">Medium (2 cols)</option>
                  <option value="lg">Wide (4 cols)</option>
                </select>
                <button type="button" onClick={() => move(idx, -1)} className="p-1 text-slate-400 hover:text-slate-700">
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => move(idx, 1)} className="p-1 text-slate-400 hover:text-slate-700">
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Preview strictly from real AppContext metrics */}
      <div className="space-y-2.5">
        <div className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1">
          Live Preview (Real Database Counts) — {roleProfile}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {widgets
            .filter((w) => w.visible)
            .map((w) => {
              const metric = realMetrics[w.key] || { value: 0, subtitle: w.sourceModule };
              return (
                <div
                  key={w.id}
                  className={`${spanClass(w.size)} rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4`}
                >
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{w.title}</div>
                  <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#172033] dark:text-white">
                    {metric.value}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">{metric.subtitle}</div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};
