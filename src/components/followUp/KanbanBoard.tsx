import React from 'react';
import { Plus } from 'lucide-react';
import { FollowUpRecord, FollowUpStatus, Language } from '../../types';

interface KanbanBoardProps {
  followUps: FollowUpRecord[];
  language: Language;
  onEdit: (item: FollowUpRecord) => void;
  onStatusChange: (item: FollowUpRecord, newStatus: FollowUpStatus) => void;
  onAddNew: () => void;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  followUps,
  language,
  onEdit,
  onStatusChange,
  onAddNew,
}) => {
  const columns: Array<{
    id: FollowUpStatus;
    titleId: string;
    titleEn: string;
  }> = [
    { id: 'Open', titleId: 'Terbuka (Open)', titleEn: 'Open' },
    { id: 'In Progress', titleId: 'Sedang Berjalan', titleEn: 'In Progress' },
    { id: 'Pending', titleId: 'Tertunda (Pending)', titleEn: 'Pending' },
    { id: 'Overdue', titleId: 'Terlambat (Overdue)', titleEn: 'Overdue' },
    { id: 'Completed', titleId: 'Selesai (Completed)', titleEn: 'Completed' },
  ];

  const statusOptions: FollowUpStatus[] = [
    'Open',
    'In Progress',
    'Pending',
    'Overdue',
    'Completed',
    'Cancelled',
  ];

  const getStatusStyle = (status: FollowUpStatus) => {
    switch (status) {
      case 'Completed':
        return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20';
      case 'In Progress':
        return 'bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/20';
      case 'Pending':
        return 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20';
      case 'Overdue':
        return 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20';
      case 'Cancelled':
        return 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20';
      default:
        return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 overflow-x-auto pb-4">
      {columns.map((col) => {
        const items = followUps.filter((f) => f.status === col.id);

        return (
          <div
            key={col.id}
            className="flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-3 min-w-[240px]"
          >
            {/* Column Header */}
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {language === 'id' ? col.titleId : col.titleEn}
                </span>
                <span className="rounded-full bg-slate-200 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300">
                  {items.length}
                </span>
              </div>
              {col.id === 'Open' && (
                <button
                  type="button"
                  onClick={onAddNew}
                  className="rounded p-1 text-slate-400 hover:text-teal-500"
                  title="Add Action"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Compact Cards List (Title & Status only) */}
            <div className="space-y-2 flex-1 overflow-y-auto max-h-[68vh] pr-0.5">
              {items.length === 0 ? (
                <div className="py-8 text-center text-[11px] text-slate-400">
                  {language === 'id' ? 'Tidak ada item' : 'No items'}
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => onEdit(item)}
                    className="rounded-lg border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-2.5 shadow-xs hover:border-teal-500/40 hover:shadow-sm cursor-pointer transition-all flex flex-col gap-2"
                  >
                    <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                      {item.title}
                    </h4>

                    <div
                      className="flex items-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <select
                        aria-label={`Status for ${item.title}`}
                        value={item.status}
                        onChange={(e) =>
                          onStatusChange(item, e.target.value as FollowUpStatus)
                        }
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-500 ${getStatusStyle(
                          item.status
                        )}`}
                      >
                        {statusOptions.map((status) => (
                          <option
                            key={status}
                            value={status}
                            className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                          >
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
