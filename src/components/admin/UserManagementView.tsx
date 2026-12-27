import React, { useMemo, useState } from 'react';
import {
  Users,
  Shield,
  Plus,
  Edit3,
  Trash2,
  Info,
  X,
  Search,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { CustomRoleRecord, DirectoryUserRecord } from '../../types';

const PERMISSION_GROUPS: { group: string; items: { key: string; label: string }[] }[] = [
  {
    group: 'Laboratory Management',
    items: [
      { key: 'lims.samples.manage', label: 'Manage Samples & Receiving' },
      { key: 'lims.requests.manage', label: 'Manage Test Requests' },
      { key: 'lims.results.enter', label: 'Enter Analytical Results' },
      { key: 'lims.results.approve', label: 'Review & Approve Results' },
      { key: 'lims.qc.manage', label: 'Manage QC & Release Batches' },
      { key: 'lims.coa.issue', label: 'Issue Certificate of Analysis' },
    ],
  },
  {
    group: 'Laboratory Resources',
    items: [
      { key: 'resources.equipment.manage', label: 'Manage Equipment & Instruments' },
      { key: 'resources.calibration.manage', label: 'Manage Calibration Records' },
      { key: 'resources.chemicals.manage', label: 'Manage Chemicals & Reagents' },
    ],
  },
  {
    group: 'Quality & Compliance',
    items: [
      { key: 'qms.manage', label: 'Manage QMS Audits & Risks' },
      { key: 'docs.approve', label: 'Approve Controlled Documents' },
      { key: 'capa.manage', label: 'Manage Deviation & CAPA' },
      { key: 'audit.view', label: 'View Audit Trail' },
    ],
  },
  {
    group: 'System Administration',
    items: [
      { key: 'admin.org.manage', label: 'Manage Organization & Sites' },
      { key: 'admin.users.manage', label: 'Manage Users & Roles' },
      { key: 'admin.builders.manage', label: 'Configure Forms, Workflows & Dashboards' },
    ],
  },
];

const userStatusBadge = (status: DirectoryUserRecord['status']) => {
  switch (status) {
    case 'Active':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800';
    case 'Invited':
      return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-800';
    default:
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800';
  }
};

export const UserManagementView: React.FC = () => {
  const {
    directoryUsers,
    saveDirectoryUser,
    deleteDirectoryUser,
    customRoles,
    saveCustomRole,
    deleteCustomRole,
    orgSites,
    userProfile,
    language,
    appendLimsAuditLog,
  } = useApp();

  const [tab, setTab] = useState<'users' | 'roles'>('users');
  const [search, setSearch] = useState('');

  // User modal state
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<DirectoryUserRecord | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [roleId, setRoleId] = useState('');
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [status, setStatus] = useState<DirectoryUserRecord['status']>('Active');
  const [userError, setUserError] = useState('');

  // Role modal state
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<CustomRoleRecord | null>(null);
  const [roleName, setRoleName] = useState('');
  const [roleDesc, setRoleDesc] = useState('');
  const [rolePerms, setRolePerms] = useState<string[]>([]);
  const [roleError, setRoleError] = useState('');

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return directoryUsers;
    return directoryUsers.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.title.toLowerCase().includes(q)
    );
  }, [directoryUsers, search]);

  const getRoleName = (id: string) => customRoles.find((r) => r.id === id)?.name || 'Unassigned';

  const openCreateUser = () => {
    setEditingUser(null);
    setFullName('');
    setEmail('');
    setTitle('');
    setRoleId(customRoles[0]?.id || '');
    setSiteIds([]);
    setStatus('Invited');
    setUserError('');
    setUserModalOpen(true);
  };

  const openEditUser = (u: DirectoryUserRecord) => {
    setEditingUser(u);
    setFullName(u.fullName);
    setEmail(u.email);
    setTitle(u.title);
    setRoleId(u.roleId);
    setSiteIds(u.siteIds || []);
    setStatus(u.status);
    setUserError('');
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      setUserError(language === 'id' ? 'Nama lengkap dan email wajib diisi.' : 'Full name and email are required.');
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const dup = directoryUsers.find(
      (u) => u.email.toLowerCase() === normalizedEmail && u.id !== editingUser?.id
    );
    if (dup) {
      setUserError(language === 'id' ? 'Email sudah terdaftar dalam direktori.' : 'Email already exists in directory.');
      return;
    }

    const now = new Date().toISOString();
    const rec: DirectoryUserRecord = {
      id: editingUser?.id || `USR-${Date.now()}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      fullName: fullName.trim(),
      email: normalizedEmail,
      title: title.trim() || 'Team Member',
      roleId,
      siteIds,
      status,
      lastAccessNote: editingUser?.lastAccessNote,
      createdAt: editingUser?.createdAt || now,
      updatedAt: now,
    };
    await saveDirectoryUser(rec);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'directory_user',
      entityId: rec.id,
      entityLabel: `${rec.fullName} <${rec.email}>`,
      action: editingUser ? 'Updated Directory User' : 'Added Directory User',
      actor: userProfile.name || 'Admin',
      actorEmail: userProfile.email,
      previousState: editingUser?.status,
      newState: rec.status,
      details: `Role: ${getRoleName(rec.roleId)}, Sites assigned: ${rec.siteIds.length}.`,
    });
    setUserModalOpen(false);
  };

  const handleDeleteUser = async (u: DirectoryUserRecord) => {
    await deleteDirectoryUser(u.id);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'directory_user',
      entityId: u.id,
      entityLabel: `${u.fullName} <${u.email}>`,
      action: 'Removed Directory User',
      actor: userProfile.name || 'Admin',
      actorEmail: userProfile.email,
      previousState: u.status,
      details: 'Deleted from local user directory.',
    });
  };

  const openCreateRole = () => {
    setEditingRole(null);
    setRoleName('');
    setRoleDesc('');
    setRolePerms([]);
    setRoleError('');
    setRoleModalOpen(true);
  };

  const openEditRole = (r: CustomRoleRecord) => {
    setEditingRole(r);
    setRoleName(r.name);
    setRoleDesc(r.description);
    setRolePerms([...r.permissions]);
    setRoleError('');
    setRoleModalOpen(true);
  };

  const togglePerm = (key: string) => {
    setRolePerms((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleName.trim()) {
      setRoleError(language === 'id' ? 'Nama peran wajib diisi.' : 'Role name is required.');
      return;
    }
    const now = new Date().toISOString();
    const rec: CustomRoleRecord = {
      id: editingRole?.id || `ROLE-${Date.now()}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      name: roleName.trim(),
      description: roleDesc.trim(),
      permissions: rolePerms,
      isSystem: editingRole?.isSystem,
      createdAt: editingRole?.createdAt || now,
      updatedAt: now,
    };
    await saveCustomRole(rec);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'custom_role',
      entityId: rec.id,
      entityLabel: rec.name,
      action: editingRole ? 'Updated Custom Role' : 'Created Custom Role',
      actor: userProfile.name || 'Admin',
      actorEmail: userProfile.email,
      details: `${rec.permissions.length} permission keys configured.`,
    });
    setRoleModalOpen(false);
  };

  const handleDeleteRole = async (r: CustomRoleRecord) => {
    await deleteCustomRole(r.id);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'custom_role',
      entityId: r.id,
      entityLabel: r.name,
      action: 'Deleted Custom Role',
      actor: userProfile.name || 'Admin',
      actorEmail: userProfile.email,
      details: 'Removed custom role from local RBAC catalog.',
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-[#0F766E]/10 text-[#0F766E] dark:text-[#21C7B7] flex items-center justify-center">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#172033] dark:text-white tracking-tight">
              {language === 'id' ? 'Manajemen Pengguna & Peran' : 'User Management & Roles'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'id'
                ? 'Direktori pengguna lokal, status siklus hidup, penugasan multi-site, dan perancang peran RBAC kustom.'
                : 'Local user directory, lifecycle statuses, multi-site assignments, and custom RBAC role builder.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={tab === 'users' ? openCreateUser : openCreateRole}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] hover:bg-[#0D6660] text-white px-4 py-2 text-sm font-semibold shadow-xs"
        >
          <Plus className="h-4 w-4" />
          {tab === 'users'
            ? language === 'id'
              ? 'Tambah Pengguna'
              : 'Add User'
            : language === 'id'
            ? 'Buat Peran Kustom'
            : 'Create Role'}
        </button>
      </div>

      {/* Honest client-side RBAC notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          {language === 'id'
            ? 'Mode Pratinjau Lokal: Direktori pengguna dan matriks izin RBAC ini tersimpan lokal di IndexedDB browser untuk persiapan skema. Penegakan autentikasi & otorisasi penuh memerlukan backend server-side.'
            : 'Local Preview Mode: This user directory and RBAC permission matrix are persisted locally in browser IndexedDB. Full authentication and server-enforced access control require connecting a server-side auth backend.'}
        </span>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-[#E5EAF0] dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 ${
            tab === 'users'
              ? 'border-[#0F766E] text-[#0F766E] dark:text-[#21C7B7]'
              : 'border-transparent text-slate-500'
          }`}
        >
          <Users className="h-4 w-4" />
          {language === 'id' ? 'Pengguna' : 'Users'} ({directoryUsers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('roles')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 ${
            tab === 'roles'
              ? 'border-[#0F766E] text-[#0F766E] dark:text-[#21C7B7]'
              : 'border-transparent text-slate-500'
          }`}
        >
          <Shield className="h-4 w-4" />
          {language === 'id' ? 'Peran & Izin (RBAC)' : 'Roles & Permissions'} ({customRoles.length})
        </button>
      </div>

      {tab === 'users' && (
        <div className="space-y-3">
          <div className="relative max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={language === 'id' ? 'Cari nama, email, atau jabatan...' : 'Search name, email, or title...'}
              className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] pl-9 pr-3 py-2 text-sm"
            />
          </div>

          {filteredUsers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11192C] p-10 text-center">
              <Users className="h-9 w-9 mx-auto text-slate-400 mb-3" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {language === 'id' ? 'Belum ada pengguna ditambahkan' : 'No directory users added yet'}
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                {language === 'id'
                  ? 'WorkHub tidak memuat akun pengguna palsu. Tambahkan anggota tim yang sebenarnya.'
                  : 'WorkHub does not pre-seed fake user accounts. Add your actual team members.'}
              </p>
              <button
                type="button"
                onClick={openCreateUser}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                {language === 'id' ? 'Tambah Pengguna Pertama' : 'Add First User'}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C]">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#E5EAF0] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-left text-slate-500">
                    <th className="px-4 py-3 font-semibold">User</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Assigned Sites</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800 dark:text-slate-100">{u.fullName}</div>
                        <div className="text-[11px] text-slate-500 font-mono">{u.email}</div>
                        <div className="text-[11px] text-slate-400">{u.title}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-200">
                        {getRoleName(u.roleId)}
                      </td>
                      <td className="px-4 py-3 text-slate-500">
                        {u.siteIds.length === 0
                          ? '—'
                          : u.siteIds
                              .map((sid) => orgSites.find((s) => s.id === sid)?.code || sid)
                              .join(', ')}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${userStatusBadge(u.status)}`}>
                          {u.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditUser(u)}
                          className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'roles' && (
        <div>
          {customRoles.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11192C] p-10 text-center">
              <Shield className="h-9 w-9 mx-auto text-slate-400 mb-3" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {language === 'id' ? 'Belum ada peran RBAC dibuat' : 'No custom roles defined yet'}
              </p>
              <button
                type="button"
                onClick={openCreateRole}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                {language === 'id' ? 'Buat Peran Pertama' : 'Create First Role'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {customRoles.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-sm font-bold text-[#172033] dark:text-white">{r.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{r.description || '—'}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => openEditRole(r)} className="p-1.5 text-slate-500 hover:text-slate-800">
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button type="button" onClick={() => handleDeleteRole(r)} className="p-1.5 text-slate-400 hover:text-rose-600">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-[11px] font-semibold text-[#0F766E] dark:text-[#21C7B7]">
                    {r.permissions.length} permissions enabled
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {r.permissions.slice(0, 8).map((p) => (
                      <span
                        key={p}
                        className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-600 dark:text-slate-300"
                      >
                        {p}
                      </span>
                    ))}
                    {r.permissions.length > 8 && (
                      <span className="text-[10px] text-slate-400 px-1">+{r.permissions.length - 8} more</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* User Modal */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/60 p-4">
          <div className="w-full max-w-lg rounded-xl border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5">
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                {editingUser ? 'Edit User' : 'Add Directory User'}
              </h2>
              <button type="button" onClick={() => setUserModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="p-5 space-y-3.5">
              {userError && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">{userError}</div>}
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Full Name *</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Email *</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Job Title</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Role</label>
                  <select
                    value={roleId}
                    onChange={(e) => setRoleId(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {customRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as DirectoryUserRecord['status'])}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    <option value="Invited">Invited</option>
                    <option value="Active">Active</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
              </div>
              {orgSites.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">Assign Sites</label>
                  <div className="flex flex-wrap gap-2">
                    {orgSites.map((s) => (
                      <label key={s.id} className="inline-flex items-center gap-1.5 text-xs rounded border border-slate-200 dark:border-slate-700 px-2 py-1">
                        <input
                          type="checkbox"
                          checked={siteIds.includes(s.id)}
                          onChange={() =>
                            setSiteIds((prev) =>
                              prev.includes(s.id) ? prev.filter((id) => id !== s.id) : [...prev, s.id]
                            )
                          }
                        />
                        {s.code} ({s.name})
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setUserModalOpen(false)} className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm">
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white">
                  Save User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Role Modal */}
      {roleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/60 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5">
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                {editingRole ? 'Edit Custom Role' : 'Create Custom Role'}
              </h2>
              <button type="button" onClick={() => setRoleModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveRole} className="p-5 space-y-4">
              {roleError && <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">{roleError}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Role Name *</label>
                  <input
                    type="text"
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                    placeholder="e.g. Lab Manager"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Description</label>
                  <input
                    type="text"
                    value={roleDesc}
                    onChange={(e) => setRoleDesc(e.target.value)}
                    placeholder="Short responsibility summary"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="space-y-3">
                {PERMISSION_GROUPS.map((pg) => (
                  <div key={pg.group} className="rounded-lg border border-slate-200 dark:border-slate-700 p-3">
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-2">{pg.group}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {pg.items.map((perm) => (
                        <label key={perm.key} className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={rolePerms.includes(perm.key)}
                            onChange={() => togglePerm(perm.key)}
                          />
                          <span>{perm.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setRoleModalOpen(false)} className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm">
                  Cancel
                </button>
                <button type="submit" className="rounded-lg bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white">
                  Save Role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
