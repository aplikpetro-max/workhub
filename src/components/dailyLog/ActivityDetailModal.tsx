import React from 'react';
import {
  X,
  Edit2,
  Trash2,
  CheckSquare,
  Clock,
  MapPin,
  Wrench,
  User,
  Paperclip,
  ArrowRightLeft,
} from 'lucide-react';
import { ActivityRecord } from '../../types';
import { useApp } from '../../context/AppContext';

interface ActivityDetailModalProps {
  activity: ActivityRecord | null;
  onClose: () => void;
  onEdit: (activity: ActivityRecord) => void;
  onDelete: (id: string) => void;
  onCreateFollowUp: (activity: ActivityRecord) => void;
}

export const ActivityDetailModal: React.FC<ActivityDetailModalProps> = ({
  activity,
  onClose,
  onEdit,
  onDelete,
  onCreateFollowUp,
}) => {
  const { language } = useApp();

  if (!activity) return null;

  const priorityColor = {
    Critical: 'text-rose-500 font-bold',
    High: 'text-amber-500 font-semibold',
    Medium: 'text-teal-500',
    Low: 'text-slate-400',
  }[activity.priority];

  const statusColor = {
    Completed: 'text-emerald-500 font-semibold',
    'In Progress': 'text-teal-500 font-semibold',
    Scheduled: 'text-blue-500',
    Cancelled: 'text-rose-400 line-through',
  }[activity.status];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-8 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-bold text-teal-600 dark:text-teal-400">
              {activity.id}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
              {activity.activityDate} {activity.activityTime}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onEdit(activity)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              title={language === 'id' ? 'Edit Aktivitas' : 'Edit Activity'}
            >
              <Edit2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(activity.id)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:text-rose-500"
              title={language === 'id' ? 'Hapus Aktivitas' : 'Delete Activity'}
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 max-h-[72vh] overflow-y-auto">
          {/* Title & Metadata row */}
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              <span className="font-medium text-teal-600 dark:text-teal-400">{activity.category}</span>
              <span>·</span>
              <span className={statusColor}>Status: {activity.status}</span>
              <span>·</span>
              <span className={priorityColor}>Prioritas: {activity.priority}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {activity.title}
            </h2>
          </div>

          {/* Quick Info Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 p-3.5 text-xs">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
              <div className="truncate">
                <span className="text-[10px] text-slate-400 block">{language === 'id' ? 'Lokasi' : 'Location'}</span>
                <span className="font-medium text-slate-900 dark:text-slate-100">{activity.location}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-slate-400 shrink-0" />
              <div className="truncate">
                <span className="text-[10px] text-slate-400 block">{language === 'id' ? 'Peralatan' : 'Equipment'}</span>
                <span className="font-mono text-slate-900 dark:text-slate-100">{activity.relatedEquipment || '-'}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-slate-400 shrink-0" />
              <div className="truncate">
                <span className="text-[10px] text-slate-400 block">{language === 'id' ? 'PIC / Dept' : 'PIC / Dept'}</span>
                <span className="font-medium text-slate-900 dark:text-slate-100">{activity.relatedPersonOrDept}</span>
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
              {language === 'id' ? 'Uraian Pelaksanaan Kegiatan' : 'Work Description'}
            </h4>
            <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line bg-white dark:bg-slate-900/80 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
              {activity.description}
            </p>
          </div>

          {/* Work Results */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 mb-1.5">
              {language === 'id' ? 'Hasil Kerja & Data Terukur' : 'Work Results & Findings'}
            </h4>
            <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line bg-teal-50/20 dark:bg-teal-950/20 p-3 rounded-lg border border-teal-500/20">
              {activity.workResults}
            </p>
          </div>

          {/* Additional Notes */}
          {activity.additionalNotes && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                {language === 'id' ? 'Catatan Tambahan' : 'Additional Notes'}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 italic">
                {activity.additionalNotes}
              </p>
            </div>
          )}

          {/* Handover Status */}
          {activity.includeInHandover && (
            <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/5 p-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1 flex items-center gap-1.5">
                <ArrowRightLeft className="h-3.5 w-3.5" />
                <span>{language === 'id' ? 'Masuk Rangkuman Handover' : 'Included in Handover Summary'}</span>
              </h4>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                {activity.handoverNotes || activity.workResults || activity.description}
              </p>
            </div>
          )}

          {/* Linked Follow-Ups Section */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <CheckSquare className="h-4 w-4 text-teal-500" />
                <span>
                  {language === 'id' ? 'Tindak Lanjut Terkait (Action Items)' : 'Linked Follow-Up Actions'}
                </span>
                <span className="rounded-full bg-teal-500/15 text-teal-400 font-mono text-[10px] px-2 py-0.2">
                  {useApp().followUps.filter(
                    (f) =>
                      f.relatedActivityId === activity.id ||
                      f.relatedActivityTitle?.startsWith(activity.id) ||
                      f.relatedActivityTitle?.includes(activity.title)
                  ).length}
                </span>
              </h4>

              <button
                type="button"
                onClick={() => {
                  onCreateFollowUp(activity);
                  onClose();
                }}
                className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 hover:underline"
              >
                + {language === 'id' ? 'Tambah Tindak Lanjut' : 'Add Action Item'}
              </button>
            </div>

            {useApp().followUps.filter(
              (f) =>
                f.relatedActivityId === activity.id ||
                f.relatedActivityTitle?.startsWith(activity.id) ||
                f.relatedActivityTitle?.includes(activity.title)
            ).length === 0 ? (
              <p className="text-xs text-slate-400 italic py-1">
                {language === 'id'
                  ? 'Belum ada tindak lanjut operasional yang ditautkan ke kegiatan ini. Klik "Buat Tindak Lanjut" di bawah untuk menghubungkan ke Action Tracker.'
                  : 'No follow-up action items linked yet. Click "Create Follow-up Action" below.'}
              </p>
            ) : (
              <div className="space-y-2">
                {useApp().followUps
                  .filter(
                    (f) =>
                      f.relatedActivityId === activity.id ||
                      f.relatedActivityTitle?.startsWith(activity.id) ||
                      f.relatedActivityTitle?.includes(activity.title)
                  )
                  .map((fu) => (
                    <div
                      key={fu.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-xs flex items-center justify-between"
                    >
                      <div className="min-w-0 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold text-teal-500">
                            {fu.id}
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white truncate">
                            {fu.title}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          PIC: <span className="font-medium text-slate-700 dark:text-slate-300">{fu.pic}</span> ({fu.department}) · Due: {fu.dueDate}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold ${
                            fu.status === 'Completed'
                              ? 'bg-emerald-500/20 text-emerald-400'
                              : fu.status === 'Overdue'
                              ? 'bg-rose-500/20 text-rose-400 font-bold'
                              : 'bg-teal-500/15 text-teal-400'
                          }`}
                        >
                          {fu.status} ({fu.progressPercentage}%)
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>

          {/* Attachments */}
          {activity.attachments && activity.attachments.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <Paperclip className="h-3.5 w-3.5" />
                <span>{language === 'id' ? 'Lampiran Dokumen / Foto' : 'Attachments & Photos'} ({activity.attachments.length})</span>
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {activity.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-2 text-xs bg-slate-50 dark:bg-slate-800/50 flex flex-col justify-between"
                  >
                    {att.dataUrl && att.type.startsWith('image/') ? (
                      <img
                        src={att.dataUrl}
                        alt={att.name}
                        className="w-full h-24 object-cover rounded mb-2"
                      />
                    ) : (
                      <div className="w-full h-16 flex items-center justify-center bg-slate-200 dark:bg-slate-700 rounded mb-2 text-slate-500">
                        <Paperclip className="h-6 w-6" />
                      </div>
                    )}
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200 text-[11px]">
                      {att.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 px-6 py-4 bg-slate-50/50 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={() => {
              onCreateFollowUp(activity);
              onClose();
            }}
            className="flex items-center gap-1.5 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3.5 py-1.5 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-500/20 transition-colors"
          >
            <CheckSquare className="h-3.5 w-3.5" />
            <span>{language === 'id' ? 'Buat Tindak Lanjut dari Kegiatan Ini' : 'Create Follow-up Action'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {language === 'id' ? 'Tutup' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
