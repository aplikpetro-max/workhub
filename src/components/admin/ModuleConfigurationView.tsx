import React, { useMemo, useState } from 'react';
import {
  Blocks,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Lock,
  RotateCcw,
  Shield,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_ORGANIZATION_ID,
  NAV_ICON_MAP,
  PLATFORM_NAV_GROUPS,
  PLATFORM_NAV_ITEMS,
  ROLE_PERMISSION_PRESETS,
  TenantNavigationProfile,
  hasNavPermission,
  loadLocalTenantNavProfile,
  resetLocalTenantNavProfile,
  saveLocalTenantNavProfile,
} from '../../config/navigationConfig';

export const ModuleConfigurationView: React.FC = () => {
  const { language, setCurrentModule } = useApp();
  const organizationId = DEFAULT_ORGANIZATION_ID;

  const [profile, setProfile] = useState<TenantNavigationProfile>(() => {
    return (
      loadLocalTenantNavProfile(organizationId) ?? {
        organizationId,
        previewRoleId: 'platform_admin',
        items: {},
      }
    );
  });

  const [savedToast, setSavedToast] = useState<string | null>(null);

  const flashSaved = (msg: string) => {
    setSavedToast(msg);
    window.setTimeout(() => setSavedToast(null), 2200);
  };

  const activeRolePreset = useMemo(() => {
    return (
      ROLE_PERMISSION_PRESETS.find((r) => r.id === (profile.previewRoleId || 'platform_admin')) ??
      ROLE_PERMISSION_PRESETS[0]
    );
  }, [profile.previewRoleId]);

  const stats = useMemo(() => {
    const productionCount = PLATFORM_NAV_ITEMS.filter((i) => i.isImplemented).length;
    const foundationCount = PLATFORM_NAV_ITEMS.filter((i) => !i.isImplemented).length;
    const visibleCount = PLATFORM_NAV_ITEMS.filter((item) => {
      if (item.lockedVisible) return true;
      const overrideVisible = profile.items?.[item.id]?.visible ?? item.visible;
      return overrideVisible && hasNavPermission(activeRolePreset.permissions, item.requiredPermission);
    }).length;
    return { productionCount, foundationCount, visibleCount, total: PLATFORM_NAV_ITEMS.length };
  }, [activeRolePreset, profile.items]);

  const persistProfile = (next: TenantNavigationProfile, message: string) => {
    setProfile(next);
    saveLocalTenantNavProfile(next);
    flashSaved(message);
  };

  const handleRoleChange = (roleId: string) => {
    const next: TenantNavigationProfile = {
      ...profile,
      organizationId,
      previewRoleId: roleId,
    };
    persistProfile(
      next,
      language === 'id'
        ? 'Pratinjau izin peran diterapkan ke sidebar.'
        : 'Role permission preview applied to sidebar.'
    );
  };

  const handleToggleItem = (itemId: string, currentlyVisible: boolean) => {
    const nextItems = {
      ...(profile.items ?? {}),
      [itemId]: {
        ...(profile.items?.[itemId] ?? {}),
        visible: !currentlyVisible,
      },
    };
    persistProfile(
      {
        ...profile,
        organizationId,
        items: nextItems,
      },
      language === 'id'
        ? 'Visibilitas modul diperbarui.'
        : 'Module visibility updated.'
    );
  };

  const handleReset = () => {
    resetLocalTenantNavProfile(organizationId);
    setProfile({
      organizationId,
      previewRoleId: 'platform_admin',
      items: {},
    });
    flashSaved(
      language === 'id'
        ? 'Konfigurasi navigasi dikembalikan ke default.'
        : 'Navigation configuration reset to defaults.'
    );
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#10172A] dark:bg-[#12B8A6]/15 text-[#21C7B7] border border-[#10172A]/10 dark:border-[#12B8A6]/30">
            <Blocks className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-[#172033] dark:text-white">
                Module Configuration
              </h1>
              <span className="inline-flex items-center gap-1 rounded-md border border-[#12B8A6]/35 bg-[#12B8A6]/12 px-2 py-0.5 text-[11px] font-semibold text-[#0F766E] dark:text-[#21C7B7]">
                {language === 'id' ? 'Konfigurasi Lokal' : 'Local Preview Active'}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#718096] dark:text-slate-400">
              System Administration · {language === 'id' ? 'Scope Organisasi:' : 'Organization Scope:'}{' '}
              <span className="font-mono">{organizationId}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3.5 py-2 text-[13px] font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{language === 'id' ? 'Reset Default' : 'Reset Defaults'}</span>
        </button>
      </div>

      {/* Honest Scope Banner */}
      <div className="flex items-start gap-3 rounded-xl border border-[#3986D8]/30 bg-sky-50/70 dark:bg-sky-950/20 px-4 py-3.5">
        <Info className="h-4.5 w-4.5 text-[#3986D8] shrink-0 mt-0.5" />
        <p className="text-[13px] text-[#334155] dark:text-slate-300 leading-relaxed">
          {language === 'id'
            ? 'Pengaturan di bawah langsung mengubah sidebar WorkHub di browser ini (disimpan terisolasi di localStorage per organizationId). Otorisasi keamanan penuh dan penyimpanan lintas perangkat akan aktif setelah backend autentikasi multi-tenant tersedia.'
            : 'Changes below immediately update the WorkHub sidebar in this browser (stored isolated in localStorage per organizationId). Full security enforcement and cross-device sync require the multi-tenant auth backend.'}
        </p>
      </div>

      {savedToast && (
        <div className="flex items-center gap-2 rounded-lg border border-[#16A085]/30 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2 text-xs font-medium text-[#0F766E] dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Summary Counts */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <span className="text-xs text-[#718096] dark:text-slate-400">
            {language === 'id' ? 'Total Modul Terdaftar' : 'Total Registered Modules'}
          </span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#172033] dark:text-white">
            {stats.total}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <span className="text-xs text-[#718096] dark:text-slate-400">
            {language === 'id' ? 'Modul Operasional (CRUD)' : 'Production Modules'}
          </span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#16A085]">
            {stats.productionCount}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <span className="text-xs text-[#718096] dark:text-slate-400">
            {language === 'id' ? 'Halaman Fondasi' : 'Foundation Pages'}
          </span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#E5A52B]">
            {stats.foundationCount}
          </p>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <span className="text-xs text-[#718096] dark:text-slate-400">
            {language === 'id' ? 'Tampil di Sidebar Saat Ini' : 'Visible in Sidebar Now'}
          </span>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#3986D8]">
            {stats.visibleCount}
          </p>
        </div>
      </div>

      {/* Permission Visibility Preview */}
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[#12B8A6]" />
          <h2 className="text-sm font-semibold text-[#172033] dark:text-white">
            {language === 'id'
              ? 'Pratinjau Visibilitas Berbasis Izin (Role Preset)'
              : 'Permission-Based Visibility Preview (Role Preset)'}
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {ROLE_PERMISSION_PRESETS.map((preset) => {
            const isSelected = activeRolePreset.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleRoleChange(preset.id)}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-[#12B8A6] bg-[#12B8A6]/[0.07]'
                    : 'border-[#E5EAF0] dark:border-slate-800 hover:border-[#12B8A6]/40'
                }`}
              >
                <p className="text-[13px] font-semibold text-[#172033] dark:text-white">
                  {language === 'id' ? preset.labelId : preset.labelEn}
                </p>
                <p className="mt-0.5 text-[11px] text-[#718096] dark:text-slate-400">
                  {language === 'id' ? preset.descriptionId : preset.descriptionEn}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Module Registry Grouped Table */}
      <div className="space-y-4">
        {PLATFORM_NAV_GROUPS.map((group) => {
          const items = PLATFORM_NAV_ITEMS.filter((i) => i.groupId === group.id).sort(
            (a, b) => a.order - b.order
          );

          return (
            <div
              key={group.id}
              className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-900/50 px-4 py-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
                  {language === 'id' ? group.labelId : group.labelEn}
                </h3>
                <span className="text-[11px] font-mono text-[#718096]">
                  {items.length} {language === 'id' ? 'modul' : 'modules'}
                </span>
              </div>

              <div className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                {items.map((item) => {
                  const Icon = NAV_ICON_MAP[item.iconKey];
                  const overrideVisible = profile.items?.[item.id]?.visible ?? item.visible;
                  const effectiveToggle = item.lockedVisible ? true : overrideVisible;
                  const permitted =
                    item.lockedVisible ||
                    hasNavPermission(activeRolePreset.permissions, item.requiredPermission);

                  return (
                    <div
                      key={item.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F5F7FA] dark:bg-slate-800 text-[#172033] dark:text-slate-300">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setCurrentModule(item.route)}
                              className="text-[13px] font-semibold text-[#172033] dark:text-white hover:text-[#12B8A6] transition-colors truncate"
                            >
                              {language === 'id' ? item.labelId : item.labelEn}
                            </button>
                            {item.isImplemented ? (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 text-[10px] font-semibold text-[#16A085] border border-[#16A085]/25">
                                <CheckCircle2 className="h-2.5 w-2.5" />
                                Production
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300 border border-[#E5A52B]/30">
                                <Wrench className="h-2.5 w-2.5" />
                                Foundation
                              </span>
                            )}
                            {!permitted && (
                              <span className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-[#718096]">
                                <Lock className="h-2.5 w-2.5" />
                                {language === 'id' ? 'Disembunyikan Peran' : 'Hidden by Role'}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-mono text-[#718096] dark:text-slate-400 truncate mt-0.5">
                            {item.route} · {item.requiredPermission}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {item.lockedVisible ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-[#718096]">
                            <Lock className="h-3 w-3" />
                            <span>{language === 'id' ? 'Terkunci' : 'Required'}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleItem(item.id, effectiveToggle)}
                            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                              effectiveToggle
                                ? 'border-[#12B8A6]/40 bg-[#12B8A6]/10 text-[#0F766E] dark:text-[#21C7B7] hover:bg-[#12B8A6]/20'
                                : 'border-[#E5EAF0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-[#718096] hover:bg-slate-100'
                            }`}
                          >
                            {effectiveToggle ? (
                              <>
                                <Eye className="h-3 w-3" />
                                <span>{language === 'id' ? 'Tampil' : 'Visible'}</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3 w-3" />
                                <span>{language === 'id' ? 'Tersembunyi' : 'Hidden'}</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
