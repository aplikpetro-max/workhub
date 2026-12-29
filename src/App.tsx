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
import { UserProfileView } from './components/profile/UserProfileView';
import { ModuleFoundationView } from './components/foundation/ModuleFoundationView';
import { ModuleConfigurationView } from './components/admin/ModuleConfigurationView';
import { AnalyticalResultsView } from './components/analyticalResults/AnalyticalResultsView';
import { CoaView } from './components/coa/CoaView';
import { PublicCoaVerificationView } from './components/coa/PublicCoaVerificationView';
import { QcManagementView } from './components/qc/QcManagementView';
import { EquipmentInstrumentsView } from './components/resources/EquipmentInstrumentsView';
import { CalibrationManagementView } from './components/resources/CalibrationManagementView';
import { ChemicalReagentsView } from './components/resources/ChemicalReagentsView';
import { QualityManagementView } from './components/quality/QualityManagementView';
import { DocumentControlView } from './components/quality/DocumentControlView';
import { DeviationCapaView } from './components/quality/DeviationCapaView';
import { AuditTrailView } from './components/quality/AuditTrailView';
import { OperationalMonitoringView } from './components/operations/OperationalMonitoringView';
import { SamplingScheduleView } from './components/operations/SamplingScheduleView';
import { OrganizationSitesView } from './components/admin/OrganizationSitesView';
import { UserManagementView } from './components/admin/UserManagementView';
import { FormBuilderView } from './components/admin/FormBuilderView';
import { WorkflowBuilderView } from './components/admin/WorkflowBuilderView';
import { DashboardBuilderView } from './components/admin/DashboardBuilderView';
import { AnalyticsView } from './components/analytics/AnalyticsView';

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
        return <SampleReceivingView initialTab="register" />;
      case 'material-inventory':
        return <MaterialInventoryView />;
      case 'equipment':
        return <EquipmentView />;
      case 'hse':
        return <HSEView />;
      case 'meetings':
        return <MeetingsView />;
      case 'profile':
        return <UserProfileView />;
      case 'settings':
        return <SettingsView />;
      case 'module-configuration':
        return <ModuleConfigurationView />;
      case 'test-requests':
        return <SampleReceivingView initialTab="requests" />;
      case 'analytical-results':
        return <AnalyticalResultsView />;
      case 'certificate-of-analysis':
        return <CoaView />;
      case 'qc-management':
        return <QcManagementView />;
      case 'equipment-instruments':
        return <EquipmentInstrumentsView />;
      case 'calibration-management':
        return <CalibrationManagementView />;
      case 'chemical-reagents':
        return <ChemicalReagentsView />;
      case 'quality-management':
        return <QualityManagementView />;
      case 'document-control':
        return <DocumentControlView />;
      case 'deviation-capa':
        return <DeviationCapaView />;
      case 'audit-trail':
        return <AuditTrailView />;
      case 'operational-monitoring':
        return <OperationalMonitoringView />;
      case 'sampling-schedule':
        return <SamplingScheduleView />;
      case 'organization-sites':
        return <OrganizationSitesView />;
      case 'user-management':
        return <UserManagementView />;
      case 'form-builder':
        return <FormBuilderView />;
      case 'workflow-builder':
        return <WorkflowBuilderView />;
      case 'dashboard-builder':
        return <DashboardBuilderView />;
      case 'analytics-reports':
        return <AnalyticsView />;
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
  const [verifyCoaToken, setVerifyCoaToken] = React.useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('verify_coa');
    return token !== null ? token.trim() : null;
  });

  if (verifyCoaToken !== null) {
    return (
      <PublicCoaVerificationView
        token={verifyCoaToken}
        onExit={() => {
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            url.searchParams.delete('verify_coa');
            window.history.replaceState({}, '', url.pathname + url.search + url.hash);
          }
          setVerifyCoaToken(null);
        }}
      />
    );
  }

  return (
    <AppProvider>
      <MainLayout />
    </AppProvider>
  );
}
