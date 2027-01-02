import React, { useMemo, useState, useEffect } from 'react';
import {
  Plus,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Rows3,
  EyeOff,
  Eye,
  ArrowUpDown,
} from 'lucide-react';
import { FollowUpRecord, FollowUpStatus, Language, Priority } from '../../types';
import {
  getEffectiveFollowUpStatus,
  getFollowUpStatusLabel,
  isFollowUpOverdue,
} from '../../utils/operations';

interface KanbanBoardProps {
  followUps: FollowUpRecord[];
  language: Language;
  onEdit: (item: FollowUpRecord) => void;
  onStatusChange: (item: FollowUpRecord, newStatus: FollowUpStatus) => void;
  onAddNew: () => void;
}

type SortMode = 'dueDate' | 'priority' | 'newest';
type DensityMode = 'compact' | 'standard';

const PRIORITY_RANK: Record<Priority, number> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  followUps,
  language,
  onEdit,
  onStatusChange,
  onAddNew,
}) => {
  const isId = language === 'id';

  const columns: Array<{
    id: FollowUpStatus;
    titleId: string;
    titleEn: string;
    dotColor: string;
  }> = [
    { id: 'Open', titleId: 'Belum Dimulai', titleEn: 'Not Started', dotColor: 'bg-slate-400' },
    { id: 'In Progress', titleId: 'Berjalan', titleEn: 'In Progress', dotColor: 'bg-[#3986D8]' },
    { id: 'Pending', titleId: 'Menunggu', titleEn: 'Pending', dotColor: 'bg-[#E5A52B]' },
    { id: 'Overdue', titleId: 'Terlambat', titleEn: 'Overdue', dotColor: 'bg-[#E05252]' },
    { id: 'Completed', titleId: 'Selesai', titleEn: 'Completed', dotColor: 'bg-[#16A085]' },
  ];

  const statusOptions: FollowUpStatus[] = [
    'Open',
    'In Progress',
    'Pending',
    'Overdue',
    'Completed',
    'Cancelled',
  ];

  const [focusedStatus, setFocusedStatus] = useState<'ALL' | FollowUpStatus>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('dueDate');
  const [density, setDensity] = useState<DensityMode>('compact');
  const [hideEmpty, setHideEmpty] = useState<boolean>(false);
  const [pageSize, setPageSize] = useState<number>(5);
  const [columnPages, setColumnPages] = useState<Record<string, number>>({});
  const [collapsedCols, setCollapsedCols] = useState<Record<string, boolean>>({});
  const [focusPage, setFocusPage] = useState<number>(1);

  // Reset pagination when filters/data/sort/pageSize change so users don't land on empty pages
  useEffect(() => {
    setColumnPages({});
    setFocusPage(1);
  }, [followUps.length, sortMode, pageSize, focusedStatus]);

  const sortItems = (list: FollowUpRecord[]): FollowUpRecord[] => {
    const copy = [...list];
    if (sortMode === 'priority') {
      return copy.sort((a, b) => {
        const pDiff = (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
        if (pDiff !== 0) return pDiff;
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      });
    }
    if (sortMode === 'newest') {
      return copy.sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
    }
    // Default: earliest due date first (most urgent at top)
    return copy.sort((a, b) => {
      const aOver = isFollowUpOverdue(a) ? 0 : 1;
      const bOver = isFollowUpOverdue(b) ? 0 : 1;
      if (aOver !== bOver) return aOver - bOver;
      return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
    });
  };

  const groupedByStatus = useMemo(() => {
    const map: Record<string, FollowUpRecord[]> = {};
    for (const col of columns) {
      map[col.id] = [];
    }
    for (const item of followUps) {
      const eff = getEffectiveFollowUpStatus(item);
      if (map[eff]) {
        map[eff].push(item);
      }
    }
    for (const col of columns) {
      map[col.id] = sortItems(map[col.id]);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followUps, sortMode]);

  const visibleColumns = useMemo(() => {
    if (focusedStatus !== 'ALL') {
      return columns.filter((c) => c.id === focusedStatus);
    }
    if (hideEmpty) {
      const nonEmpty = columns.filter((c) => (groupedByStatus[c.id]?.length || 0) > 0);
      return nonEmpty.length > 0 ? nonEmpty : columns;
    }
    return columns;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusedStatus, hideEmpty, groupedByStatus]);

  const getStatusStyle = (status: FollowUpStatus) => {
    switch (status) {
      case 'Completed':
        return 'bg-[#16A085]/10 text-[#16A085] border-[#16A085]/25';
      case 'In Progress':
        return 'bg-[#3986D8]/10 text-[#3986D8] border-[#3986D8]/25';
      case 'Pending':
        return 'bg-[#E5A52B]/15 text-[#9f6812] dark:text-amber-300 border-[#E5A52B]/30';
      case 'Overdue':
        return 'bg-[#E05252]/10 text-[#E05252] border-[#E05252]/25';
      case 'Cancelled':
        return 'bg-slate-100 dark:bg-slate-800 text-[#718096] border-[#E5EAF0] dark:border-slate-700';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-[#172033] dark:text-slate-300 border-[#E5EAF0] dark:border-slate-700';
    }
  };

  const getPriorityBorder = (priority: Priority) => {
    if (priority === 'Critical') return 'border-l-[3px] border-l-[#E05252]';
    if (priority === 'High') return 'border-l-[3px] border-l-[#E5A52B]';
    return '';
  };

  const setColPage = (colId: string, page: number) => {
    setColumnPages((prev) => ({ ...prev, [colId]: page }));
  };

  const toggleCollapse = (colId: string) => {
    setCollapsedCols((prev) => ({ ...prev, [colId]: !prev[colId] }));
  };

  const renderCard = (item: FollowUpRecord) => {
    const effStatus = getEffectiveFollowUpStatus(item);
    const overdue = isFollowUpOverdue(item);
    const isCompact = density === 'compact';

    return (
      <div
        key={item.id}
        onClick={() => onEdit(item)}
        className={`rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] ${getPriorityBorder(
          item.priority
        )} ${isCompact ? 'p-2.5 space-y-1.5' : 'p-3 space-y-2'} hover:border-[#12B8A6]/60 cursor-pointer transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.03)]`}
      >
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#718096]">
          <span className="truncate">{item.id}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {overdue && (
              <span className="inline-flex items-center gap-0.5 text-[#E05252] font-semibold">
                <AlertTriangle className="h-2.5 w-2.5" />
                Overdue
              </span>
            )}
            <span className="font-mono text-[10px] text-[#718096]">
              {item.progressPercentage}%
            </span>
          </div>
        </div>

        <h4
          className={`font-semibold text-[#172033] dark:text-slate-100 leading-snug ${
            isCompact ? 'text-[12px] line-clamp-1' : 'text-[12.5px] line-clamp-2'
          }`}
          title={item.title}
        >
          {item.title}
        </h4>

        <div className="flex items-center justify-between gap-2 text-[10.5px] text-[#718096]">
          <span className="truncate">{item.pic}</span>
          <span className={`font-mono shrink-0 ${overdue ? 'text-[#E05252] font-semibold' : ''}`}>
            {item.dueDate}
          </span>
        </div>

        <div
          className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#E5EAF0]/70 dark:border-slate-800"
          onClick={(e) => e.stopPropagation()}
        >
          <select
            aria-label={`Status for ${item.title}`}
            value={effStatus}
            onChange={(e) => onStatusChange(item, e.target.value as FollowUpStatus)}
            className={`rounded border px-2 py-0.5 text-[10px] font-semibold cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#12B8A6] ${getStatusStyle(
              effStatus
            )}`}
          >
            {statusOptions.map((st) => (
              <option
                key={st}
                value={st}
                className="bg-white text-[#172033] dark:bg-[#11192C] dark:text-slate-100"
              >
                {getFollowUpStatusLabel(st, language)}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            {!isCompact && (
              <span className="text-[10px] font-medium text-[#718096]">
                {item.priority}
              </span>
            )}
            <div className="h-1 w-10 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  effStatus === 'Completed'
                    ? 'bg-[#16A085]'
                    : overdue
                    ? 'bg-[#E05252]'
                    : 'bg-[#12B8A6]'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, item.progressPercentage))}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Compute grid columns responsively based on number of visible columns
  const boardGridClass =
    visibleColumns.length === 1
      ? 'grid-cols-1'
      : visibleColumns.length === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : visibleColumns.length === 3
      ? 'grid-cols-1 md:grid-cols-3'
      : visibleColumns.length === 4
      ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5';

  // Focus single-status mode uses a roomy multi-column grid with pagination (default 12/page or pageSize*2)
  const focusPageSize = Math.max(pageSize * 2, 9);
  const focusItems = focusedStatus !== 'ALL' ? groupedByStatus[focusedStatus] || [] : [];
  const focusTotalPages = Math.max(1, Math.ceil(focusItems.length / focusPageSize));
  const safeFocusPage = Math.min(focusPage, focusTotalPages);
  const focusPagedItems = focusItems.slice(
    (safeFocusPage - 1) * focusPageSize,
    safeFocusPage * focusPageSize
  );

  return (
    <div className="space-y-3">
      {/* Board Controls Bar: Quick Status Focus, Hide Empty, Sort, Density, Page Size */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
        {/* Quick Status Focus Tabs */}
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => setFocusedStatus('ALL')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              focusedStatus === 'ALL'
                ? 'bg-[#0F766E] text-white'
                : 'text-[#718096] hover:bg-[#F5F7FA] dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white'
            }`}
          >
            <span>{isId ? 'Semua Kolom' : 'All Columns'}</span>
            <span
              className={`font-mono text-[10px] ${
                focusedStatus === 'ALL' ? 'text-teal-100' : 'text-[#718096]'
              }`}
            >
              {followUps.length}
            </span>
          </button>

          {columns.map((col) => {
            const count = groupedByStatus[col.id]?.length || 0;
            const active = focusedStatus === col.id;
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => setFocusedStatus(active ? 'ALL' : col.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[#0E1629] dark:bg-[#12B8A6] text-white font-semibold'
                    : count === 0
                    ? 'text-slate-400 hover:bg-[#F5F7FA] dark:hover:bg-slate-800'
                    : 'text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${col.dotColor}`} />
                <span>{isId ? col.titleId : col.titleEn}</span>
                <span className={`font-mono text-[10px] ${active ? 'text-slate-200' : 'text-[#718096]'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          {focusedStatus === 'ALL' && (
            <button
              type="button"
              onClick={() => setHideEmpty((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-medium transition-colors ${
                hideEmpty
                  ? 'border-[#12B8A6]/50 bg-[#12B8A6]/10 text-[#0F766E] dark:text-teal-300'
                  : 'border-[#E5EAF0] dark:border-slate-700 text-[#718096] hover:text-[#172033] dark:hover:text-white'
              }`}
              title={isId ? 'Sembunyikan kolom tanpa item' : 'Hide empty columns'}
            >
              {hideEmpty ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              <span>{isId ? 'Sembunyikan Kosong' : 'Hide Empty'}</span>
            </button>
          )}

          <div className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2 py-1">
            <ArrowUpDown className="h-3 w-3 text-[#718096]" />
            <select
              aria-label="Sort actions"
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              className="bg-transparent text-[11px] font-medium text-[#172033] dark:text-slate-200 focus:outline-none cursor-pointer"
            >
              <option value="dueDate" className="bg-white dark:bg-slate-900">
                {isId ? 'Urut: Due Date' : 'Sort: Due Date'}
              </option>
              <option value="priority" className="bg-white dark:bg-slate-900">
                {isId ? 'Urut: Prioritas' : 'Sort: Priority'}
              </option>
              <option value="newest" className="bg-white dark:bg-slate-900">
                {isId ? 'Urut: Terbaru' : 'Sort: Newest'}
              </option>
            </select>
          </div>

          <select
            aria-label="Items per column"
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 text-[11px] font-medium text-[#172033] dark:text-slate-200 focus:outline-none cursor-pointer"
          >
            <option value={5}>5 / {isId ? 'kolom' : 'col'}</option>
            <option value={8}>8 / {isId ? 'kolom' : 'col'}</option>
            <option value={12}>12 / {isId ? 'kolom' : 'col'}</option>
          </select>

          <div className="inline-flex items-center rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-0.5">
            <button
              type="button"
              onClick={() => setDensity('compact')}
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors ${
                density === 'compact'
                  ? 'bg-white dark:bg-slate-700 text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#718096]'
              }`}
              title={isId ? 'Tampilan Ringkas' : 'Compact cards'}
            >
              <Rows3 className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setDensity('standard')}
              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 transition-colors ${
                density === 'standard'
                  ? 'bg-white dark:bg-slate-700 text-[#172033] dark:text-white shadow-xs'
                  : 'text-[#718096]'
              }`}
              title={isId ? 'Tampilan Detail' : 'Standard cards'}
            >
              <LayoutGrid className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Focused Single-Status Grid View (no tall single column!) */}
      {focusedStatus !== 'ALL' ? (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/80 dark:bg-slate-900/40 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E5EAF0] dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  columns.find((c) => c.id === focusedStatus)?.dotColor || 'bg-slate-400'
                }`}
              />
              <span className="text-xs font-bold text-[#172033] dark:text-white">
                {getFollowUpStatusLabel(focusedStatus, language)}
              </span>
              <span className="rounded bg-white dark:bg-slate-800 border border-[#E5EAF0] dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[#718096]">
                {focusItems.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setFocusedStatus('ALL')}
              className="text-[11px] font-semibold text-[#0F766E] dark:text-[#21C7B7] hover:underline"
            >
              {isId ? '← Kembali ke Semua Kolom' : '← Back to All Columns'}
            </button>
          </div>

          {focusPagedItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#718096]">
              {isId ? 'Tidak ada item pada status ini.' : 'No items in this status.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {focusPagedItems.map(renderCard)}
            </div>
          )}

          {focusTotalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-[#E5EAF0] dark:border-slate-800 text-[11px] text-[#718096]">
              <span className="font-mono">
                {(safeFocusPage - 1) * focusPageSize + 1}–
                {Math.min(safeFocusPage * focusPageSize, focusItems.length)} / {focusItems.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeFocusPage <= 1}
                  onClick={() => setFocusPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-0.5 rounded-md border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-medium disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>
                <span className="font-mono px-1">
                  {safeFocusPage} / {focusTotalPages}
                </span>
                <button
                  type="button"
                  disabled={safeFocusPage >= focusTotalPages}
                  onClick={() => setFocusPage((p) => Math.min(focusTotalPages, p + 1))}
                  className="inline-flex items-center gap-0.5 rounded-md border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-medium disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Multi-Column Board — Zero Nested Scrollbars, items-start so empty columns stay compact */
        <div className={`grid ${boardGridClass} gap-3 items-start`}>
          {visibleColumns.map((col) => {
            const items = groupedByStatus[col.id] || [];
            const isCollapsed = Boolean(collapsedCols[col.id]);
            const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
            const currentPage = Math.min(columnPages[col.id] || 1, totalPages);
            const startIdx = (currentPage - 1) * pageSize;
            const pageItems = items.slice(startIdx, startIdx + pageSize);

            return (
              <div
                key={col.id}
                className="flex flex-col rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/80 dark:bg-slate-900/40 p-2.5 min-w-0"
              >
                <div className="flex items-center justify-between gap-1.5 pb-2 border-b border-[#E5EAF0] dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => items.length > 0 && setFocusedStatus(col.id)}
                    className={`flex items-center gap-1.5 min-w-0 text-left ${
                      items.length > 0 ? 'hover:text-[#0F766E] cursor-pointer' : 'cursor-default'
                    }`}
                    title={
                      items.length > 0
                        ? isId
                          ? 'Klik untuk membuka kolom ini dalam tampilan grid penuh'
                          : 'Click to focus this column in full grid view'
                        : undefined
                    }
                  >
                    <span className={`h-2 w-2 rounded-full shrink-0 ${col.dotColor}`} />
                    <span className="text-xs font-semibold text-[#172033] dark:text-white truncate">
                      {isId ? col.titleId : col.titleEn}
                    </span>
                    <span className="rounded bg-white dark:bg-slate-800 border border-[#E5EAF0] dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[#718096] dark:text-slate-300 shrink-0">
                      {items.length}
                    </span>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    {col.id === 'Open' && (
                      <button
                        type="button"
                        onClick={onAddNew}
                        className="rounded p-1 text-[#718096] hover:text-[#12B8A6] transition-colors"
                        title={isId ? 'Tambah Action Item' : 'Add Action'}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {items.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleCollapse(col.id)}
                        className="rounded p-1 text-[#718096] hover:text-[#172033] dark:hover:text-white transition-colors"
                        title={
                          isCollapsed
                            ? isId
                              ? 'Bentangkan kolom'
                              : 'Expand column'
                            : isId
                            ? 'Ringkas kolom'
                            : 'Collapse column'
                        }
                      >
                        {isCollapsed ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronUp className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {isCollapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleCollapse(col.id)}
                    className="mt-2 py-2.5 text-center text-[11px] font-medium text-[#718096] hover:text-[#0F766E] rounded-lg border border-dashed border-[#CBD5E1] dark:border-slate-700"
                  >
                    {isId ? `Dirangkum · ${items.length} item (klik untuk buka)` : `Collapsed · ${items.length} item(s) (click to show)`}
                  </button>
                ) : (
                  <div className="pt-2 space-y-2">
                    {items.length === 0 ? (
                      <div className="py-4 text-center text-[11px] text-[#718096]">
                        {isId ? 'Tidak ada item' : 'No items'}
                      </div>
                    ) : (
                      <>
                        {pageItems.map(renderCard)}

                        {totalPages > 1 && (
                          <div className="flex items-center justify-between gap-1 pt-2 border-t border-[#E5EAF0] dark:border-slate-800 text-[10.5px] text-[#718096]">
                            <button
                              type="button"
                              onClick={() => setFocusedStatus(col.id)}
                              className="font-mono hover:text-[#0F766E] hover:underline"
                              title={isId ? 'Lihat semua dalam grid' : 'View all in grid'}
                            >
                              {startIdx + 1}–{Math.min(startIdx + pageSize, items.length)} / {items.length}
                            </button>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={currentPage <= 1}
                                onClick={() => setColPage(col.id, Math.max(1, currentPage - 1))}
                                className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-800 p-1 hover:border-[#12B8A6] disabled:opacity-35"
                                aria-label="Previous page"
                              >
                                <ChevronLeft className="h-3 w-3" />
                              </button>
                              <span className="font-mono min-w-[28px] text-center">
                                {currentPage}/{totalPages}
                              </span>
                              <button
                                type="button"
                                disabled={currentPage >= totalPages}
                                onClick={() => setColPage(col.id, Math.min(totalPages, currentPage + 1))}
                                className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-800 p-1 hover:border-[#12B8A6] disabled:opacity-35"
                                aria-label="Next page"
                              >
                                <ChevronRight className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
