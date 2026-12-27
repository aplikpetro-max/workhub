import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  Edit2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { TestCatalogItem, TestRequestCategory } from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import {
  TEST_REQUEST_CATEGORIES,
  buildCatalogItemsFromExistingLabData,
  generateCatalogCode,
} from './testRequestHelpers';

interface TestCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  canManage: boolean;
}

export const TestCatalogModal: React.FC<TestCatalogModalProps> = ({
  isOpen,
  onClose,
  canManage,
}) => {
  const {
    language,
    testCatalog,
    labTemplates,
    samplingPoints,
    userProfile,
    saveTestCatalogItem,
    saveManyTestCatalogItems,
    deleteTestCatalogItem,
  } = useApp();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState<TestRequestCategory>('Chemical');
  const [method, setMethod] = useState('');
  const [unit, setUnit] = useState('');
  const [minSpec, setMinSpec] = useState('');
  const [maxSpec, setMaxSpec] = useState('');
  const [tat, setTat] = useState('');
  const [active, setActive] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const filtered = useMemo(() => {
    return testCatalog.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          (item.method || '').toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [testCatalog, search, categoryFilter]);

  if (!isOpen) return null;

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2800);
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCode('');
    setCategory('Chemical');
    setMethod('');
    setUnit('');
    setMinSpec('');
    setMaxSpec('');
    setTat('');
    setActive(true);
  };

  const startEdit = (item: TestCatalogItem) => {
    setEditingId(item.id);
    setName(item.name);
    setCode(item.code);
    setCategory(item.category);
    setMethod(item.method || '');
    setUnit(item.unit);
    setMinSpec(item.minSpec !== undefined ? String(item.minSpec) : '');
    setMaxSpec(item.maxSpec !== undefined ? String(item.maxSpec) : '');
    setTat(item.turnaroundHours !== undefined ? String(item.turnaroundHours) : '');
    setActive(item.active);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !name.trim()) return;
    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const existing = editingId ? testCatalog.find((c) => c.id === editingId) : undefined;
      const item: TestCatalogItem = {
        id:
          editingId ||
          `TCAT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        organizationId: existing?.organizationId || DEFAULT_ORGANIZATION_ID,
        siteId: existing?.siteId || userProfile?.facility || 'default-site',
        code: (code.trim() || generateCatalogCode(name)).toUpperCase(),
        name: name.trim(),
        category,
        method: method.trim() || undefined,
        unit: unit.trim() || '-',
        minSpec: minSpec.trim() !== '' && !Number.isNaN(Number(minSpec)) ? Number(minSpec) : undefined,
        maxSpec: maxSpec.trim() !== '' && !Number.isNaN(Number(maxSpec)) ? Number(maxSpec) : undefined,
        turnaroundHours: tat.trim() !== '' && !Number.isNaN(Number(tat)) ? Number(tat) : undefined,
        active,
        source: existing?.source || 'Manual',
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      await saveTestCatalogItem(item);
      resetForm();
      flash(
        language === 'id'
          ? `Parameter "${item.name}" disimpan ke Test Catalog.`
          : `Parameter "${item.name}" saved to Test Catalog.`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleImportFromLab = async () => {
    if (!canManage) return;
    setIsSaving(true);
    try {
      const additions = buildCatalogItemsFromExistingLabData(
        labTemplates,
        samplingPoints,
        testCatalog,
        DEFAULT_ORGANIZATION_ID,
        userProfile?.facility || 'default-site'
      );
      if (additions.length === 0) {
        flash(
          language === 'id'
            ? 'Semua parameter dari Lab Templates & Sampling Points sudah ada di Test Catalog.'
            : 'All parameters from Lab Templates & Sampling Points are already in the Test Catalog.'
        );
        return;
      }
      await saveManyTestCatalogItems(additions);
      flash(
        language === 'id'
          ? `${additions.length} parameter aktual berhasil diimpor ke Test Catalog.`
          : `Imported ${additions.length} existing lab parameters into Test Catalog.`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (item: TestCatalogItem) => {
    if (!canManage) return;
    await deleteTestCatalogItem(item.id);
    if (editingId === item.id) resetForm();
    flash(
      language === 'id'
        ? `Parameter "${item.name}" dihapus.`
        : `Parameter "${item.name}" deleted.`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
      <div className="flex w-full max-w-4xl max-h-[90vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#12B8A6]/15 text-[#12B8A6]">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                {language === 'id'
                  ? 'Test Catalog · Master Data Parameter Uji'
                  : 'Test Catalog · Parameter Master Data'}
              </h2>
              <p className="text-[11px] text-[#718096] dark:text-slate-400">
                {language === 'id'
                  ? 'Fondasi master data parameter uji terhubung ke Test Requests (IndexedDB: testCatalog).'
                  : 'Master data foundation for test parameters linked to Test Requests (IndexedDB: testCatalog).'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {feedback && (
            <div className="flex items-center gap-2 rounded-lg border border-[#16A085]/30 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs font-medium text-[#0F766E] dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Import Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA] dark:bg-slate-900/50 px-4 py-3">
            <div className="flex items-center gap-2 text-xs text-[#4A5568] dark:text-slate-300">
              <Database className="h-4 w-4 text-[#12B8A6] shrink-0" />
              <span>
                {language === 'id'
                  ? `Sumber data aktual tersedia: ${labTemplates.length} Lab Template & ${samplingPoints.length} Titik Sampling.`
                  : `Existing live sources available: ${labTemplates.length} Lab Templates & ${samplingPoints.length} Sampling Points.`}
              </span>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={handleImportFromLab}
                disabled={isSaving || (labTemplates.length === 0 && samplingPoints.length === 0)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#12B8A6]/40 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#21C7B7] hover:bg-[#12B8A6]/10 disabled:opacity-40 transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {language === 'id' ? 'Impor dari Data Lab' : 'Import from Lab Data'}
                </span>
              </button>
            )}
          </div>

          {/* Add/Edit Form */}
          {canManage ? (
            <form
              onSubmit={handleSave}
              className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-slate-900/40 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
                  {editingId
                    ? language === 'id'
                      ? 'Ubah Parameter'
                      : 'Edit Parameter'
                    : language === 'id'
                    ? 'Tambah Parameter Baru'
                    : 'Add New Parameter'}
                </h3>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs text-[#718096] hover:text-[#172033] dark:hover:text-white"
                  >
                    {language === 'id' ? 'Batal Edit' : 'Cancel Edit'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    {language === 'id' ? 'Nama Parameter *' : 'Parameter Name *'}
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Water Cut (BS&W)"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    {language === 'id' ? 'Kode' : 'Code'}
                  </label>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Auto"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    {language === 'id' ? 'Kategori' : 'Category'}
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as TestRequestCategory)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                  >
                    {TEST_REQUEST_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    {language === 'id' ? 'Metode Uji' : 'Test Method'}
                  </label>
                  <input
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    placeholder="e.g. ASTM D4007"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    {language === 'id' ? 'Satuan' : 'Unit'}
                  </label>
                  <input
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="e.g. %, ppm"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">
                    Min / Max Spec
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      step="any"
                      value={minSpec}
                      onChange={(e) => setMinSpec(e.target.value)}
                      placeholder="Min"
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                    />
                    <input
                      type="number"
                      step="any"
                      value={maxSpec}
                      onChange={(e) => setMaxSpec(e.target.value)}
                      placeholder="Max"
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <label className="block text-[11px] font-medium text-[#718096] mb-1">
                      TAT (hrs)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={tat}
                      onChange={(e) => setTat(e.target.value)}
                      placeholder="24"
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSaving || !name.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0ea393] disabled:opacity-40 transition-colors shrink-0 h-[31px]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{editingId ? (language === 'id' ? 'Simpan' : 'Update') : (language === 'id' ? 'Tambah' : 'Add')}</span>
                  </button>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#4A5568] dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="rounded border-slate-300 text-[#12B8A6] focus:ring-[#12B8A6]"
                />
                <span>{language === 'id' ? 'Aktif untuk dipilih di Test Requests' : 'Active for Test Request selection'}</span>
              </label>
            </form>
          ) : (
            <div className="rounded-lg border border-[#E5A52B]/30 bg-amber-50/70 dark:bg-amber-950/20 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              {language === 'id'
                ? 'Mode baca saja: peran aktif tidak memiliki izin lims.catalog.manage untuk mengubah Test Catalog.'
                : 'Read-only mode: the active role lacks lims.catalog.manage permission to modify the Test Catalog.'}
            </div>
          )}

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  language === 'id' ? 'Cari parameter, kode, metode...' : 'Search parameter, code, method...'
                }
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
            >
              <option value="ALL">{language === 'id' ? 'Semua Kategori' : 'All Categories'}</option>
              {TEST_REQUEST_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {/* Table */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 overflow-x-auto">
            {filtered.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#718096] dark:text-slate-400">
                <BookOpen className="mx-auto mb-2 h-6 w-6 opacity-40" />
                <p className="font-medium">
                  {testCatalog.length === 0
                    ? language === 'id'
                      ? 'Test Catalog masih kosong. Tambahkan parameter baru atau klik "Impor dari Data Lab".'
                      : 'Test Catalog is empty. Add parameters above or click "Import from Lab Data".'
                    : language === 'id'
                    ? 'Tidak ada parameter yang cocok dengan filter.'
                    : 'No parameters match your filter.'}
                </p>
              </div>
            ) : (
              <table className="w-full text-left text-xs min-w-[640px]">
                <thead className="bg-[#F5F7FA] dark:bg-slate-900/70 text-[11px] uppercase tracking-wider text-[#718096]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Code</th>
                    <th className="px-3.5 py-2.5 font-semibold">Parameter</th>
                    <th className="px-3.5 py-2.5 font-semibold">Category</th>
                    <th className="px-3.5 py-2.5 font-semibold">Method</th>
                    <th className="px-3.5 py-2.5 font-semibold">Unit / Spec</th>
                    <th className="px-3.5 py-2.5 font-semibold">Source</th>
                    {canManage && <th className="px-3.5 py-2.5 text-right font-semibold">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40">
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-[#172033] dark:text-slate-200">
                        {item.code}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <span className="font-medium text-[#172033] dark:text-white">
                          {item.name}
                        </span>
                        {!item.active && (
                          <span className="ml-2 rounded bg-slate-200 dark:bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-600 dark:text-slate-300">
                            Inactive
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-[#718096] dark:text-slate-300">
                        {item.category}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-[#718096] dark:text-slate-300">
                        {item.method || '-'}
                      </td>
                      <td className="px-3.5 py-2.5 text-[#718096] dark:text-slate-300">
                        {item.unit}
                        {(item.minSpec !== undefined || item.maxSpec !== undefined) && (
                          <span className="ml-1.5 font-mono text-[10px]">
                            ({item.minSpec ?? '-'} – {item.maxSpec ?? '-'})
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 text-[11px] text-[#718096]">
                        {item.source || 'Manual'}
                      </td>
                      {canManage && (
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEdit(item)}
                            className="rounded p-1 text-[#718096] hover:bg-slate-100 hover:text-[#12B8A6] dark:hover:bg-slate-800 mr-1"
                            title="Edit"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            className="rounded p-1 text-[#718096] hover:bg-rose-50 hover:text-[#E05252] dark:hover:bg-rose-950/40"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
