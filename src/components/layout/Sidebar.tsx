import React, { useMemo, useState, useEffect } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  X,
} from 'lucide-react';
import { useApp, NavModule } from '../../context/AppContext';
import {
  isFollowUpOverdue,
  isEquipmentMaintenanceDue,
  getPendingLabApprovals,
} from '../../utils/operations';
import { isRecordExpired, isRecordWarning } from '../inventory/inventoryHelpers';
import { getCertificateValidity } from '../profile/certificateHelpers';
import {
  DEFAULT_ORGANIZATION_ID,
  NAV_CONFIG_UPDATED_EVENT,
  NavGroupId,
  loadLocalTenantNavProfile,
  resolveTenantNavigation,
} from '../../config/navigationConfig';

interface BadgeMeta {
  count: number;
  variant: 'danger' | 'warning' | 'info' | 'neutral';
}

interface CollapsedTooltipState {
  label: string;
  groupLabel: string;
  badge?: number;
  top: number;
}

export const Sidebar: React.FC = () => {
  const {
    currentModule,
    setCurrentModule,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    language,
    followUps,
    labRecords,
    samplingPoints,
    activities,
    materialInventory,
    sampleReceivings,
    testRequests,
    coaDocuments,
    qcSamples,
    qcBatches,
    equipment,
    deviations,
    samplingSchedules,
    userProfile,
  } = useApp();

  // Organization scope placeholder until server auth provides verified org ID
  const organizationId = DEFAULT_ORGANIZATION_ID;
  const groupStateStorageKey = `workhub_nav_collapsed_groups_${organizationId}`;

  const [collapsedGroups, setCollapsedGroups] = useState<Partial<Record<NavGroupId, boolean>>>(
    () => {
      try {
        const raw = localStorage.getItem(groupStateStorageKey);
        return raw ? (JSON.parse(raw) as Partial<Record<NavGroupId, boolean>>) : {};
      } catch {
        return {};
      }
    }
  );

  const [hoveredTooltip, setHoveredTooltip] = useState<CollapsedTooltipState | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(groupStateStorageKey, JSON.stringify(collapsedGroups));
    } catch {
      // Ignore storage quota errors
    }
  }, [collapsedGroups, groupStateStorageKey]);

  // Clear floating tooltip whenever sidebar expands or drawer opens
  useEffect(() => {
    if (!sidebarCollapsed) {
      setHoveredTooltip(null);
    }
  }, [sidebarCollapsed]);

  const [navConfigVersion, setNavConfigVersion] = useState(0);

  useEffect(() => {
    const handleNavConfigUpdate = () => setNavConfigVersion((v) => v + 1);
    window.addEventListener(NAV_CONFIG_UPDATED_EVENT, handleNavConfigUpdate);
    return () => window.removeEventListener(NAV_CONFIG_UPDATED_EVENT, handleNavConfigUpdate);
  }, []);

  const tenantNavProfile = useMemo(
    () => loadLocalTenantNavProfile(organizationId),
    [organizationId, navConfigVersion]
  );

  const navGroups = useMemo(
    () =>
      resolveTenantNavigation({
        language,
        organizationId,
        tenantProfile: tenantNavProfile,
        includeFoundations: true,
      }),
    [language, organizationId, tenantNavProfile]
  );

  // Automatically ensure the group containing the active module is expanded when navigating
  useEffect(() => {
    const activeGroup = navGroups.find((g) =>
      g.items.some((item) => item.route === currentModule)
    );
    if (activeGroup) {
      setCollapsedGroups((prev) =>
        prev[activeGroup.id] ? { ...prev, [activeGroup.id]: false } : prev
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentModule]);

  const badgesByRoute = useMemo<Partial<Record<NavModule, BadgeMeta>>>(() => {
    const overdueCount = followUps.filter((f) => isFollowUpOverdue(f)).length;
    const outOfSpecCount = labRecords.filter((l) => l.status === 'Out of Spec').length;
    const pendingApprovalCount = getPendingLabApprovals(samplingPoints).length;
    const labBadgeCount = outOfSpecCount + pendingApprovalCount;
    const pendingSamplesCount = sampleReceivings.filter(
      (s) => s.status === 'Pending Registration'
    ).length;
    const pendingTestRequestsCount = testRequests.filter(
      (r) => r.status === 'Submitted' || r.status === 'On Hold'
    ).length;
    const pendingAnalyticalCount = samplingPoints.reduce(
      (sum, sp) =>
        sum +
        sp.parameters.filter(
          (p) =>
            p.reviewStatus === 'Pending Review' ||
            p.approvalStatus === 'Pending Approval'
        ).length,
      0
    );
    const inventoryAlertCount = materialInventory.filter(
      (m) => isRecordExpired(m) || isRecordWarning(m)
    ).length;
    const hasExpiredMaterial = materialInventory.some((m) => isRecordExpired(m));
    const pendingCoaCount = coaDocuments.filter(
      (c) =>
        c.status === 'Draft' ||
        c.status === 'Awaiting Approval' ||
        c.status === 'Ready to Issue'
    ).length;
    const hasAwaitingOrDraftCoa = coaDocuments.some(
      (c) => c.status === 'Awaiting Approval' || c.status === 'Draft'
    );
    const qcFailCount = qcSamples.filter(
      (s) => s.evaluation === 'FAIL' && s.workflowStatus !== 'Approved'
    ).length;
    const qcHoldBatchCount = qcBatches.filter(
      (b) => b.status === 'On Hold' || b.status === 'QC Failed' || b.releaseStatus === 'On Hold'
    ).length;
    const qcPendingReviewCount = qcSamples.filter(
      (s) => s.workflowStatus === 'Submitted' || s.workflowStatus === 'Under Review'
    ).length;
    const qcAttentionCount = qcFailCount + qcHoldBatchCount + qcPendingReviewCount;
    const hasQcFailOrHold = qcFailCount > 0 || qcHoldBatchCount > 0;
    const equipmentDueCount = equipment.filter((e) => isEquipmentMaintenanceDue(e)).length;
    const todayStr = new Date().toISOString().slice(0, 10);
    const calibrationOverdueCount = equipment.filter((e) => e.calibrationStatus === 'Overdue').length;
    const calibrationDueSoonCount = equipment.filter((e) => e.calibrationStatus === 'Due Soon').length;
    const calibrationAttentionCount = calibrationOverdueCount + calibrationDueSoonCount;
    const chemRecords = materialInventory.filter(
      (m) => m.category === 'Chemical' || m.category === 'Reagent'
    );
    const chemAlertCount = chemRecords.filter(
      (m) =>
        isRecordExpired(m) ||
        Boolean(m.postOpeningExpiryDate && m.postOpeningExpiryDate < todayStr) ||
        Boolean(m.reorderRequested) ||
        (m.minStockLevel !== undefined && m.qty <= m.minStockLevel)
    ).length;
    const chemHasExpired = chemRecords.some(
      (m) =>
        isRecordExpired(m) ||
        Boolean(m.postOpeningExpiryDate && m.postOpeningExpiryDate < todayStr)
    );
    const openDeviationsCount = deviations.filter((d) => d.status !== 'Closed').length;
    const hasCriticalDeviation = deviations.some(
      (d) => d.status !== 'Closed' && (d.severity === 'Critical' || d.severity === 'High')
    );
    const missedSamplingCount = samplingSchedules.filter(
      (s) =>
        s.status === 'Missed' ||
        s.status === 'Delayed' ||
        (s.status === 'Scheduled' && s.scheduledDate < todayStr)
    ).length;

    return {
      'daily-log':
        activities.length > 0
          ? { count: activities.length, variant: 'neutral' }
          : undefined,
      'follow-up':
        overdueCount > 0 ? { count: overdueCount, variant: 'danger' } : undefined,
      'lab-monitoring':
        labBadgeCount > 0
          ? { count: labBadgeCount, variant: outOfSpecCount > 0 ? 'warning' : 'info' }
          : undefined,
      'sample-receiving':
        pendingSamplesCount + pendingTestRequestsCount > 0
          ? {
              count: pendingSamplesCount + pendingTestRequestsCount,
              variant:
                pendingSamplesCount > 0 || testRequests.some((r) => r.status === 'On Hold')
                  ? 'warning'
                  : 'info',
            }
          : undefined,
      'analytical-results':
        pendingAnalyticalCount > 0
          ? { count: pendingAnalyticalCount, variant: 'info' }
          : undefined,
      'qc-management':
        qcAttentionCount > 0
          ? { count: qcAttentionCount, variant: hasQcFailOrHold ? 'danger' : 'info' }
          : undefined,
      'certificate-of-analysis':
        pendingCoaCount > 0
          ? { count: pendingCoaCount, variant: hasAwaitingOrDraftCoa ? 'warning' : 'info' }
          : undefined,
      'material-inventory':
        inventoryAlertCount > 0
          ? {
              count: inventoryAlertCount,
              variant: hasExpiredMaterial ? 'danger' : 'warning',
            }
          : undefined,
      equipment:
        equipmentDueCount > 0
          ? { count: equipmentDueCount, variant: 'warning' }
          : undefined,
      'calibration-management':
        calibrationAttentionCount > 0
          ? {
              count: calibrationAttentionCount,
              variant: calibrationOverdueCount > 0 ? 'danger' : 'warning',
            }
          : undefined,
      'chemical-reagents':
        chemAlertCount > 0
          ? { count: chemAlertCount, variant: chemHasExpired ? 'danger' : 'warning' }
          : undefined,
      'deviation-capa':
        openDeviationsCount > 0
          ? {
              count: openDeviationsCount,
              variant: hasCriticalDeviation ? 'danger' : 'warning',
            }
          : undefined,
      'sampling-schedule':
        missedSamplingCount > 0
          ? { count: missedSamplingCount, variant: 'warning' }
          : undefined,
      profile: (() => {
        const certs = userProfile?.certificates || [];
        let expired = 0;
        let expiring = 0;
        for (const cert of certs) {
          const v = getCertificateValidity(cert);
          if (v.status === 'expired') expired += 1;
          else if (v.status === 'expiring') expiring += 1;
        }
        const total = expired + expiring;
        return total > 0
          ? { count: total, variant: expired > 0 ? 'danger' : 'warning' }
          : undefined;
      })(),
    };
  }, [
    activities.length,
    coaDocuments,
    deviations,
    equipment,
    followUps,
    labRecords,
    materialInventory,
    qcBatches,
    qcSamples,
    sampleReceivings,
    samplingPoints,
    samplingSchedules,
    testRequests,
    userProfile?.certificates,
  ]);

  const toggleGroup = (groupId: NavGroupId) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  const handleSelectRoute = (route: NavModule) => {
    setCurrentModule(route);
    setMobileSidebarOpen(false);
    setHoveredTooltip(null);
  };

  const userInitials = userProfile?.name
    ? userProfile.name
        .split(' ')
        .map((w) => w[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'WH';

  const getBadgeClasses = (variant: BadgeMeta['variant'], isActive: boolean) => {
    if (isActive) {
      return 'bg-white/20 text-white font-semibold';
    }
    switch (variant) {
      case 'danger':
        return 'bg-[#E05252] text-white font-semibold';
      case 'warning':
        return 'bg-[#E5A52B]/25 text-amber-200 font-semibold';
      case 'info':
        return 'bg-[#3986D8]/25 text-sky-200 font-semibold';
      default:
        return 'bg-white/[0.10] text-slate-200 font-medium';
    }
  };

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const collapsed = isMobileDrawer ? false : sidebarCollapsed;

    return (
      <div className="flex h-full flex-col bg-[#0E1629] text-slate-100 border-r border-white/[0.06]">
        {/* Brand Zone */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-white/[0.07] ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelectRoute('dashboard')}
            className={`flex items-center gap-2.5 overflow-hidden text-left ${
              collapsed ? 'justify-center' : 'min-w-0'
            }`}
            title={collapsed ? 'WorkHub — Enterprise Operations Platform' : undefined}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#12B8A6]/15 border border-[#12B8A6]/35 text-[#21C7B7]">
              <Layers className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="font-bold text-[15px] tracking-tight text-white leading-tight whitespace-nowrap">
                  WorkHub
                </span>
                <span className="text-[10px] text-slate-400 truncate leading-tight">
                  Enterprise Operations Platform
                </span>
              </div>
            )}
          </button>

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(false)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
              aria-label="Close Navigation"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            !collapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                className="hidden md:flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                title={language === 'id' ? 'Ciutkan Sidebar' : 'Collapse Sidebar'}
                aria-label="Collapse Sidebar"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )
          )}
        </div>

        {/* Expand button when desktop rail is collapsed */}
        {collapsed && !isMobileDrawer && (
          <div className="hidden md:flex justify-center pt-2 pb-1">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="flex h-7 w-10 items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
              title={language === 'id' ? 'Perluas Sidebar' : 'Expand Sidebar'}
              aria-label="Expand Sidebar"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Configuration-Driven Grouped Navigation */}
        <nav
          aria-label="Primary Navigation"
          className="flex-1 overflow-y-auto overflow-x-hidden px-2.5 py-3 space-y-3.5 [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.22)_transparent]"
        >
          {navGroups.map((group, groupIdx) => {
            const isGroupCollapsed = !collapsed && Boolean(collapsedGroups[group.id]);
            const groupBadgeTotal = group.items.reduce(
              (sum, it) => sum + (badgesByRoute[it.route]?.count ?? 0),
              0
            );

            return (
              <div
                key={group.id}
                className={
                  collapsed && groupIdx > 0
                    ? 'pt-2.5 border-t border-white/[0.06] space-y-1'
                    : 'space-y-1'
                }
              >
                {!collapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    aria-expanded={!isGroupCollapsed}
                    className="group flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1 text-left transition-colors hover:bg-white/[0.04]"
                  >
                    <span className="truncate text-[10px] font-semibold uppercase tracking-[0.09em] text-slate-400/80 group-hover:text-slate-200">
                      {group.label}
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {isGroupCollapsed && groupBadgeTotal > 0 && (
                        <span className="rounded bg-white/[0.10] px-1.5 py-0.5 text-[9px] font-mono tabular-nums text-slate-200">
                          {groupBadgeTotal}
                        </span>
                      )}
                      {isGroupCollapsed ? (
                        <ChevronRight className="h-3 w-3 text-slate-500 group-hover:text-slate-300" />
                      ) : (
                        <ChevronDown className="h-3 w-3 text-slate-500 group-hover:text-slate-300" />
                      )}
                    </span>
                  </button>
                )}

                {!isGroupCollapsed && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const isActive = currentModule === item.route;
                      const IconComponent = item.icon;
                      const badge = badgesByRoute[item.route];

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectRoute(item.route)}
                          aria-current={isActive ? 'page' : undefined}
                          title={
                            !collapsed
                              ? item.isImplemented
                                ? item.label
                                : `${item.label} (${language === 'id' ? 'Fondasi' : 'Foundation'})`
                              : undefined
                          }
                          onMouseEnter={(e) => {
                            if (!collapsed) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            setHoveredTooltip({
                              label: item.isImplemented
                                ? item.label
                                : `${item.label} · ${language === 'id' ? 'Fondasi' : 'Foundation'}`,
                              groupLabel: group.label,
                              badge: badge?.count,
                              top: rect.top + rect.height / 2,
                            });
                          }}
                          onMouseLeave={() => {
                            if (collapsed) setHoveredTooltip(null);
                          }}
                          onFocus={(e) => {
                            if (!collapsed) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            setHoveredTooltip({
                              label: item.isImplemented
                                ? item.label
                                : `${item.label} · ${language === 'id' ? 'Fondasi' : 'Foundation'}`,
                              groupLabel: group.label,
                              badge: badge?.count,
                              top: rect.top + rect.height / 2,
                            });
                          }}
                          onBlur={() => {
                            if (collapsed) setHoveredTooltip(null);
                          }}
                          className={`group relative flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                            collapsed ? 'justify-center px-0' : ''
                          } ${
                            isActive
                              ? 'bg-[#0F766E] text-white shadow-xs ring-1 ring-inset ring-[#14B8A6]/35'
                              : 'text-slate-300/90 hover:bg-white/[0.06] hover:text-white'
                          }`}
                        >
                          <IconComponent
                            className={`h-4 w-4 shrink-0 transition-colors ${
                              isActive
                                ? 'text-white'
                                : 'text-slate-400 group-hover:text-slate-100'
                            }`}
                          />

                          {!collapsed ? (
                            <div className="flex flex-1 items-center justify-between min-w-0 gap-2">
                              <span className="truncate">{item.label}</span>
                              {badge && badge.count > 0 && (
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-mono tabular-nums leading-none shrink-0 ${getBadgeClasses(
                                    badge.variant,
                                    isActive
                                  )}`}
                                >
                                  {badge.count > 99 ? '99+' : badge.count}
                                </span>
                              )}
                            </div>
                          ) : (
                            badge &&
                            badge.count > 0 && (
                              <span
                                className={`absolute top-1.5 right-2 h-1.5 w-1.5 rounded-full ${
                                  badge.variant === 'danger'
                                    ? 'bg-[#E05252]'
                                    : badge.variant === 'warning'
                                    ? 'bg-[#E5A52B]'
                                    : badge.variant === 'info'
                                    ? 'bg-[#3986D8]'
                                    : 'bg-slate-400'
                                }`}
                              />
                            )
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Footer: Logged-in User Profile */}
        <div className="shrink-0 border-t border-white/[0.07] p-2.5">
          <button
            type="button"
            onClick={() => handleSelectRoute('profile')}
            className={`flex w-full items-center gap-2.5 rounded-lg p-2 text-left transition-colors hover:bg-white/[0.06] ${
              collapsed ? 'justify-center' : ''
            }`}
            title={
              collapsed
                ? `${userProfile?.name || 'WorkHub User'} · Profil Pengguna`
                : undefined
            }
          >
            {userProfile?.avatarDataUrl ? (
              <img
                src={userProfile.avatarDataUrl}
                alt={userProfile.name || 'User Avatar'}
                className="h-8 w-8 shrink-0 rounded-full object-cover border border-[#12B8A6]/45"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#12B8A6]/20 border border-[#12B8A6]/35 text-[#21C7B7] text-xs font-bold font-mono">
                {userInitials}
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-semibold text-white">
                  {userProfile?.name || 'Aplik Sumas Arifin'}
                </div>
                <div className="truncate text-[11px] text-slate-400">
                  {userProfile?.facility || userProfile?.title || 'Operations'}
                </div>
              </div>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Fixed Sidebar */}
      <aside
        className={`hidden md:block fixed inset-y-0 left-0 z-40 transition-all duration-300 ease-in-out ${
          sidebarCollapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Non-clipped Floating Tooltip for Collapsed Desktop Sidebar */}
      {sidebarCollapsed && hoveredTooltip && (
        <div
          className="hidden md:flex fixed left-[76px] z-50 -translate-y-1/2 pointer-events-none items-center gap-2 rounded-lg border border-white/10 bg-[#0E1629] px-3 py-1.5 text-xs text-white shadow-xl whitespace-nowrap"
          style={{ top: hoveredTooltip.top }}
          role="tooltip"
        >
          <div className="flex flex-col">
            <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400 leading-tight">
              {hoveredTooltip.groupLabel}
            </span>
            <span className="font-semibold text-[12px] leading-snug">
              {hoveredTooltip.label}
            </span>
          </div>
          {hoveredTooltip.badge !== undefined && hoveredTooltip.badge > 0 && (
            <span className="rounded bg-[#0F766E] px-1.5 py-0.5 text-[10px] font-mono tabular-nums text-white">
              {hoveredTooltip.badge}
            </span>
          )}
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#0E1629]/65 backdrop-blur-[2px]"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
