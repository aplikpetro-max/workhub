import React, { useState, useRef, useEffect, useMemo } from 'react';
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
  Info,
  Languages,
  ChevronRight,
  ClipboardList,
  CheckSquare,
  FlaskConical,
  Wrench,
  ShieldAlert,
  Users,
  ChevronDown,
  Settings,
  UserCircle2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_ORGANIZATION_ID,
  NAV_CONFIG_UPDATED_EVENT,
  getNavBreadcrumbForRoute,
  loadLocalTenantNavProfile,
} from '../../config/navigationConfig';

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
    mobileSidebarOpen,
    setMobileSidebarOpen,
    openQuickAdd,
    openSearch,
    notifications,
    markNotificationAsRead,
    clearAllNotifications,
    userProfile,
  } = useApp();

  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [quickAddMenuOpen, setQuickAddMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const quickAddRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifDropdownOpen(false);
      }
      if (quickAddRef.current && !quickAddRef.current.contains(e.target as Node)) {
        setQuickAddMenuOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const [navConfigVersion, setNavConfigVersion] = useState(0);

  useEffect(() => {
    const handleNavConfigUpdate = () => setNavConfigVersion((v) => v + 1);
    window.addEventListener(NAV_CONFIG_UPDATED_EVENT, handleNavConfigUpdate);
    return () => window.removeEventListener(NAV_CONFIG_UPDATED_EVENT, handleNavConfigUpdate);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const tenantNavProfile = useMemo(
    () => loadLocalTenantNavProfile(DEFAULT_ORGANIZATION_ID),
    [navConfigVersion]
  );
  const { groupLabel, moduleTitle } = useMemo(
    () =>
      getNavBreadcrumbForRoute(
        currentModule,
        language,
        DEFAULT_ORGANIZATION_ID,
        tenantNavProfile
      ),
    [currentModule, language, tenantNavProfile]
  );

  const quickActions = [
    {
      type: 'activity' as const,
      labelId: 'Catat Aktivitas Harian',
      labelEn: 'Log Daily Activity',
      icon: ClipboardList,
    },
    {
      type: 'followup' as const,
      labelId: 'Tambah Action Item',
      labelEn: 'New Action Item',
      icon: CheckSquare,
    },
    {
      type: 'lab' as const,
      labelId: 'Input Uji Lab',
      labelEn: 'New Lab Result',
      icon: FlaskConical,
    },
    {
      type: 'equipment' as const,
      labelId: 'Log Peralatan',
      labelEn: 'Log Equipment Issue',
      icon: Wrench,
    },
    {
      type: 'hse' as const,
      labelId: 'Observasi HSE',
      labelEn: 'HSE Observation',
      icon: ShieldAlert,
    },
    {
      type: 'meeting' as const,
      labelId: 'Notulen Rapat (MoM)',
      labelEn: 'Meeting & MoM',
      icon: Users,
    },
  ];

  const userInitials = userProfile?.name
    ? userProfile.name
        .split(' ')
        .map((w) => w[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'WH';

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between gap-3 border-b border-[#E5EAF0] dark:border-slate-800 bg-white/95 dark:bg-[#11192C]/95 px-4 backdrop-blur-md md:px-6">
      {/* Left: Sidebar toggle + Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        {/* Mobile Drawer Toggle */}
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          className="md:hidden rounded-lg p-2 text-[#718096] hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
          aria-label="Open Navigation Menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Desktop Collapse Toggle */}
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="hidden md:flex rounded-lg p-2 text-[#718096] hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
          aria-label="Toggle Sidebar"
        >
          <Menu className="h-4.5 w-4.5" />
        </button>

        <nav className="flex items-center gap-1.5 text-[13px] min-w-0" aria-label="Breadcrumb">
          <span className="hidden sm:inline text-[#718096] dark:text-slate-400 whitespace-nowrap">
            {groupLabel}
          </span>
          <ChevronRight className="hidden sm:inline h-3.5 w-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
          <span className="font-semibold text-[#172033] dark:text-white truncate">
            {moduleTitle}
          </span>
        </nav>
      </div>

      {/* Center: Global Search */}
      <div className="hidden lg:flex items-center flex-1 max-w-md mx-4">
        <button
          type="button"
          onClick={openSearch}
          className="flex w-full items-center justify-between rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900/60 px-3 py-1.5 text-[13px] text-[#718096] dark:text-slate-400 hover:border-[#12B8A6]/60 hover:text-[#172033] dark:hover:text-slate-200 transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">
              {language === 'id'
                ? 'Cari aktivitas, action, sampel, material, alat...'
                : 'Search activities, actions, samples, equipment...'}
            </span>
          </div>
          <kbd className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-[#718096] shrink-0 ml-2">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right: Actions + Controls + Profile */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Search icon on smaller screens */}
        <button
          type="button"
          onClick={openSearch}
          className="lg:hidden rounded-lg p-2 text-[#718096] hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
          aria-label="Global Search"
        >
          <Search className="h-4 w-4" />
        </button>

        {/* Quick Add Dropdown */}
        <div className="relative" ref={quickAddRef}>
          <button
            type="button"
            onClick={() => setQuickAddMenuOpen((prev) => !prev)}
            className="flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[#0ea393] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {language === 'id' ? 'Quick Add' : 'Quick Add'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 opacity-80 hidden sm:inline" />
          </button>

          {quickAddMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-lg z-50 py-1.5">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-[#718096] dark:text-slate-400 border-b border-[#E5EAF0] dark:border-slate-800 flex items-center justify-between">
                <span>{language === 'id' ? 'Buat Entri Baru' : 'Create New Entry'}</span>
                <kbd className="font-mono text-[10px]">⌘Q</kbd>
              </div>
              {quickActions.map((qa) => {
                const Icon = qa.icon;
                return (
                  <button
                    key={qa.type}
                    type="button"
                    onClick={() => {
                      setQuickAddMenuOpen(false);
                      openQuickAdd(qa.type);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-2 text-[13px] text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors"
                  >
                    <Icon className="h-4 w-4 text-[#12B8A6]" />
                    <span>{language === 'id' ? qa.labelId : qa.labelEn}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Language Toggle */}
        <button
          type="button"
          onClick={() => setLanguage(language === 'id' ? 'en' : 'id')}
          className="flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-300 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          title={language === 'id' ? 'Switch to English' : 'Ganti ke Bahasa Indonesia'}
        >
          <Languages className="h-3.5 w-3.5 text-[#12B8A6]" />
          <span className="font-mono uppercase">{language}</span>
        </button>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          className="rounded-lg p-2 text-[#718096] hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          aria-label="Toggle Theme"
        >
          {theme === 'dark' ? (
            <Sun className="h-4 w-4 text-[#E5A52B]" />
          ) : (
            <Moon className="h-4 w-4 text-[#172033]" />
          )}
        </button>

        {/* Notifications Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
            className="relative rounded-lg p-2 text-[#718096] hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E05252] px-1 text-[10px] font-bold text-white font-mono">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {notifDropdownOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-xl z-50 overflow-hidden">
              <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold text-[#172033] dark:text-white">
                    {language === 'id' ? 'Pusat Notifikasi' : 'Notification Center'}
                  </span>
                  <span className="font-mono text-xs text-[#718096]">
                    ({notifications.length})
                  </span>
                </div>
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={clearAllNotifications}
                    className="text-xs text-[#718096] hover:text-[#172033] dark:hover:text-white"
                  >
                    {language === 'id' ? 'Bersihkan' : 'Clear All'}
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-[#E5EAF0] dark:divide-slate-800">
                {notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center text-xs text-[#718096]">
                    <CheckCircle2 className="mx-auto mb-1.5 h-5 w-5 text-[#16A085]" />
                    <span>
                      {language === 'id'
                        ? 'Tidak ada pemberitahuan mendesak.'
                        : 'No urgent notifications.'}
                    </span>
                  </div>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        markNotificationAsRead(n.id);
                        setCurrentModule(n.targetModule);
                        setNotifDropdownOpen(false);
                      }}
                      className={`w-full px-4 py-3 text-left transition-colors hover:bg-[#F5F7FA] dark:hover:bg-slate-800/60 ${
                        !n.read ? 'bg-[#12B8A6]/[0.04]' : ''
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {n.type === 'critical' ? (
                          <AlertOctagon className="h-4 w-4 text-[#E05252] shrink-0 mt-0.5" />
                        ) : n.type === 'info' ? (
                          <Info className="h-4 w-4 text-[#3986D8] shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="h-4 w-4 text-[#E5A52B] shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-[#172033] dark:text-slate-100 truncate">
                            {n.title}
                          </p>
                          <p className="text-[11px] text-[#718096] dark:text-slate-400 mt-0.5 line-clamp-2">
                            {n.message}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileMenuOpen((prev) => !prev)}
            className="flex items-center gap-2 rounded-lg p-1 pl-1.5 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors"
            aria-label="User Profile Menu"
          >
            {userProfile?.avatarDataUrl ? (
              <img
                src={userProfile.avatarDataUrl}
                alt={userProfile.name || 'User Avatar'}
                className="h-8 w-8 rounded-full object-cover border border-[#E5EAF0] dark:border-slate-700"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#10172A] dark:bg-[#12B8A6]/20 text-white dark:text-[#21C7B7] text-xs font-bold font-mono">
                {userInitials}
              </div>
            )}
            <div className="hidden xl:block text-left pr-1">
              <p className="text-xs font-semibold text-[#172033] dark:text-white leading-tight truncate max-w-[130px]">
                {userProfile?.name || 'Aplik Sumas Arifin'}
              </p>
              <p className="text-[11px] text-[#718096] dark:text-slate-400 truncate max-w-[130px]">
                {userProfile?.facility || 'CPP Tambora'}
              </p>
            </div>
          </button>

          {profileMenuOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-lg z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-[#E5EAF0] dark:border-slate-800">
                <p className="text-[13px] font-semibold text-[#172033] dark:text-white truncate">
                  {userProfile?.name || 'Aplik Sumas Arifin'}
                </p>
                <p className="text-xs text-[#718096] dark:text-slate-400 truncate">
                  {userProfile?.title || 'Operations'} · {userProfile?.facility || 'Facility'}
                </p>
                {userProfile?.email && (
                  <p className="text-[11px] text-[#718096] font-mono truncate mt-1">
                    {userProfile.email}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setCurrentModule('profile');
                }}
                className="flex w-full items-center gap-2.5 px-4 py-2.5 text-[13px] text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors border-b border-[#E5EAF0] dark:border-slate-800"
              >
                <UserCircle2 className="h-4 w-4 text-[#12B8A6]" />
                <span>{language === 'id' ? 'Profil Pengguna & Sertifikat' : 'User Profile & Certificates'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen(false);
                  setCurrentModule('settings');
                }}
                className="flex w-full items-center gap-2.5 px-4 py-2.5 text-[13px] text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors"
              >
                <Settings className="h-4 w-4 text-[#718096]" />
                <span>{language === 'id' ? 'Pengaturan & Backup' : 'Settings & Backup'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
