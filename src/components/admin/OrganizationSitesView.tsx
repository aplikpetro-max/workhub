import React, { useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  Edit3,
  Trash2,
  Globe,
  Layers,
  X,
  ArrowUpRight,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { Language, OrgSiteRecord } from '../../types';

const typeBadge = (type: OrgSiteRecord['type']) => {
  switch (type) {
    case 'Organization':
      return 'bg-[#0F766E]/10 text-[#0F766E] border-[#0F766E]/25 dark:text-[#21C7B7]';
    case 'Site':
      return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-800';
    case 'Facility':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
};

export const OrganizationSitesView: React.FC = () => {
  const {
    orgSites,
    saveOrgSite,
    deleteOrgSite,
    userProfile,
    language,
    appendLimsAuditLog,
    setCurrentModule,
  } = useApp();

  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OrgSiteRecord | null>(null);
  const [formError, setFormError] = useState('');

  // Form states
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [type, setType] = useState<OrgSiteRecord['type']>('Site');
  const [parentId, setParentId] = useState('');
  const [timezone, setTimezone] = useState('Asia/Jakarta');
  const [defaultLanguage, setDefaultLanguage] = useState<Language>('id');
  const [numberingPrefix, setNumberingPrefix] = useState('WH');
  const [brandingTagline, setBrandingTagline] = useState('');
  const [address, setAddress] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [active, setActive] = useState(true);

  const filtered = useMemo(() => {
    if (typeFilter === 'ALL') return orgSites;
    return orgSites.filter((s) => s.type === typeFilter);
  }, [orgSites, typeFilter]);

  const counts = useMemo(
    () => ({
      organizations: orgSites.filter((s) => s.type === 'Organization').length,
      sites: orgSites.filter((s) => s.type === 'Site').length,
      facilities: orgSites.filter((s) => s.type === 'Facility').length,
      departments: orgSites.filter((s) => s.type === 'Department').length,
    }),
    [orgSites]
  );

  const openCreate = () => {
    setEditing(null);
    setCode('');
    setName('');
    setType(orgSites.length === 0 ? 'Organization' : 'Site');
    setParentId(orgSites[0]?.id || '');
    setTimezone('Asia/Jakarta');
    setDefaultLanguage(language);
    setNumberingPrefix('WH');
    setBrandingTagline('');
    setAddress('');
    setContactEmail('');
    setActive(true);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (rec: OrgSiteRecord) => {
    setEditing(rec);
    setCode(rec.code);
    setName(rec.name);
    setType(rec.type);
    setParentId(rec.parentId || '');
    setTimezone(rec.timezone);
    setDefaultLanguage(rec.defaultLanguage);
    setNumberingPrefix(rec.numberingPrefix);
    setBrandingTagline(rec.brandingTagline || '');
    setAddress(rec.address || '');
    setContactEmail(rec.contactEmail || '');
    setActive(rec.active);
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      setFormError(language === 'id' ? 'Kode dan nama entitas wajib diisi.' : 'Code and name are required.');
      return;
    }

    const now = new Date().toISOString();
    const record: OrgSiteRecord = {
      id: editing?.id || `ORG-${Date.now()}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      code: code.trim().toUpperCase(),
      name: name.trim(),
      type,
      parentId: parentId || undefined,
      timezone: timezone.trim() || 'Asia/Jakarta',
      defaultLanguage,
      numberingPrefix: numberingPrefix.trim().toUpperCase() || 'WH',
      brandingTagline: brandingTagline.trim() || undefined,
      address: address.trim() || undefined,
      contactEmail: contactEmail.trim() || undefined,
      active,
      createdAt: editing?.createdAt || now,
      updatedAt: now,
    };

    await saveOrgSite(record);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'org_site',
      entityId: record.id,
      entityLabel: `${record.code} · ${record.name}`,
      action: editing ? 'Updated Organization/Site' : 'Created Organization/Site',
      actor: userProfile.name || 'Admin',
      actorEmail: userProfile.email,
      previousState: editing ? `${editing.type} (${editing.active ? 'Active' : 'Inactive'})` : undefined,
      newState: `${record.type} (${record.active ? 'Active' : 'Inactive'})`,
      details: `Prefix: ${record.numberingPrefix}, TZ: ${record.timezone}, Lang: ${record.defaultLanguage}.`,
    });
    setModalOpen(false);
  };

  const handleDelete = async (rec: OrgSiteRecord) => {
    await deleteOrgSite(rec.id);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'org_site',
      entityId: rec.id,
      entityLabel: `${rec.code} · ${rec.name}`,
      action: 'Deleted Organization/Site',
      actor: userProfile.name || 'Admin',
      actorEmail: userProfile.email,
      previousState: rec.type,
      details: `Removed ${rec.type} entity from hierarchy.`,
    });
  };

  const getParentName = (id?: string) => {
    if (!id) return 'Root';
    const found = orgSites.find((s) => s.id === id);
    return found ? `${found.code} — ${found.name}` : '—';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-[#0F766E]/10 text-[#0F766E] dark:text-[#21C7B7] flex items-center justify-center">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#172033] dark:text-white tracking-tight">
              {language === 'id' ? 'Organisasi & Lokasi (Sites)' : 'Organization & Sites'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'id'
                ? 'Kelola hierarki organisasi, site, fasilitas, departemen, zona waktu, bahasa default, dan prefiks penomoran.'
                : 'Manage multi-site hierarchy, facilities, departments, timezones, default language, and document numbering prefixes.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] hover:bg-[#0D6660] text-white px-4 py-2 text-sm font-semibold shadow-xs"
        >
          <Plus className="h-4 w-4" />
          {language === 'id' ? 'Tambah Entitas' : 'Add Entity'}
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="text-xs font-medium text-slate-500">Organizations</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#172033] dark:text-white">{counts.organizations}</div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="text-xs font-medium text-slate-500">Sites</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#172033] dark:text-white">{counts.sites}</div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="text-xs font-medium text-slate-500">Facilities</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#172033] dark:text-white">{counts.facilities}</div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="text-xs font-medium text-slate-500">Departments</div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#172033] dark:text-white">{counts.departments}</div>
        </div>
      </div>

      {/* Module entitlement link */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[#0F766E]/20 bg-[#0F766E]/5 dark:bg-[#0F766E]/10 px-4 py-3">
        <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
          <ShieldCheck className="h-4 w-4 text-[#0F766E] dark:text-[#21C7B7] shrink-0 mt-0.5" />
          <span>
            {language === 'id'
              ? 'Lisensi & aktivasi modul per organisasi dikelola secara terpusat pada menu Module Configuration. Catatan saat ini tersimpan lokal di IndexedDB.'
              : 'Module entitlements and visibility are managed centrally in Module Configuration. Records are stored locally in IndexedDB.'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCurrentModule('module-configuration')}
          className="inline-flex items-center gap-1 shrink-0 rounded-lg border border-[#0F766E]/30 bg-white dark:bg-[#11192C] px-3 py-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#21C7B7] hover:bg-[#0F766E]/5"
        >
          <Layers className="h-3.5 w-3.5" />
          Module Configuration
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-1.5">
        {['ALL', 'Organization', 'Site', 'Facility', 'Department'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              typeFilter === t
                ? 'bg-[#0F766E] text-white'
                : 'bg-white dark:bg-[#11192C] border border-[#E5EAF0] dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            {t === 'ALL' ? (language === 'id' ? 'Semua' : 'All') : t}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11192C] p-10 text-center">
          <Building2 className="h-9 w-9 mx-auto text-slate-400 mb-3" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {language === 'id' ? 'Belum ada struktur organisasi atau site terdaftar' : 'No organizations or sites registered yet'}
          </p>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            {language === 'id'
              ? 'Tambahkan entitas Organization, Site, Facility, atau Department untuk mengonfigurasi profil platform.'
              : 'Add your first Organization, Site, Facility, or Department entity.'}
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            {language === 'id' ? 'Tambah Entitas Pertama' : 'Add First Entity'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#0F766E] dark:text-[#21C7B7]">{item.code}</span>
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${typeBadge(item.type)}`}>
                      {item.type}
                    </span>
                    {!item.active && (
                      <span className="rounded bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                        Inactive
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 text-sm font-bold text-[#172033] dark:text-white">{item.name}</h3>
                  {item.brandingTagline && (
                    <p className="text-xs text-slate-500 mt-0.5">{item.brandingTagline}</p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Edit"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    className="p-1.5 rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/30"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <span className="text-slate-400">Parent:</span> {getParentName(item.parentId)}
                </div>
                <div className="flex items-center gap-1">
                  <Globe className="h-3 w-3 text-slate-400" />
                  {item.timezone} · {item.defaultLanguage.toUpperCase()}
                </div>
                <div>
                  <span className="text-slate-400">Prefix:</span>{' '}
                  <span className="font-mono font-semibold">{item.numberingPrefix}</span>
                </div>
                <div className="flex items-center gap-1">
                  <CheckCircle2 className={`h-3 w-3 ${item.active ? 'text-emerald-500' : 'text-slate-400'}`} />
                  {item.active ? 'Active' : 'Inactive'}
                </div>
              </div>
              {(item.address || item.contactEmail) && (
                <div className="text-[11px] text-slate-500">
                  {item.address && <div>{item.address}</div>}
                  {item.contactEmail && <div className="font-mono">{item.contactEmail}</div>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/60 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5">
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                {editing ? 'Edit Organization / Site' : 'New Organization / Site'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Code *</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g. FPU-JKT"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm font-mono uppercase"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Name *</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. FPU Jangkrik Offshore"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Entity Type</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as OrgSiteRecord['type'])}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    <option value="Organization">Organization</option>
                    <option value="Site">Site</option>
                    <option value="Facility">Facility</option>
                    <option value="Department">Department</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Parent Entity</label>
                  <select
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    <option value="">None (Root)</option>
                    {orgSites
                      .filter((s) => s.id !== editing?.id)
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.code} — {s.name} ({s.type})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Timezone</label>
                  <input
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Default Language</label>
                  <select
                    value={defaultLanguage}
                    onChange={(e) => setDefaultLanguage(e.target.value as Language)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    <option value="id">Bahasa Indonesia (ID)</option>
                    <option value="en">English (EN)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Numbering Prefix</label>
                  <input
                    type="text"
                    value={numberingPrefix}
                    onChange={(e) => setNumberingPrefix(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm font-mono uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Branding Tagline</label>
                <input
                  type="text"
                  value={brandingTagline}
                  onChange={(e) => setBrandingTagline(e.target.value)}
                  placeholder="Optional subtitle shown on reports"
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Contact Email</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F766E]"
                />
                {language === 'id' ? 'Entitas Aktif' : 'Active Entity'}
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300"
                >
                  {language === 'id' ? 'Batal' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F766E] hover:bg-[#0D6660] px-4 py-2 text-sm font-semibold text-white"
                >
                  {language === 'id' ? 'Simpan' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
