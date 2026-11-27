import React from 'react';
import { X, Calendar, FileText, CheckCircle2, Clock, Trash2, ArrowRight } from 'lucide-react';
import { WeeklyReportRecord, Language } from '../../types';

interface ReportHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  reports: WeeklyReportRecord[];
  onSelectReport: (report: WeeklyReportRecord) => void;
  onDeleteReport: (id: string) => Promise<void>;
  language: Language;
}

export const ReportHistoryModal: React.FC<ReportHistoryModalProps> = ({
  isOpen,
  onClose,
  reports,
  onSelectReport,
  onDeleteReport,
  language,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-8 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {language === 'id' ? 'Arsip Laporan & Draf Mingguan' : 'Weekly Reports Archive'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'id'
                ? 'Buka kembali laporan yang tersimpan di IndexedDB.'
                : 'Reopen drafts and finalized reports from local database.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 max-h-[65vh] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
          {reports.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              {language === 'id'
                ? 'Belum ada arsip laporan yang tersimpan.'
                : 'No saved reports found.'}
            </div>
          ) : (
            reports.map((rep) => (
              <div
                key={rep.id}
                className="py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-850 transition-colors rounded-lg px-2"
              >
                <div
                  className="cursor-pointer flex-1 min-w-0 pr-4"
                  onClick={() => {
                    onSelectReport(rep);
                    onClose();
                  }}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs font-bold text-teal-600 dark:text-teal-400">
                      {rep.id}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {rep.startDate} s/d {rep.endDate}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        rep.status === 'Finalized'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {rep.status}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {rep.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    Format: {rep.format.toUpperCase()} · Bahasa: {rep.language.toUpperCase()} · Penulis: {rep.author}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectReport(rep);
                      onClose();
                    }}
                    className="flex items-center gap-1 rounded-lg border border-teal-500/30 bg-teal-500/10 px-2.5 py-1 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-500/20"
                  >
                    <span>{language === 'id' ? 'Buka' : 'Open'}</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteReport(rep.id)}
                    className="rounded p-1 text-slate-400 hover:text-rose-500"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
