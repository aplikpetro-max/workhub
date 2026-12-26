import React from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  CheckSquare,
  FileText,
  FlaskConical,
  Wrench,
  ShieldAlert,
  Users,
  Settings,
  Flame,
  ChevronLeft,
  ChevronRight,
  Boxes,
  PackageCheck,
} from 'lucide-react';
import { useApp, NavModule } from '../../context/AppContext';

export const Sidebar: React.FC = () => {
  const {
    currentModule,
    setCurrentModule,
    sidebarCollapsed,
    setSidebarCollapsed,
    language,
    followUps,
    labRecords,
    activities,
    materialInventory,
    sampleReceivings,
  } = useApp();

  const overdueCount = followUps.filter((f) => f.status === 'Overdue').length;
  const outOfSpecCount = labRecords.filter((l) => l.status === 'Out of Spec').length;
  const totalActivitiesCount = activities.length;
  const pendingSamplesCount = sampleReceivings.filter(
    (s) => s.status === 'Pending Registration'
  ).length;
  const inventoryWarningCount = materialInventory.filter((m) => {
    if (m.condition === 'Expired') return true;
    if (m.expiryDate) {
      const days = Math.ceil(
        (new Date(`${m.expiryDate}T00:00:00`).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );
      if (days <= 90) return true;
    }
    return false;
  }).length;

  interface NavItem {
    id: NavModule;
    labelId: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
    badgeVariant?: 'danger' | 'warning' | 'neutral';
  }

  const navItems: NavItem[] = [
    {
      id: 'dashboard',
      labelId: 'Dashboard',
      labelEn: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      id: 'daily-log',
      labelId: 'Log Kerja Harian',
      labelEn: 'Daily Work Log',
      icon: ClipboardList,
      badge: totalActivitiesCount,
      badgeVariant: 'neutral',
    },
    {
      id: 'follow-up',
      labelId: 'Pelacak Tindak Lanjut',
      labelEn: 'Action Tracker',
      icon: CheckSquare,
      badge: overdueCount > 0 ? overdueCount : undefined,
      badgeVariant: 'danger',
    },
    {
      id: 'weekly-highlight',
      labelId: 'Sorotan Mingguan',
      labelEn: 'Weekly Highlight',
      icon: FileText,
    },
    {
      id: 'lab-monitoring',
      labelId: 'Lab & Monitoring',
      labelEn: 'Lab & Monitoring',
      icon: FlaskConical,
      badge: outOfSpecCount > 0 ? outOfSpecCount : undefined,
      badgeVariant: 'warning',
    },
    {
      id: 'sample-receiving',
      labelId: 'Receiving Sampel',
      labelEn: 'Sample Receiving',
      icon: PackageCheck,
      badge: pendingSamplesCount > 0 ? pendingSamplesCount : sampleReceivings.length || undefined,
      badgeVariant: pendingSamplesCount > 0 ? 'warning' : 'neutral',
    },
    {
      id: 'material-inventory',
      labelId: 'Inventori & Logistik',
      labelEn: 'Material & Logistics',
      icon: Boxes,
      badge: inventoryWarningCount > 0 ? inventoryWarningCount : materialInventory.length || undefined,
      badgeVariant: inventoryWarningCount > 0 ? 'warning' : 'neutral',
    },
    {
      id: 'equipment',
      labelId: 'Peralatan & Servis',
      labelEn: 'Equipment & Maint',
      icon: Wrench,
    },
    {
      id: 'hse',
      labelId: 'Observasi HSE',
      labelEn: 'HSE & Safety',
      icon: ShieldAlert,
    },
    {
      id: 'meetings',
      labelId: 'Rapat & Keputusan',
      labelEn: 'Meetings & MoM',
      icon: Users,
    },
    {
      id: 'settings',
      labelId: 'Pengaturan & Backup',
      labelEn: 'Settings & Backup',
      icon: Settings,
    },
  ];

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-100 transition-all duration-300 ease-in-out ${
        sidebarCollapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Brand logo zone */}
      <div className="flex h-16 items-center justify-between px-4 border-b border-slate-800">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 border border-teal-500/30 text-teal-400">
            <Flame className="h-5 w-5 fill-teal-400/20" />
          </div>
          {!sidebarCollapsed && (
            <div className="flex flex-col">
              <span className="font-bold text-base tracking-tight text-white whitespace-nowrap">
                WorkHub
              </span>
              <span className="text-[10px] font-mono uppercase tracking-wider text-teal-400 font-semibold whitespace-nowrap">
                Aplik Sumas Arifin
              </span>
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="hidden md:flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          title={sidebarCollapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
          aria-label={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4">
        {navItems.map((item) => {
          const isActive = currentModule === item.id;
          const IconComponent = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setCurrentModule(item.id)}
              className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-xs font-medium transition-all ${
                isActive
                  ? 'bg-teal-500/15 text-teal-300 border-l-2 border-teal-400 font-semibold'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
              }`}
              title={sidebarCollapsed ? (language === 'id' ? item.labelId : item.labelEn) : undefined}
            >
              <IconComponent
                className={`h-4 w-4 shrink-0 transition-colors ${
                  isActive ? 'text-teal-400' : 'text-slate-400 group-hover:text-slate-200'
                }`}
              />

              {!sidebarCollapsed && (
                <div className="flex flex-1 items-center justify-between truncate">
                  <span className="truncate">
                    {language === 'id' ? item.labelId : item.labelEn}
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-mono tabular-nums ${
                        item.badgeVariant === 'danger'
                          ? 'bg-rose-500/20 text-rose-300 font-bold'
                          : item.badgeVariant === 'warning'
                          ? 'bg-amber-500/20 text-amber-300 font-semibold'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom status badge / field badge */}
      {!sidebarCollapsed && (
        <div className="p-3 border-t border-slate-800">
          <div className="rounded-lg bg-slate-950/60 p-2.5 border border-slate-800/80">
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
              <span>Database Lokal</span>
              <span className="font-mono text-teal-400 text-[10px]">IndexedDB Active</span>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="truncate">Tersimpan Otomatis di Browser</span>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
