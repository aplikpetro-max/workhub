import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Plus,
  Search,
  Calendar,
  ArrowUpDown,
  Download,
  Eye,
  Edit2,
  Trash2,
  Paperclip,
  CheckCircle2,
  Clock,
  AlertCircle,
  List,
  GitCommit,
  CheckSquare,
  ArrowRightLeft,
  Columns3,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ActivityRecord,
  FollowUpRecord,
  ActivityStatus,
  Priority,
} from '../../types';
import { ActivityModal } from './ActivityModal';
import { ActivityDetailModal } from './ActivityDetailModal';
import { FollowUpModal } from '../followUp/FollowUpModal';
import { getEffectiveFollowUpStatus, getTodayDateStr } from '../../utils/operations';

type SortKey = 'date' | 'title' | 'category' | 'location' | 'priority' | 'status';

interface ColumnVisibility {
  idTime: boolean;
  location: boolean;
  pic: boolean;
  results: boolean;
  actions: boolean;
  status: boolean;
}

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

  // Search & Advanced Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedPriority, setSelectedPriority] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedLocation, setSelectedLocation] = useState<string>('ALL');
  const [selectedPic, setSelectedPic] = useState<string>('ALL');
  const [handoverOnly, setHandoverOnly] = useState(false);
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month' | 'custom'>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  // Sorting, View Mode, Pagination & Column Visibility
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [viewMode, setViewMode] = useState<'table' | 'timeline'>('table');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const colMenuRef = useRef<HTMLDivElement>(null);
  const [visibleCols, setVisibleCols] = useState<ColumnVisibility>({
    idTime: true,
    location: true,
    pic: false,
    results: true,
    actions: true,
    status: true,
  });

  // Modals / Drawer
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingActivity, setEditingActivity] = useState<ActivityRecord | null>(null);
  const [viewingActivity, setViewingActivity] = useState<ActivityRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);

  const [isFollowUpModalOpen, setIsFollowUpModalOpen] = useState(false);
  const [followUpForActivity, setFollowUpForActivity] = useState<FollowUpRecord | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (colMenuRef.current && !colMenuRef.current.contains(e.target as Node)) {
        setColMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Reset pagination when filters change
  useEffect(() => {
    setPage(1);
  }, [
    searchQuery,
    selectedCategory,
    selectedPriority,
    selectedStatus,
    selectedLocation,
    selectedPic,
    handoverOnly,
    dateFilter,
    customStart,
    customEnd,
    pageSize,
  ]);

  const uniqueLocations = useMemo(() => {
    const locSet = new Set<string>();
    activities.forEach((a) => {
      if (a.location) locSet.add(a.location.trim());
    });
    return Array.from(locSet).sort();
  }, [activities]);

  const uniquePics = useMemo(() => {
    const picSet = new Set<string>();
    activities.forEach((a) => {
      if (a.relatedPersonOrDept) picSet.add(a.relatedPersonOrDept.trim());
    });
    return Array.from(picSet).sort();
  }, [activities]);

  const todayStr = getTodayDateStr();

  const dateBounds = useMemo(() => {
    const now = new Date();
    if (dateFilter === 'today') return { start: todayStr, end: todayStr };
    if (dateFilter === 'week') {
      const clone = new Date(now);
      const day = clone.getDay();
      const diffToMonday = clone.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(clone.setDate(diffToMonday));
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
    if (dateFilter === 'custom' && (customStart || customEnd)) {
      return { start: customStart || '0000-01-01', end: customEnd || '9999-12-31' };
    }
    return null;
  }, [dateFilter, todayStr, customStart, customEnd]);

  const priorityRank: Record<Priority, number> = {
    Critical: 4,
    High: 3,
    Medium: 2,
    Low: 1,
  };

  const filteredActivities = useMemo(() => {
    return activities
      .filter((a) => {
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
        if (selectedCategory !== 'ALL' && a.category !== selectedCategory) return false;
        if (selectedPriority !== 'ALL' && a.priority !== selectedPriority) return false;
        if (selectedStatus !== 'ALL' && a.status !== selectedStatus) return false;
        if (selectedLocation !== 'ALL' && a.location.trim() !== selectedLocation) return false;
        if (selectedPic !== 'ALL' && a.relatedPersonOrDept.trim() !== selectedPic) return false;
        if (handoverOnly && !a.includeInHandover) return false;
        if (dateBounds) {
          if (a.activityDate < dateBounds.start || a.activityDate > dateBounds.end) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        const dir = sortOrder === 'asc' ? 1 : -1;
        switch (sortKey) {
          case 'date': {
            const ta = `${a.activityDate}T${a.activityTime || '00:00'}`;
            const tb = `${b.activityDate}T${b.activityTime || '00:00'}`;
            return ta.localeCompare(tb) * dir;
          }
          case 'title':
            return a.title.localeCompare(b.title) * dir;
          case 'category':
            return a.category.localeCompare(b.category) * dir;
          case 'location':
            return a.location.localeCompare(b.location) * dir;
          case 'priority':
            return (priorityRank[a.priority] - priorityRank[b.priority]) * dir;
          case 'status':
            return a.status.localeCompare(b.status) * dir;
          default:
            return 0;
        }
      });
  }, [
    activities,
    searchQuery,
    selectedCategory,
    selectedPriority,
    selectedStatus,
    selectedLocation,
    selectedPic,
    handoverOnly,
    dateBounds,
    sortKey,
    sortOrder,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredActivities.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedActivities = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredActivities.slice(start, start + pageSize);
  }, [filteredActivities, safePage, pageSize]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortOrder(key === 'date' || key === 'priority' ? 'desc' : 'asc');
    }
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setSelectedPriority('ALL');
    setSelectedStatus('ALL');
    setSelectedLocation('ALL');
    setSelectedPic('ALL');
    setHandoverOnly(false);
    setDateFilter('all');
    setCustomStart('');
    setCustomEnd('');
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedCategory !== 'ALL' ||
    selectedPriority !== 'ALL' ||
    selectedStatus !== 'ALL' ||
    selectedLocation !== 'ALL' ||
    selectedPic !== 'ALL' ||
    handoverOnly ||
    dateFilter !== 'all';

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
          note: `Action item diterbitkan dari Daily Work Log ${act.id}.`,
          progressPercent: act.status === 'In Progress' ? 25 : 0,
          newStatus: act.status === 'In Progress' ? 'In Progress' : 'Open',
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setIsFollowUpModalOpen(true);
  };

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
          <span className="inline-flex items-center gap-1 rounded border border-[#16A085]/25 bg-[#16A085]/10 px-2 py-0.5 text-[11px] font-medium text-[#16A085]">
            <CheckCircle2 className="h-3 w-3" />
            <span>Completed</span>
          </span>
        );
      case 'In Progress':
        return (
          <span className="inline-flex items-center gap-1 rounded border border-[#3986D8]/25 bg-[#3986D8]/10 px-2 py-0.5 text-[11px] font-medium text-[#3986D8]">
            <Clock className="h-3 w-3" />
            <span>In Progress</span>
          </span>
        );
      case 'Scheduled':
        return (
          <span className="inline-flex items-center gap-1 rounded border border-[#E5A52B]/30 bg-[#E5A52B]/15 px-2 py-0.5 text-[11px] font-medium text-[#9f6812] dark:text-amber-300">
            <Calendar className="h-3 w-3" />
            <span>Scheduled</span>
          </span>
        );
      case 'Cancelled':
        return (
          <span className="inline-flex items-center gap-1 rounded border border-[#E5EAF0] dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-[#718096] line-through">
            <AlertCircle className="h-3 w-3" />
            <span>Cancelled</span>
          </span>
        );
    }
  };

  const getPriorityStyle = (priority: Priority) => {
    switch (priority) {
      case 'Critical':
        return 'text-[#E05252] font-semibold';
      case 'High':
        return 'text-[#9f6812] dark:text-amber-400 font-semibold';
      case 'Medium':
        return 'text-[#3986D8]';
      case 'Low':
        return 'text-[#718096]';
    }
  };

  const visibleColCount =
    2 +
    (visibleCols.idTime ? 1 : 0) +
    (visibleCols.location ? 1 : 0) +
    (visibleCols.pic ? 1 : 0) +
    (visibleCols.results ? 1 : 0) +
    (visibleCols.actions ? 1 : 0) +
    (visibleCols.status ? 1 : 0);

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 border-b border-[#E5EAF0] dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[24px] font-bold tracking-tight text-[#172033] dark:text-white leading-tight">
              Daily Work Log
            </h1>
            <span className="rounded bg-[#12B8A6]/10 px-2 py-0.5 text-xs font-mono font-semibold text-[#12B8A6]">
              {activities.length}
            </span>
          </div>
          <p className="text-[13px] text-[#718096] dark:text-slate-400 mt-1">
            Centralized recording and monitoring of daily operational activities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View mode toggle */}
          <div className="flex items-center p-0.5 rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C]">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'table'
                  ? 'bg-[#10172A] text-white dark:bg-[#12B8A6]'
                  : 'text-[#718096] hover:text-[#172033] dark:hover:text-white'
              }`}
              title="Table View"
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === 'timeline'
                  ? 'bg-[#10172A] text-white dark:bg-[#12B8A6]'
                  : 'text-[#718096] hover:text-[#172033] dark:hover:text-white'
              }`}
              title="Timeline View"
            >
              <GitCommit className="h-4 w-4" />
            </button>
          </div>

          {/* Column Visibility Toggle */}
          {viewMode === 'table' && (
            <div className="relative" ref={colMenuRef}>
              <button
                type="button"
                onClick={() => setColMenuOpen((prev) => !prev)}
                className="flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors"
              >
                <Columns3 className="h-3.5 w-3.5 text-[#718096]" />
                <span>{language === 'id' ? 'Columns' : 'Columns'}</span>
              </button>
              {colMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-lg z-40 p-2 space-y-1">
                  {[
                    { key: 'idTime', label: 'ID & Date' },
                    { key: 'location', label: 'Location / Unit' },
                    { key: 'pic', label: 'Responsible (PIC)' },
                    { key: 'results', label: 'Results / Findings' },
                    { key: 'actions', label: 'Linked Actions' },
                    { key: 'status', label: 'Status' },
                  ].map((col) => (
                    <label
                      key={col.key}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={visibleCols[col.key as keyof ColumnVisibility]}
                        onChange={(e) =>
                          setVisibleCols((prev) => ({
                            ...prev,
                            [col.key]: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300 text-[#12B8A6] focus:ring-[#12B8A6]"
                      />
                      <span>{col.label}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          {activities.length > 0 && (
            <button
              type="button"
              onClick={() => setIsClearConfirmOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-[#E05252]/30 bg-[#E05252]/[0.06] px-3 py-1.5 text-xs font-medium text-[#E05252] hover:bg-[#E05252]/12 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{language === 'id' ? 'Clear Logs' : 'Clear Logs'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-1.5 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingActivity(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#0ea393] transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>{language === 'id' ? 'New Activity' : 'New Activity'}</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-2.5">
          {/* Search */}
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#718096]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === 'id'
                  ? 'Cari judul, ID, peralatan, PIC, hasil...'
                  : 'Search title, ID, equipment, PIC, results...'
              }
              className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900/60 pl-9 pr-3 py-1.5 text-[13px] text-[#172033] dark:text-slate-100 placeholder-[#718096] focus:border-[#12B8A6] focus:outline-none"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900/60 px-2.5 py-1.5 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
          >
            <option value="ALL">All Categories</option>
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

          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900/60 px-2.5 py-1.5 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
          >
            <option value="ALL">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900/60 px-2.5 py-1.5 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="In Progress">In Progress</option>
            <option value="Scheduled">Scheduled</option>
            <option value="Cancelled">Cancelled</option>
          </select>

          <select
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900/60 px-2.5 py-1.5 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none"
          >
            <option value="ALL">All Locations</option>
            {uniqueLocations.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>

        {/* Secondary row: Date Range + PIC + Handover + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-[#E5EAF0] dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#718096] mr-1" />
            {[
              { id: 'all', label: 'All Dates' },
              { id: 'today', label: 'Today' },
              { id: 'week', label: 'This Week' },
              { id: 'month', label: 'This Month' },
              { id: 'custom', label: 'Custom' },
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDateFilter(d.id as typeof dateFilter)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  dateFilter === d.id
                    ? 'bg-[#10172A] text-white dark:bg-[#12B8A6]'
                    : 'text-[#718096] hover:text-[#172033] dark:hover:text-white'
                }`}
              >
                {d.label}
              </button>
            ))}

            {dateFilter === 'custom' && (
              <div className="flex items-center gap-1.5 ml-1 font-mono text-xs">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-0.5 text-xs text-[#172033] dark:text-slate-100"
                />
                <span className="text-[#718096]">—</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-0.5 text-xs text-[#172033] dark:text-slate-100"
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {uniquePics.length > 0 && (
              <select
                value={selectedPic}
                onChange={(e) => setSelectedPic(e.target.value)}
                className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900/60 px-2.5 py-1 text-xs text-[#172033] dark:text-slate-100 focus:border-[#12B8A6] focus:outline-none max-w-[180px]"
              >
                <option value="ALL">All Responsible</option>
                {uniquePics.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setHandoverOnly((prev) => !prev)}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                handoverOnly
                  ? 'border-[#3986D8]/40 bg-[#3986D8]/10 text-[#3986D8]'
                  : 'border-[#E5EAF0] dark:border-slate-700 text-[#718096] hover:text-[#172033] dark:hover:text-white'
              }`}
            >
              <ArrowRightLeft className="h-3 w-3" />
              <span>Handover</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-[#12B8A6] hover:underline px-1"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content: Table vs Timeline */}
      {viewMode === 'table' ? (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-900/50 text-[11px] font-semibold uppercase tracking-wider text-[#718096]">
                  {visibleCols.idTime && (
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('date')}
                        className="inline-flex items-center gap-1 hover:text-[#172033] dark:hover:text-white"
                      >
                        <span>ID & Date</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  )}
                  <th className="py-2.5 px-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('title')}
                      className="inline-flex items-center gap-1 hover:text-[#172033] dark:hover:text-white"
                    >
                      <span>Category & Activity</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  {visibleCols.location && (
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('location')}
                        className="inline-flex items-center gap-1 hover:text-[#172033] dark:hover:text-white"
                      >
                        <span>Location / Unit</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  )}
                  {visibleCols.pic && (
                    <th className="py-2.5 px-4 whitespace-nowrap">Responsible</th>
                  )}
                  {visibleCols.results && (
                    <th className="py-2.5 px-4">Results / Findings</th>
                  )}
                  {visibleCols.actions && (
                    <th className="py-2.5 px-4 whitespace-nowrap">Action Items</th>
                  )}
                  {visibleCols.status && (
                    <th className="py-2.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-[#172033] dark:hover:text-white"
                      >
                        <span>Status</span>
                        <ArrowUpDown className="h-3 w-3" />
                      </button>
                    </th>
                  )}
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800 text-[13px]">
                {paginatedActivities.length === 0 ? (
                  <tr>
                    <td colSpan={visibleColCount} className="py-12 text-center text-xs text-[#718096]">
                      <p className="font-medium text-[#172033] dark:text-slate-200">
                        {activities.length === 0
                          ? language === 'id'
                            ? 'Belum ada aktivitas yang tercatat.'
                            : 'No activities logged yet.'
                          : language === 'id'
                          ? 'Tidak ada aktivitas yang cocok dengan filter.'
                          : 'No activities match your current filters.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          if (hasActiveFilters && activities.length > 0) {
                            resetFilters();
                          } else {
                            setEditingActivity(null);
                            setIsModalOpen(true);
                          }
                        }}
                        className="mt-2 font-semibold text-[#12B8A6] hover:underline"
                      >
                        {hasActiveFilters && activities.length > 0
                          ? 'Reset Filters'
                          : '+ Log First Activity'}
                      </button>
                    </td>
                  </tr>
                ) : (
                  paginatedActivities.map((act) => {
                    const linkedFu = followUps.filter(
                      (f) =>
                        f.relatedActivityId === act.id ||
                        f.relatedActivityTitle?.startsWith(act.id) ||
                        f.relatedActivityTitle?.includes(act.title)
                    );
                    const effFuStatus = linkedFu[0]
                      ? getEffectiveFollowUpStatus(linkedFu[0])
                      : null;

                    return (
                      <tr
                        key={act.id}
                        onClick={() => setViewingActivity(act)}
                        className="cursor-pointer hover:bg-[#F5F7FA] dark:hover:bg-slate-800/40 transition-colors"
                      >
                        {visibleCols.idTime && (
                          <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                            <div className="text-xs font-semibold text-[#12B8A6]">{act.id}</div>
                            <div className="text-[11px] text-[#718096]">
                              {act.activityDate} · {act.activityTime}
                            </div>
                          </td>
                        )}
                        <td className="py-2.5 px-4 max-w-xs">
                          <div className="flex items-center gap-1.5 text-[11px] text-[#718096] mb-0.5">
                            <span>{act.category}</span>
                            <span>·</span>
                            <span className={getPriorityStyle(act.priority)}>{act.priority}</span>
                            {act.includeInHandover && (
                              <>
                                <span>·</span>
                                <span className="inline-flex items-center gap-0.5 font-medium text-[#3986D8]">
                                  <ArrowRightLeft className="h-2.5 w-2.5" />
                                  Handover
                                </span>
                              </>
                            )}
                          </div>
                          <div className="font-semibold text-[#172033] dark:text-slate-100 line-clamp-1">
                            {act.title}
                          </div>
                        </td>
                        {visibleCols.location && (
                          <td className="py-2.5 px-4 whitespace-nowrap text-xs">
                            <div className="text-[#172033] dark:text-slate-200">{act.location}</div>
                            {act.relatedEquipment && (
                              <div className="font-mono text-[11px] text-[#718096]">
                                {act.relatedEquipment}
                              </div>
                            )}
                          </td>
                        )}
                        {visibleCols.pic && (
                          <td className="py-2.5 px-4 text-xs text-[#172033] dark:text-slate-200 whitespace-nowrap">
                            {act.relatedPersonOrDept || '—'}
                          </td>
                        )}
                        {visibleCols.results && (
                          <td className="py-2.5 px-4 max-w-xs">
                            <p className="text-xs text-[#718096] dark:text-slate-300 line-clamp-2">
                              {act.workResults || act.description}
                            </p>
                            {act.attachments && act.attachments.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#12B8A6] mt-0.5">
                                <Paperclip className="h-3 w-3" />
                                {act.attachments.length}
                              </span>
                            )}
                          </td>
                        )}
                        {visibleCols.actions && (
                          <td
                            className="py-2.5 px-4 whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {linkedFu.length > 0 ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setCurrentModule('follow-up')}
                                  className="inline-flex items-center gap-1 rounded border border-[#12B8A6]/30 bg-[#12B8A6]/10 px-2 py-0.5 text-[11px] font-medium text-[#12B8A6] hover:bg-[#12B8A6]/20 transition-colors"
                                >
                                  <CheckSquare className="h-3 w-3" />
                                  <span>
                                    {linkedFu.length} · {effFuStatus}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenFollowUpForActivity(act)}
                                  className="rounded p-0.5 text-[#718096] hover:text-[#12B8A6]"
                                  title="Add Action Item"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenFollowUpForActivity(act)}
                                className="inline-flex items-center gap-1 text-xs text-[#718096] hover:text-[#12B8A6] transition-colors"
                              >
                                <Plus className="h-3 w-3" />
                                <span>Create Action</span>
                              </button>
                            )}
                          </td>
                        )}
                        {visibleCols.status && (
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            {getStatusBadge(act.status)}
                          </td>
                        )}
                        <td
                          className="py-2.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingActivity(act)}
                              className="rounded p-1 text-[#718096] hover:text-[#172033] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="View Detail"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingActivity(act);
                                setIsModalOpen(true);
                              }}
                              className="rounded p-1 text-[#718096] hover:text-[#12B8A6] hover:bg-slate-100 dark:hover:bg-slate-800"
                              title="Edit"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingId(act.id)}
                              className="rounded p-1 text-[#718096] hover:text-[#E05252] hover:bg-[#E05252]/10"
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

          {/* Pagination Footer */}
          {filteredActivities.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E5EAF0] dark:border-slate-800 px-4 py-3 text-xs text-[#718096]">
              <div className="flex items-center gap-2">
                <span className="font-mono">
                  {(safePage - 1) * pageSize + 1}–
                  {Math.min(safePage * pageSize, filteredActivities.length)} of{' '}
                  {filteredActivities.length}
                </span>
                <span>·</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2 py-0.5 text-xs text-[#172033] dark:text-slate-200"
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <span className="px-2 font-mono text-xs text-[#172033] dark:text-slate-200">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Timeline View */
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-6">
          <div className="relative border-l border-[#E5EAF0] dark:border-slate-800 ml-3 space-y-5">
            {filteredActivities.length === 0 ? (
              <p className="text-center py-8 text-xs text-[#718096]">
                {language === 'id'
                  ? 'Belum ada aktivitas untuk ditampilkan dalam linimasa.'
                  : 'No activities to display in timeline.'}
              </p>
            ) : (
              filteredActivities.map((act) => (
                <div key={act.id} className="relative pl-6">
                  <div className="absolute -left-[5px] top-2 h-2.5 w-2.5 rounded-full bg-[#12B8A6] ring-4 ring-white dark:ring-[#11192C]" />
                  <div
                    onClick={() => setViewingActivity(act)}
                    className="cursor-pointer rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/60 dark:bg-slate-900/40 p-4 hover:border-[#12B8A6]/50 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-[#12B8A6]">{act.id}</span>
                        <span className="text-[#718096] font-mono">
                          {act.activityDate} {act.activityTime}
                        </span>
                        <span className="text-[#172033] dark:text-slate-300 font-medium">
                          {act.category}
                        </span>
                      </div>
                      {getStatusBadge(act.status)}
                    </div>
                    <h3 className="text-[14px] font-semibold text-[#172033] dark:text-white mb-1">
                      {act.title}
                    </h3>
                    <p className="text-xs text-[#718096] dark:text-slate-400 line-clamp-2">
                      {act.workResults || act.description}
                    </p>
                  </div>
                </div>
              ))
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

      {/* Activity Slide-Over Detail Drawer */}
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

      {/* Direct Follow-Up Modal */}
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

      {/* Clear All Confirmation */}
      {isClearConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10172A]/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm rounded-xl border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-2">
              {language === 'id' ? 'Kosongkan Seluruh Log?' : 'Clear All Daily Logs?'}
            </h3>
            <p className="text-xs text-[#718096] mb-4">
              {language === 'id'
                ? 'Semua catatan kegiatan di Daily Work Log akan dihapus permanen.'
                : 'All activity records in Daily Work Log will be permanently removed.'}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsClearConfirmOpen(false)}
                className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 text-xs text-[#172033] dark:text-slate-300"
              >
                {language === 'id' ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await clearAllActivities();
                  setIsClearConfirmOpen(false);
                }}
                className="rounded-lg bg-[#E05252] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                {language === 'id' ? 'Ya, Kosongkan' : 'Clear All'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10172A]/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-sm rounded-xl border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-2">
              {language === 'id' ? 'Konfirmasi Penghapusan' : 'Confirm Deletion'}
            </h3>
            <p className="text-xs text-[#718096] mb-4">
              {language === 'id'
                ? `Hapus catatan kegiatan "${deletingId}"?`
                : `Permanently delete activity record "${deletingId}"?`}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 text-xs text-[#172033] dark:text-slate-300"
              >
                {language === 'id' ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteActivity(deletingId);
                  setDeletingId(null);
                }}
                className="rounded-lg bg-[#E05252] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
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
