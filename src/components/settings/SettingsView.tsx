import React, { useState, useRef } from 'react';
import {
  User,
  Database,
  Download,
  Upload,
  RefreshCw,
  Check,
  Shield,
  Layers,
  FileJson,
  AlertTriangle,
  Sun,
  Moon,
  Languages,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  exportDatabaseBackup,
  importDatabaseBackup,
} from '../../services/db';

export const SettingsView: React.FC = () => {
  const {
    userProfile,
    updateProfile,
    resetToDemo,
    theme,
    toggleTheme,
    language,
    setLanguage,
    setCurrentModule,
  } = useApp();

  // Profile Form States
  const [name, setName] = useState(userProfile.name);
  const [title, setTitle] = useState(userProfile.title);
  const [company, setCompany] = useState(userProfile.company);
  const [facility, setFacility] = useState(userProfile.facility);
  const [badgeId, setBadgeId] = useState(userProfile.badgeId);
  const [email, setEmail] = useState(userProfile.email);

  const [profileSavedToast, setProfileSavedToast] = useState(false);
  const [backupToast, setBackupToast] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({
      ...userProfile,
      name,
      title,
      company,
      facility,
      badgeId,
      email,
      certificates: userProfile.certificates || [],
    });
    setProfileSavedToast(true);
    setTimeout(() => setProfileSavedToast(false), 2500);
  };

  // Export full backup
  const handleExportBackup = async () => {
    try {
      const json = await exportDatabaseBackup();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `workhub_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setBackupToast('Backup JSON berhasil diunduh!');
      setTimeout(() => setBackupToast(null), 3000);
    } catch (err) {
      console.error('Backup failed:', err);
    }
  };

  // Import backup from file
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const content = evt.target?.result as string;
      const res = await importDatabaseBackup(content);
      if (res.success) {
        setBackupError(null);
        setBackupToast('Database berhasil dipulihkan dari file backup!');
        window.location.reload();
      } else {
        setBackupError(res.message || 'File backup tidak valid.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Page Title */}
      <div className="border-b border-[#E5EAF0] dark:border-slate-800 pb-4">
        <h1 className="text-[24px] font-bold tracking-tight text-[#172033] dark:text-white leading-tight">
          Settings & Backup
        </h1>
        <p className="text-[13px] text-[#718096] dark:text-slate-400 mt-1">
          {language === 'id'
            ? 'Kelola profil pengguna, tema antarmuka, bahasa, serta backup/restore database lokal.'
            : 'Manage user profile, appearance theme, language, and local database backup/restore.'}
        </p>
      </div>

      {backupToast && (
        <div className="rounded-xl border border-[#16A085]/30 bg-[#16A085]/10 p-3.5 text-xs text-[#16A085] flex items-center gap-2">
          <Check className="h-4 w-4" />
          <span>{backupToast}</span>
        </div>
      )}

      {backupError && (
        <div className="rounded-xl border border-[#E05252]/30 bg-[#E05252]/10 p-3.5 text-xs text-[#E05252] flex items-center gap-2">
          <AlertTriangle className="h-4 w-4" />
          <span>{backupError}</span>
        </div>
      )}

      {/* Profile Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <User className="h-5 w-5 text-teal-500" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'id' ? 'Profil Pengguna & Penandatangan Laporan' : 'Specialist Profile & Report Author'}
              </h2>
              <p className="text-xs text-slate-500">
                {language === 'id'
                  ? 'Identitas resmi yang akan tercetak otomatis pada highlight mingguan dan log aktivitas.'
                  : 'Official identity that appears on weekly highlight reports and work logs.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCurrentModule('profile')}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-lg border border-teal-500/30 bg-teal-50 dark:bg-teal-500/10 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-500/20 transition-colors"
          >
            {language === 'id' ? 'Buka Profil Lengkap & Sertifikat →' : 'Open Full Profile & Certificates →'}
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nama Lengkap & Gelar *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Jabatan / Posisi Kerja *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Perusahaan / Kontraktor (KKKS)
              </label>
              <input
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Fasilitas / Lapangan Operasi
              </label>
              <input
                type="text"
                value={facility}
                onChange={(e) => setFacility(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Badge / Employee ID
              </label>
              <input
                type="text"
                value={badgeId}
                onChange={(e) => setBadgeId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Alamat Email Operasi
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end pt-3">
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-500 transition-colors shadow-sm"
            >
              {profileSavedToast ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Profil Berhasil Diperbarui</span>
                </>
              ) : (
                <span>Simpan Perubahan Profil</span>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Preferences & Localization Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs">
        <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-1">
          {language === 'id' ? 'Preferensi Tampilan & Bahasa' : 'Appearance & Localization'}
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Sesuaikan tema visual sistem dan bahasa pengantar aplikasi.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex items-center justify-between p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-white block">
                Tema Antarmuka
              </span>
              <span className="text-[11px] text-slate-500">
                Mode saat ini: {theme === 'dark' ? 'Dark Navy (O&G Enterprise)' : 'Clean White (Light Mode)'}
              </span>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-xs"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-slate-600" />}
              <span>{theme === 'dark' ? 'Ganti ke Light' : 'Ganti ke Dark'}</span>
            </button>
          </div>

          <div className="flex items-center justify-between p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-white block">
                Bahasa Sistem
              </span>
              <span className="text-[11px] text-slate-500">
                Aktif: {language === 'id' ? 'Bahasa Indonesia (Default)' : 'English (O&G Global)'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLanguage(language === 'id' ? 'en' : 'id')}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 shadow-xs"
            >
              <Languages className="h-3.5 w-3.5 text-teal-500" />
              <span>{language === 'id' ? 'Switch to English' : 'Ke Indonesia'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Database Persistence & Backup / Restore Card */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <Database className="h-5 w-5 text-teal-500" />
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {language === 'id' ? 'Manajemen Database Lokal & Backup (IndexedDB)' : 'Database Storage & Backup'}
            </h2>
            <p className="text-xs text-slate-500">
              Data Anda tersimpan secara persisten di browser tanpa memerlukan server eksternal, siap diekspor ke cloud database bila diperlukan.
            </p>
          </div>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-slate-800/40 p-4 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-2">
          <p>
            <strong>Arsitektur Skalabel:</strong> Layer data terisolasi rapi pada IndexedDB client-side. Seluruh catatan aktivitas, tindak lanjut, data lab, peralatan, observasi HSE, dan laporan mingguan dapat di-backup ke file JSON lengkap atau dipulihkan kembali sewaktu-waktu.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          {/* Export JSON Backup */}
          <button
            type="button"
            onClick={handleExportBackup}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-teal-500 hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
          >
            <Download className="h-4 w-4 text-teal-500" />
            <span>Ekspor Backup JSON</span>
          </button>

          {/* Import JSON Restore */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          >
            <Upload className="h-4 w-4 text-blue-500" />
            <span>Pulihkan dari File Backup</span>
            <input
              type="file"
              ref={fileInputRef}
              accept=".json"
              onChange={handleImportFile}
              className="hidden"
            />
          </button>

          {/* Reset to Demo Data */}
          <button
            type="button"
            onClick={() => setIsResetConfirmOpen(true)}
            className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-amber-500 hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
          >
            <RefreshCw className="h-4 w-4 text-amber-500" />
            <span>Muat Ulang Demo Data</span>
          </button>
        </div>
      </div>

      {/* System Info & Planned Enterprise Modules */}
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <Shield className="h-5 w-5 text-[#12B8A6]" />
          <div>
            <h2 className="text-[16px] font-semibold text-[#172033] dark:text-white">
              {language === 'id' ? 'Informasi Sistem & Roadmap Enterprise' : 'System Information & Enterprise Roadmap'}
            </h2>
            <p className="text-xs text-[#718096]">
              WorkHub — Manage Work. Monitor Progress. Improve Performance.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-900/50 p-3.5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-semibold text-[#172033] dark:text-white">Audit Trail</span>
              <span className="rounded border border-[#3986D8]/25 bg-[#3986D8]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#3986D8]">
                Planned
              </span>
            </div>
            <p className="text-[11px] text-[#718096] leading-relaxed">
              {language === 'id'
                ? 'Pencatatan riwayat perubahan terverifikasi server akan aktif setelah migrasi ke database cloud terpusat.'
                : 'Immutable server-verified change logs will be enabled when migrated to a centralized cloud database.'}
            </p>
          </div>
          <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-900/50 p-3.5">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-semibold text-[#172033] dark:text-white">User Management (RBAC)</span>
              <span className="rounded border border-[#3986D8]/25 bg-[#3986D8]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#3986D8]">
                Planned
              </span>
            </div>
            <p className="text-[11px] text-[#718096] leading-relaxed">
              {language === 'id'
                ? 'Manajemen akun multi-pengguna & hak akses berbasis peran memerlukan layanan autentikasi backend.'
                : 'Multi-user accounts and role-based access control require backend authentication and authorization.'}
            </p>
          </div>
        </div>
      </div>

      {/* Reset Confirmation Modal */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              Muat Ulang Data Sampel?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Tindakan ini akan mereset seluruh database lokal ke data operasional sampel Oil & Gas standar.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await resetToDemo();
                  setIsResetConfirmOpen(false);
                }}
                className="rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
              >
                Reset Sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
