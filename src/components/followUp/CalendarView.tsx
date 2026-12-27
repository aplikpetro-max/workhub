import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { FollowUpRecord, Language } from '../../types';
import {
  getEffectiveFollowUpStatus,
  getFollowUpStatusLabel,
  getTodayDateStr,
  isFollowUpOverdue,
} from '../../utils/operations';

interface CalendarViewProps {
  followUps: FollowUpRecord[];
  language: Language;
  onSelectAction: (record: FollowUpRecord) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  followUps,
  language,
  onSelectAction,
}) => {
  const [currentDate, setCurrentDate] = useState(() => new Date());

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const firstDayIndex = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthNamesId = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const monthNamesEn = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const daysOfWeekId = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const daysOfWeekEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const daysOfWeek = language === 'id' ? daysOfWeekId : daysOfWeekEn;
  const monthName = language === 'id' ? monthNamesId[month] : monthNamesEn[month];

  // Map actions by due date string: YYYY-MM-DD
  const actionsByDate: Record<string, FollowUpRecord[]> = {};
  followUps.forEach((fu) => {
    if (fu.dueDate) {
      if (!actionsByDate[fu.dueDate]) {
        actionsByDate[fu.dueDate] = [];
      }
      actionsByDate[fu.dueDate].push(fu);
    }
  });

  const calendarDays = [];
  // Empty slots before 1st day
  for (let i = 0; i < firstDayIndex; i++) {
    calendarDays.push(null);
  }
  // Days of current month
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push(d);
  }

  const todayStr = getTodayDateStr();

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
      {/* Month Header Bar */}
      <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <CalendarIcon className="h-4 w-4 text-teal-500" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {monthName} {year}
          </h3>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={prevMonth}
            className="rounded p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCurrentDate(new Date())}
            className="rounded px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {language === 'id' ? 'Hari Ini' : 'Today'}
          </button>
          <button
            type="button"
            onClick={nextMonth}
            className="rounded p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Days of Week Header */}
      <div className="grid grid-cols-7 gap-1 text-center font-semibold text-[11px] text-slate-400 uppercase tracking-wider mb-2">
        {daysOfWeek.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar Matrix */}
      <div className="grid grid-cols-7 gap-1.5">
        {calendarDays.map((day, idx) => {
          if (day === null) {
            return (
              <div
                key={`empty-${idx}`}
                className="h-28 rounded-lg bg-slate-50/30 dark:bg-slate-950/20 border border-transparent"
              />
            );
          }

          const dayStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const isToday = dayStr === todayStr;
          const dayActions = actionsByDate[dayStr] || [];

          return (
            <div
              key={`day-${day}`}
              className={`h-28 rounded-lg border p-1.5 flex flex-col justify-between transition-colors overflow-hidden ${
                isToday
                  ? 'border-teal-500 bg-teal-50/10 dark:bg-teal-950/20'
                  : 'border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-mono font-bold ${
                    isToday
                      ? 'text-teal-600 dark:text-teal-400'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {day}
                </span>
                {dayActions.length > 0 && (
                  <span className="text-[10px] font-mono text-slate-400">
                    {dayActions.length} item
                  </span>
                )}
              </div>

              {/* Task Items Pill List */}
              <div className="space-y-1 overflow-y-auto max-h-20 mt-1">
                {dayActions.map((fu) => {
                  const effectiveStatus = getEffectiveFollowUpStatus(fu, todayStr);
                  const isOverdue = isFollowUpOverdue(fu, todayStr);
                  const isDone = effectiveStatus === 'Completed';
                  const isCancelled = effectiveStatus === 'Cancelled';

                  return (
                    <div
                      key={fu.id}
                      onClick={() => onSelectAction(fu)}
                      className={`truncate rounded px-1.5 py-0.5 text-[10px] font-medium cursor-pointer transition-colors ${
                        isDone
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : isCancelled
                          ? 'bg-slate-100 text-slate-500 line-through dark:bg-slate-800 dark:text-slate-400'
                          : isOverdue
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 font-bold'
                          : 'bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300'
                      }`}
                      title={`${fu.title} (PIC: ${fu.pic}) - ${getFollowUpStatusLabel(effectiveStatus, language)}`}
                    >
                      {fu.title}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
