import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Kanban,
  List,
  Calendar as CalendarIcon,
  Filter,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowUpDown,
  Edit2,
  Trash2,
  ExternalLink,
  Link2,
  X,
  Check,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ActivityRecord,
  FollowUpRecord,
  FollowUpStatus,
  Priority,
} from '../../types';
import { KanbanBoard } from './KanbanBoard';
import { CalendarView } from './CalendarView';
import { FollowUpModal } from './FollowUpModal';
import {
  getEffectiveFollowUpStatus,
  getFollowUpStatusLabel,
  isFollowUpOverdue,
} from '../../utils/operations';

export const FollowUpView: React.FC = () => {
  const {
    activities,
    followUps,
    saveFollowUp,
    deleteFollowUp,
    clearAllFollowUps,
    setCurrentModule,
    language,
    userProfile,
  } = useApp();

  type ViewType = 'kanban' | 'list' | 'calendar';
  const [viewType, setViewType] = useState<ViewType>('kanban');
  const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedPriority, setSelectedPriority] = useState<string>('ALL');
  const [selectedPic, setSelectedPic] = useState<string>('ALL');
  const [selectedDept, setSelectedDept] = useState<string>('ALL');
  const [overdueOnly, setOverdueOnly] = useState(false);

  // Date Filters
  type DateFilterMode = 'all' | 'specific' | 'range';
  type DateFilterBasis = 'either' | 'startDate' | 'dueDate';
  const [dateFilterMode, setDateFilterMode] = useState<DateFilterMode>('all');
  const [dateFilterBasis, setDateFilterBasis] = useState<DateFilterBasis>('either');
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [customDatePick, setCustomDatePick] = useState<string>('');
  const [rangeStart, setRangeStart] = useState<string>('');
  const [rangeEnd, setRangeEnd] = useState<string>('');

  // Modals
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFollowUp, setEditingFollowUp] = useState<FollowUpRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Extract unique PICs and Depts
  const uniquePics = useMemo(() => {
    const s = new Set<string>();
    followUps.forEach((f) => {
      if (f.pic) s.add(f.pic.trim());
    });
    return Array.from(s).sort();
  }, [followUps]);

  const uniqueDepts = useMemo(() => {
    const s = new Set<string>();
    followUps.forEach((f) => {
      if (f.department) s.add(f.department.trim());
    });
    return Array.from(s).sort();
  }, [followUps]);

  const getRecordDates = (f: FollowUpRecord, basis: DateFilterBasis): string[] => {
    const start = f.startDate ? f.startDate.slice(0, 10) : '';
    const due = f.dueDate ? f.dueDate.slice(0, 10) : '';
    if (basis === 'startDate') return start ? [start] : [];
    if (basis === 'dueDate') return due ? [due] : [];
    return Array.from(new Set([start, due].filter(Boolean)));
  };

  // Available dates & item counts sorted newest first
  const availableDateEntries = useMemo(() => {
    const counts = new Map<string, number>();
    followUps.forEach((f) => {
      getRecordDates(f, dateFilterBasis).forEach((d) => {
        counts.set(d, (counts.get(d) || 0) + 1);
      });
    });
    selectedDates.forEach((d) => {
      if (!counts.has(d)) counts.set(d, 0);
    });
    return Array.from(counts.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [followUps, dateFilterBasis, selectedDates]);

  const formatDateChip = (ymd: string) => {
    const parts = ymd.split('-');
    if (parts.length !== 3) return ymd;
    const [y, m, d] = parts;
    const idx = Number(m) - 1;
    const monthsId = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const monthsEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const mName = (language === 'id' ? monthsId : monthsEn)[idx] || m;
    return `${d} ${mName} ${y}`;
  };

  const toggleSelectedDate = (dateStr: string) => {
    if (!dateStr) return;
    setSelectedDates((prev) =>
      prev.includes(dateStr) ? prev.filter((d) => d !== dateStr) : [...prev, dateStr].sort((a, b) => b.localeCompare(a))
    );
  };

  const resetDateFilter = () => {
    setDateFilterMode('all');
    setSelectedDates([]);
    setCustomDatePick('');
    setRangeStart('');
    setRangeEnd('');
  };

  const isDateFilterActive =
    (dateFilterMode === 'specific' && selectedDates.length > 0) ||
    (dateFilterMode === 'range' && Boolean(rangeStart || rangeEnd));

  // Filtered follow-ups
  const filteredFollowUps = useMemo(() => {
    return followUps.filter((f) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          f.title.toLowerCase().includes(q) ||
          f.findingDescription.toLowerCase().includes(q) ||
          f.requiredAction.toLowerCase().includes(q) ||
          f.pic.toLowerCase().includes(q) ||
          f.department.toLowerCase().includes(q) ||
          f.id.toLowerCase().includes(q);
        if (!matches) return false;
      }
      const effStatus = getEffectiveFollowUpStatus(f);
      if (overdueOnly && !isFollowUpOverdue(f)) return false;
      if (selectedStatus !== 'ALL' && effStatus !== selectedStatus) return false;
      if (selectedPriority !== 'ALL' && f.priority !== selectedPriority) return false;
      if (selectedPic !== 'ALL' && f.pic !== selectedPic) return false;
      if (selectedDept !== 'ALL' && f.department !== selectedDept) return false;

      if (dateFilterMode === 'specific' && selectedDates.length > 0) {
        const recordDates = getRecordDates(f, dateFilterBasis);
        if (!recordDates.some((d) => selectedDates.includes(d))) return false;
      } else if (dateFilterMode === 'range' && (rangeStart || rangeEnd)) {
        const recordDates = getRecordDates(f, dateFilterBasis);
        const matchesRange = recordDates.some(
          (d) => (!rangeStart || d >= rangeStart) && (!rangeEnd || d <= rangeEnd)
        );
        if (!matchesRange) return false;
      }

      return true;
    });
  }, [
    followUps,
    searchQuery,
    selectedStatus,
    selectedPriority,
    selectedPic,
    selectedDept,
    overdueOnly,
    dateFilterMode,
    dateFilterBasis,
    selectedDates,
    rangeStart,
    rangeEnd,
  ]);

  const overdueItems = followUps.filter((f) => isFollowUpOverdue(f));

  // Detect Daily Work Log activities (In Progress, High/Critical priority, or containing findings) not yet tracked as Action Items
  const unlinkedActivities = useMemo(() => {
    return activities.filter((act) => {
      const alreadyLinked = followUps.some(
        (f) =>
          f.relatedActivityId === act.id ||
          f.relatedActivityTitle?.startsWith(act.id) ||
          f.relatedActivityTitle?.includes(act.title)
      );
      if (alreadyLinked) return false;
      const text = `${act.title} ${act.workResults} ${act.description}`.toLowerCase();
      const hasFinding = /highlight|higlight|leak|bocor|anomali|out of spec|trouble|rusak|shock|maintenance|not meet|spesification|kendala|issue|fault/i.test(text);
      return act.status === 'In Progress' || act.priority === 'High' || act.priority === 'Critical' || hasFinding;
    });
  }, [activities, followUps]);

  const handleCreateActionFromActivity = (act: ActivityRecord) => {
    const today = new Date();
    const due = new Date();
    due.setDate(due.getDate() + 3);
    const pad = (n: number) => String(n).padStart(2, '0');
    const toYMD = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    setEditingFollowUp({
      id: `ACT-${today.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      relatedActivityId: act.id,
      relatedActivityTitle: `${act.id} - ${act.title}`,
      title: act.title,
      findingDescription: act.workResults || act.description,
      requiredAction: `Tindak lanjut operasional atas temuan pada ${act.title} (${act.location})`,
      pic: act.relatedPersonOrDept?.split(',')[0]?.trim() || userProfile?.name || 'Operations Lead',
      department: 'Production Operations',
      priority: act.priority || 'High',
      startDate: act.activityDate || toYMD(today),
      dueDate: toYMD(due),
      progressPercentage: act.status === 'In Progress' ? 25 : 0,
      status: act.status === 'In Progress' ? 'In Progress' : 'Open',
      latestUpdate: `Ditarik otomatis dari Daily Work Log ${act.id} (${act.status}).`,
      history: [
        {
          id: `HIST-${Date.now()}`,
          timestamp: new Date().toISOString(),
          author: userProfile?.name || 'Lead Ops',
          note: `Action item disinkronkan dari Daily Work Log ${act.id}.`,
          progressPercent: act.status === 'In Progress' ? 25 : 0,
          newStatus: act.status === 'In Progress' ? 'In Progress' : 'Open',
        },
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setIsModalOpen(true);
  };

  const handleStatusChange = async (item: FollowUpRecord, newStatus: FollowUpStatus) => {
    const nowIso = new Date().toISOString();
    const updated: FollowUpRecord = {
      ...item,
      status: newStatus,
      progressPercentage: newStatus === 'Completed' ? 100 : item.progressPercentage,
      completionDate: newStatus === 'Completed' ? nowIso : undefined,
      updatedAt: nowIso,
      history: [
        {
          id: `HIST-${Date.now()}`,
          timestamp: nowIso,
          author: 'System',
          note: `Status diubah menjadi ${newStatus}.`,
          progressPercent: newStatus === 'Completed' ? 100 : item.progressPercentage,
          newStatus,
        },
        ...(item.history || []),
      ],
    };
    await saveFollowUp(updated);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5EAF0] dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-[#172033] dark:text-white leading-tight">
            {language === 'id' ? 'Action Tracker' : 'Action Tracker'}
          </h1>
          <p className="text-[13px] text-[#718096] dark:text-slate-400 mt-1">
            {language === 'id'
              ? `Manajemen aksi perbaikan operasional, due date, progres, dan timeline PIC.`
              : `Manage corrective actions, due dates, task progress, and PIC accountability.`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* View Mode Switcher */}
          <div className="flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewType('kanban')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium ${
                viewType === 'kanban'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Kanban</span>
            </button>
            <button
              type="button"
              onClick={() => setViewType('list')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium ${
                viewType === 'list'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{language === 'id' ? 'Daftar' : 'List'}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewType('calendar')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium ${
                viewType === 'calendar'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{language === 'id' ? 'Kalender' : 'Calendar'}</span>
            </button>
          </div>

          {/* Kosongkan Action Tracker Button */}
          {followUps.length > 0 && (
            <button
              type="button"
              onClick={() => setIsClearConfirmOpen(true)}
              className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-500 dark:text-rose-400 hover:bg-rose-500/20 transition-colors"
              title="Kosongkan seluruh data tindak lanjut"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Kosongkan Action Tracker</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setEditingFollowUp(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#0fa192] shadow-xs transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>{language === 'id' ? 'Buat Tindak Lanjut' : 'New Action'}</span>
          </button>
        </div>
      </div>

      {/* Empty State Banner */}
      {followUps.length === 0 && (
        <div className="rounded-xl border border-[#12B8A6]/30 bg-[#12B8A6]/[0.05] dark:bg-[#12B8A6]/[0.08] p-5">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-[#172033] dark:text-white flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#12B8A6]" />
                <span>Action Tracker Ready — Linked with Daily Work Log & Weekly Highlight</span>
              </h2>
              <p className="text-xs text-[#718096] dark:text-slate-300 max-w-2xl leading-relaxed">
                {language === 'id'
                  ? 'Tambahkan action item baru secara manual atau buat langsung dari temuan di Daily Work Log. Item yang melewati jatuh tempo otomatis terdeteksi sebagai Overdue.'
                  : 'Create action items manually or directly from Daily Work Log findings. Items past their due date are automatically flagged as Overdue unless completed or cancelled.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setCurrentModule('daily-log')}
                className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3.5 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800 transition-colors"
              >
                Buka Daily Work Log
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingFollowUp(null);
                  setIsModalOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-500 shadow-md shadow-teal-500/20 transition-all"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Buat Tindak Lanjut</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unlinked Daily Work Log Activities Suggestion Panel */}
      {unlinkedActivities.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-amber-500 shrink-0" />
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                {language === 'id'
                  ? `Sinkronisasi Daily Work Log (${unlinkedActivities.length} Aktivitas Berjalan / Temuan Belum Terdaftar di Action Tracker)`
                  : `Daily Work Log Sync (${unlinkedActivities.length} Active / Finding Activities Not Yet Tracked)`}
              </span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Klik &ldquo;Jadikan Action Item&rdquo; untuk melacak progres &amp; PIC
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {unlinkedActivities.map((act) => (
              <div
                key={act.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono mb-0.5">
                    <span className="font-bold text-teal-600 dark:text-teal-400">{act.id}</span>
                    <span className="text-slate-400">·</span>
                    <span className={act.status === 'In Progress' ? 'text-amber-500 font-semibold' : 'text-emerald-500 font-semibold'}>
                      {act.status}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-400 truncate">{act.location}</span>
                  </div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {act.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                    {act.workResults || act.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCreateActionFromActivity(act)}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-teal-600 hover:bg-teal-500 px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors"
                >
                  <Plus className="h-3 w-3" />
                  <span>Jadikan Action Item</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Overdue Warning Callout Banner if overdue tasks exist */}
      {overdueItems.length > 0 && (
        <div className="flex items-center justify-between rounded-xl border border-rose-500/30 bg-rose-50/20 dark:bg-rose-950/20 p-3.5 text-xs">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
            <div>
              <span className="font-bold text-rose-700 dark:text-rose-300">
                {language === 'id' ? 'Perhatian Operasional:' : 'Operational Attention Required:'}
              </span>{' '}
              <span className="text-slate-700 dark:text-slate-300">
                {language === 'id'
                  ? `Terdapat ${overdueItems.length} tindak lanjut yang telah melewati batas waktu (overdue) dan belum diselesaikan.`
                  : `There are ${overdueItems.length} overdue action items requiring immediate review.`}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedStatus('Overdue')}
            className="rounded px-2.5 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline shrink-0"
          >
            {language === 'id' ? 'Filter Overdue' : 'Filter Overdue'}
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search */}
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={language === 'id' ? 'Cari judul, PIC, temuan...' : 'Search action, PIC...'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-teal-500 focus:outline-none"
            />
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">{language === 'id' ? '-- Semua Status --' : '-- All Statuses --'}</option>
              <option value="Open">{getFollowUpStatusLabel('Open', language)}</option>
              <option value="In Progress">{getFollowUpStatusLabel('In Progress', language)}</option>
              <option value="Pending">{getFollowUpStatusLabel('Pending', language)}</option>
              <option value="Overdue">{getFollowUpStatusLabel('Overdue', language)}</option>
              <option value="Completed">{getFollowUpStatusLabel('Completed', language)}</option>
              <option value="Cancelled">{getFollowUpStatusLabel('Cancelled', language)}</option>
            </select>
          </div>

          {/* Priority Filter */}
          <div>
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">{language === 'id' ? '-- Semua Prioritas --' : '-- All Priorities --'}</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          {/* PIC Filter */}
          <div>
            <select
              value={selectedPic}
              onChange={(e) => setSelectedPic(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">{language === 'id' ? '-- Semua PIC --' : '-- All PICs --'}</option>
              {uniquePics.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {/* Department Filter */}
          <div>
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">{language === 'id' ? '-- Semua Departemen --' : '-- All Departments --'}</option>
              {uniqueDepts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Date Filter Controls */}
        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <CalendarIcon className="h-3.5 w-3.5 text-teal-500" />
                <span>{language === 'id' ? 'Filter Tanggal:' : 'Date Filter:'}</span>
              </div>

              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-0.5">
                <button
                  type="button"
                  onClick={() => setDateFilterMode('all')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    dateFilterMode === 'all'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {language === 'id' ? 'Semua Tanggal' : 'All Dates'}
                </button>
                <button
                  type="button"
                  onClick={() => setDateFilterMode('specific')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    dateFilterMode === 'specific'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {language === 'id' ? 'Pilih Tanggal' : 'Pick Dates'}
                  {selectedDates.length > 0 && ` (${selectedDates.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setDateFilterMode('range')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    dateFilterMode === 'range'
                      ? 'bg-teal-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {language === 'id' ? 'Rentang Tanggal' : 'Date Range'}
                </button>
              </div>

              <select
                value={dateFilterBasis}
                onChange={(e) => setDateFilterBasis(e.target.value as 'either' | 'startDate' | 'dueDate')}
                aria-label="Date basis"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1 text-[11px] text-slate-700 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
              >
                <option value="either">
                  {language === 'id' ? 'Patokan: Tanggal Mulai / Due Date' : 'Basis: Start / Due Date'}
                </option>
                <option value="startDate">
                  {language === 'id' ? 'Patokan: Tanggal Mulai' : 'Basis: Start Date'}
                </option>
                <option value="dueDate">
                  {language === 'id' ? 'Patokan: Batas Waktu (Due Date)' : 'Basis: Due Date'}
                </option>
              </select>
            </div>

            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setOverdueOnly((prev) => !prev)}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium transition-colors ${
                  overdueOnly
                    ? 'border-[#E05252] bg-[#E05252]/10 text-[#E05252]'
                    : 'border-[#E5EAF0] dark:border-slate-700 text-[#718096] hover:text-[#E05252]'
                }`}
              >
                <AlertTriangle className="h-3 w-3" />
                <span>Overdue Only ({overdueItems.length})</span>
              </button>
              <span className="text-slate-500 dark:text-slate-400">
                {language === 'id'
                  ? `Menampilkan ${filteredFollowUps.length} dari ${followUps.length} item`
                  : `Showing ${filteredFollowUps.length} of ${followUps.length} items`}
              </span>
              {isDateFilterActive && (
                <button
                  type="button"
                  onClick={resetDateFilter}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 font-medium text-slate-600 dark:text-slate-300 hover:border-rose-400 hover:text-rose-500 transition-colors"
                >
                  <X className="h-3 w-3" />
                  <span>{language === 'id' ? 'Reset Tanggal' : 'Clear Dates'}</span>
                </button>
              )}
            </div>
          </div>

          {dateFilterMode === 'specific' && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={customDatePick}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomDatePick(val);
                    if (val && !selectedDates.includes(val)) {
                      setSelectedDates((prev) => [...prev, val].sort((a, b) => b.localeCompare(a)));
                    }
                  }}
                  aria-label="Tambah tanggal filter"
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1 text-[11px] text-slate-800 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>

              {availableDateEntries.length === 0 ? (
                <span className="text-[11px] text-slate-400">
                  {language === 'id' ? 'Belum ada tanggal pada data Action Tracker.' : 'No dates available yet.'}
                </span>
              ) : (
                availableDateEntries.map(([dateStr, count]) => {
                  const active = selectedDates.includes(dateStr);
                  return (
                    <button
                      key={dateStr}
                      type="button"
                      onClick={() => toggleSelectedDate(dateStr)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-teal-500 bg-teal-600 text-white shadow-xs'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:border-teal-400'
                      }`}
                    >
                      {active && <Check className="h-3 w-3 shrink-0" />}
                      <span>{formatDateChip(dateStr)}</span>
                      <span
                        className={`text-[10px] font-mono ${
                          active ? 'text-teal-100' : 'text-slate-400'
                        }`}
                      >
                        ({count})
                      </span>
                    </button>
                  );
                })
              )}

              {selectedDates.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedDates([])}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] text-slate-500 hover:text-rose-500 transition-colors"
                >
                  {language === 'id' ? 'Kosongkan Pilihan' : 'Clear Selection'}
                </button>
              )}
            </div>
          )}

          {dateFilterMode === 'range' && (
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {language === 'id' ? 'Dari:' : 'From:'}
                </span>
                <input
                  type="date"
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1 text-[11px] text-slate-800 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {language === 'id' ? 'Sampai:' : 'To:'}
                </span>
                <input
                  type="date"
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1 text-[11px] text-slate-800 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                  setRangeStart(ymd);
                  setRangeEnd(ymd);
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-teal-400"
              >
                {language === 'id' ? 'Hari Ini' : 'Today'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const end = new Date();
                  const start = new Date();
                  start.setDate(end.getDate() - 6);
                  const fmt = (dt: Date) =>
                    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
                  setRangeStart(fmt(start));
                  setRangeEnd(fmt(end));
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-teal-400"
              >
                {language === 'id' ? '7 Hari Terakhir' : 'Last 7 Days'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main View Display */}
      {viewType === 'kanban' ? (
        <KanbanBoard
          followUps={filteredFollowUps}
          language={language}
          onEdit={(item) => {
            setEditingFollowUp(item);
            setIsModalOpen(true);
          }}
          onStatusChange={handleStatusChange}
          onAddNew={() => {
            setEditingFollowUp(null);
            setIsModalOpen(true);
          }}
        />
      ) : viewType === 'list' ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Action ID</th>
                  <th className="py-3 px-4">Judul & Masalah</th>
                  <th className="py-3 px-4">PIC / Dept</th>
                  <th className="py-3 px-4">Prioritas</th>
                  <th className="py-3 px-4">Batas Waktu</th>
                  <th className="py-3 px-4">Progres</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredFollowUps.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-slate-400">
                      {language === 'id' ? 'Tidak ada data tindak lanjut yang cocok.' : 'No follow-up action items match.'}
                    </td>
                  </tr>
                ) : (
                  filteredFollowUps.map((fu) => (
                    <tr
                      key={fu.id}
                      onClick={() => {
                        setEditingFollowUp(fu);
                        setIsModalOpen(true);
                      }}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-teal-600 dark:text-teal-400 whitespace-nowrap">
                        {fu.id}
                      </td>

                      <td className="py-3.5 px-4 max-w-sm">
                        <div className="font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                          {fu.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                          {fu.findingDescription}
                        </div>
                        {fu.relatedActivityTitle && (
                          <div className="text-[10px] text-teal-500 truncate mt-0.5">
                            Re: {fu.relatedActivityTitle}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {fu.pic}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {fu.department}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap font-medium">
                        <span
                          className={
                            fu.priority === 'Critical'
                              ? 'text-rose-500 font-bold'
                              : fu.priority === 'High'
                              ? 'text-amber-500 font-semibold'
                              : 'text-teal-600 dark:text-teal-400'
                          }
                        >
                          {fu.priority}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-mono text-[11px] whitespace-nowrap">
                        <span
                          className={
                            isFollowUpOverdue(fu)
                              ? 'text-[#E05252] font-bold'
                              : 'text-slate-600 dark:text-slate-300'
                          }
                        >
                          {fu.dueDate}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-16 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-[#12B8A6] rounded-full"
                              style={{ width: `${fu.progressPercentage}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {fu.progressPercentage}%
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap font-medium text-[11px]">
                        {(() => {
                          const eff = getEffectiveFollowUpStatus(fu);
                          return (
                            <span
                              className={`inline-block rounded border px-2 py-0.5 text-[10px] font-semibold ${
                                eff === 'Completed'
                                  ? 'bg-[#16A085]/10 text-[#16A085] border-[#16A085]/25'
                                  : eff === 'Overdue'
                                  ? 'bg-[#E05252]/10 text-[#E05252] border-[#E05252]/25'
                                  : eff === 'In Progress'
                                  ? 'bg-[#3986D8]/10 text-[#3986D8] border-[#3986D8]/25'
                                  : eff === 'Pending'
                                  ? 'bg-[#E5A52B]/15 text-[#9f6812] dark:text-amber-300 border-[#E5A52B]/30'
                                  : 'bg-slate-100 dark:bg-slate-800 text-[#718096] border-[#E5EAF0] dark:border-slate-700'
                              }`}
                            >
                              {getFollowUpStatusLabel(eff, language)}
                            </span>
                          );
                        })()}
                      </td>

                      <td
                        className="py-3.5 px-4 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFollowUp(fu);
                              setIsModalOpen(true);
                            }}
                            className="rounded p-1 text-slate-400 hover:text-teal-600 dark:hover:text-teal-400"
                            title="Edit"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingId(fu.id)}
                            className="rounded p-1 text-slate-400 hover:text-rose-500"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <CalendarView
          followUps={filteredFollowUps}
          language={language}
          onSelectAction={(rec) => {
            setEditingFollowUp(rec);
            setIsModalOpen(true);
          }}
        />
      )}

      {/* Follow-up Add / Edit Modal */}
      <FollowUpModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingFollowUp(null);
        }}
        followUpToEdit={editingFollowUp}
        onSave={saveFollowUp}
      />

      {/* Delete Confirmation Modal */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              {language === 'id' ? 'Konfirmasi Penghapusan' : 'Confirm Deletion'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {language === 'id'
                ? `Hapus tindak lanjut "${deletingId}" beserta seluruh riwayat perjalanannya?`
                : `Delete follow-up action "${deletingId}" and its update history?`}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300"
              >
                {language === 'id' ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteFollowUp(deletingId);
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

      {/* Clear All Follow-Ups Confirmation Modal */}
      {isClearConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              Kosongkan Seluruh Action Tracker?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Tindakan ini akan menghapus semua tindak lanjut operasional agar Anda dapat memulai dari nol untuk menguji sinkronisasi sistem.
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
                  await clearAllFollowUps();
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
    </div>
  );
};
