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
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col antialiased">
      {/* Sidebar */}
      <Sidebar />

      {/* Main Content Viewport */}
      <div
        className={`flex-1 flex flex-col transition-all duration-300 ease-in-out ${
          sidebarCollapsed ? 'md:pl-16' : 'md:pl-64'
        }`}
      >
        <Header />

        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {isLoading ? (
            <div className="flex h-96 items-center justify-center text-xs text-slate-400">
              <div className="flex flex-col items-center gap-3">
                <div className="h-7 w-7 rounded-full border-2 border-teal-500 border-t-transparent animate-spin" />
                <span>Memuat Database Operasional WorkHub - Aplik Sumas Arifin...</span>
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
