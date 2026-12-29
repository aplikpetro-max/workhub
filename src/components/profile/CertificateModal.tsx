import React, { useEffect, useRef, useState } from 'react';
import { X, Award, Upload, Trash2, FileText, AlertCircle } from 'lucide-react';
import { CertificateCategory, UserCertificate } from '../../types';
import {
  CERTIFICATE_CATEGORIES,
  COMMON_CERTIFICATE_PRESETS,
} from './certificateHelpers';
import { getTodayDateStr } from '../../utils/operations';

interface CertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingCert: UserCertificate | null;
  language: 'id' | 'en';
  onSave: (cert: UserCertificate) => Promise<void>;
}

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB local IndexedDB limit

export const CertificateModal: React.FC<CertificateModalProps> = ({
  isOpen,
  onClose,
  editingCert,
  language,
  onSave,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<CertificateCategory>('Safety & HSE');
  const [certificateNo, setCertificateNo] = useState('');
  const [issuer, setIssuer] = useState('');
  const [issueDate, setIssueDate] = useState(getTodayDateStr());
  const [expiryDate, setExpiryDate] = useState('');
  const [isLifetime, setIsLifetime] = useState(false);
  const [reminderDaysBefore, setReminderDaysBefore] = useState('60');
  const [notes, setNotes] = useState('');
  const [attachmentName, setAttachmentName] = useState<string | undefined>(undefined);
  const [attachmentType, setAttachmentType] = useState<string | undefined>(undefined);
  const [attachmentDataUrl, setAttachmentDataUrl] = useState<string | undefined>(undefined);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (editingCert) {
      setName(editingCert.name);
      setCategory(editingCert.category);
      setCertificateNo(editingCert.certificateNo || '');
      setIssuer(editingCert.issuer);
      setIssueDate(editingCert.issueDate);
      setExpiryDate(editingCert.expiryDate || '');
      setIsLifetime(Boolean(editingCert.isLifetime));
      setReminderDaysBefore(String(editingCert.reminderDaysBefore ?? 60));
      setNotes(editingCert.notes || '');
      setAttachmentName(editingCert.attachmentName);
      setAttachmentType(editingCert.attachmentType);
      setAttachmentDataUrl(editingCert.attachmentDataUrl);
    } else {
      setName('');
      setCategory('Safety & HSE');
      setCertificateNo('');
      setIssuer('');
      setIssueDate(getTodayDateStr());
      setExpiryDate('');
      setIsLifetime(false);
      setReminderDaysBefore('60');
      setNotes('');
      setAttachmentName(undefined);
      setAttachmentType(undefined);
      setAttachmentDataUrl(undefined);
    }
  }, [isOpen, editingCert]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setErrorMsg(
        language === 'id'
          ? 'Ukuran file maksimal 5 MB.'
          : 'Maximum attachment size is 5 MB.'
      );
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setErrorMsg(null);
      setAttachmentName(file.name);
      setAttachmentType(file.type);
      setAttachmentDataUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!name.trim() || !issuer.trim() || !issueDate) {
      setErrorMsg(
        language === 'id'
          ? 'Nama sertifikat, penerbit, dan tanggal terbit wajib diisi.'
          : 'Certificate name, issuer, and issue date are required.'
      );
      return;
    }
    if (!isLifetime && !expiryDate) {
      setErrorMsg(
        language === 'id'
          ? 'Isi tanggal berakhir (expiry date) atau centang Seumur Hidup.'
          : 'Please specify an expiry date or check Lifetime.'
      );
      return;
    }
    if (!isLifetime && expiryDate && expiryDate < issueDate) {
      setErrorMsg(
        language === 'id'
          ? 'Tanggal berakhir tidak boleh lebih awal dari tanggal terbit.'
          : 'Expiry date cannot be earlier than issue date.'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const record: UserCertificate = {
      id:
        editingCert?.id ||
        `CERT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      name: name.trim(),
      category,
      certificateNo: certificateNo.trim() || undefined,
      issuer: issuer.trim(),
      issueDate,
      expiryDate: isLifetime ? undefined : expiryDate,
      isLifetime,
      reminderDaysBefore: Math.max(7, Number(reminderDaysBefore) || 60),
      notes: notes.trim() || undefined,
      attachmentName,
      attachmentType,
      attachmentDataUrl,
      createdAt: editingCert?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    setIsSaving(true);
    try {
      await onSave(record);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none';
  const labelClass = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-8 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-teal-50/50 dark:bg-slate-950/40 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {editingCert
                  ? language === 'id'
                    ? 'Edit Sertifikat'
                    : 'Edit Certificate'
                  : language === 'id'
                  ? 'Tambah Sertifikat & Masa Berlaku'
                  : 'Add Certificate & Validity'}
              </h2>
              <p className="text-[11px] text-slate-500">
                {language === 'id'
                  ? 'Tercatat lokal dan dipantau otomatis pada notifikasi masa berlaku.'
                  : 'Stored locally with automatic expiration reminders in the notification bell.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-800 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {!editingCert && (
            <div>
              <span className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                {language === 'id' ? 'Template Cepat:' : 'Quick Presets:'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_CERTIFICATE_PRESETS.slice(0, 8).map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setName(preset.name);
                      setCategory(preset.category);
                      if (preset.defaultIssuer && !issuer) {
                        setIssuer(preset.defaultIssuer);
                      }
                    }}
                    className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[11px] text-slate-700 dark:text-slate-200 hover:border-teal-400 hover:text-teal-700 dark:hover:text-teal-300"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelClass}>
                {language === 'id' ? 'Nama Sertifikat / Kompetensi *' : 'Certificate Name *'}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. BOSIET / FOET, H2S Safety, ISO 17025"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>
                {language === 'id' ? 'Kategori *' : 'Category *'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as CertificateCategory)}
                className={inputClass}
              >
                {CERTIFICATE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>
                {language === 'id' ? 'Nomor Sertifikat' : 'Certificate Number'}
              </label>
              <input
                type="text"
                value={certificateNo}
                onChange={(e) => setCertificateNo(e.target.value)}
                placeholder="e.g. CERT-2026-8812"
                className={`${inputClass} font-mono`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>
                {language === 'id' ? 'Lembaga Penerbit (Issuer) *' : 'Issuing Body / Provider *'}
              </label>
              <input
                type="text"
                required
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                placeholder="e.g. OPITO, BNSP, Kemnaker RI, Pertamina"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>
                {language === 'id' ? 'Tanggal Terbit *' : 'Issue Date *'}
              </label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label className={labelClass}>
                {language === 'id' ? 'Berlaku Hingga (Expiry Date)' : 'Valid Until (Expiry Date)'}
              </label>
              <input
                type="date"
                disabled={isLifetime}
                required={!isLifetime}
                value={isLifetime ? '' : expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className={`${inputClass} font-mono disabled:opacity-50`}
              />
              <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isLifetime}
                  onChange={(e) => setIsLifetime(e.target.checked)}
                  className="h-3.5 w-3.5 accent-teal-600 rounded"
                />
                <span>
                  {language === 'id'
                    ? 'Berlaku Seumur Hidup (tanpa tanggal kedaluwarsa)'
                    : 'Lifetime validity (no expiry)'}
                </span>
              </label>
            </div>

            {!isLifetime && (
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Pengingat Sebelum Berakhir' : 'Expiry Reminder Threshold'}
                </label>
                <select
                  value={reminderDaysBefore}
                  onChange={(e) => setReminderDaysBefore(e.target.value)}
                  className={inputClass}
                >
                  <option value="30">30 {language === 'id' ? 'hari sebelumnya' : 'days before'}</option>
                  <option value="60">60 {language === 'id' ? 'hari sebelumnya' : 'days before'}</option>
                  <option value="90">90 {language === 'id' ? 'hari sebelumnya' : 'days before'}</option>
                  <option value="120">120 {language === 'id' ? 'hari sebelumnya' : 'days before'}</option>
                </select>
              </div>
            )}

            <div className={isLifetime ? 'sm:col-span-2' : ''}>
              <label className={labelClass}>
                {language === 'id' ? 'Lampiran File (PDF / Gambar, maks 5 MB)' : 'Attachment (PDF / Image, max 5 MB)'}
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              {attachmentName ? (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/25 px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 text-teal-600 shrink-0" />
                    <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                      {attachmentName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAttachmentName(undefined);
                      setAttachmentType(undefined);
                      setAttachmentDataUrl(undefined);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="rounded p-1 text-slate-400 hover:text-rose-500"
                    title="Remove"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-teal-500 hover:text-teal-600"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{language === 'id' ? 'Unggah Scan Sertifikat' : 'Upload Certificate File'}</span>
                </button>
              )}
            </div>

            <div className="sm:col-span-2">
              <label className={labelClass}>
                {language === 'id' ? 'Catatan / Ruang Lingkup' : 'Notes / Scope'}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={
                  language === 'id'
                    ? 'Catatan tambahan, level sertifikasi, atau syarat perpanjangan...'
                    : 'Additional notes, certification level, or renewal requirements...'
                }
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {language === 'id' ? 'Batal' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="rounded-lg bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
            >
              {isSaving
                ? language === 'id'
                  ? 'Menyimpan...'
                  : 'Saving...'
                : editingCert
                ? language === 'id'
                  ? 'Simpan Perubahan'
                  : 'Save Changes'
                : language === 'id'
                ? 'Simpan Sertifikat'
                : 'Add Certificate'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
