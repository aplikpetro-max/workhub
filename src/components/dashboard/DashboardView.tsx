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
  ListChecks,
  Boxes,
  PackageCheck,
  RotateCcw,
  Wrench,
  FlaskConical,
  FileSignature,
} from 'lucide-react';
import { useApp, NavModule } from '../../context/AppContext';
import { KPICard } from './KPICard';
import { ActivityChart } from './ActivityChart';
import { TaskStatusPie } from './TaskStatusPie';
import {
  ActivityTrendChart,
  PriorityDistributionChart,
  DepartmentPerformanceChart,
} from './DashboardCharts';
import {
  isRecordExpired,
  isRecordWarning,
} from '../inventory/inventoryHelpers';
import {
  formatLocalDateStr,
  getTodayDateStr,
  isFollowUpOverdue,
  isFollowUpClosed,
  isEquipmentMaintenanceDue,
  getPendingLabApprovals,
} from '../../utils/operations';
import { SampleReceivingStatus } from '../../types';

export const DashboardView: React.FC = () => {
  const {
    activities,
    followUps,
    labRecords,
    samplingPoints,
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
  const [dateFilter, setDateFilter] = useState<DateFilterType>('month');
  const todayStr = getTodayDateStr();

  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    return formatLocalDateStr(d);
  });
  const [customEnd, setCustomEnd] = useState(() => todayStr);

  const dateRange = useMemo(() => {
    const now = new Date();
    if (dateFilter === 'today') {
      return { start: todayStr, end: todayStr };
    }
    if (dateFilter === 'week') {
      const clone = new Date(now);
      const day = clone.getDay();
      const diffToMonday = clone.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(clone.setDate(diffToMonday));
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      return {
        start: formatLocalDateStr(monday),
        end: formatLocalDateStr(sunday),
      };
    }
    if (dateFilter === 'month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return {
        start: formatLocalDateStr(firstDay),
        end: formatLocalDateStr(lastDay),
      };
    }
    return { start: customStart, end: customEnd };
  }, [dateFilter, customStart, customEnd, todayStr]);

  const filteredActivities = useMemo(
    () =>
      activities.filter(
        (a) => a.activityDate >= dateRange.start && a.activityDate <= dateRange.end
      ),
    [activities, dateRange]
  );

  // 6 KPIs from actual database records
  const totalActivities = filteredActivities.length;
  const completedActivities = filteredActivities.filter(
    (a) => a.status === 'Completed'
  ).length;
  const inProgressActivities = filteredActivities.filter(
    (a) => a.status === 'In Progress' || a.status === 'Scheduled'
  ).length;
  const criticalActivities = filteredActivities.filter(
    (a) => a.priority === 'Critical' && a.status !== 'Completed' && a.status !== 'Cancelled'
  ).length;
  const overdueActions = followUps.filter((f) => isFollowUpOverdue(f, todayStr)).length;
  const openActions = followUps.filter((f) => !isFollowUpClosed(f.status)).length;
  const completionPct =
    totalActivities > 0 ? Math.round((completedActivities / totalActivities) * 100) : 0;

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

  // Sample Register metrics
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

  // Attention Required unified operational list
  const attentionItems = useMemo(() => {
    const list: Array<{
      id: string;
      category: 'overdue' | 'critical' | 'approval' | 'chemical' | 'maintenance' | 'lab';
      title: string;
      meta: string;
      severity: 'critical' | 'warning' | 'info';
      module: NavModule;
    }> = [];

    followUps
      .filter((f) => isFollowUpOverdue(f, todayStr))
      .forEach((f) => {
        list.push({
          id: `att-od-${f.id}`,
          category: 'overdue',
          title: f.title,
          meta: `${language === 'id' ? 'Overdue' : 'Overdue'} · ${f.pic} · ${f.dueDate}`,
          severity: 'critical',
          module: 'follow-up',
        });
      });

    activities
      .filter((a) => a.priority === 'Critical' && a.status !== 'Completed' && a.status !== 'Cancelled')
      .forEach((a) => {
        list.push({
          id: `att-act-${a.id}`,
          category: 'critical',
          title: a.title,
          meta: `${language === 'id' ? 'Aktivitas Kritis' : 'Critical Activity'} · ${a.location} · ${a.activityDate}`,
          severity: 'critical',
          module: 'daily-log',
        });
      });

    getPendingLabApprovals(samplingPoints).forEach((sp) => {
      list.push({
        id: `att-app-${sp.id}`,
        category: 'approval',
        title: `${sp.sampleId || sp.id} — ${sp.samplingPoint}`,
        meta: `${sp.approvals?.workflowStatus} · ${sp.testedBy}`,
        severity: 'info',
        module: 'lab-monitoring',
      });
    });

    materialInventory
      .filter((m) => isRecordExpired(m) || isRecordWarning(m))
      .slice(0, 6)
      .forEach((m) => {
        const exp = isRecordExpired(m);
        list.push({
          id: `att-mat-${m.id}`,
          category: 'chemical',
          title: `${m.material} (#${m.docNo})`,
          meta: exp
            ? `Expired${m.expiryDate ? ` · ${m.expiryDate}` : ''} · ${m.cabinet || m.goToLocation}`
            : `${language === 'id' ? 'Segera Expired / Stok Rendah' : 'Expiring / Low Stock'} · ${m.cabinet || m.goToLocation}`,
          severity: exp ? 'critical' : 'warning',
          module: 'material-inventory',
        });
      });

    equipment
      .filter(
        (e) =>
          isEquipmentMaintenanceDue(e, todayStr) ||
          e.status === 'Awaiting Spares' ||
          e.status === 'Under Observation'
      )
      .forEach((e) => {
        list.push({
          id: `att-eq-${e.id}`,
          category: 'maintenance',
          title: `${e.tagNumber} — ${e.name}`,
          meta: e.nextMaintenanceDate
            ? `${language === 'id' ? 'Jadwal Maintenance' : 'Maintenance Due'}: ${e.nextMaintenanceDate}`
            : `${e.status} · ${e.area}`,
          severity: e.status === 'Awaiting Spares' ? 'critical' : 'warning',
          module: 'equipment',
        });
      });

    const formatSpecLimit = (minSpec?: number, maxSpec?: number) => {
      const parts: string[] = [];
      if (minSpec !== undefined && !Number.isNaN(minSpec)) parts.push(`Min ${minSpec}`);
      if (maxSpec !== undefined && !Number.isNaN(maxSpec)) parts.push(`Maks ${maxSpec}`);
      return parts.length > 0 ? ` (${parts.join(', ')})` : '';
    };

    const coveredOosPointIds = new Set<string>();
    [...samplingPoints]
      .filter((sp) => sp.overallStatus === 'Out of Spec')
      .sort((a, b) => (b.sampleDate || '').localeCompare(a.sampleDate || ''))
      .slice(0, 6)
      .forEach((sp) => {
        coveredOosPointIds.add(sp.id);
        const failedSummary = sp.parameters
          .filter((param) => param.status === 'Out of Spec')
          .map(
            (param) =>
              `${param.name}: ${param.value}${param.unit ? ` ${param.unit}` : ''}${formatSpecLimit(
                param.minSpec,
                param.maxSpec
              )}`
          )
          .join(', ');

        list.push({
          id: `att-oos-${sp.id}`,
          category: 'lab',
          title: `${sp.samplingPoint} (${sp.sampleId || sp.id})`,
          meta: `Out of Spec · ${sp.sampleDate}${failedSummary ? ` · ${failedSummary}` : ''}`,
          severity: 'critical',
          module: 'lab-monitoring',
        });
      });

    labRecords
      .filter((l) => l.status === 'Out of Spec' && (!l.samplingPointId || !coveredOosPointIds.has(l.samplingPointId)))
      .slice(0, 3)
      .forEach((l) => {
        list.push({
          id: `att-lab-${l.id}`,
          category: 'lab',
          title: `${l.wellOrUnit}: ${l.parameterName} ${l.value} ${l.unit}`,
          meta: `Out of Spec${formatSpecLimit(l.minSpec, l.maxSpec)}`,
          severity: 'warning',
          module: 'lab-monitoring',
        });
      });

    const severityRank = { critical: 0, warning: 1, info: 2 };
    return list
      .sort((a, b) => severityRank[a.severity] - severityRank[b.severity])
      .slice(0, 10);
  }, [activities, followUps, samplingPoints, materialInventory, equipment, labRecords, todayStr, language]);

  // Recent Activities compact table
  const recentActivities = useMemo(
    () =>
      [...activities]
        .sort((a, b) => {
          const cmp = b.activityDate.localeCompare(a.activityDate);
          if (cmp !== 0) return cmp;
          return (b.activityTime || '').localeCompare(a.activityTime || '');
        })
        .slice(0, 6),
    [activities]
  );

  const getSampleStatusBadge = (status: SampleReceivingStatus) => {
    switch (status) {
      case 'Pending Registration':
        return 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30';
      case 'Registered':
      case 'Received':
      case 'Awaiting Testing':
        return 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/30';
      case 'Accepted':
        return 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-500/30';
      case 'In Analysis':
      case 'Partially Tested':
        return 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30';
      case 'Testing Completed':
      case 'Completed':
      case 'Reported':
        return 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30';
      case 'Selected for Reporting':
      case 'Dispatched':
        return 'bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-500/30';
      case 'Delivered':
        return 'bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-500/30';
      case 'Archived':
        return 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700';
      case 'Rejected':
        return 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30';
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'Critical':
        return 'bg-[#E05252]/10 text-[#E05252] border-[#E05252]/25';
      case 'High':
        return 'bg-[#E5A52B]/15 text-[#9f6812] dark:text-amber-300 border-[#E5A52B]/30';
      case 'Medium':
        return 'bg-[#3986D8]/10 text-[#3986D8] border-[#3986D8]/25';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-[#718096] dark:text-slate-300 border-[#E5EAF0] dark:border-slate-700';
    }
  };

  const getActivityStatusBadge = (status: string) => {
    switch (status) {
      case 'Completed':
        return 'bg-[#16A085]/10 text-[#16A085] border-[#16A085]/25';
      case 'In Progress':
        return 'bg-[#3986D8]/10 text-[#3986D8] border-[#3986D8]/25';
      case 'Scheduled':
        return 'bg-[#E5A52B]/12 text-[#9f6812] dark:text-amber-300 border-[#E5A52B]/30';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-[#718096] dark:text-slate-300 border-[#E5EAF0] dark:border-slate-700';
    }
  };

  const getAttentionIcon = (category: string) => {
    switch (category) {
      case 'overdue':
        return AlertTriangle;
      case 'critical':
        return AlertOctagon;
      case 'approval':
        return FileSignature;
      case 'chemical':
        return Boxes;
      case 'maintenance':
        return Wrench;
      default:
        return FlaskConical;
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header & Date Filter */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-[#E5EAF0] dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-[#172033] dark:text-white leading-tight">
            {language === 'id' ? 'Operations Overview' : 'Operations Overview'}
          </h1>
          <p className="text-[13px] text-[#718096] dark:text-slate-400 mt-1">
            Manage Work. Monitor Progress. Improve Performance.{' '}
            <span className="font-mono text-xs text-[#718096]/80">
              · {dateRange.start} — {dateRange.end}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C]">
            {[
              { id: 'today', labelId: 'Today', labelEn: 'Today' },
              { id: 'week', labelId: 'This Week', labelEn: 'This Week' },
              { id: 'month', labelId: 'This Month', labelEn: 'This Month' },
              { id: 'custom', labelId: 'Custom', labelEn: 'Custom' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDateFilter(item.id as DateFilterType)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  dateFilter === item.id
                    ? 'bg-[#10172A] text-white dark:bg-[#12B8A6] dark:text-white'
                    : 'text-[#718096] hover:text-[#172033] dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {language === 'id' ? item.labelId : item.labelEn}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => openQuickAdd('activity')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#0ea393] transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{language === 'id' ? 'Log Activity' : 'Log Activity'}</span>
          </button>
        </div>
      </div>

      {/* Custom Date Range Controls */}
      {dateFilter === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] text-xs">
          <Calendar className="h-4 w-4 text-[#12B8A6]" />
          <span className="font-medium text-[#172033] dark:text-slate-200">
            {language === 'id' ? 'Rentang Tanggal:' : 'Date Range:'}
          </span>
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1.5 text-[#172033] dark:text-slate-100 font-mono"
          />
          <span className="text-[#718096]">—</span>
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1.5 text-[#172033] dark:text-slate-100 font-mono"
          />
        </div>
      )}

      {/* 6 Enterprise KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <KPICard
          title={language === 'id' ? 'Total Activities' : 'Total Activities'}
          value={totalActivities}
          subtitle={language === 'id' ? 'Dalam periode aktif' : 'In selected period'}
          icon={ClipboardList}
          tone="neutral"
          onClick={() => setCurrentModule('daily-log')}
        />
        <KPICard
          title={language === 'id' ? 'Completed Activities' : 'Completed Activities'}
          value={completedActivities}
          subtitle={`${completionPct}% ${language === 'id' ? 'tingkat selesai' : 'completion rate'}`}
          icon={CheckCircle2}
          tone="emerald"
          onClick={() => setCurrentModule('daily-log')}
        />
        <KPICard
          title={language === 'id' ? 'In Progress' : 'In Progress'}
          value={inProgressActivities}
          subtitle={language === 'id' ? 'Aktif / Terjadwal' : 'Active / Scheduled'}
          icon={Clock}
          tone="info"
          onClick={() => setCurrentModule('daily-log')}
        />
        <KPICard
          title={language === 'id' ? 'Overdue Actions' : 'Overdue Actions'}
          value={overdueActions}
          subtitle={language === 'id' ? 'Dihitung otomatis' : 'Auto-calculated'}
          icon={AlertTriangle}
          tone={overdueActions > 0 ? 'rose' : 'neutral'}
          onClick={() => setCurrentModule('follow-up')}
        />
        <KPICard
          title={language === 'id' ? 'Critical Activities' : 'Critical Activities'}
          value={criticalActivities}
          subtitle={language === 'id' ? 'Prioritas Critical aktif' : 'Open critical priority'}
          icon={AlertOctagon}
          tone={criticalActivities > 0 ? 'amber' : 'neutral'}
          onClick={() => setCurrentModule('daily-log')}
        />
        <KPICard
          title={language === 'id' ? 'Open Actions' : 'Open Actions'}
          value={openActions}
          subtitle={language === 'id' ? 'Belum selesai / batal' : 'Pending completion'}
          icon={ListChecks}
          tone="teal"
          onClick={() => setCurrentModule('follow-up')}
        />
      </div>

      {/* Empty Workflow Banner (Light/Dark safe) */}
      {activities.length === 0 && followUps.length === 0 && (
        <div className="rounded-xl border border-[#12B8A6]/30 bg-[#12B8A6]/[0.05] dark:bg-[#12B8A6]/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-[14px] font-semibold text-[#172033] dark:text-white">
              {language === 'id'
                ? 'Mulai Pencatatan Operasional Harian'
                : 'Start Recording Daily Operations'}
            </h3>
            <p className="text-xs text-[#718096] dark:text-slate-300 mt-0.5">
              {language === 'id'
                ? 'Seluruh KPI dan grafik di Dashboard ini terhubung langsung ke database aktual. Tambahkan aktivitas pertama atau action item untuk melihat tren operasional.'
                : 'All KPIs and charts read directly from live records. Log your first activity or action item to see operational trends.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openQuickAdd('activity')}
              className="rounded-lg bg-[#12B8A6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0ea393] transition-colors"
            >
              + {language === 'id' ? 'Catat Aktivitas' : 'Log Activity'}
            </button>
            <button
              type="button"
              onClick={() => openQuickAdd('followup')}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              + Action Item
            </button>
          </div>
        </div>
      )}

      {/* Charts Row 1: Activity Trend by Date & Action Status Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5">
          <div className="mb-3">
            <h2 className="text-[16px] font-semibold text-[#172033] dark:text-white">
              Activity Trend by Date
            </h2>
            <p className="text-xs text-[#718096] dark:text-slate-400">
              {language === 'id'
                ? 'Volume aktivitas harian dan penyelesaian dalam periode terpilih'
                : 'Daily logged volume and completion count in the active period'}
            </p>
          </div>
          <ActivityTrendChart activities={filteredActivities} language={language} />
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5">
          <div className="mb-3">
            <h2 className="text-[16px] font-semibold text-[#172033] dark:text-white">
              Action Status Distribution
            </h2>
            <p className="text-xs text-[#718096] dark:text-slate-400">
              {language === 'id'
                ? 'Distribusi status tindak lanjut termasuk overdue otomatis'
                : 'Action breakdown with automatic overdue calculation'}
            </p>
          </div>
          <TaskStatusPie followUps={followUps} language={language} />
        </div>
      </div>

      {/* Charts Row 2: Activity by Category, Priority Distribution, Department Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5">
          <div className="mb-3">
            <h2 className="text-[16px] font-semibold text-[#172033] dark:text-white">
              Activity Distribution by Category
            </h2>
            <p className="text-xs text-[#718096] dark:text-slate-400">
              {language === 'id' ? 'Selesai vs berjalan per kategori' : 'Completed vs ongoing by category'}
            </p>
          </div>
          <ActivityChart activities={filteredActivities} language={language} />
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5">
          <div className="mb-3">
            <h2 className="text-[16px] font-semibold text-[#172033] dark:text-white">
              Priority Distribution
            </h2>
            <p className="text-xs text-[#718096] dark:text-slate-400">
              {language === 'id'
                ? 'Komposisi prioritas aktivitas & action aktif'
                : 'Priority mix of activities & open actions'}
            </p>
          </div>
          <PriorityDistributionChart
            activities={filteredActivities}
            followUps={followUps}
            language={language}
          />
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5">
          <div className="mb-3">
            <h2 className="text-[16px] font-semibold text-[#172033] dark:text-white">
              Department Performance
            </h2>
            <p className="text-xs text-[#718096] dark:text-slate-400">
              {language === 'id'
                ? 'Berdasarkan departemen / area pada catatan aktual'
                : 'Grouped by actual department / area records'}
            </p>
          </div>
          <DepartmentPerformanceChart
            activities={filteredActivities}
            followUps={followUps}
            language={language}
          />
        </div>
      </div>

      {/* Attention Required + Recent Activities */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        {/* Attention Required (2 cols) */}
        <div className="xl:col-span-2 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5EAF0] dark:border-slate-800">
            <div>
              <h2 className="text-[16px] font-semibold text-[#172033] dark:text-white">
                Attention Required
              </h2>
              <p className="text-xs text-[#718096] dark:text-slate-400">
                {language === 'id'
                  ? 'Item mendesak lintas operasi, lab, material & aset'
                  : 'Urgent items across actions, approvals, chemicals & assets'}
              </p>
            </div>
            <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-[#E05252]/10 text-[#E05252]">
              {attentionItems.length}
            </span>
          </div>

          <div className="divide-y divide-[#E5EAF0] dark:divide-slate-800 flex-1">
            {attentionItems.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-[#718096] dark:text-slate-400">
                <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-[#16A085]" />
                <p className="font-medium text-[#172033] dark:text-slate-200">
                  {language === 'id' ? 'Operasi dalam kondisi terkendali' : 'All operations on track'}
                </p>
                <p className="mt-0.5">
                  {language === 'id'
                    ? 'Tidak ada action overdue, approval tertunda, atau material kedaluwarsa.'
                    : 'No overdue actions, pending approvals, or expired materials.'}
                </p>
              </div>
            ) : (
              attentionItems.map((item) => {
                const Icon = getAttentionIcon(item.category);
                const iconTone =
                  item.severity === 'critical'
                    ? 'text-[#E05252] bg-[#E05252]/10'
                    : item.severity === 'info'
                    ? 'text-[#3986D8] bg-[#3986D8]/10'
                    : 'text-[#E5A52B] bg-[#E5A52B]/15';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentModule(item.module)}
                    className="w-full flex items-start gap-3 px-5 py-3 text-left hover:bg-[#F5F7FA] dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg mt-0.5 ${iconTone}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-[#172033] dark:text-slate-100 truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#718096] dark:text-slate-400 truncate mt-0.5">
                        {item.meta}
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600 shrink-0 mt-1.5" />
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Recent Activities Compact Table (3 cols) */}
        <div className="xl:col-span-3 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#E5EAF0] dark:border-slate-800">
            <div>
              <h2 className="text-[16px] font-semibold text-[#172033] dark:text-white">
                Recent Activities
              </h2>
              <p className="text-xs text-[#718096] dark:text-slate-400">
                {language === 'id'
                  ? 'Aktivitas operasional terbaru dari Daily Work Log'
                  : 'Latest operational records from Daily Work Log'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCurrentModule('daily-log')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#12B8A6] hover:underline whitespace-nowrap"
            >
              <span>{language === 'id' ? 'View All' : 'View All'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            {recentActivities.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-[#718096] dark:text-slate-400">
                <p>
                  {language === 'id'
                    ? 'Belum ada aktivitas yang tercatat.'
                    : 'No activities logged yet.'}
                </p>
                <button
                  type="button"
                  onClick={() => openQuickAdd('activity')}
                  className="mt-2 font-semibold text-[#12B8A6] hover:underline"
                >
                  + {language === 'id' ? 'Log First Activity' : 'Log First Activity'}
                </button>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-900/50 text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Activity</th>
                    <th className="py-2.5 px-4 hidden sm:table-cell">Category</th>
                    <th className="py-2.5 px-4">Priority</th>
                    <th className="py-2.5 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800 text-[13px]">
                  {recentActivities.map((act) => (
                    <tr
                      key={act.id}
                      onClick={() => setCurrentModule('daily-log')}
                      className="cursor-pointer hover:bg-[#F5F7FA] dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono text-xs text-[#718096] whitespace-nowrap">
                        {act.activityDate}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-[#172033] dark:text-slate-100 line-clamp-1">
                          {act.title}
                        </div>
                        <div className="text-[11px] text-[#718096] truncate">
                          {act.location}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-[#718096] hidden sm:table-cell whitespace-nowrap">
                        {act.category}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-medium ${getPriorityBadge(
                            act.priority
                          )}`}
                        >
                          {act.priority}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-medium ${getActivityStatusBadge(
                            act.status
                          )}`}
                        >
                          {act.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Material Inventory & Sampel Register Status Section (Preserved) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Material & Logistics Status */}
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E5A52B]/15 text-[#9f6812] dark:text-amber-400">
                <Boxes className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-[16px] font-semibold text-[#172033] dark:text-white leading-tight">
                  {language === 'id' ? 'Status Material & Logistik' : 'Material & Logistics Status'}
                </h2>
                <p className="text-xs text-[#718096] dark:text-slate-400 font-mono">
                  {materialStats.total} records · {materialStats.okPct}% condition OK
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCurrentModule('material-inventory')}
              className="text-xs font-semibold text-[#12B8A6] hover:underline flex items-center gap-1 shrink-0"
            >
              <span>{language === 'id' ? 'Open Logbook' : 'Open Logbook'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2.5">
            <div className="rounded-lg bg-[#F5F7FA] dark:bg-slate-900/60 border border-[#E5EAF0] dark:border-slate-800 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#3986D8]">
                Received
              </div>
              <div className="mt-1 text-lg font-bold font-mono text-[#172033] dark:text-white">
                {materialStats.received}
              </div>
            </div>
            <div className="rounded-lg bg-[#F5F7FA] dark:bg-slate-900/60 border border-[#E5EAF0] dark:border-slate-800 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#E5A52B]">
                Delivered
              </div>
              <div className="mt-1 text-lg font-bold font-mono text-[#172033] dark:text-white">
                {materialStats.delivered}
              </div>
            </div>
            <div className="rounded-lg bg-[#F5F7FA] dark:bg-slate-900/60 border border-[#E5EAF0] dark:border-slate-800 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#9f6812] dark:text-amber-400">
                Warning
              </div>
              <div className="mt-1 text-lg font-bold font-mono text-[#172033] dark:text-white">
                {materialStats.warning}
              </div>
            </div>
            <div className="rounded-lg bg-[#F5F7FA] dark:bg-slate-900/60 border border-[#E5EAF0] dark:border-slate-800 p-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#E05252]">
                Expired
              </div>
              <div className="mt-1 text-lg font-bold font-mono text-[#E05252]">
                {materialStats.expired}
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
            {materialStats.highlights.length === 0 ? (
              <div className="py-5 text-center text-xs text-[#718096]">
                {language === 'id' ? 'Belum ada data material tercatat.' : 'No material records yet.'}
              </div>
            ) : (
              materialStats.highlights.map((m) => {
                const expired = isRecordExpired(m);
                const warning = isRecordWarning(m);
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setCurrentModule('material-inventory')}
                    className="w-full flex items-center justify-between gap-3 py-2.5 text-left hover:bg-[#F5F7FA] dark:hover:bg-slate-800/40 px-2 rounded-lg transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[11px] font-semibold text-[#718096]">
                          #{m.docNo}
                        </span>
                        <span className="text-[13px] font-medium text-[#172033] dark:text-slate-100 truncate">
                          {m.material}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#718096] truncate">
                        {m.qty} {m.unit} · {m.fromLocation} → {m.goToLocation}
                        {m.cabinet ? ` · ${m.cabinet}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {expired && (
                        <span className="rounded bg-[#E05252]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#E05252]">
                          EXPIRED
                        </span>
                      )}
                      {!expired && warning && (
                        <span className="rounded bg-[#E5A52B]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#9f6812] dark:text-amber-300">
                          WARN
                        </span>
                      )}
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                          m.status === 'RECEIVED'
                            ? 'border-[#3986D8]/25 bg-[#3986D8]/10 text-[#3986D8]'
                            : 'border-[#E5A52B]/30 bg-[#E5A52B]/15 text-[#9f6812] dark:text-amber-300'
                        }`}
                      >
                        {m.status}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Sampel Register Status */}
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#12B8A6]/12 text-[#12B8A6]">
                <PackageCheck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-[16px] font-semibold text-[#172033] dark:text-white leading-tight">
                  {language === 'id' ? 'Status Sampel Register' : 'Sample Register Status'}
                </h2>
                <p className="text-xs text-[#718096] dark:text-slate-400 font-mono">
                  {sampleStats.total} {language === 'id' ? 'sampel terdaftar' : 'registered samples'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCurrentModule('sample-receiving')}
              className="text-xs font-semibold text-[#12B8A6] hover:underline flex items-center gap-1 shrink-0"
            >
              <span>{language === 'id' ? 'Open Register' : 'Open Register'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {[
              { label: 'Pending', count: sampleStats.pending, color: 'text-[#9f6812] dark:text-amber-300' },
              { label: 'Registered', count: sampleStats.registered, color: 'text-[#3986D8]' },
              { label: 'Analysis', count: sampleStats.inAnalysis, color: 'text-indigo-600 dark:text-indigo-300' },
              { label: 'Completed', count: sampleStats.completed, color: 'text-[#16A085]' },
              { label: 'Dispatched', count: sampleStats.dispatched, color: 'text-[#12B8A6]' },
              { label: 'Delivered', count: sampleStats.delivered, color: 'text-orange-600 dark:text-orange-300' },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-lg bg-[#F5F7FA] dark:bg-slate-900/60 border border-[#E5EAF0] dark:border-slate-800 px-2 py-2 text-center"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[#718096] truncate">
                  {s.label}
                </div>
                <div className={`mt-0.5 text-base font-bold font-mono ${s.color}`}>
                  {s.count}
                </div>
              </div>
            ))}
          </div>

          <div className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
            {sampleStats.recent.length === 0 ? (
              <div className="py-5 text-center text-xs text-[#718096]">
                {language === 'id' ? 'Belum ada sampel yang diregister.' : 'No samples registered yet.'}
              </div>
            ) : (
              sampleStats.recent.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setCurrentModule('sample-receiving')}
                  className="w-full flex items-center justify-between gap-3 py-2.5 text-left hover:bg-[#F5F7FA] dark:hover:bg-slate-800/40 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] font-semibold text-[#12B8A6]">
                        {s.registerNo}
                      </span>
                      <span className="text-[13px] font-medium text-[#172033] dark:text-slate-100 truncate">
                        {s.samplingPoint}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#718096] truncate">
                      {s.originFacility} · {s.receivedDate} {s.receivedTime}
                    </div>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 text-[10px] font-semibold shrink-0 ${getSampleStatusBadge(
                      s.status
                    )}`}
                  >
                    {s.status}
                  </span>
                </button>
              ))
            )}
          </div>
          {sampleStats.rejected > 0 && (
            <div className="text-xs font-medium text-[#E05252]">
              {sampleStats.rejected} {language === 'id' ? 'sampel berstatus Rejected' : 'sample(s) marked Rejected'}
            </div>
          )}
        </div>
      </div>

      {/* Subtle Workflow Reset Action */}
      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={() => setIsResetConfirmOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] px-3 py-1.5 text-xs font-medium text-[#718096] hover:text-[#E05252] hover:border-[#E05252]/40 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>{language === 'id' ? 'Reset Workflow Data' : 'Reset Workflow Data'}</span>
        </button>
      </div>

      {/* Reset Confirmation Modal (Light/Dark safe) */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10172A]/60 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md rounded-xl border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-[#E05252]/10 flex items-center justify-center shrink-0 text-[#E05252]">
                <AlertOctagon className="h-5 w-5" />
              </div>
              <h3 className="text-base font-bold text-[#172033] dark:text-white">
                {language === 'id' ? 'Kosongkan Data Alur Kerja?' : 'Reset Workflow Data?'}
              </h3>
            </div>
            <p className="text-[13px] text-[#718096] dark:text-slate-300 leading-relaxed">
              {language === 'id'
                ? 'Tindakan ini akan mengosongkan seluruh Daily Work Log, Action Tracker, dan Weekly Highlight. Data laboratorium, Sampel Register, material, dan peralatan tetap aman tersimpan.'
                : 'This will clear Daily Work Logs, Action Tracker items, and Weekly Highlights. Laboratory, Sample Register, material, and equipment records remain untouched.'}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E5EAF0] dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 text-xs font-medium text-[#172033] dark:text-slate-300 hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
              >
                {language === 'id' ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await clearAllWorkflowData();
                  setIsResetConfirmOpen(false);
                }}
                className="px-4 py-1.5 rounded-lg bg-[#E05252] hover:bg-rose-700 text-xs font-semibold text-white"
              >
                {language === 'id' ? 'Ya, Kosongkan' : 'Yes, Reset'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
