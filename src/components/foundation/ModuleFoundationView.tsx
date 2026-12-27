import React, { useMemo } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Info,
  Layers,
  Lock,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useApp, NavModule } from '../../context/AppContext';
import {
  PLATFORM_NAV_GROUPS,
  PLATFORM_NAV_ITEMS,
  NAV_ICON_MAP,
} from '../../config/navigationConfig';
import {
  MODULE_FOUNDATION_SPECS,
  FoundationMetricKey,
} from '../../config/moduleFoundations';
import {
  getPendingLabApprovals,
  isEquipmentMaintenanceDue,
  isFollowUpOverdue,
} from '../../utils/operations';

interface ModuleFoundationViewProps {
  route: NavModule;
}

export const ModuleFoundationView: React.FC<ModuleFoundationViewProps> = ({ route }) => {
  const {
    language,
    setCurrentModule,
    activities,
    followUps,
    labRecords,
    samplingPoints,
    sampleReceivings,
    materialInventory,
    equipment,
    hse,
    meetings,
    reports,
  } = useApp();

  const navItem = useMemo(
    () => PLATFORM_NAV_ITEMS.find((item) => item.route === route),
    [route]
  );
  const navGroup = useMemo(
    () => PLATFORM_NAV_GROUPS.find((g) => g.id === navItem?.groupId),
    [navItem]
  );
  const spec = MODULE_FOUNDATION_SPECS[route];

  const liveCounts = useMemo<Record<FoundationMetricKey, number>>(
    () => ({
      activities: activities.length,
      followUps: followUps.length,
      overdueFollowUps: followUps.filter((f) => isFollowUpOverdue(f)).length,
      labRecords: labRecords.length,
      outOfSpecLab: labRecords.filter((l) => l.status === 'Out of Spec').length,
      samplingPoints: samplingPoints.length,
      pendingLabApprovals: getPendingLabApprovals(samplingPoints).length,
      sampleReceivings: sampleReceivings.length,
      materialInventory: materialInventory.length,
      chemicalItems: materialInventory.filter(
        (m) => m.category === 'Chemical' || m.category === 'Reagent'
      ).length,
      equipment: equipment.length,
      equipmentWithCalibration: equipment.filter(
        (e) => Boolean(e.calibrationDate || e.calibrationStatus)
      ).length,
      equipmentMaintenanceDue: equipment.filter((e) => isEquipmentMaintenanceDue(e)).length,
      hse: hse.length,
      openHse: hse.filter((h) => h.status !== 'Closed').length,
      meetings: meetings.length,
      reports: reports.length,
    }),
    [
      activities,
      equipment,
      followUps,
      hse,
      labRecords,
      materialInventory,
      meetings,
      reports,
      sampleReceivings,
      samplingPoints,
    ]
  );

  if (!navItem || !spec) {
    return null;
  }

  const Icon = NAV_ICON_MAP[navItem.iconKey] ?? Layers;
  const title = language === 'id' ? navItem.titleId : navItem.titleEn;
  const groupLabel = navGroup
    ? language === 'id'
      ? navGroup.labelId
      : navGroup.labelEn
    : 'WorkHub';
  const summary = language === 'id' ? spec.summaryId : spec.summaryEn;
  const dataStrategy = language === 'id' ? spec.dataStrategyId : spec.dataStrategyEn;
  const capabilities =
    language === 'id' ? spec.plannedCapabilitiesId : spec.plannedCapabilitiesEn;

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#10172A] dark:bg-[#12B8A6]/15 text-[#21C7B7] border border-[#10172A]/10 dark:border-[#12B8A6]/30">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-[#172033] dark:text-white">
                {title}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#E5A52B]/35 bg-[#E5A52B]/12 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                <Wrench className="h-3 w-3" />
                {language === 'id'
                  ? 'Fondasi · Belum Operasional'
                  : 'Foundation · Planned Module'}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#718096] dark:text-slate-400">
              {groupLabel} · {spec.phaseLabel}
            </p>
          </div>
        </div>

        {navItem.linkedExistingRoute && (
          <button
            type="button"
            onClick={() => setCurrentModule(navItem.linkedExistingRoute!)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#12B8A6] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#0ea393] transition-colors shrink-0"
          >
            <span>
              {language === 'id' ? 'Buka Modul Aktif Terkait' : 'Open Linked Active Module'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Honest Implementation Status Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-[#E5A52B]/35 bg-amber-50/70 dark:bg-amber-950/20 px-4 py-3.5">
        <Info className="h-4.5 w-4.5 text-[#E5A52B] shrink-0 mt-0.5" />
        <div className="space-y-1 text-[13px]">
          <p className="font-semibold text-[#172033] dark:text-amber-100">
            {language === 'id'
              ? 'Status Implementasi: Halaman Fondasi (Tanpa Data Fiktif)'
              : 'Implementation Status: Module Foundation (No Mock Data)'}
          </p>
          <p className="text-[#4A5568] dark:text-slate-300 leading-relaxed">{summary}</p>
        </div>
      </div>

      {/* Real Database Counts (only shown when linked to live existing IndexedDB stores) */}
      {spec.liveMetrics.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-[#12B8A6]" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#718096] dark:text-slate-400">
              {language === 'id'
                ? 'Ringkasan Data Aktual Terkait (Database WorkHub)'
                : 'Connected Live Records (WorkHub Database)'}
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {spec.liveMetrics.map((metric) => (
              <button
                key={`${metric.key}-${metric.labelEn}`}
                type="button"
                onClick={() => setCurrentModule(metric.targetRoute)}
                className="group flex flex-col items-start rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 text-left transition-colors hover:border-[#12B8A6]/60"
              >
                <span className="text-xs font-medium text-[#718096] dark:text-slate-400">
                  {language === 'id' ? metric.labelId : metric.labelEn}
                </span>
                <span className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#172033] dark:text-white">
                  {liveCounts[metric.key]}
                </span>
                <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#12B8A6] group-hover:underline">
                  <span>{language === 'id' ? 'Lihat sumber data' : 'Open source module'}</span>
                  <ArrowRight className="h-3 w-3" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Scope & Architecture Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Planned Capabilities */}
        <div className="lg:col-span-2 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E5EAF0] dark:border-slate-800 pb-3">
            <Layers className="h-4 w-4 text-[#12B8A6]" />
            <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
              {language === 'id' ? 'Cakupan Fitur Terencana' : 'Planned Module Capabilities'}
            </h2>
          </div>

          <ul className="space-y-2.5">
            {capabilities.map((cap, idx) => (
              <li
                key={idx}
                className="flex items-start gap-2.5 text-[13px] text-[#172033] dark:text-slate-200"
              >
                <CheckCircle2 className="h-4 w-4 text-[#718096] dark:text-slate-500 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{cap}</span>
              </li>
            ))}
          </ul>

          <div className="pt-3 border-t border-[#E5EAF0] dark:border-slate-800 space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#718096] dark:text-slate-400">
              {language === 'id'
                ? 'Strategi Data & Anti-Duplikasi'
                : 'Data Strategy & Non-Duplication'}
            </p>
            <p className="text-[13px] text-[#4A5568] dark:text-slate-300 leading-relaxed">
              {dataStrategy}
            </p>
          </div>
        </div>

        {/* Configuration Metadata & Dependencies */}
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#E5EAF0] dark:border-slate-800 pb-3">
            <ShieldCheck className="h-4 w-4 text-[#3986D8]" />
            <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
              {language === 'id' ? 'Metadata & Akses Modul' : 'Module Metadata & Access'}
            </h2>
          </div>

          <dl className="space-y-3 text-xs">
            <div>
              <dt className="text-[#718096] dark:text-slate-400">Module ID</dt>
              <dd className="mt-0.5 font-mono text-[#172033] dark:text-slate-100 bg-[#F5F7FA] dark:bg-slate-900/70 rounded px-2 py-1 border border-[#E5EAF0] dark:border-slate-800">
                {navItem.moduleId}
              </dd>
            </div>
            <div>
              <dt className="text-[#718096] dark:text-slate-400">Route Key</dt>
              <dd className="mt-0.5 font-mono text-[#172033] dark:text-slate-100 bg-[#F5F7FA] dark:bg-slate-900/70 rounded px-2 py-1 border border-[#E5EAF0] dark:border-slate-800">
                {navItem.route}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-1 text-[#718096] dark:text-slate-400">
                <Lock className="h-3 w-3" />
                <span>Required Permission</span>
              </dt>
              <dd className="mt-0.5 font-mono text-[#172033] dark:text-slate-100 bg-[#F5F7FA] dark:bg-slate-900/70 rounded px-2 py-1 border border-[#E5EAF0] dark:border-slate-800">
                {navItem.requiredPermission}
              </dd>
            </div>
          </dl>

          <div className="pt-3 border-t border-[#E5EAF0] dark:border-slate-800 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#718096] dark:text-slate-400">
              {language === 'id' ? 'Ketergantungan Teknis' : 'Technical Dependencies'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {spec.dependencies.map((dep) => (
                <span
                  key={dep}
                  className="rounded-md border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-1 text-[11px] font-medium text-[#172033] dark:text-slate-300"
                >
                  {dep}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Direct Links to Existing Working Modules */}
      {spec.linkedModules.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#718096] dark:text-slate-400">
            {language === 'id'
              ? 'Modul Aktif yang Dapat Digunakan Saat Ini'
              : 'Available Active Modules Today'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {spec.linkedModules.map((link) => (
              <button
                key={link.route}
                type="button"
                onClick={() => setCurrentModule(link.route)}
                className="group flex items-center justify-between gap-3 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 text-left transition-colors hover:border-[#12B8A6]/60"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#172033] dark:text-white group-hover:text-[#12B8A6] transition-colors">
                    {language === 'id' ? link.labelId : link.labelEn}
                  </p>
                  <p className="mt-0.5 text-xs text-[#718096] dark:text-slate-400">
                    {language === 'id' ? link.descriptionId : link.descriptionEn}
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-[#718096] group-hover:text-[#12B8A6] shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
