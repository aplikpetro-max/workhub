import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  UserCircle2,
  Award,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Download,
  Edit2,
  Eye,
  Plus,
  Search,
  Trash2,
  X,
  Phone,
  Mail,
  Building2,
  MapPin,
  BadgeCheck,
  ShieldAlert,
  Calendar,
  FileText,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { UserCertificate, UserProfile } from '../../types';
import { CertificateModal } from './CertificateModal';
import {
  CERTIFICATE_CATEGORIES,
  exportCertificatesToCSV,
  getCertificateValidity,
} from './certificateHelpers';

export type UserProfileTab = 'identity' | 'certificates';

export const UserProfileView: React.FC = () => {
  const { userProfile, updateProfile, language } = useApp();
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<UserProfileTab>('identity');

  // Identity form state (synced cleanly from userProfile)
  const [form, setForm] = useState<UserProfile>(userProfile);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Certificates UI state
  const [certSearch, setCertSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [validityFilter, setValidityFilter] = useState('ALL');
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);
  const [editingCert, setEditingCert] = useState<UserCertificate | null>(null);
  const [deletingCertId, setDeletingCertId] = useState<string | null>(null);
  const [previewCert, setPreviewCert] = useState<UserCertificate | null>(null);

  useEffect(() => {
    setForm(userProfile);
  }, [userProfile]);

  const certificates = useMemo(
    () => userProfile.certificates || [],
    [userProfile.certificates]
  );

  const certMetrics = useMemo(() => {
    let valid = 0;
    let expiring = 0;
    let expired = 0;
    let lifetime = 0;

    for (const c of certificates) {
      const v = getCertificateValidity(c);
      if (v.status === 'valid') valid += 1;
      else if (v.status === 'expiring') expiring += 1;
      else if (v.status === 'expired') expired += 1;
      else lifetime += 1;
    }

    return {
      total: certificates.length,
      valid,
      expiring,
      expired,
      lifetime,
    };
  }, [certificates]);

  const filteredCerts = useMemo(() => {
    return certificates
      .map((cert) => ({ cert, validity: getCertificateValidity(cert) }))
      .filter(({ cert, validity }) => {
        if (categoryFilter !== 'ALL' && cert.category !== categoryFilter) return false;
        if (validityFilter !== 'ALL' && validity.status !== validityFilter) return false;
        if (certSearch.trim()) {
          const q = certSearch.toLowerCase();
          const hit =
            cert.name.toLowerCase().includes(q) ||
            cert.issuer.toLowerCase().includes(q) ||
            (cert.certificateNo || '').toLowerCase().includes(q) ||
            cert.category.toLowerCase().includes(q) ||
            (cert.notes || '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const rank = { expired: 0, expiring: 1, valid: 2, lifetime: 3 };
        if (rank[a.validity.status] !== rank[b.validity.status]) {
          return rank[a.validity.status] - rank[b.validity.status];
        }
        return (a.cert.expiryDate || '9999-12-31').localeCompare(
          b.cert.expiryDate || '9999-12-31'
        );
      });
  }, [certificates, categoryFilter, validityFilter, certSearch]);

  const showToast = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2800);
  };

  const handleFieldChange = (field: keyof UserProfile, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast(
        language === 'id'
          ? 'Ukuran foto maksimal 2 MB.'
          : 'Avatar image must be under 2 MB.'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      const updated: UserProfile = {
        ...userProfile,
        ...form,
        avatarDataUrl: dataUrl,
        certificates: userProfile.certificates || [],
      };
      await updateProfile(updated);
      showToast(language === 'id' ? 'Foto profil diperbarui.' : 'Profile photo updated.');
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = async () => {
    const updated: UserProfile = {
      ...userProfile,
      ...form,
      avatarDataUrl: undefined,
      certificates: userProfile.certificates || [],
    };
    await updateProfile(updated);
    showToast(language === 'id' ? 'Foto profil dihapus.' : 'Profile photo removed.');
  };

  const handleSaveIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      await updateProfile({
        ...userProfile,
        ...form,
        certificates: userProfile.certificates || [],
      });
      showToast(
        language === 'id'
          ? 'Identitas profil pengguna berhasil disimpan.'
          : 'User identity profile saved.'
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveCertificate = async (cert: UserCertificate) => {
    const existing = userProfile.certificates || [];
    const existsIdx = existing.findIndex((c) => c.id === cert.id);
    const nextCerts =
      existsIdx >= 0
        ? existing.map((c) => (c.id === cert.id ? cert : c))
        : [cert, ...existing];
    await updateProfile({
      ...userProfile,
      certificates: nextCerts,
    });
    showToast(
      existsIdx >= 0
        ? language === 'id'
          ? 'Sertifikat berhasil diperbarui.'
          : 'Certificate updated.'
        : language === 'id'
        ? 'Sertifikat baru berhasil ditambahkan.'
        : 'Certificate added.'
    );
  };

  const handleDeleteCertificate = async (id: string) => {
    const nextCerts = (userProfile.certificates || []).filter((c) => c.id !== id);
    await updateProfile({
      ...userProfile,
      certificates: nextCerts,
    });
    setDeletingCertId(null);
    showToast(language === 'id' ? 'Sertifikat dihapus.' : 'Certificate deleted.');
  };

  const initials = (userProfile.name || 'User')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none';
  const labelClass = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* Toast */}
      {savedToast && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Hero Profile Header Card */}
      <div className="rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
            {/* Avatar */}
            <div className="relative shrink-0 group">
              {userProfile.avatarDataUrl ? (
                <img
                  src={userProfile.avatarDataUrl}
                  alt={userProfile.name}
                  className="h-20 w-20 rounded-2xl object-cover border-2 border-[#12B8A6]/40 shadow-sm"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#10172A] dark:bg-[#12B8A6]/20 border-2 border-[#12B8A6]/35 text-white dark:text-[#21C7B7] text-2xl font-bold font-mono">
                  {initials}
                </div>
              )}
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#12B8A6] text-white shadow hover:bg-[#0fa192]"
                title={language === 'id' ? 'Ubah Foto Profil' : 'Change Photo'}
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[22px] font-bold tracking-tight text-[#172033] dark:text-white leading-tight truncate">
                  {userProfile.name}
                </h1>
                {userProfile.badgeId && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#12B8A6]/10 border border-[#12B8A6]/25 px-2 py-0.5 font-mono text-[11px] font-bold text-[#0d8b7d] dark:text-teal-300">
                    <BadgeCheck className="h-3 w-3" />
                    {userProfile.badgeId}
                  </span>
                )}
              </div>
              <p className="text-[13px] font-medium text-slate-700 dark:text-slate-300">
                {userProfile.title}
                {userProfile.department ? ` · ${userProfile.department}` : ''}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                {userProfile.company && (
                  <span className="inline-flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5" />
                    {userProfile.company}
                  </span>
                )}
                {userProfile.facility && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {userProfile.facility}
                  </span>
                )}
                {userProfile.email && (
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Mail className="h-3.5 w-3.5" />
                    {userProfile.email}
                  </span>
                )}
                {userProfile.phone && (
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="h-3.5 w-3.5" />
                    {userProfile.phone}
                  </span>
                )}
              </div>
              {userProfile.avatarDataUrl && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  className="text-[11px] text-rose-500 hover:underline pt-0.5"
                >
                  {language === 'id' ? 'Hapus foto' : 'Remove photo'}
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => exportCertificatesToCSV(certificates, userProfile.name)}
              disabled={certificates.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{language === 'id' ? 'Export Sertifikat' : 'Export CSV'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('certificates');
                setEditingCert(null);
                setIsCertModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0fa192] shadow-xs"
            >
              <Plus className="h-4 w-4" />
              <span>{language === 'id' ? 'Tambah Sertifikat' : 'Add Certificate'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Certificate Validity KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('certificates');
            setValidityFilter('ALL');
          }}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-teal-400 transition-colors"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <span>{language === 'id' ? 'Total Sertifikat' : 'Total Certificates'}</span>
            <Award className="h-4 w-4 text-teal-500" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 dark:text-white">
            {certMetrics.total}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('certificates');
            setValidityFilter('valid');
          }}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-emerald-400 transition-colors"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <span>{language === 'id' ? 'Aktif / Valid' : 'Valid / Active'}</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
            {certMetrics.valid + certMetrics.lifetime}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('certificates');
            setValidityFilter('expiring');
          }}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-amber-400 transition-colors"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            <span>{language === 'id' ? 'Segera Berakhir' : 'Expiring Soon'}</span>
            <Clock className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
            {certMetrics.expiring}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('certificates');
            setValidityFilter('expired');
          }}
          className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 hover:border-rose-400 transition-colors"
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            <span>{language === 'id' ? 'Kedaluwarsa' : 'Expired'}</span>
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-rose-600 dark:text-rose-400">
            {certMetrics.expired}
          </div>
        </button>
      </div>

      {/* Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('identity')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'identity'
              ? 'bg-[#12B8A6] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <UserCircle2 className="h-3.5 w-3.5" />
          <span>{language === 'id' ? 'Identitas Lengkap' : 'Full Identity'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('certificates')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
            activeTab === 'certificates'
              ? 'bg-[#12B8A6] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Award className="h-3.5 w-3.5" />
          <span>
            {language === 'id' ? 'Sertifikat & Masa Berlaku' : 'Certificates & Validity'} (
            {certificates.length})
          </span>
        </button>
      </div>

      {/* TAB 1: FULL IDENTITY */}
      {activeTab === 'identity' && (
        <form onSubmit={handleSaveIdentity} className="space-y-4">
          {/* Employment & Role Info */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <Building2 className="h-4 w-4 text-teal-600" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'id' ? 'Informasi Pekerjaan & Organisasi' : 'Employment & Organization'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Nama Lengkap & Gelar *' : 'Full Name & Title *'}
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => handleFieldChange('name', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Jabatan / Posisi Kerja *' : 'Job Title / Position *'}
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => handleFieldChange('title', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Departemen / Divisi' : 'Department / Division'}
                </label>
                <input
                  type="text"
                  value={form.department || ''}
                  onChange={(e) => handleFieldChange('department', e.target.value)}
                  placeholder="e.g. Laboratory & Production Chemistry"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Perusahaan / Kontraktor' : 'Company / Contractor'}
                </label>
                <input
                  type="text"
                  value={form.company}
                  onChange={(e) => handleFieldChange('company', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Fasilitas / Lapangan Operasi' : 'Facility / Site'}
                </label>
                <input
                  type="text"
                  value={form.facility}
                  onChange={(e) => handleFieldChange('facility', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Badge / Employee ID' : 'Badge / Employee ID'}
                </label>
                <input
                  type="text"
                  value={form.badgeId}
                  onChange={(e) => handleFieldChange('badgeId', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Status Kepegawaian' : 'Employment Type'}
                </label>
                <select
                  value={form.employeeType || ''}
                  onChange={(e) => handleFieldChange('employeeType', e.target.value)}
                  className={inputClass}
                >
                  <option value="">-- {language === 'id' ? 'Pilih' : 'Select'} --</option>
                  <option value="Permanent">Permanent</option>
                  <option value="Contract">Contract</option>
                  <option value="Rotation / Offshore">Rotation / Offshore</option>
                  <option value="Consultant">Consultant</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Tanggal Bergabung' : 'Join Date'}
                </label>
                <input
                  type="date"
                  value={form.joinDate || ''}
                  onChange={(e) => handleFieldChange('joinDate', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Pola Roster / Kerja' : 'Roster Pattern'}
                </label>
                <input
                  type="text"
                  value={form.rosterPattern || ''}
                  onChange={(e) => handleFieldChange('rosterPattern', e.target.value)}
                  placeholder="e.g. 14/14, 28/28, 5/2"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Lokasi Kerja' : 'Work Location'}
                </label>
                <input
                  type="text"
                  value={form.workLocation || ''}
                  onChange={(e) => handleFieldChange('workLocation', e.target.value)}
                  placeholder="e.g. Offshore / Onshore / Balikpapan"
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>
                  {language === 'id' ? 'Atasan Langsung / Supervisor' : 'Direct Supervisor'}
                </label>
                <input
                  type="text"
                  value={form.supervisorName || ''}
                  onChange={(e) => handleFieldChange('supervisorName', e.target.value)}
                  placeholder="e.g. Production Operations Superintendent"
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Personal & Contact Info */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <UserCircle2 className="h-4 w-4 text-teal-600" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'id' ? 'Data Pribadi & Kontak' : 'Personal & Contact Details'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Email Kerja' : 'Work Email'}
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => handleFieldChange('email', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Nomor Telepon / WhatsApp' : 'Phone / WhatsApp'}
                </label>
                <input
                  type="tel"
                  value={form.phone || ''}
                  onChange={(e) => handleFieldChange('phone', e.target.value)}
                  placeholder="e.g. +62 812 xxxx xxxx"
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Tanggal Lahir' : 'Date of Birth'}
                </label>
                <input
                  type="date"
                  value={form.dateOfBirth || ''}
                  onChange={(e) => handleFieldChange('dateOfBirth', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'NIK / KTP / Passport' : 'National ID / Passport'}
                </label>
                <input
                  type="text"
                  value={form.nationalIdNo || ''}
                  onChange={(e) => handleFieldChange('nationalIdNo', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Kewarganegaraan' : 'Nationality'}
                </label>
                <input
                  type="text"
                  value={form.nationality || ''}
                  onChange={(e) => handleFieldChange('nationality', e.target.value)}
                  placeholder="e.g. Indonesia"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Golongan Darah' : 'Blood Type'}
                </label>
                <select
                  value={form.bloodType || ''}
                  onChange={(e) => handleFieldChange('bloodType', e.target.value)}
                  className={inputClass}
                >
                  <option value="">-- {language === 'id' ? 'Pilih' : 'Select'} --</option>
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelClass}>
                  {language === 'id' ? 'Alamat Domisili' : 'Address'}
                </label>
                <input
                  type="text"
                  value={form.address || ''}
                  onChange={(e) => handleFieldChange('address', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className={labelClass}>
                  {language === 'id' ? 'Ringkasan Kompetensi / Catatan Profil' : 'Bio / Key Competencies'}
                </label>
                <textarea
                  rows={2}
                  value={form.bio || ''}
                  onChange={(e) => handleFieldChange('bio', e.target.value)}
                  placeholder={
                    language === 'id'
                      ? 'Contoh: Spesialis analisis produksi migas, ISO/IEC 17025, manajemen kualitas laboratorium...'
                      : 'e.g. Production chemistry & laboratory analysis specialist, ISO/IEC 17025...'
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Emergency Contact */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <ShieldAlert className="h-4 w-4 text-rose-500" />
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'id' ? 'Kontak Darurat (Emergency Contact)' : 'Emergency Contact'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Nama Kontak Darurat' : 'Contact Name'}
                </label>
                <input
                  type="text"
                  value={form.emergencyContactName || ''}
                  onChange={(e) => handleFieldChange('emergencyContactName', e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Hubungan' : 'Relationship'}
                </label>
                <input
                  type="text"
                  value={form.emergencyContactRelation || ''}
                  onChange={(e) => handleFieldChange('emergencyContactRelation', e.target.value)}
                  placeholder="e.g. Spouse, Parent, Sibling"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>
                  {language === 'id' ? 'Nomor Telepon Darurat' : 'Emergency Phone'}
                </label>
                <input
                  type="tel"
                  value={form.emergencyContactPhone || ''}
                  onChange={(e) => handleFieldChange('emergencyContactPhone', e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setForm(userProfile)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {language === 'id' ? 'Reset Perubahan' : 'Discard Changes'}
            </button>
            <button
              type="submit"
              disabled={isSavingProfile}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0fa192] disabled:opacity-50 shadow-xs"
            >
              <Check className="h-3.5 w-3.5" />
              <span>
                {isSavingProfile
                  ? language === 'id'
                    ? 'Menyimpan...'
                    : 'Saving...'
                  : language === 'id'
                  ? 'Simpan Profil Identitas'
                  : 'Save Identity Profile'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: CERTIFICATES & VALIDITY */}
      {activeTab === 'certificates' && (
        <div className="space-y-4">
          {/* Filter bar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={certSearch}
                onChange={(e) => setCertSearch(e.target.value)}
                placeholder={
                  language === 'id'
                    ? 'Cari nama sertifikat, nomor, penerbit...'
                    : 'Search certificate name, number, issuer...'
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">
                {language === 'id' ? 'Semua Kategori' : 'All Categories'}
              </option>
              {CERTIFICATE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={validityFilter}
              onChange={(e) => setValidityFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              <option value="ALL">
                {language === 'id' ? 'Semua Status' : 'All Validity'}
              </option>
              <option value="valid">Valid</option>
              <option value="expiring">
                {language === 'id' ? 'Segera Berakhir' : 'Expiring Soon'}
              </option>
              <option value="expired">
                {language === 'id' ? 'Kedaluwarsa' : 'Expired'}
              </option>
              <option value="lifetime">
                {language === 'id' ? 'Seumur Hidup' : 'Lifetime'}
              </option>
            </select>

            {(certSearch || categoryFilter !== 'ALL' || validityFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setCertSearch('');
                  setCategoryFilter('ALL');
                  setValidityFilter('ALL');
                }}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-teal-600"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Certificates Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[820px]">
                <thead className="bg-teal-700 text-white text-[11px] font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-4">
                      {language === 'id' ? 'Sertifikat & Nomor' : 'Certificate & No.'}
                    </th>
                    <th className="py-3 px-4">
                      {language === 'id' ? 'Kategori' : 'Category'}
                    </th>
                    <th className="py-3 px-4">
                      {language === 'id' ? 'Penerbit' : 'Issuer'}
                    </th>
                    <th className="py-3 px-4">
                      {language === 'id' ? 'Tgl Terbit' : 'Issue Date'}
                    </th>
                    <th className="py-3 px-4">
                      {language === 'id' ? 'Berlaku Hingga' : 'Valid Until'}
                    </th>
                    <th className="py-3 px-4">
                      {language === 'id' ? 'Status' : 'Status'}
                    </th>
                    <th className="py-3 px-4 text-right">
                      {language === 'id' ? 'Aksi' : 'Actions'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredCerts.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-14 text-center">
                        <Award className="h-9 w-9 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                          {certificates.length === 0
                            ? language === 'id'
                              ? 'Belum ada sertifikat tercatat'
                              : 'No certificates recorded yet'
                            : language === 'id'
                            ? 'Tidak ada sertifikat yang cocok'
                            : 'No matching certificates'}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          {language === 'id'
                            ? 'Tambahkan sertifikat seperti BOSIET, H2S, MCU, BNSP, atau ISO 17025 untuk memantau masa berlakunya.'
                            : 'Add safety, offshore, medical, or laboratory certificates to track expiration dates.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredCerts.map(({ cert, validity }) => (
                      <tr
                        key={cert.id}
                        className="hover:bg-teal-50/30 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {cert.name}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {cert.certificateNo || '-'}
                            {cert.attachmentName && (
                              <span className="ml-2 inline-flex items-center gap-0.5 text-teal-600 dark:text-teal-400">
                                <FileText className="h-3 w-3" />
                                File
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {cert.category}
                        </td>
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-200">
                          {cert.issuer}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {cert.issueDate}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="font-mono text-[11px] font-semibold text-slate-900 dark:text-white flex items-center gap-1">
                            <Calendar className="h-3 w-3 text-slate-400" />
                            <span>{cert.isLifetime ? 'LIFETIME' : cert.expiryDate || '-'}</span>
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {language === 'id' ? validity.countdownId : validity.countdownEn}
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${validity.badgeClasses}`}
                          >
                            {language === 'id' ? validity.labelId : validity.labelEn}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            {cert.attachmentDataUrl && (
                              <button
                                type="button"
                                onClick={() => setPreviewCert(cert)}
                                className="rounded p-1 text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-slate-800"
                                title={language === 'id' ? 'Lihat Lampiran' : 'View Attachment'}
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCert(cert);
                                setIsCertModalOpen(true);
                              }}
                              className="rounded p-1 text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-slate-800"
                              title="Edit"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingCertId(cert.id)}
                              className="rounded p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                              title={language === 'id' ? 'Hapus' : 'Delete'}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Certificate Add / Edit Modal */}
      <CertificateModal
        isOpen={isCertModalOpen}
        onClose={() => {
          setIsCertModalOpen(false);
          setEditingCert(null);
        }}
        editingCert={editingCert}
        language={language}
        onSave={handleSaveCertificate}
      />

      {/* Attachment Preview Modal */}
      {previewCert && previewCert.attachmentDataUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {previewCert.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {previewCert.attachmentName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewCert.attachmentDataUrl}
                  download={previewCert.attachmentName || 'certificate'}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{language === 'id' ? 'Unduh' : 'Download'}</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewCert(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-slate-100 dark:bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-auto">
              {previewCert.attachmentType?.startsWith('image/') ? (
                <img
                  src={previewCert.attachmentDataUrl}
                  alt={previewCert.name}
                  className="max-h-[68vh] w-auto rounded-lg shadow"
                />
              ) : (
                <iframe
                  src={previewCert.attachmentDataUrl}
                  title={previewCert.name}
                  className="w-full h-[68vh] rounded-lg border border-slate-200 dark:border-slate-800 bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deletingCertId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              {language === 'id' ? 'Hapus Sertifikat?' : 'Delete Certificate?'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {language === 'id'
                ? 'Sertifikat dan lampirannya akan dihapus permanen dari profil Anda.'
                : 'This certificate and its attachment will be permanently removed from your profile.'}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingCertId(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300"
              >
                {language === 'id' ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => handleDeleteCertificate(deletingCertId)}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                {language === 'id' ? 'Hapus' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
