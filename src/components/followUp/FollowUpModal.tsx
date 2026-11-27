import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Clock,
  CheckCircle2,
  AlertTriangle,
  History,
  Send,
} from 'lucide-react';
import {
  FollowUpRecord,
  FollowUpStatus,
  Priority,
  FollowUpUpdate,
} from '../../types';
import { useApp } from '../../context/AppContext';

interface FollowUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  followUpToEdit?: FollowUpRecord | null;
  onSave: (record: FollowUpRecord) => Promise<void>;
}

export const FollowUpModal: React.FC<FollowUpModalProps> = ({
  isOpen,
  onClose,
  followUpToEdit,
  onSave,
}) => {
  const { language, userProfile, activities } = useApp();

  const [title, setTitle] = useState('');
  const [relatedActivityTitle, setRelatedActivityTitle] = useState('');
  const [findingDescription, setFindingDescription] = useState('');
  const [requiredAction, setRequiredAction] = useState('');
  const [pic, setPic] = useState('Hendra Pratama');
  const [department, setDepartment] = useState('Production Operations');
  const [priority, setPriority] = useState<Priority>('High');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [progressPercentage, setProgressPercentage] = useState<number>(0);
  const [status, setStatus] = useState<FollowUpStatus>('Open');
  const [latestUpdate, setLatestUpdate] = useState('');
  const [evidenceNotes, setEvidenceNotes] = useState('');
  const [history, setHistory] = useState<FollowUpUpdate[]>([]);

  // State for adding a new progress note to timeline
  const [newProgressNote, setNewProgressNote] = useState('');
  const [newProgressPercent, setNewProgressPercent] = useState<number>(progressPercentage);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (followUpToEdit) {
      setTitle(followUpToEdit.title);
      setRelatedActivityTitle(followUpToEdit.relatedActivityTitle || '');
      setFindingDescription(followUpToEdit.findingDescription);
      setRequiredAction(followUpToEdit.requiredAction);
      setPic(followUpToEdit.pic);
      setDepartment(followUpToEdit.department);
      setPriority(followUpToEdit.priority);
      setStartDate(followUpToEdit.startDate);
      setDueDate(followUpToEdit.dueDate);
      setProgressPercentage(followUpToEdit.progressPercentage);
      setStatus(followUpToEdit.status);
      setLatestUpdate(followUpToEdit.latestUpdate);
      setEvidenceNotes(followUpToEdit.evidenceNotes || '');
      setHistory(followUpToEdit.history || []);
      setNewProgressPercent(followUpToEdit.progressPercentage);
    } else {
      const today = new Date().toISOString().split('T')[0];
      const due = new Date();
      due.setDate(due.getDate() + 5);

      setTitle('');
      setRelatedActivityTitle('');
      setFindingDescription('');
      setRequiredAction('');
      setPic(userProfile?.name?.split(',')[0] || 'Hendra Pratama');
      setDepartment('Operations');
      setPriority('High');
      setStartDate(today);
      setDueDate(due.toISOString().split('T')[0]);
      setProgressPercentage(0);
      setStatus('Open');
      setLatestUpdate('');
      setEvidenceNotes('');
      setHistory([]);
      setNewProgressPercent(0);
    }
  }, [followUpToEdit, isOpen, userProfile]);

  if (!isOpen) return null;

  // Add progress update to history
  const handleAddProgressUpdate = () => {
    if (!newProgressNote.trim()) return;

    const nowIso = new Date().toISOString();
    const newStatus: FollowUpStatus =
      newProgressPercent >= 100 ? 'Completed' : newProgressPercent > 0 ? 'In Progress' : status;

    const updateItem: FollowUpUpdate = {
      id: `HIST-${Date.now()}`,
      timestamp: nowIso,
      author: userProfile?.name?.split(',')[0] || 'PIC',
      note: newProgressNote.trim(),
      progressPercent: newProgressPercent,
      newStatus,
    };

    setHistory((prev) => [updateItem, ...prev]);
    setLatestUpdate(newProgressNote.trim());
    setProgressPercentage(newProgressPercent);
    if (newProgressPercent >= 100) {
      setStatus('Completed');
    } else if (status === 'Open' && newProgressPercent > 0) {
      setStatus('In Progress');
    }
    setNewProgressNote('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const nowIso = new Date().toISOString();

    const recordId =
      followUpToEdit?.id ||
      `ACT-2026-${Math.floor(1000 + Math.random() * 9000)}`;

    const completionDate =
      status === 'Completed' || progressPercentage >= 100
        ? followUpToEdit?.completionDate || nowIso
        : undefined;

    const record: FollowUpRecord = {
      id: recordId,
      relatedActivityTitle: relatedActivityTitle || undefined,
      title,
      findingDescription,
      requiredAction,
      pic,
      department,
      priority,
      startDate,
      dueDate,
      progressPercentage,
      status: progressPercentage >= 100 ? 'Completed' : status,
      latestUpdate: latestUpdate || 'Tindak lanjut tercatat.',
      completionDate,
      evidenceNotes: evidenceNotes.trim() || undefined,
      history,
      createdAt: followUpToEdit ? followUpToEdit.createdAt : nowIso,
      updatedAt: nowIso,
    };

    try {
      await onSave(record);
      onClose();
    } catch (err) {
      console.error('Error saving follow-up:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {followUpToEdit
                ? language === 'id'
                  ? 'Detail & Update Tindak Lanjut'
                  : 'Action Item Details & Progress'
                : language === 'id'
                ? 'Buat Tindak Lanjut Baru'
                : 'New Action Follow-Up'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {followUpToEdit
                ? `ID: ${followUpToEdit.id} · Due: ${dueDate}`
                : language === 'id'
                ? 'Alokasikan PIC, batas waktu, dan deskripsi temuan.'
                : 'Assign PIC, department, due date, and corrective action.'}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Row 1: Title & Linked Activity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Judul Tindak Lanjut *' : 'Action Item Title *'}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Penggantian Mechanical Seal Pompa P-102A"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Tautkan ke Kegiatan Harian' : 'Link to Daily Work Log'}
              </label>
              <select
                value={relatedActivityTitle}
                onChange={(e) => setRelatedActivityTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none truncate"
              >
                <option value="">-- {language === 'id' ? 'Tidak Terikat Kegiatan Tertentu' : 'Not linked'} --</option>
                {activities.map((act) => (
                  <option key={act.id} value={`${act.id} - ${act.title}`}>
                    {act.id} - {act.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Finding description & Required action */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Deskripsi Masalah / Temuan *' : 'Problem / Finding Description *'}
              </label>
              <textarea
                rows={2}
                required
                value={findingDescription}
                onChange={(e) => setFindingDescription(e.target.value)}
                placeholder="e.g. Vibrasi terukur 4.8 mm/s..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Tindakan yang Diperlukan *' : 'Required Corrective Action *'}
              </label>
              <textarea
                rows={2}
                required
                value={requiredAction}
                onChange={(e) => setRequiredAction(e.target.value)}
                placeholder="e.g. Lakukan penggantian seal dan top-up barrier oil..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Row 3: PIC, Department, Priority */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                PIC (Penanggung Jawab) *
              </label>
              <input
                type="text"
                required
                value={pic}
                onChange={(e) => setPic(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Departemen / Unit *' : 'Department *'}
              </label>
              <input
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Tingkat Prioritas' : 'Priority Level'}
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          {/* Row 4: Start Date, Due Date, Status, Progress */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Tanggal Mulai' : 'Start Date'}
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Batas Waktu (Due Date) *' : 'Due Date *'}
              </label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => {
                  const s = e.target.value as FollowUpStatus;
                  setStatus(s);
                  if (s === 'Completed') setProgressPercentage(100);
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              >
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Pending">Pending</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
                <option value="Overdue">Overdue</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Progres (%)' : 'Progress (%)'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max="100"
                  step="5"
                  value={progressPercentage}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    setProgressPercentage(val);
                    if (val >= 100) setStatus('Completed');
                    else if (val > 0 && status === 'Open') setStatus('In Progress');
                  }}
                  className="w-full accent-teal-500"
                />
                <span className="font-mono text-xs w-8 text-right font-bold tabular-nums">
                  {progressPercentage}%
                </span>
              </div>
            </div>
          </div>

          {/* Section: Add Quick Progress Update Note */}
          <div className="rounded-xl border border-teal-500/30 bg-teal-50/15 dark:bg-teal-950/20 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-teal-700 dark:text-teal-300 flex items-center gap-1.5">
                <History className="h-4 w-4" />
                <span>{language === 'id' ? 'Tambah Catatan Perkembangan / Tindakan Baru' : 'Post New Progress Update'}</span>
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newProgressNote}
                onChange={(e) => setNewProgressNote(e.target.value)}
                placeholder={
                  language === 'id'
                    ? 'Tuliskan update (e.g. Part tiba di warehouse, uji coba berhasil...)'
                    : 'Log field progress update note...'
                }
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400">{language === 'id' ? 'Progres ke:' : 'To:'}</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={newProgressPercent}
                  onChange={(e) => setNewProgressPercent(Math.min(100, Math.max(0, parseInt(e.target.value) || 0)))}
                  className="w-16 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 text-xs text-center font-mono"
                />
                <span className="text-xs font-mono">%</span>
                <button
                  type="button"
                  onClick={handleAddProgressUpdate}
                  className="flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 transition-colors shrink-0"
                >
                  <Send className="h-3 w-3" />
                  <span>{language === 'id' ? 'Kirim Update' : 'Log'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Timeline of History */}
          {history.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                {language === 'id' ? 'Riwayat Perkembangan (Activity Timeline)' : 'Update History'}
              </h4>
              <div className="space-y-2 border-l-2 border-slate-200 dark:border-slate-800 ml-2 pl-4 max-h-40 overflow-y-auto">
                {history.map((h) => (
                  <div key={h.id} className="text-xs">
                    <div className="flex items-center gap-2 text-[10px] text-slate-400">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{h.author}</span>
                      <span>·</span>
                      <span className="font-mono">{new Date(h.timestamp).toLocaleString()}</span>
                      <span>·</span>
                      <span className="font-mono text-teal-500 font-bold">{h.progressPercent}%</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 mt-0.5">
                      {h.note}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Evidence Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {language === 'id' ? 'Catatan Bukti Penyelesaian (Evidence Notes)' : 'Evidence & Verification Notes'}
            </label>
            <input
              type="text"
              value={evidenceNotes}
              onChange={(e) => setEvidenceNotes(e.target.value)}
              placeholder="e.g. Nomor WO #4402 close out, foto sebelum & sesudah terarsip di server..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {language === 'id' ? 'Batal' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50 transition-colors shadow-sm"
            >
              {isSubmitting
                ? language === 'id'
                  ? 'Menyimpan...'
                  : 'Saving...'
                : language === 'id'
                ? 'Simpan Tindak Lanjut'
                : 'Save Action'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
