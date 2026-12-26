import React, { useState, useMemo } from 'react';
import {
  ClipboardList,
  CheckCircle2,
  Clock,
  AlertTriangle,
  AlertOctagon,
  Calendar,
  Plus,
  ArrowRight,
  TrendingUp,
  FileText,
  FlaskConical,
  Wrench,
  ShieldAlert,
  Sparkles,
  RotateCcw,
  Boxes,
  PackageCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { KPICard } from './KPICard';
import { ActivityChart } from './ActivityChart';
import { TaskStatusPie } from './TaskStatusPie';
import {
  isRecordExpired,
  isRecordWarning,
} from '../inventory/inventoryHelpers';
import { SampleReceivingStatus } from '../../types';

export const DashboardView: React.FC = () => {
  const {
    activities,
    followUps,
    labRecords,
    equipment,
    materialInventory,
    sampleReceivings,
    language,
    setCurrentModule,
    openQuickAdd,
    clearAllWorkflowData,
  } = useApp();

  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  type DateFilterType = 'today' | 'week' | 'month' | 'custom';
  const [dateFilter, setDateFilter] = useState<DateFilterType>('week');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return d.toISOString().split('T')[0];
  });
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().split('T')[0]);

  // Compute date boundaries
  const todayStr = new Date().toISOString().split('T')[0];

  const dateRange = useMemo(() => {
    const now = new Date();
    if (dateFilter === 'today') {
      return { start: todayStr, end: todayStr };
    }
    if (dateFilter === 'week') {
      const day = now.getDay();
      const diffToMonday = now.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(now.setDate(diffToMonday));
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      return {
        start: monday.toISOString().split('T')[0],
        end: sunday.toISOString().split('T')[0],
      };
    }
    if (dateFilter === 'month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return {
        start: firstDay.toISOString().split('T')[0],
        end: lastDay.toISOString().split('T')[0],
      };
    }
    return { start: customStart, end: customEnd };
  }, [dateFilter, customStart, customEnd, todayStr]);

  // Filter activities strictly within selected date range
  const filteredActivities = useMemo(() => {
    return activities.filter(
      (a) => a.activityDate >= dateRange.start && a.activityDate <= dateRange.end
    );
  }, [activities, dateRange]);

  // Calculate dynamic KPIs
  const totalActivities = filteredActivities.length;
  const completedTasks = filteredActivities.filter((a) => a.status === 'Completed').length;
  const ongoingTasks = filteredActivities.filter(
    (a) => a.status === 'In Progress' || a.status === 'Scheduled'
  ).length;

  const openFollowUps = followUps.filter(
    (f) => f.status === 'Open' || f.status === 'In Progress' || f.status === 'Pending'
  ).length;
  const overdueTasks = followUps.filter((f) => f.status === 'Overdue').length;
  const criticalIssues = followUps.filter(
    (f) => f.priority === 'Critical' && f.status !== 'Completed'
  ).length;

  // Today's activities
  const todayActivities = activities.filter((a) => a.activityDate === todayStr);

  // Upcoming deadlines (within next 7 days, not completed)
  const upcomingDeadlines = followUps
    .filter(
      (f) =>
        f.status !== 'Completed' &&
        f.status !== 'Cancelled' &&
        f.dueDate >= todayStr
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 5);

  // Outstanding follow-ups (overdue or high priority)
  const outstandingFollowUps = followUps
    .filter((f) => f.status !== 'Completed' && f.status !== 'Cancelled')
    .sort((a, b) => {
      if (a.status === 'Overdue') return -1;
      if (b.status === 'Overdue') return 1;
      if (a.priority === 'Critical') return -1;
      return 1;
    })
    .slice(0, 5);

  // Material Inventory & Logistics metrics
  const materialStats = useMemo(() => {
    const total = materialInventory.length;
    const received = materialInventory.filter((m) => m.status === 'RECEIVED').length;
    const delivered = materialInventory.filter((m) => m.status === 'DELIVERED').length;
    const expired = materialInventory.filter((m) => isRecordExpired(m)).length;
    const warning = materialInventory.filter((m) => isRecordWarning(m)).length;
    const conditionOk = materialInventory.filter((m) => m.condition === 'OK').length;
    const okPct = total > 0 ? Math.round((conditionOk / total) * 100) : 100;
    const receivedPct = total > 0 ? Math.round((received / total) * 100) : 0;

    // Prioritize expired/warning items, then most recently updated/dated
    const highlights = [...materialInventory]
      .sort((a, b) => {
        const aScore = isRecordExpired(a) ? 2 : isRecordWarning(a) ? 1 : 0;
        const bScore = isRecordExpired(b) ? 2 : isRecordWarning(b) ? 1 : 0;
        if (aScore !== bScore) return bScore - aScore;
        return b.date.localeCompare(a.date);
      })
      .slice(0, 4);

    return { total, received, delivered, expired, warning, okPct, receivedPct, highlights };
  }, [materialInventory]);

  // Sampel Register metrics
  const sampleStats = useMemo(() => {
    const total = sampleReceivings.length;
    const pending = sampleReceivings.filter((s) => s.status === 'Pending Registration').length;
    const registered = sampleReceivings.filter((s) => s.status === 'Registered').length;
    const inAnalysis = sampleReceivings.filter((s) => s.status === 'In Analysis').length;
    const completed = sampleReceivings.filter((s) => s.status === 'Completed').length;
    const dispatched = sampleReceivings.filter((s) => s.status === 'Dispatched').length;
    const delivered = sampleReceivings.filter((s) => s.status === 'Delivered').length;
    const rejected = sampleReceivings.filter((s) => s.status === 'Rejected').length;

    const recent = [...sampleReceivings]
      .sort((a, b) => {
        const cmp = b.receivedDate.localeCompare(a.receivedDate);
        if (cmp !== 0) return cmp;
        return (b.receivedTime || '').localeCompare(a.receivedTime || '');
      })
      .slice(0, 4);

    return {
      total,
      pending,
      registered,
      inAnalysis,
      completed,
      dispatched,
      delivered,
      rejected,
      recent,
    };
  }, [sampleReceivings]);

  const getSampleStatusBadge = (status: SampleReceivingStatus) => {
    switch (status) {
      case 'Pending Registration':
        return 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30';
      case 'Registered':
        return 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30';
      case 'In Analysis':
        return 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30';
      case 'Completed':
        return 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30';
      case 'Dispatched':
        return 'bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-500/30';
      case 'Delivered':
        return 'bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-500/30';
      case 'Rejected':
        return 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30';
    }
  };

  // Priority issues (Critical follow-ups, out-of-spec lab tests, critical equipment, expired materials, urgent samples)
  const priorityIssues = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      source: string;
      severity: 'Critical' | 'High';
      description: string;
      module: 'follow-up' | 'lab-monitoring' | 'equipment' | 'material-inventory' | 'sample-receiving';
    }> = [];

    followUps
      .filter((f) => (f.priority === 'Critical' || f.status === 'Overdue') && f.status !== 'Completed')
      .forEach((f) => {
        list.push({
          id: f.id,
          title: f.title,
          source: `Tindak Lanjut · PIC: ${f.pic}`,
          severity: f.status === 'Overdue' ? 'Critical' : 'High',
          description: f.findingDescription || f.requiredAction,
          module: 'follow-up',
        });
      });

    labRecords
      .filter((l) => l.status === 'Out of Spec')
      .forEach((l) => {
        list.push({
          id: l.id,
          title: `${l.wellOrUnit}: ${l.parameterName} ${l.value} ${l.unit}`,
          source: `Lab QC · Batas Maks: ${l.maxSpec}`,
          severity: 'High',
          description: l.remarks || 'Nilai uji fluida melampaui toleransi spesifikasi proses.',
          module: 'lab-monitoring',
        });
      });

    equipment
      .filter((e) => e.status === 'Under Observation' || e.status === 'Awaiting Spares')
      .forEach((e) => {
        list.push({
          id: e.id,
          title: `${e.tagNumber}: ${e.name}`,
          source: `Integritas Peralatan · ${e.status}`,
          severity: 'Critical',
          description: e.problemDescription,
          module: 'equipment',
        });
      });

    materialInventory
      .filter((m) => isRecordExpired(m) || m.condition === 'Damaged' || m.condition === 'Leaking')
      .forEach((m) => {
        list.push({
          id: m.id,
          title: `${m.material} (#${m.docNo})`,
          source: `Material · ${isRecordExpired(m) ? 'Expired' : m.condition}`,
          severity: 'Critical',
          description: m.expiryDate
            ? `Kedaluwarsa: ${m.expiryDate} · Lokasi: ${m.cabinet || m.goToLocation}`
            : `Kondisi: ${m.condition} · Lokasi: ${m.cabinet || m.goToLocation}`,
          module: 'material-inventory',
        });
      });

    sampleReceivings
      .filter((s) => s.priority === 'Critical' && s.status !== 'Completed' && s.status !== 'Delivered')
      .forEach((s) => {
        list.push({
          id: s.id,
          title: `${s.registerNo}: ${s.samplingPoint}`,
          source: `Sampel Register · ${s.status}`,
          severity: 'High',
          description: `Prioritas Critical dari ${s.originFacility} (${s.receivedDate}).`,
          module: 'sample-receiving',
        });
      });

    return list.slice(0, 6);
  }, [followUps, labRecords, equipment, materialInventory, sampleReceivings]);

  return (
    <div className="space-y-6">
      {/* Top Banner & Date Filter Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {language === 'id' ? 'Ringkasan Eksekutif Operasi' : 'Operations Executive Overview'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'id'
              ? `Periode Aktif: ${dateRange.start} s/d ${dateRange.end} · Data tersinkronisasi langsung dari database lokal`
              : `Active Period: ${dateRange.start} to ${dateRange.end} · Synchronized live with local records`}
          </p>
        </div>

        {/* Date Filter Segmented Controls */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900">
          {[
            { id: 'today', labelId: 'Hari Ini', labelEn: 'Today' },
            { id: 'week', labelId: 'Minggu Ini', labelEn: 'This Week' },
            { id: 'month', labelId: 'Bulan Ini', labelEn: 'This Month' },
            { id: 'custom', labelId: 'Rentang Kustom', labelEn: 'Custom Range' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setDateFilter(item.id as DateFilterType)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                dateFilter === item.id
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white font-semibold'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {language === 'id' ? item.labelId : item.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Date Range Picker inputs when 'custom' is active */}
      {dateFilter === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-xs">
          <Calendar className="h-4 w-4 text-teal-500" />
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {language === 'id' ? 'Pilih Rentang Tanggal:' : 'Select Range:'}
          </span>
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1 text-slate-900 dark:text-slate-100"
          />
          <span className="text-slate-400">s/d</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="rounded border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1 text-slate-900 dark:text-slate-100"
          />
        </div>
      )}

      {/* Workflow Testing Synchronized Status Banner (shown when activities & followUps are empty) */}
      {totalActivities === 0 && openFollowUps === 0 && (
        <div className="rounded-xl border border-teal-500/30 bg-teal-500/5 p-4 text-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-white">
                  {language === 'id'
                    ? 'Alur Kerja (Workflow) Bersih: Daily Log ➔ Action Tracker ➔ Weekly Highlight'
                    : 'Clean Workflow: Daily Log ➔ Action Tracker ➔ Weekly Highlight'}
                </h4>
                <p className="text-xs text-slate-400 mt-0.5">
                  {language === 'id'
                    ? 'Data aktivitas dan tindak lanjut saat ini kosong (0 entri). Seluruh modul telah sinkron: setiap kegiatan yang dicatat di Daily Log dapat dihubungkan ke Action Tracker, langsung tersusun di Weekly Highlight, dan metrik Dashboard ini akan terupdate real-time.'
                    : 'Activity and follow-up stores are clean (0 entries). The modules are synchronized: activities recorded in Daily Log link to Action Tracker, populate Weekly Highlight, and update Dashboard KPIs in real time.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openQuickAdd('activity')}
                className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                + {language === 'id' ? 'Catat Aktivitas Pertama' : 'Log First Activity'}
              </button>
              <button
                type="button"
                onClick={() => setCurrentModule('daily-log')}
                className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-medium transition-colors"
              >
                {language === 'id' ? 'Ke Daily Log' : 'Go to Daily Log'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6 KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <KPICard
          title={language === 'id' ? 'Total Aktivitas' : 'Total Activities'}
          value={totalActivities}
          subtitle={language === 'id' ? 'Dalam periode dipilih' : 'In chosen range'}
          icon={ClipboardList}
          tone="neutral"
          onClick={() => setCurrentModule('daily-log')}
        />
        <KPICard
          title={language === 'id' ? 'Tugas Selesai' : 'Completed Tasks'}
          value={completedTasks}
          subtitle={
            totalActivities > 0
              ? `${Math.round((completedTasks / totalActivities) * 100)}% penyelesaian`
              : '0%'
          }
          icon={CheckCircle2}
          tone="emerald"
          onClick={() => setCurrentModule('daily-log')}
        />
        <KPICard
          title={language === 'id' ? 'Tugas Berjalan' : 'Ongoing Tasks'}
          value={ongoingTasks}
          subtitle={language === 'id' ? 'Progres aktif di lapangan' : 'Field active in progress'}
          icon={Clock}
          tone="teal"
          onClick={() => setCurrentModule('daily-log')}
        />
        <KPICard
          title={language === 'id' ? 'Tindak Lanjut Terbuka' : 'Open Follow-ups'}
          value={openFollowUps}
          subtitle={language === 'id' ? 'Memerlukan koordinasi' : 'Requiring coordination'}
          icon={TrendingUp}
          tone="neutral"
          onClick={() => setCurrentModule('follow-up')}
        />
        <KPICard
          title={language === 'id' ? 'Tugas Terlambat' : 'Overdue Tasks'}
          value={overdueTasks}
          subtitle={language === 'id' ? 'Melewati batas waktu' : 'Passed due date'}
          icon={AlertTriangle}
          tone={overdueTasks > 0 ? 'amber' : 'neutral'}
          onClick={() => setCurrentModule('follow-up')}
        />
        <KPICard
          title={language === 'id' ? 'Isu Kritis' : 'Critical Issues'}
          value={criticalIssues}
          subtitle={language === 'id' ? 'Prioritas tinggi aktif' : 'High priority open'}
          icon={AlertOctagon}
          tone={criticalIssues > 0 ? 'rose' : 'neutral'}
          onClick={() => setCurrentModule('follow-up')}
        />
      </div>

      {/* Quick Actions Row */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              {language === 'id' ? 'Aksi Cepat Operasi' : 'Quick Operational Actions'}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'id' ? 'Pintas alur kerja harian' : 'Shortcut common workflows'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openQuickAdd('activity')}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
            >
              <Plus className="h-3.5 w-3.5 text-teal-500" />
              <span>{language === 'id' ? 'Catat Aktivitas' : 'Log Activity'}</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickAdd('followup')}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
            >
              <Plus className="h-3.5 w-3.5 text-teal-500" />
              <span>{language === 'id' ? 'Tambah Tindak Lanjut' : 'New Action Item'}</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickAdd('lab')}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
            >
              <FlaskConical className="h-3.5 w-3.5 text-cyan-500" />
              <span>{language === 'id' ? 'Uji Lab & BS&W' : 'Lab Test Entry'}</span>
            </button>
            <button
              type="button"
              onClick={() => setCurrentModule('weekly-highlight')}
              className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 transition-colors shadow-sm ml-auto sm:ml-0"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{language === 'id' ? 'Susun Highlight Mingguan' : 'Generate Highlight'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsResetConfirmOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 px-2.5 py-1.5 text-xs font-medium text-rose-400 transition-colors"
              title={language === 'id' ? 'Kosongkan Seluruh Data Alur Kerja (Daily Log, Follow-up, Reports)' : 'Wipe all workflow test data'}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{language === 'id' ? 'Reset Alur Kerja' : 'Reset Workflow'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <div className="h-9 w-9 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center shrink-0">
                <AlertOctagon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-white">
                {language === 'id' ? 'Kosongkan Seluruh Alur Kerja?' : 'Reset All Workflow Data?'}
              </h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {language === 'id'
                ? 'Tindakan ini akan mengosongkan seluruh Log Kerja Harian, Action Tracker, dan Weekly Highlight ke 0 entri untuk pengujian ulang alur kerja. Data sampel laboratorium dan peralatan tetap aman tersimpan.'
                : 'This will wipe all Daily Work Logs, Action Tracker records, and Weekly Highlights to 0 entries for clean workflow testing. Laboratory and equipment records remain intact.'}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 text-xs font-medium text-slate-300 hover:bg-slate-700"
              >
                {language === 'id' ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await clearAllWorkflowData();
                  setIsResetConfirmOpen(false);
                }}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white shadow-sm"
              >
                {language === 'id' ? 'Ya, Kosongkan Sekarang' : 'Yes, Reset Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Charts Section: Weekly Activity Breakdown & Task Status Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'id' ? 'Distribusi Aktivitas per Kategori Kerja' : 'Activity Volume by Work Category'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'id' ? 'Perbandingan kegiatan selesai vs berjalan' : 'Completed vs in-progress work breakdown'}
              </p>
            </div>
          </div>
          <ActivityChart activities={filteredActivities} language={language} />
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'id' ? 'Status Pelacakan Tindak Lanjut' : 'Follow-up Status Distribution'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'id' ? 'Porsi penyelesaian dan keterlambatan' : 'Completion & overdue ratio'}
              </p>
            </div>
          </div>
          <TaskStatusPie followUps={followUps} language={language} />
        </div>
      </div>

      {/* Material Inventory & Sampel Register Status Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Material & Logistics Status Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400">
                <Boxes className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {language === 'id' ? 'Status Material & Logistik' : 'Material & Logistics Status'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {materialStats.total} {language === 'id' ? 'record' : 'records'} · {materialStats.okPct}% {language === 'id' ? 'kondisi OK' : 'condition OK'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCurrentModule('material-inventory')}
              className="text-xs font-medium text-orange-600 dark:text-orange-400 hover:underline flex items-center gap-1 shrink-0"
            >
              <span>{language === 'id' ? 'Lihat Logbook' : 'Open Logbook'}</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            <div className="rounded-lg border border-sky-200/70 dark:border-sky-500/20 bg-sky-50/70 dark:bg-sky-500/10 p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                Received
              </div>
              <div className="mt-1 text-lg font-bold font-mono text-sky-700 dark:text-sky-300">
                {materialStats.received}
              </div>
            </div>
            <div className="rounded-lg border border-orange-200/70 dark:border-orange-500/20 bg-orange-50/70 dark:bg-orange-500/10 p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-orange-700 dark:text-orange-400">
                Delivered
              </div>
              <div className="mt-1 text-lg font-bold font-mono text-orange-700 dark:text-orange-300">
                {materialStats.delivered}
              </div>
            </div>
            <div className="rounded-lg border border-amber-200/70 dark:border-amber-500/20 bg-amber-50/70 dark:bg-amber-500/10 p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Warning
              </div>
              <div className="mt-1 text-lg font-bold font-mono text-amber-700 dark:text-amber-300">
                {materialStats.warning}
              </div>
            </div>
            <div className="rounded-lg border border-rose-200/70 dark:border-rose-500/20 bg-rose-50/70 dark:bg-rose-500/10 p-2.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                Expired
              </div>
              <div className="mt-1 text-lg font-bold font-mono text-rose-700 dark:text-rose-300">
                {materialStats.expired}
              </div>
            </div>
          </div>

          {materialStats.total > 0 && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                <span>Received ({materialStats.receivedPct}%)</span>
                <span>Delivered ({100 - materialStats.receivedPct}%)</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-orange-200 dark:bg-orange-500/30 overflow-hidden flex">
                <div
                  className="h-full bg-sky-500 transition-all"
                  style={{ width: `${materialStats.receivedPct}%` }}
                />
              </div>
            </div>
          )}

          <div className="space-y-2">
            {materialStats.highlights.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400 rounded-lg border border-dashed border-slate-200 dark:border-slate-800">
                <p>{language === 'id' ? 'Belum ada data material tercatat.' : 'No material inventory records yet.'}</p>
                <button
                  type="button"
                  onClick={() => setCurrentModule('material-inventory')}
                  className="mt-1.5 text-orange-600 dark:text-orange-400 hover:underline font-medium"
                >
                  + {language === 'id' ? 'Tambah Material' : 'Add Material'}
                </button>
              </div>
            ) : (
              materialStats.highlights.map((m) => {
                const expired = isRecordExpired(m);
                const warning = isRecordWarning(m);
                return (
                  <div
                    key={m.id}
                    onClick={() => setCurrentModule('material-inventory')}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 dark:border-slate-800/80 px-3 py-2 hover:bg-orange-50/40 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-bold text-slate-400">#{m.docNo}</span>
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {m.material}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {m.qty} {m.unit} · {m.fromLocation} → {m.goToLocation}
                        {m.cabinet ? ` · ${m.cabinet}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {expired && (
                        <span className="rounded border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 dark:text-rose-300">
                          EXPIRED
                        </span>
                      )}
                      {!expired && warning && (
                        <span className="rounded border border-amber-300 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          WARN
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                          m.status === 'RECEIVED'
                            ? 'border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            : 'border-orange-200 dark:border-orange-500/30 bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300'
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Sampel Register Status Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
                <PackageCheck className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {language === 'id' ? 'Status Sampel Register' : 'Sampel Register Status'}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {sampleStats.total} {language === 'id' ? 'sampel terdaftar' : 'registered samples'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCurrentModule('sample-receiving')}
              className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1 shrink-0"
            >
              <span>{language === 'id' ? 'Lihat Register' : 'Open Register'}</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            <div className="rounded-lg border border-amber-200/70 dark:border-amber-500/20 bg-amber-50/70 dark:bg-amber-500/10 px-2 py-2 text-center">
              <div className="text-[9px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 truncate">
                Pending
              </div>
              <div className="mt-0.5 text-base font-bold font-mono text-amber-700 dark:text-amber-300">
                {sampleStats.pending}
              </div>
            </div>
            <div className="rounded-lg border border-sky-200/70 dark:border-sky-500/20 bg-sky-50/70 dark:bg-sky-500/10 px-2 py-2 text-center">
              <div className="text-[9px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400 truncate">
                Registered
              </div>
              <div className="mt-0.5 text-base font-bold font-mono text-sky-700 dark:text-sky-300">
                {sampleStats.registered}
              </div>
            </div>
            <div className="rounded-lg border border-indigo-200/70 dark:border-indigo-500/20 bg-indigo-50/70 dark:bg-indigo-500/10 px-2 py-2 text-center">
              <div className="text-[9px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400 truncate">
                Analysis
              </div>
              <div className="mt-0.5 text-base font-bold font-mono text-indigo-700 dark:text-indigo-300">
                {sampleStats.inAnalysis}
              </div>
            </div>
            <div className="rounded-lg border border-emerald-200/70 dark:border-emerald-500/20 bg-emerald-50/70 dark:bg-emerald-500/10 px-2 py-2 text-center">
              <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 truncate">
                Completed
              </div>
              <div className="mt-0.5 text-base font-bold font-mono text-emerald-700 dark:text-emerald-300">
                {sampleStats.completed}
              </div>
            </div>
            <div className="rounded-lg border border-teal-200/70 dark:border-teal-500/20 bg-teal-50/70 dark:bg-teal-500/10 px-2 py-2 text-center">
              <div className="text-[9px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400 truncate">
                Dispatched
              </div>
              <div className="mt-0.5 text-base font-bold font-mono text-teal-700 dark:text-teal-300">
                {sampleStats.dispatched}
              </div>
            </div>
            <div className="rounded-lg border border-orange-200/70 dark:border-orange-500/20 bg-orange-50/70 dark:bg-orange-500/10 px-2 py-2 text-center">
              <div className="text-[9px] font-bold uppercase tracking-wider text-orange-700 dark:text-orange-400 truncate">
                Delivered
              </div>
              <div className="mt-0.5 text-base font-bold font-mono text-orange-700 dark:text-orange-300">
                {sampleStats.delivered}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {sampleStats.recent.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400 rounded-lg border border-dashed border-slate-200 dark:border-slate-800">
                <p>{language === 'id' ? 'Belum ada sampel yang diregister.' : 'No samples registered yet.'}</p>
                <button
                  type="button"
                  onClick={() => setCurrentModule('sample-receiving')}
                  className="mt-1.5 text-teal-600 dark:text-teal-400 hover:underline font-medium"
                >
                  + {language === 'id' ? 'Register Sampel' : 'Register Sample'}
                </button>
              </div>
            ) : (
              sampleStats.recent.map((s) => (
                <div
                  key={s.id}
                  onClick={() => setCurrentModule('sample-receiving')}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 dark:border-slate-800/80 px-3 py-2 hover:bg-teal-50/40 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold text-teal-600 dark:text-teal-400">
                        {s.registerNo}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {s.samplingPoint}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {s.originFacility} · {s.receivedDate} {s.receivedTime}
                      {s.storageLocation ? ` · ${s.storageLocation}` : ''}
                    </div>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-bold shrink-0 ${getSampleStatusBadge(
                      s.status
                    )}`}
                  >
                    {s.status}
                  </span>
                </div>
              ))
            )}
          </div>
          {sampleStats.rejected > 0 && (
            <div className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
              {sampleStats.rejected} {language === 'id' ? 'sampel berstatus Rejected' : 'sample(s) marked Rejected'}
            </div>
          )}
        </div>
      </div>

      {/* 3-Column Operational Workspaces: Today's Activities, Upcoming Deadlines, Priority Issues */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Column 1: Today's Activities */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-teal-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'id' ? 'Aktivitas Hari Ini' : "Today's Activities"}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setCurrentModule('daily-log')}
              className="text-xs text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1"
            >
              <span>{language === 'id' ? 'Lihat Semua' : 'View All'}</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="space-y-3">
            {todayActivities.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                <p>{language === 'id' ? 'Belum ada kegiatan tercatat hari ini.' : 'No activities logged today yet.'}</p>
                <button
                  type="button"
                  onClick={() => openQuickAdd('activity')}
                  className="mt-2 text-teal-500 hover:underline text-xs"
                >
                  + {language === 'id' ? 'Catat kegiatan sekarang' : 'Log activity now'}
                </button>
              </div>
            ) : (
              todayActivities.map((act) => (
                <div
                  key={act.id}
                  onClick={() => setCurrentModule('daily-log')}
                  className="rounded-lg border border-slate-100 dark:border-slate-800/80 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                    <span className="font-mono text-teal-600 dark:text-teal-400">{act.activityTime}</span>
                    <span>{act.location}</span>
                  </div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                    {act.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                    {act.workResults || act.description}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Column 2: Upcoming Deadlines & Outstanding Follow-ups */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-amber-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'id' ? 'Batas Waktu Terdekat' : 'Upcoming Deadlines'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setCurrentModule('follow-up')}
              className="text-xs text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1"
            >
              <span>{language === 'id' ? 'Tracker' : 'Tracker'}</span>
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>

          <div className="space-y-3">
            {upcomingDeadlines.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                {language === 'id' ? 'Tidak ada batas waktu kritis dalam waktu dekat.' : 'No immediate upcoming deadlines.'}
              </div>
            ) : (
              upcomingDeadlines.map((fu) => (
                <div
                  key={fu.id}
                  onClick={() => setCurrentModule('follow-up')}
                  className="rounded-lg border border-slate-100 dark:border-slate-800/80 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="font-mono text-amber-600 dark:text-amber-400">
                      Due: {fu.dueDate}
                    </span>
                    <span className="text-[10px] text-slate-500">
                      PIC: {fu.pic.split(' ')[0]}
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                    {fu.title}
                  </h4>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="h-1.5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-teal-500 rounded-full"
                        style={{ width: `${fu.progressPercentage}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                      {fu.progressPercentage}%
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Column 3: Priority Issues & Alerts */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <AlertOctagon className="h-4 w-4 text-rose-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'id' ? 'Isu Prioritas & Anomali' : 'Priority Anomalies & Alerts'}
              </h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              ({priorityIssues.length})
            </span>
          </div>

          <div className="space-y-3">
            {priorityIssues.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                {language === 'id' ? 'Tidak ada anomali atau isu kritis terbuka.' : 'Zero critical issues or anomalies flagged.'}
              </div>
            ) : (
              priorityIssues.map((issue) => (
                <div
                  key={`${issue.module}-${issue.id}`}
                  onClick={() => setCurrentModule(issue.module)}
                  className="rounded-lg border border-slate-100 dark:border-slate-800/80 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span
                      className={`font-semibold ${
                        issue.severity === 'Critical' ? 'text-rose-500' : 'text-amber-500'
                      }`}
                    >
                      [{issue.severity.toUpperCase()}]
                    </span>
                    <span className="text-[10px] text-slate-400 truncate max-w-[150px]">
                      {issue.source}
                    </span>
                  </div>
                  <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                    {issue.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                    {issue.description}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
