import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  Plus,
  Bell,
  Sun,
  Moon,
  Menu,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Languages,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const Header: React.FC = () => {
  const {
    theme,
    toggleTheme,
    language,
    setLanguage,
    currentModule,
    setCurrentModule,
    sidebarCollapsed,
    setSidebarCollapsed,
    openQuickAdd,
    openSearch,
    notifications,
    markNotificationAsRead,
    clearAllNotifications,
    userProfile,
  } = useApp();

  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  // Close notifications dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const getModuleTitle = () => {
    switch (currentModule) {
      case 'dashboard':
        return language === 'id' ? 'Dashboard Operasional' : 'Operational Dashboard';
      case 'daily-log':
        return language === 'id' ? 'Log Kerja Harian' : 'Daily Work Log';
      case 'follow-up':
        return language === 'id' ? 'Pelacak Tindak Lanjut' : 'Follow-up & Action Tracker';
      case 'weekly-highlight':
        return language === 'id' ? 'Generator Sorotan Mingguan' : 'Weekly Highlight Generator';
      case 'lab-monitoring':
        return language === 'id' ? 'Pemantauan Laboratorium & Produksi' : 'Laboratory & Production Monitoring';
      case 'sample-receiving':
        return language === 'id' ? 'Receiving & Registrasi Sampel' : 'Sample Receiving & Register';
      case 'material-inventory':
        return language === 'id' ? 'Inventori Material & Logistik Lab' : 'Material Inventory & Logistics';
      case 'equipment':
        return language === 'id' ? 'Log Peralatan & Troubleshooting' : 'Equipment & Maintenance Log';
      case 'hse':
        return language === 'id' ? 'Observasi HSE & Keselamatan' : 'HSE & Safety Observations';
      case 'meetings':
        return language === 'id' ? 'Rapat Operasi & Keputusan' : 'Meetings & Decisions';
      case 'settings':
        return language === 'id' ? 'Pengaturan & Backup Data' : 'Settings & Data Backup';
      default:
        return 'WorkHub';
    }
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-4 backdrop-blur-md md:px-6">
      {/* Left zone: Sidebar toggle + Breadcrumb module title */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          aria-label="Toggle Sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold text-slate-900 dark:text-white">
            {getModuleTitle()}
          </span>
          <span className="text-slate-400 dark:text-slate-600 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span className="hidden text-xs text-slate-500 dark:text-slate-400 sm:inline truncate max-w-xs">
            {userProfile?.facility || 'CPP Tambora'}
          </span>
        </div>
      </div>

      {/* Center / Search zone */}
      <div className="hidden md:flex items-center flex-1 max-w-md mx-6">
        <button
          type="button"
          onClick={openSearch}
          className="flex w-full items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-1.5 text-xs text-slate-400 hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <span>{language === 'id' ? 'Cari aktivitas, tindakan, lab, peralatan...' : 'Search logs, actions, lab tests...'}</span>
          </div>
          <kbd className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[10px] font-mono text-slate-400 dark:text-slate-500">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right zone: Actions + Language + Theme + Notifications + User */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Mobile Search button */}
        <button
          type="button"
          onClick={openSearch}
          className="md:hidden rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          title="Search"
          aria-label="Search"
        >
          <Search className="h-4 w-4" />
        </button>

        {/* Quick Add Button */}
        <button
          type="button"
          onClick={() => openQuickAdd()}
          className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-teal-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{language === 'id' ? 'Catat Baru' : 'Quick Add'}</span>
          <kbd className="hidden lg:inline text-[10px] opacity-75 font-mono ml-0.5">⌘Q</kbd>
        </button>

        {/* Language switch */}
        <button
          type="button"
          onClick={() => setLanguage(language === 'id' ? 'en' : 'id')}
          className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title={language === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
        >
          <Languages className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          <span className="font-mono uppercase">{language}</span>
        </button>

        {/* Theme switch */}
        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
          title={theme === 'dark' ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}
          aria-label="Toggle Theme"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-600" />}
        </button>

        {/* Notifications Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
            className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white font-mono">
                {unreadCount}
              </span>
            )}
          </button>

          {notifDropdownOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-50 overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {language === 'id' ? 'Pemberitahuan Operasional' : 'Operational Alerts'}
                  </span>
                  <span className="font-mono text-xs text-slate-400 dark:text-slate-500">
                    ({notifications.length})
                  </span>
                </div>
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={clearAllNotifications}
                    className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    {language === 'id' ? 'Hapus Semua' : 'Clear All'}
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
                {notifications.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-slate-400">
                    <CheckCircle2 className="mx-auto mb-1 h-5 w-5 text-emerald-500" />
                    <span>{language === 'id' ? 'Tidak ada alert baru. Operasi normal.' : 'No active alerts. Nominal state.'}</span>
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        markNotificationAsRead(n.id);
                        setCurrentModule(n.targetModule);
                        setNotifDropdownOpen(false);
                      }}
                      className={`cursor-pointer px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                        !n.read ? 'bg-teal-50/40 dark:bg-teal-950/20' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {n.type === 'critical' ? (
                          <AlertOctagon className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {n.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {n.message}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User avatar / badge */}
        <div
          onClick={() => setCurrentModule('settings')}
          className="flex items-center gap-2 cursor-pointer pl-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 p-1 transition-colors"
          title="User Profile & Settings"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-500/15 text-teal-400 border border-teal-500/30 text-xs font-bold font-mono">
            {userProfile?.name
              ? userProfile.name
                  .split(' ')
                  .map((w) => w[0])
                  .filter(Boolean)
                  .slice(0, 3)
                  .join('')
                  .toUpperCase()
              : 'ASA'}
          </div>
          <div className="hidden xl:block text-left">
            <p className="text-xs font-semibold text-slate-900 dark:text-white leading-tight truncate max-w-[140px]">
              {userProfile?.name || 'Aplik Sumas Arifin'}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
              {userProfile?.title || 'Lead Operations'}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
};
