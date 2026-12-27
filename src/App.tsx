/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { QuickAddModal } from './components/layout/QuickAddModal';
import { GlobalSearchModal } from './components/layout/GlobalSearchModal';

import { DashboardView } from './components/dashboard/DashboardView';
import { DailyLogView } from './components/dailyLog/DailyLogView';
import { FollowUpView } from './components/followUp/FollowUpView';
import { WeeklyHighlightView } from './components/weeklyHighlight/WeeklyHighlightView';
import { LabMonitoringView } from './components/labMonitoring/LabMonitoringView';
import { MaterialInventoryView } from './components/inventory/MaterialInventoryView';
import { SampleReceivingView } from './components/sampleReceiving/SampleReceivingView';
import { EquipmentView } from './components/equipment/EquipmentView';
import { HSEView } from './components/hse/HSEView';
import { MeetingsView } from './components/meetings/MeetingsView';
import { SettingsView } from './components/settings/SettingsView';
import { ModuleFoundationView } from './components/foundation/ModuleFoundationView';
import { ModuleConfigurationView } from './components/admin/ModuleConfigurationView';

const MainLayout: React.FC = () => {
  const { currentModule, sidebarCollapsed, isLoading } = useApp();

  const renderModule = () => {
    switch (currentModule) {
      case 'dashboard':
        return <DashboardView />;
      case 'daily-log':
        return <DailyLogView />;
      case 'follow-up':
        return <FollowUpView />;
      case 'weekly-highlight':
        return <WeeklyHighlightView />;
      case 'lab-monitoring':
        return <LabMonitoringView />;
      case 'sample-receiving':
        return <SampleReceivingView />;
      case 'material-inventory':
        return <MaterialInventoryView />;
      case 'equipment':
        return <EquipmentView />;
      case 'hse':
        return <HSEView />;
      case 'meetings':
        return <MeetingsView />;
      case 'settings':
        return <SettingsView />;
      case 'module-configuration':
        return <ModuleConfigurationView />;
      case 'analytics-reports':
      case 'test-requests':
      case 'analytical-results':
      case 'qc-management':
      case 'certificate-of-analysis':
      case 'equipment-instruments':
      case 'calibration-management':
      case 'chemical-reagents':
      case 'quality-management':
      case 'document-control':
      case 'deviation-capa':
      case 'audit-trail':
      case 'operational-monitoring':
      case 'sampling-schedule':
      case 'organization-sites':
      case 'user-management':
      case 'form-builder':
      case 'workflow-builder':
      case 'dashboard-builder':
        return <ModuleFoundationView route={currentModule} />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0B1120] text-[#172033] dark:text-slate-100 flex flex-col antialiased">
      {/* Sidebar (fixed on desktop + slide-over drawer on mobile) */}
      <Sidebar />

      {/* Main Content Viewport */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ease-in-out ${
          sidebarCollapsed ? 'md:pl-[68px]' : 'md:pl-64'
        }`}
      >
        <Header />

        <main className="flex-1 p-4 md:p-6 max-w-[1440px] w-full mx-auto">
          {isLoading ? (
            <div className="space-y-4">
              <div className="h-8 w-56 rounded-lg bg-slate-200/70 dark:bg-slate-800 animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-24 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] animate-pulse"
                  />
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 h-72 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] animate-pulse" />
                <div className="h-72 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] animate-pulse" />
              </div>
            </div>
          ) : (
            renderModule()
          )}
        </main>
      </div>

      {/* Global Modals */}
      <QuickAddModal />
      <GlobalSearchModal />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}
