import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Calendar,
  Filter,
  ArrowUpDown,
  Download,
  Eye,
  Edit2,
  Trash2,
  Paperclip,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  List,
  GitCommit,
  CheckSquare,
  Sparkles,
  ArrowRight,
  RefreshCw,
  ArrowRightLeft,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ActivityRecord,
  FollowUpRecord,
  WorkCategory,
  ActivityStatus,
  Priority,
} from '../../types';
import { ActivityModal } from './ActivityModal';
import { ActivityDetailModal } from './ActivityDetailModal';
import { FollowUpModal } from '../followUp/FollowUpModal';

export const DailyLogView: React.FC = () => {
  const {
    activities,
    followUps,
    saveActivity,
    deleteActivity,
    clearAllActivities,
    saveFollowUp,
    setCurrentModule,
    language,
    userProfile,
  } = useApp();

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedLocation, setSelectedLocation] = useState<string>('ALL');
  const [handoverOnly, setHandoverOnly] = useState(false);
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ActivityRecord | null>(null);
  const [viewingActivity, setViewingActivity] = useState<ActivityRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);

  // Direct follow-up creation modal for linked activities
  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [followUpForActivity, setFollowUpForActivity] = useState<FollowUpRecord | null>(null);

  // Extract unique locations for filter dropdown
  const uniqueLocations = useMemo(() => {
    const locSet = new Set<string>();
    activities.forEach((a) => {
      if (a.location) locSet.add(a.location.trim());
    });
    return Array.from(locSet).sort();
  }, [activities]);

  // Compute date filtering bounds
  const todayStr = new Date().toISOString().split('T')[0];

  const dateBounds = useMemo(() => {
    const now = new Date();
    if (dateFilter === 'today') return { start: todayStr, end: todayStr };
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
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      const last = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      return {
        start: first.toISOString().split('T')[0],
        end: last.toISOString().split('T')[0],
      };
    }
    if (dateFilter === 'custom' && customStart && customEnd) {
      return { start: customStart, end: customEnd };
    }
    return null;
  }, [dateFilter, todayStr, customStart, customEnd]);

  // Filtered & Sorted activities
  const filteredActivities = useMemo(() => {
    return activities
      .filter((a) => {
        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matches =
            a.title.toLowerCase().includes(q) ||
            a.description.toLowerCase().includes(q) ||
            a.workResults.toLowerCase().includes(q) ||
            a.id.toLowerCase().includes(q) ||
            (a.relatedEquipment && a.relatedEquipment.toLowerCase().includes(q)) ||
            a.relatedPersonOrDept.toLowerCase().includes(q) ||
            a.location.toLowerCase().includes(q);
          if (!matches) return false;
        }

        // Category
        if (selectedCategory !== 'ALL' && a.category !== selectedCategory) {
          return false;
        }

        // Status
        if (selectedStatus !== 'ALL' && a.status !== selectedStatus) {
          return false;
        }

        // Location
        if (selectedLocation !== 'ALL' && a.location !== selectedLocation) {
          return false;
        }

        // Handover filter
        if (handoverOnly && !a.includeInHandover) {
          return false;
        }

        // Date bounds
        if (dateBounds) {
          if (a.activityDate < dateBounds.start || a.activityDate > dateBounds.end) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        const timeA = `${a.activityDate}T${a.activityTime || '00:00'}`;
        const timeB = `${b.activityDate}T${b.activityTime || '00:00'}`;
        return sortOrder === 'desc'
          ? timeB.localeCompare(timeA)
          : timeA.localeCompare(timeB);
      });
  }, [
    activities,
    searchQuery,
    selectedCategory,
    selectedStatus,
    selectedLocation,
    handoverOnly,
    dateBounds,
    sortOrder,
  ]);

  // Launch FollowUp modal linked directly to selected activity
  const handleOpenFollowUpForActivity = (act: ActivityRecord) => {
    const due = new Date();
    due.setDate(due.getDate() + 3);

    setFollowUpForActivity({
      id: `ACT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      relatedActivityId: act.id,
      relatedActivityTitle: `${act.id} - ${act.title}`,
      title: act.title,
      findingDescription: act.workResults || act.description,
      requiredAction: `Tindak lanjut operasional atas kegiatan ${act.title} (${act.category})`,
      pic: act.relatedPersonOrDept?.split(',')[0] || userProfile?.name || 'Operations Lead',
      department: 'Production Operations',
      priority: act.priority || 'High',
      startDate: act.activityDate || todayStr,
      dueDate: due.toISOString().split('T')[0],
      progressPercentage: act.status === 'In Progress' ? 25 : 0,
      status: act.status === 'In Progress' ? 'In Progress' : 'Open',
      latestUpdate: `Dibuat langsung dari catatan kegiatan ${act.id}`,
      history: [
        {
          id: `HIST-${Date.now()}`,
          timestamp: new Date().toISOString(),
          author: userProfile?.name || 'Lead Ops',
          note: `Action item diterbitkan dari Log Kegiatan Harian ${act.id}.`,
          progressPercent: act.status === 'In Progress' ? 25 : 0,
          newStatus: act.status === 'In Progress' ? 'In Progress' : 'Open',
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setIsFollowUpModalOpen(true);
  };

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      'Record ID',
      'Date',
      'Time',
      'Category',
      'Title',
      'Location',
      'Description',
      'Results',
      'Equipment',
      'PIC/Dept',
      'Status',
      'Priority',
      'Notes',
    ];

    const rows = filteredActivities.map((a) => [
      `"${a.id}"`,
      `"${a.activityDate}"`,
      `"${a.activityTime}"`,
      `"${a.category}"`,
      `"${a.title.replace(/"/g, '""')}"`,
      `"${a.location.replace(/"/g, '""')}"`,
      `"${a.description.replace(/"/g, '""')}"`,
      `"${a.workResults.replace(/"/g, '""')}"`,
      `"${(a.relatedEquipment || '').replace(/"/g, '""')}"`,
      `"${a.relatedPersonOrDept.replace(/"/g, '""')}"`,
      `"${a.status}"`,
      `"${a.priority}"`,
      `"${(a.additionalNotes || '').replace(/"/g, '""')}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `workhub_daily_log_${todayStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getStatusBadge = (status: ActivityStatus) => {
    switch (status) {
      case 'Completed':
        return (
          <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3 w-3" />
            <span>Completed</span>
          </span>
        );
      case 'In Progress':
        return (
          <span className="flex items-center gap-1 text-[11px] font-medium text-teal-600 dark:text-teal-400">
            <Clock className="h-3 w-3" />
            <span>In Progress</span>
          </span>
        );
      case 'Scheduled':
        return (
          <span className="flex items-center gap-1 text-[11px] font-medium text-blue-500">
            <Calendar className="h-3 w-3" />
            <span>Scheduled</span>
          </span>
        );
      case 'Cancelled':
        return (
          <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400 line-through">
            <AlertCircle className="h-3 w-3" />
            <span>Cancelled</span>
          </span>
        );
    }
  };

  const getPriorityStyle = (priority: Priority) => {
    switch (priority) {
      case 'Critical':
        return 'text-rose-500 font-bold';
      case 'High':
        return 'text-amber-500 font-semibold';
      case 'Medium':
        return 'text-teal-600 dark:text-teal-400';
      case 'Low':
        return 'text-slate-400';
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Title & Main Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {language === 'id' ? 'Log Kerja Harian (Daily Work Log)' : 'Daily Work Log'}
            </h1>
            <span className="rounded-full bg-teal-500/10 border border-teal-500/20 px-2 py-0.5 text-[11px] font-mono text-teal-400 font-semibold">
              {activities.length} Kegiatan
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'id'
              ? 'Pusat pencatatan seluruh kegiatan operasi, pemantauan produksi, dan laboratorium yang saling terhubung ke Action Tracker dan Weekly Highlight.'
              : 'Centralized daily operational logs interconnected with Action Tracker and Weekly Highlights.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View switcher: Table vs Timeline */}
          <div className="flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md ${
                viewMode === 'table'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
              title="Table View"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`p-1.5 rounded-md ${
                viewMode === 'timeline'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-200'
              }`}
              title="Chronological Timeline View"
            >
              <GitCommit className="h-4 w-4" />
            </button>
          </div>

          {/* Kosongkan Semua Log Button (if activities exist) */}
          {activities.length > 0 && (
            <button
              type="button"
              onClick={() => setIsClearConfirmOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-500 dark:text-rose-400 hover:bg-rose-500/20 transition-colors"
              title="Kosongkan seluruh log kerja untuk pengujian"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Kosongkan Log</span>
            </button>
          )}

          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>

          {/* Add Activity Button */}
          <button
            type="button"
            onClick={() => {
              setEditingActivity(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 shadow-sm transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{language === 'id' ? 'Catat Aktivitas Baru' : 'New Activity'}</span>
          </button>
        </div>
      </div>

      {/* WORKFLOW TESTING GUIDE BANNER WHEN ACTIVITIES ARE EMPTY */}
      {activities.length === 0 && (
        <div className="rounded-2xl border border-teal-500/30 bg-gradient-to-br from-teal-500/10 via-cyan-500/5 to-slate-900/60 p-5 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="flex h-2.5 w-2.5 rounded-full bg-teal-400 animate-ping" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-teal-400" />
                  <span>Log Kerja Harian Dikosongkan — Siap Uji Keterkaitan Sistem</span>
                </h2>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                Database log aktivitas saat ini kosong sesuai permintaan Anda. Anda dapat menguji secara langsung bagaimana data saling terhubung erat antara <strong>Daily Work Log</strong> ➔ <strong>Action Tracker</strong> ➔ <strong>Weekly Highlight</strong>:
              </p>

              {/* 3 Step Interactive Workflow Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
                <div className="rounded-xl bg-white/70 dark:bg-slate-950/70 p-3.5 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-[10px] text-teal-600 dark:text-teal-400 font-bold tracking-wider">
                      LANGKAH 1
                    </span>
                    <span className="h-2 w-2 rounded-full bg-teal-500" />
                  </div>
                  <h4 className="font-bold text-slate-900 dark:text-white mb-1">
                    Catat di Daily Work Log
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-normal">
                    Klik <strong>Catat Aktivitas Baru</strong>. Masukkan judul (misal: <em>Inspeksi Pompa P-102</em>), lokasi, dan temuan hasil kerja.
                  </p>
                </div>

                <div className="rounded-xl bg-white/70 dark:bg-slate-950/70 p-3.5 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-[10px] text-cyan-600 dark:text-cyan-400 font-bold tracking-wider">
                      LANGKAH 2
                    </span>
                    <span className="h-2 w-2 rounded-full bg-cyan-500" />
                  </div>
                  <h4 className="font-bold text-slate-900 dark:text-white mb-1">
                    Hubungkan ke Action Tracker
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-normal">
                    Dari kartu kegiatan, klik <strong>+ Buat Tindak Lanjut</strong>. Data otomatis terhubung ke Kanban Board dengan ID & judul kegiatan terkait.
                  </p>
                </div>

                <div className="rounded-xl bg-white/70 dark:bg-slate-950/70 p-3.5 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 font-bold tracking-wider">
                      LANGKAH 3
                    </span>
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  </div>
                  <h4 className="font-bold text-slate-900 dark:text-white mb-1">
                    Tinjau di Weekly Highlight
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-normal">
                    Buka menu <strong>Sorotan Mingguan</strong>: kegiatan harian dan status tindak lanjut otomatis dirangkum jadi laporan siap rapat/email!
                  </p>
                </div>
              </div>
            </div>

            <div className="shrink-0 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingActivity(null);
                  setIsModalOpen(true);
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-500 shadow-md shadow-teal-500/20 transition-all"
              >
                <Plus className="h-4 w-4" />
                <span>Mulai Catat Kegiatan</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* Search Input */}
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === 'id'
                  ? 'Cari judul, peralatan, PIC, hasil analisis...'
                  : 'Search activity title, equipment tag, results...'
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-teal-500 focus:outline-none"
            />
          </div>

          {/* Category Dropdown */}
          <div>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">
                {language === 'id' ? '-- Semua Kategori --' : '-- All Categories --'}
              </option>
              <option value="Production Monitoring">Production Monitoring</option>
              <option value="Laboratory Activities">Laboratory Activities</option>
              <option value="Sampling Activities">Sampling Activities</option>
              <option value="Chemical Injection Monitoring">Chemical Injection Monitoring</option>
              <option value="Chemical Consumption">Chemical Consumption</option>
              <option value="Equipment Inspection">Equipment Inspection</option>
              <option value="Maintenance">Maintenance</option>
              <option value="Troubleshooting">Troubleshooting</option>
              <option value="Operational Coordination">Operational Coordination</option>
              <option value="HSE">HSE</option>
              <option value="Administration">Administration</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {/* Status Dropdown */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">
                {language === 'id' ? '-- Semua Status --' : '-- All Status --'}
              </option>
              <option value="Completed">Completed</option>
              <option value="In Progress">In Progress</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {/* Secondary filters row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-400 flex items-center gap-1 mr-1">
              <Calendar className="h-3.5 w-3.5" />
              <span>{language === 'id' ? 'Rentang:' : 'Range:'}</span>
            </span>

            {[
              { id: 'all', label: language === 'id' ? 'Semua' : 'All' },
              { id: 'today', label: language === 'id' ? 'Hari Ini' : 'Today' },
              { id: 'week', label: language === 'id' ? 'Minggu Ini' : 'This Week' },
              { id: 'month', label: language === 'id' ? 'Bulan Ini' : 'This Month' },
              { id: 'custom', label: language === 'id' ? 'Kustom' : 'Custom' },
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDateFilter(d.id as any)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                  dateFilter === d.id
                    ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400 font-bold'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {d.label}
              </button>
            ))}

            {dateFilter === 'custom' && (
              <div className="flex items-center gap-1.5 ml-2 font-mono text-xs">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-xs text-slate-800 dark:text-slate-200"
                />
                <span className="text-slate-400">-</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-xs text-slate-800 dark:text-slate-200"
                />
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setHandoverOnly((prev) => !prev)}
              className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium border transition-colors ${
                handoverOnly
                  ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-semibold'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <ArrowRightLeft className="h-3 w-3" />
              <span>{language === 'id' ? 'Hanya Handover' : 'Handover Only'}</span>
            </button>

            {/* Sort direction */}
            <button
              type="button"
              onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
              className="flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              <span>{sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content: Table View vs Timeline View */}
      {viewMode === 'table' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">ID & Waktu</th>
                  <th className="py-3 px-4">Kategori & Judul</th>
                  <th className="py-3 px-4">Lokasi / Unit</th>
                  <th className="py-3 px-4">Hasil / Temuan</th>
                  <th className="py-3 px-4">Tindak Lanjut (Follow-Up)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredActivities.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      <p>
                        {activities.length === 0
                          ? 'Belum ada catatan aktivitas harian.'
                          : 'Tidak ada data kegiatan yang sesuai kriteria filter.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingActivity(null);
                          setIsModalOpen(true);
                        }}
                        className="mt-2 text-teal-500 hover:underline inline-block font-semibold"
                      >
                        + Catat aktivitas baru
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredActivities.map((act) => {
                    const linkedFu = followUps.filter(
                      (f) =>
                        f.relatedActivityId === act.id ||
                        f.relatedActivityTitle?.startsWith(act.id) ||
                        f.relatedActivityTitle?.includes(act.title)
                    );

                    return (
                      <tr
                        key={act.id}
                        onClick={() => setViewingActivity(act)}
                        className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors group"
                      >
                        {/* ID & Date/Time */}
                        <td className="py-3.5 px-4 font-mono whitespace-nowrap">
                          <div className="font-semibold text-teal-600 dark:text-teal-400">
                            {act.id}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {act.activityDate} · {act.activityTime}
                          </div>
                        </td>

                        {/* Category & Title */}
                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-0.5">
                            <span>{act.category}</span>
                            <span>·</span>
                            <span className={getPriorityStyle(act.priority)}>{act.priority}</span>
                            {act.includeInHandover && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-0.5 font-semibold text-indigo-600 dark:text-indigo-400">
                                  <ArrowRightLeft className="h-2.5 w-2.5" />
                                  <span>Handover</span>
                                </span>
                              </>
                            )}
                          </div>
                          <div className="font-semibold text-slate-900 dark:text-slate-100 line-clamp-1 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                            {act.title}
                          </div>
                        </td>

                        {/* Location & Equipment */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="text-slate-800 dark:text-slate-200">
                            {act.location}
                          </div>
                          {act.relatedEquipment && (
                            <div className="font-mono text-[11px] text-slate-400 mt-0.5">
                              Tag: {act.relatedEquipment}
                            </div>
                          )}
                        </td>

                        {/* Work Results */}
                        <td className="py-3.5 px-4 max-w-sm">
                          <p className="text-slate-600 dark:text-slate-300 line-clamp-2 text-[11px]">
                            {act.workResults || act.description}
                          </p>
                          {act.attachments && act.attachments.length > 0 && (
                            <div className="flex items-center gap-1 text-[10px] text-teal-500 mt-1">
                              <Paperclip className="h-3 w-3" />
                              <span>{act.attachments.length} lampiran</span>
                            </div>
                          )}
                        </td>

                        {/* Linked Follow-Ups badge & quick add */}
                        <td
                          className="py-3.5 px-4 whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {linkedFu.length > 0 ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setCurrentModule('follow-up')}
                                className="inline-flex items-center gap-1 rounded bg-teal-500/15 border border-teal-500/30 px-2 py-0.5 text-[10px] font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-500/25 transition-colors"
                                title="Lihat di Pelacak Tindak Lanjut"
                              >
                                <CheckSquare className="h-3 w-3" />
                                <span>
                                  {linkedFu.length} Action · {linkedFu[0].status}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenFollowUpForActivity(act)}
                                className="text-slate-400 hover:text-teal-400 p-0.5"
                                title="Tambah Tindak Lanjut Baru"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenFollowUpForActivity(act)}
                              className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-teal-500 transition-colors"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Buat Action Item</span>
                            </button>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          {getStatusBadge(act.status)}
                        </td>

                        {/* Actions */}
                        <td
                          className="py-3.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingActivity(act)}
                              className="rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Detail"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingActivity(act);
                                setIsModalOpen(true);
                              }}
                              className="rounded p-1 text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Edit"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingId(act.id)}
                              className="rounded p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Chronological Timeline View */
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="relative border-l-2 border-slate-200 dark:border-slate-800 ml-4 space-y-8">
            {filteredActivities.length === 0 ? (
              <p className="text-center py-8 text-xs text-slate-400">
                Belum ada kegiatan untuk ditampilkan dalam linimasa.
              </p>
            ) : (
              filteredActivities.map((act) => {
                const linkedFu = followUps.filter(
                  (f) =>
                    f.relatedActivityId === act.id ||
                    f.relatedActivityTitle?.startsWith(act.id) ||
                    f.relatedActivityTitle?.includes(act.title)
                );

                return (
                  <div key={act.id} className="relative pl-6 group">
                    {/* Node dot */}
                    <div className="absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-white dark:border-slate-900 bg-teal-500" />

                    <div
                      onClick={() => setViewingActivity(act)}
                      className="cursor-pointer rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4 hover:border-teal-500/50 transition-all"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-teal-600 dark:text-teal-400">
                            {act.id}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                            {act.activityDate} {act.activityTime}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            {act.category}
                          </span>
                          {act.includeInHandover && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                              <ArrowRightLeft className="h-3 w-3" />
                              <span>Handover</span>
                            </span>
                          )}
                        </div>
                        <div>{getStatusBadge(act.status)}</div>
                      </div>

                      <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
                        {act.title}
                      </h3>

                      <p className="text-xs text-slate-600 dark:text-slate-400 mb-2 line-clamp-2">
                        {act.workResults || act.description}
                      </p>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-800/60 text-[11px] text-slate-500">
                        <span>
                          {act.location} {act.relatedEquipment ? `· ${act.relatedEquipment}` : ''}
                        </span>

                        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                          {linkedFu.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => setCurrentModule('follow-up')}
                              className="inline-flex items-center gap-1 rounded bg-teal-500/10 text-teal-400 px-2 py-0.5 text-[10px] font-semibold"
                            >
                              <CheckSquare className="h-3 w-3" />
                              <span>{linkedFu.length} Action Item</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenFollowUpForActivity(act)}
                              className="inline-flex items-center gap-1 text-[10px] text-teal-500 hover:underline"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Buat Tindak Lanjut</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Activity Add / Edit Modal */}
      <ActivityModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingActivity(null);
        }}
        activityToEdit={editingActivity}
        onSave={saveActivity}
      />

      {/* Activity Detail Modal */}
      <ActivityDetailModal
        activity={viewingActivity}
        onClose={() => setViewingActivity(null)}
        onEdit={(act) => {
          setViewingActivity(null);
          setEditingActivity(act);
          setIsModalOpen(true);
        }}
        onDelete={(id) => {
          setViewingActivity(null);
          setDeletingId(id);
        }}
        onCreateFollowUp={(act) => {
          setViewingActivity(null);
          handleOpenFollowUpForActivity(act);
        }}
      />

      {/* Direct Follow-Up Modal for Selected Activity */}
      <FollowUpModal
        isOpen={isFollowUpModalOpen}
        onClose={() => {
          setIsFollowUpModalOpen(false);
          setFollowUpForActivity(null);
        }}
        followUpToEdit={followUpForActivity}
        onSave={async (fu) => {
          await saveFollowUp(fu);
          setIsFollowUpModalOpen(false);
          setFollowUpForActivity(null);
        }}
      />

      {/* Clear All Activities Confirmation Modal */}
      {isClearConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              Kosongkan Seluruh Log Kerja Harian?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Tindakan ini akan menghapus semua catatan kegiatan di Daily Work Log agar Anda dapat memulai dari nol untuk menguji keterkaitan antar modul.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsClearConfirmOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await clearAllActivities();
                  setIsClearConfirmOpen(false);
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Ya, Kosongkan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              {language === 'id' ? 'Konfirmasi Penghapusan' : 'Confirm Deletion'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {language === 'id'
                ? `Apakah Anda yakin ingin menghapus catatan kegiatan "${deletingId}"? Tindakan ini tidak dapat dibatalkan.`
                : `Are you sure you want to permanently delete activity record "${deletingId}"?`}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {language === 'id' ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteActivity(deletingId);
                  setDeletingId(null);
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                {language === 'id' ? 'Hapus' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
