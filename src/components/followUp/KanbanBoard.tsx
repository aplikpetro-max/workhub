import React from 'react';
import { Plus, AlertTriangle } from 'lucide-react';
import { FollowUpRecord, FollowUpStatus, Language } from '../../types';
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

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3.5 overflow-x-auto pb-2">
      {columns.map((col) => {
        const items = followUps.filter(
          (f) => getEffectiveFollowUpStatus(f) === col.id
        );

        return (
          <div
            key={col.id}
            className="flex flex-col rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/80 dark:bg-slate-900/40 p-3 min-w-[230px]"
          >
            <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[#E5EAF0] dark:border-slate-800">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`h-2 w-2 rounded-full shrink-0 ${col.dotColor}`} />
                <span className="text-xs font-semibold text-[#172033] dark:text-white truncate">
                  {language === 'id' ? col.titleId : col.titleEn}
                </span>
                <span className="rounded bg-white dark:bg-slate-800 border border-[#E5EAF0] dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[#718096] dark:text-slate-300">
                  {items.length}
                </span>
              </div>
              {col.id === 'Open' && (
                <button
                  type="button"
                  onClick={onAddNew}
                  className="rounded p-1 text-[#718096] hover:text-[#12B8A6] transition-colors"
                  title="Add Action"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="space-y-2 flex-1 overflow-y-auto max-h-[65vh] pr-0.5">
              {items.length === 0 ? (
                <div className="py-8 text-center text-[11px] text-[#718096]">
                  {language === 'id' ? 'Tidak ada item' : 'No items'}
                </div>
              ) : (
                items.map((item) => {
                  const effStatus = getEffectiveFollowUpStatus(item);
                  const overdue = isFollowUpOverdue(item);
                  return (
                    <div
                      key={item.id}
                      onClick={() => onEdit(item)}
                      className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3 hover:border-[#12B8A6]/50 cursor-pointer transition-colors space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-[#718096]">
                        <span>{item.id}</span>
                        {overdue && (
                          <span className="inline-flex items-center gap-0.5 text-[#E05252] font-semibold">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            Overdue
                          </span>
                        )}
                      </div>

                      <h4 className="text-[12.5px] font-semibold text-[#172033] dark:text-slate-100 line-clamp-2 leading-snug">
                        {item.title}
                      </h4>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#718096]">
                        <span className="truncate">{item.pic}</span>
                        <span className={`font-mono shrink-0 ${overdue ? 'text-[#E05252] font-semibold' : ''}`}>
                          {item.dueDate}
                        </span>
                      </div>

                      <div
                        className="flex items-center justify-between gap-2 pt-1 border-t border-[#E5EAF0]/70 dark:border-slate-800"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label={`Status for ${item.title}`}
                          value={effStatus}
                          onChange={(e) =>
                            onStatusChange(item, e.target.value as FollowUpStatus)
                          }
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
                        <span className="font-mono text-[10px] text-[#718096]">
                          {item.progressPercentage}%
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
