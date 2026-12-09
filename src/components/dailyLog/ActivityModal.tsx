import React, { useState, useEffect } from 'react';
import { X, Upload, Trash2, FileText, Image as ImageIcon, CheckSquare, ArrowRightLeft } from 'lucide-react';
import {
  ActivityRecord,
  FollowUpRecord,
  WorkCategory,
  Priority,
  ActivityStatus,
  ActivityAttachment,
} from '../../types';
import { useApp } from '../../context/AppContext';

function toLocalYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface ActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  activityToEdit?: ActivityRecord | null;
  onSave: (activity: ActivityRecord) => Promise<void>;
}

export const ActivityModal: React.FC<ActivityModalProps> = ({
  isOpen,
  onClose,
  activityToEdit,
  onSave,
}) => {
  const { language, userProfile, saveFollowUp, followUps } = useApp();

  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [category, setCategory] = useState<WorkCategory>('Production Monitoring');
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [workResults, setWorkResults] = useState('');
  const [relatedEquipment, setRelatedEquipment] = useState('');
  const [relatedPersonOrDept, setRelatedPersonOrDept] = useState('');
  const [status, setStatus] = useState<ActivityStatus>('Completed');
  const [priority, setPriority] = useState<Priority>('Medium');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [attachments, setAttachments] = useState<ActivityAttachment[]>([]);
  const [includeInHandover, setIncludeInHandover] = useState(false);
  const [handoverNotes, setHandoverNotes] = useState('');
  const [createFollowUp, setCreateFollowUp] = useState(false);
  const [followUpDueDate, setFollowUpDueDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const due = new Date();
    due.setDate(due.getDate() + 3);
    setFollowUpDueDate(toLocalYMD(due));

    if (activityToEdit) {
      setDate(activityToEdit.activityDate);
      setTime(activityToEdit.activityTime || '08:00');
      setCategory(activityToEdit.category);
      setTitle(activityToEdit.title);
      setLocation(activityToEdit.location);
      setDescription(activityToEdit.description);
      setWorkResults(activityToEdit.workResults);
      setRelatedEquipment(activityToEdit.relatedEquipment || '');
      setRelatedPersonOrDept(activityToEdit.relatedPersonOrDept);
      setStatus(activityToEdit.status);
      setPriority(activityToEdit.priority);
      setAdditionalNotes(activityToEdit.additionalNotes || '');
      setAttachments(activityToEdit.attachments || []);
      setIncludeInHandover(Boolean(activityToEdit.includeInHandover));
      setHandoverNotes(activityToEdit.handoverNotes || '');
      setCreateFollowUp(false);
    } else {
      const today = toLocalYMD(new Date());
      const now = new Date().toTimeString().slice(0, 5);
      setDate(today);
      setTime(now);
      setCategory('Production Monitoring');
      setTitle('');
      setLocation('FPU Jangkrik');
      setDescription('');
      setWorkResults('');
      setRelatedEquipment('');
      setRelatedPersonOrDept(userProfile?.title || 'Lead Operations');
      setStatus('Completed');
      setPriority('Medium');
      setAdditionalNotes('');
      setAttachments([]);
      setIncludeInHandover(false);
      setHandoverNotes('');
      setCreateFollowUp(false);
    }
  }, [activityToEdit, isOpen, userProfile]);

  const alreadyHasLinkedFollowUp = activityToEdit
    ? followUps.some(
        (f) =>
          f.relatedActivityId === activityToEdit.id ||
          f.relatedActivityTitle?.startsWith(activityToEdit.id)
      )
    : false;

  if (!isOpen) return null;

  // Handle local file uploads (converts images/docs to base64 for persistent offline storage)
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const newAttachment: ActivityAttachment = {
          id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl: reader.result as string,
        };
        setAttachments((prev) => [...prev, newAttachment]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const nowIso = new Date().toISOString();

    const recordId =
      activityToEdit?.id ||
      `LOG-${date.replace(/-/g, '').slice(0, 4)}-${Math.floor(1000 + Math.random() * 9000)}`;

    const activityData: ActivityRecord = {
      id: recordId,
      activityDate: date,
      activityTime: time,
      category,
      title,
      location,
      description,
      workResults,
      relatedEquipment: relatedEquipment.trim() || undefined,
      relatedPersonOrDept,
      status,
      priority,
      attachments,
      additionalNotes: additionalNotes.trim() || undefined,
      includeInHandover,
      handoverNotes: includeInHandover && handoverNotes.trim() ? handoverNotes.trim() : undefined,
      createdAt: activityToEdit ? activityToEdit.createdAt : nowIso,
      updatedAt: nowIso,
    };

    try {
      await onSave(activityData);
      if (createFollowUp && !alreadyHasLinkedFollowUp) {
        const linkedFu: FollowUpRecord = {
          id: `ACT-${date.replace(/-/g, '').slice(0, 4)}-${Math.floor(1000 + Math.random() * 9000)}`,
          relatedActivityId: recordId,
          relatedActivityTitle: `${recordId} - ${title}`,
          title,
          findingDescription: workResults || description,
          requiredAction: `Tindak lanjut operasional atas kegiatan ${title} (${location})`,
          pic: relatedPersonOrDept?.split(',')[0]?.trim() || userProfile?.name || 'Operations Lead',
          department: 'Production Operations',
          priority,
          startDate: date,
          dueDate: followUpDueDate || date,
          progressPercentage: status === 'Completed' ? 100 : status === 'In Progress' ? 25 : 0,
          status: status === 'Completed' ? 'Completed' : status === 'In Progress' ? 'In Progress' : 'Open',
          latestUpdate: `Dibuat otomatis saat pencatatan aktivitas ${recordId}.`,
          completionDate: status === 'Completed' ? nowIso : undefined,
          history: [
            {
              id: `HIST-${Date.now()}`,
              timestamp: nowIso,
              author: userProfile?.name || 'Lead Ops',
              note: `Disinkronkan langsung dari Log Kerja Harian ${recordId}.`,
              progressPercent: status === 'Completed' ? 100 : status === 'In Progress' ? 25 : 0,
              newStatus: status === 'Completed' ? 'Completed' : status === 'In Progress' ? 'In Progress' : 'Open',
            },
          ],
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await saveFollowUp(linkedFu);
      }
      onClose();
    } catch (err) {
      console.error('Error saving activity:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-8">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {activityToEdit
                ? language === 'id'
                  ? 'Edit Log Kegiatan Kerja'
                  : 'Edit Work Activity Log'
                : language === 'id'
                ? 'Tambah Log Kegiatan Kerja Harian'
                : 'New Daily Work Activity Log'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activityToEdit
                ? `Record ID: ${activityToEdit.id}`
                : language === 'id'
                ? 'ID akan di-generate otomatis saat disimpan.'
                : 'ID will be generated automatically upon saving.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Row 1: Title & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Judul Kegiatan *' : 'Activity Title *'}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Monitoring Separator 3-Fasa V-101 & BS&W Analysis"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Kategori Pekerjaan *' : 'Work Category *'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as WorkCategory)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              >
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
            </div>
          </div>

          {/* Row 2: Date, Time, Location */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Tanggal Kegiatan *' : 'Activity Date *'}
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Waktu (Jam) *' : 'Time (HH:mm) *'}
              </label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Lokasi Kerja *' : 'Location *'}
              </label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="FPU Jangkrik"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Row 3: Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {language === 'id' ? 'Uraian Pelaksanaan Kegiatan *' : 'Activity Description *'}
            </label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={language === 'id' ? 'Tuliskan detail aktivitas yang dilaksanakan...' : 'Detailed narrative of work performed...'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>

          {/* Row 4: Results */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {language === 'id' ? 'Hasil Kerja & Data Terukur *' : 'Work Results & Measured Data *'}
            </label>
            <textarea
              rows={3}
              required
              value={workResults}
              onChange={(e) => setWorkResults(e.target.value)}
              placeholder={language === 'id' ? 'Sebutkan angka pengukuran, parameter lab, temuan operasional...' : 'Operational measurements, lab readings, equipment responses...'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>

          {/* Row 5: Equipment, Person/Dept, Priority, Status */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Tag Peralatan (Opsional)' : 'Related Equipment (Tag)'}
              </label>
              <input
                type="text"
                value={relatedEquipment}
                onChange={(e) => setRelatedEquipment(e.target.value)}
                placeholder="e.g. V-101 / P-102A"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 font-mono focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'PIC / Departemen *' : 'Person / Department *'}
              </label>
              <input
                type="text"
                required
                value={relatedPersonOrDept}
                onChange={(e) => setRelatedPersonOrDept(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Prioritas' : 'Priority'}
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Status' : 'Status'}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ActivityStatus)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              >
                <option value="Completed">Completed</option>
                <option value="In Progress">In Progress</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          {/* Row 6: Additional Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {language === 'id' ? 'Catatan Tambahan (Opsional)' : 'Additional Notes (Optional)'}
            </label>
            <input
              type="text"
              value={additionalNotes}
              onChange={(e) => setAdditionalNotes(e.target.value)}
              placeholder={language === 'id' ? 'e.g. Perlu verifikasi ulang saat pergantian shift...' : 'Shift handover notes, calibration references...'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>

          {/* Row 7: Attachments / Photos */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {language === 'id' ? 'Lampiran / Foto Dokumentasi Lapangan' : 'Attachments / Field Photo Evidence'}
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 transition-colors">
                <Upload className="h-4 w-4 text-teal-500" />
                <span>{language === 'id' ? 'Unggah File / Foto' : 'Upload File / Photo'}</span>
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center gap-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                >
                  {att.type.startsWith('image/') ? (
                    <ImageIcon className="h-3.5 w-3.5 text-teal-400 shrink-0" />
                  ) : (
                    <FileText className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  )}
                  <span className="truncate max-w-[140px] text-slate-800 dark:text-slate-200">
                    {att.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(att.id)}
                    className="text-slate-400 hover:text-rose-500 transition-colors ml-1"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Include in Handover Summary Option */}
          <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/5 p-3.5 space-y-2.5">
            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeInHandover}
                onChange={(e) => setIncludeInHandover(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
              />
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <ArrowRightLeft className="h-3.5 w-3.5 text-indigo-500" />
                    <span>
                      {language === 'id'
                        ? 'Masukkan Aktivitas ini ke Handover'
                        : 'Include this Activity in Handover'}
                    </span>
                  </span>
                  <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                    ({language === 'id' ? 'Otomatis masuk menu Rangkuman Handover' : 'Syncs to Weekly Highlight Handover'})
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {language === 'id'
                    ? 'Tandai aktivitas ini agar masuk ke menu khusus Rangkuman Handover di Weekly Highlight untuk serah terima shift/kru.'
                    : 'Flags this activity so it is compiled into the dedicated Handover Summary section in Weekly Highlight.'}
                </p>
              </div>
            </label>

            {includeInHandover && (
              <div className="pl-6 pt-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {language === 'id'
                    ? 'Poin / Catatan Khusus Handover (Opsional — jika kosong akan memakai Hasil Kerja)'
                    : 'Specific Handover Note (Optional — defaults to Work Results if blank)'}
                </label>
                <input
                  type="text"
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  placeholder={
                    language === 'id'
                      ? 'e.g. Lanjutkan monitoring pressure drop V-101 pada shift berikutnya...'
                      : 'e.g. Continue monitoring V-101 pressure drop on incoming shift...'
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          {/* Optional Direct Sync to Action Tracker */}
          {!alreadyHasLinkedFollowUp && (
            <div className="rounded-xl border border-teal-500/25 bg-teal-500/5 p-3.5 space-y-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={createFollowUp}
                  onChange={(e) => setCreateFollowUp(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-700 text-teal-600 focus:ring-teal-500"
                />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <CheckSquare className="h-3.5 w-3.5 text-teal-500" />
                      <span>
                        {language === 'id'
                          ? 'Sekaligus buat Action Item di Action Tracker'
                          : 'Also create linked Action Item in Action Tracker'}
                      </span>
                    </span>
                    {(status === 'In Progress' || priority === 'High' || priority === 'Critical') && (
                      <span className="text-[10px] font-semibold text-amber-500">
                        ({language === 'id' ? 'Disarankan untuk status In Progress / High' : 'Recommended'})
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {language === 'id'
                      ? 'Menambahkan item tindak lanjut otomatis ke Kanban Board Action Tracker dan menyinkronkannya ke Weekly Highlight.'
                      : 'Automatically tracks this finding on the Action Tracker Kanban board and Weekly Highlight.'}
                  </p>
                </div>
              </label>

              {createFollowUp && (
                <div className="pl-6 flex flex-wrap items-center gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      {language === 'id' ? 'Target Batas Waktu (Due Date)' : 'Due Date'}
                    </label>
                    <input
                      type="date"
                      value={followUpDueDate}
                      onChange={(e) => setFollowUpDueDate(e.target.value)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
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
                ? 'Simpan Aktivitas'
                : 'Save Activity'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
