import React from 'react';
import {
  X,
  Edit2,
  Trash2,
  CheckSquare,
  MapPin,
  Wrench,
  User,
  Paperclip,
  ArrowRightLeft,
} from 'lucide-react';
import { ActivityRecord } from '../../types';
import { useApp } from '../../context/AppContext';
import { getEffectiveFollowUpStatus, getFollowUpStatusLabel } from '../../utils/operations';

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
  const { language, followUps } = useApp();

  if (!activity) return null;

  const linkedFollowUps = followUps.filter(
    (f) =>
      f.relatedActivityId === activity.id ||
      f.relatedActivityTitle?.startsWith(activity.id) ||
      f.relatedActivityTitle?.includes(activity.title)
  );

  const priorityBadge = {
    Critical: 'bg-[#E05252]/10 text-[#E05252] border-[#E05252]/25',
    High: 'bg-[#E5A52B]/15 text-[#9f6812] dark:text-amber-300 border-[#E5A52B]/30',
    Medium: 'bg-[#3986D8]/10 text-[#3986D8] border-[#3986D8]/25',
    Low: 'bg-slate-100 dark:bg-slate-800 text-[#718096] border-[#E5EAF0] dark:border-slate-700',
  }[activity.priority];

  const statusBadge = {
    Completed: 'bg-[#16A085]/10 text-[#16A085] border-[#16A085]/25',
    'In Progress': 'bg-[#3986D8]/10 text-[#3986D8] border-[#3986D8]/25',
    Scheduled: 'bg-[#E5A52B]/15 text-[#9f6812] dark:text-amber-300 border-[#E5A52B]/30',
    Cancelled: 'bg-slate-100 dark:bg-slate-800 text-[#718096] border-[#E5EAF0] dark:border-slate-700 line-through',
  }[activity.status];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#10172A]/45 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Detail Drawer */}
      <aside className="relative z-10 flex h-full w-full max-w-xl flex-col bg-white dark:bg-[#11192C] border-l border-[#E5EAF0] dark:border-slate-800 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-mono text-xs font-bold text-[#12B8A6]">
              {activity.id}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-xs text-[#718096] font-mono truncate">
              {activity.activityDate} {activity.activityTime}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(activity)}
              className="rounded-lg p-1.5 text-[#718096] hover:bg-[#F5F7FA] dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white transition-colors"
              title={language === 'id' ? 'Edit Aktivitas' : 'Edit Activity'}
            >
              <Edit2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(activity.id)}
              className="rounded-lg p-1.5 text-[#718096] hover:bg-[#E05252]/10 hover:text-[#E05252] transition-colors"
              title={language === 'id' ? 'Hapus Aktivitas' : 'Delete Activity'}
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#718096] hover:bg-[#F5F7FA] dark:hover:bg-slate-800 hover:text-[#172033] dark:hover:text-white transition-colors"
              aria-label="Close Drawer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Title & Metadata */}
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-xs font-medium text-[#12B8A6]">{activity.category}</span>
              <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${statusBadge}`}>
                {activity.status}
              </span>
              <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${priorityBadge}`}>
                {activity.priority}
              </span>
            </div>
            <h2 className="text-lg font-bold text-[#172033] dark:text-white leading-snug">
              {activity.title}
            </h2>
          </div>

          {/* Info Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-900/60 p-3.5 text-xs">
            <div className="flex items-start gap-2 min-w-0">
              <MapPin className="h-4 w-4 text-[#718096] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[11px] text-[#718096] block">
                  {language === 'id' ? 'Lokasi' : 'Location'}
                </span>
                <span className="font-semibold text-[#172033] dark:text-slate-100 truncate block">
                  {activity.location}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2 min-w-0">
              <Wrench className="h-4 w-4 text-[#718096] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[11px] text-[#718096] block">
                  {language === 'id' ? 'Peralatan' : 'Equipment'}
                </span>
                <span className="font-mono font-medium text-[#172033] dark:text-slate-100 truncate block">
                  {activity.relatedEquipment || '—'}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2 min-w-0">
              <User className="h-4 w-4 text-[#718096] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="text-[11px] text-[#718096] block">
                  {language === 'id' ? 'PIC / Dept' : 'Responsible'}
                </span>
                <span className="font-semibold text-[#172033] dark:text-slate-100 truncate block">
                  {activity.relatedPersonOrDept || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Description */}
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#718096] mb-1.5">
              {language === 'id' ? 'Uraian Pelaksanaan' : 'Work Description'}
            </h4>
            <p className="text-[13px] text-[#172033] dark:text-slate-200 leading-relaxed whitespace-pre-line bg-white dark:bg-slate-900/50 p-3.5 rounded-xl border border-[#E5EAF0] dark:border-slate-800">
              {activity.description}
            </p>
          </div>

          {/* Results */}
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#12B8A6] mb-1.5">
              {language === 'id' ? 'Hasil Kerja & Temuan' : 'Work Results & Findings'}
            </h4>
            <p className="text-[13px] text-[#172033] dark:text-slate-100 leading-relaxed whitespace-pre-line bg-[#12B8A6]/[0.05] p-3.5 rounded-xl border border-[#12B8A6]/25">
              {activity.workResults || '—'}
            </p>
          </div>

          {/* Additional Notes */}
          {activity.additionalNotes && (
            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#718096] mb-1.5">
                {language === 'id' ? 'Catatan Tambahan' : 'Additional Notes'}
              </h4>
              <p className="text-xs text-[#718096] dark:text-slate-300 leading-relaxed">
                {activity.additionalNotes}
              </p>
            </div>
          )}

          {/* Handover */}
          {activity.includeInHandover && (
            <div className="rounded-xl border border-[#3986D8]/25 bg-[#3986D8]/[0.05] p-3.5">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#3986D8] mb-1 flex items-center gap-1.5">
                <ArrowRightLeft className="h-3.5 w-3.5" />
                <span>{language === 'id' ? 'Masuk Handover Shift' : 'Included in Shift Handover'}</span>
              </h4>
              <p className="text-xs text-[#172033] dark:text-slate-200">
                {activity.handoverNotes || activity.workResults || activity.description}
              </p>
            </div>
          )}

          {/* Linked Actions */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-900/50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-[#172033] dark:text-slate-100 flex items-center gap-1.5">
                <CheckSquare className="h-4 w-4 text-[#12B8A6]" />
                <span>{language === 'id' ? 'Action Items Terkait' : 'Linked Action Items'}</span>
                <span className="font-mono text-[11px] text-[#718096]">
                  ({linkedFollowUps.length})
                </span>
              </h4>
              <button
                type="button"
                onClick={() => {
                  onCreateFollowUp(activity);
                  onClose();
                }}
                className="text-xs font-semibold text-[#12B8A6] hover:underline"
              >
                + {language === 'id' ? 'Add Action' : 'Add Action'}
              </button>
            </div>

            {linkedFollowUps.length === 0 ? (
              <p className="text-xs text-[#718096]">
                {language === 'id'
                  ? 'Belum ada tindak lanjut yang ditautkan ke aktivitas ini.'
                  : 'No action items linked to this activity yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {linkedFollowUps.map((fu) => {
                  const eff = getEffectiveFollowUpStatus(fu);
                  return (
                    <div
                      key={fu.id}
                      className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3 text-xs flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-[#12B8A6]">
                            {fu.id}
                          </span>
                          <span className="font-semibold text-[#172033] dark:text-white truncate">
                            {fu.title}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#718096] mt-0.5 truncate">
                          {fu.pic} · Due {fu.dueDate}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-semibold ${
                          eff === 'Completed'
                            ? 'bg-[#16A085]/10 text-[#16A085] border-[#16A085]/25'
                            : eff === 'Overdue'
                            ? 'bg-[#E05252]/10 text-[#E05252] border-[#E05252]/25'
                            : 'bg-[#3986D8]/10 text-[#3986D8] border-[#3986D8]/25'
                        }`}
                      >
                        {getFollowUpStatusLabel(eff, language)} ({fu.progressPercentage}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Attachments */}
          {activity.attachments && activity.attachments.length > 0 && (
            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#718096] mb-2 flex items-center gap-1.5">
                <Paperclip className="h-3.5 w-3.5" />
                <span>
                  {language === 'id' ? 'Lampiran' : 'Attachments'} ({activity.attachments.length})
                </span>
              </h4>
              <div className="grid grid-cols-2 gap-3">
                {activity.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 p-2 bg-[#F5F7FA] dark:bg-slate-800/40"
                  >
                    {att.dataUrl && att.type.startsWith('image/') ? (
                      <img
                        src={att.dataUrl}
                        alt={att.name}
                        className="w-full h-24 object-cover rounded mb-1.5"
                      />
                    ) : (
                      <div className="w-full h-16 flex items-center justify-center bg-slate-200 dark:bg-slate-700 rounded mb-1.5 text-[#718096]">
                        <Paperclip className="h-5 w-5" />
                      </div>
                    )}
                    <span className="block truncate text-[11px] font-medium text-[#172033] dark:text-slate-200">
                      {att.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5 bg-[#F5F7FA] dark:bg-slate-900/60 shrink-0">
          <button
            type="button"
            onClick={() => {
              onCreateFollowUp(activity);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0ea393] transition-colors"
          >
            <CheckSquare className="h-3.5 w-3.5" />
            <span>{language === 'id' ? 'Create Action Item' : 'Create Action Item'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-4 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            {language === 'id' ? 'Close' : 'Close'}
          </button>
        </div>
      </aside>
    </div>
  );
};
