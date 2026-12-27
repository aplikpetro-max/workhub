import React, { useState, useMemo, useRef } from 'react';
import {
  FlaskConical,
  Upload,
  FileSpreadsheet,
  Download,
  Plus,
  Search,
  Archive,
  Package,
  QrCode,
  AlertTriangle,
  AlertOctagon,
  CheckCircle2,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  Edit2,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MaterialInventoryRecord, MaterialStatus } from '../../types';
import {
  exportInventoryToCSV,
  exportInventoryToExcel,
  isRecordExpired,
  isRecordLowStock,
  isRecordWarning,
  parseInventoryCsv,
} from './inventoryHelpers';
import { MaterialEntryModal } from './MaterialEntryModal';
import { StorageCabinetsTab } from './StorageCabinetsTab';
import { StockOnHandTab } from './StockOnHandTab';
import { ManifestMttTab } from './ManifestMttTab';
import { QrBarcodeLabelsTab } from './QrBarcodeLabelsTab';

type InventoryTab = 'grid' | 'cabinets' | 'stock' | 'manifest' | 'labels';

export const MaterialInventoryView: React.FC = () => {
  const {
    materialInventory,
    manifests,
    sampleReceivings,
    saveMaterialInventory,
    saveManyMaterialInventory,
    deleteMaterialInventory,
    saveManifest,
    deleteManifest,
    userProfile,
  } = useApp();

  const [activeTab, setActiveTab] = useState<InventoryTab>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedFacility, setSelectedFacility] = useState<string>('ALL');
  const [selectedCabinet, setSelectedCabinet] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MaterialInventoryRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  // Unique facilities & cabinets
  const uniqueFacilities = useMemo(() => {
    const s = new Set<string>();
    materialInventory.forEach((item) => {
      if (item.fromLocation) s.add(item.fromLocation.trim());
      if (item.goToLocation) s.add(item.goToLocation.trim());
    });
    return Array.from(s).sort();
  }, [materialInventory]);

  const uniqueCabinets = useMemo(() => {
    const s = new Set<string>();
    materialInventory.forEach((item) => {
      if (item.cabinet) s.add(item.cabinet.trim());
    });
    return Array.from(s).sort();
  }, [materialInventory]);

  // KPI metrics
  const metrics = useMemo(() => {
    const total = materialInventory.length;
    const received = materialInventory.filter((i) => i.status === 'RECEIVED').length;
    const delivered = materialInventory.filter((i) => i.status === 'DELIVERED').length;
    const warning = materialInventory.filter(isRecordWarning).length;
    const expired = materialInventory.filter(isRecordExpired).length;
    const okCount = materialInventory.filter((i) => i.condition === 'OK').length;
    const qualityPct = total > 0 ? Math.round((okCount / total) * 100) : 100;

    const docNums = materialInventory
      .map((i) => parseInt(i.docNo, 10))
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => a - b);
    const rangeLabel =
      docNums.length > 0 ? `From No. ${docNums[0]} to ${docNums[docNums.length - 1]}` : 'Siap input data';

    return { total, received, delivered, warning, expired, qualityPct, rangeLabel };
  }, [materialInventory]);

  // Filtered rows
  const filteredItems = useMemo(() => {
    return materialInventory.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          item.material.toLowerCase().includes(q) ||
          item.docNo.toLowerCase().includes(q) ||
          item.attention.toLowerCase().includes(q) ||
          item.signBy.toLowerCase().includes(q) ||
          (item.cabinet && item.cabinet.toLowerCase().includes(q)) ||
          (item.remarks && item.remarks.toLowerCase().includes(q)) ||
          (item.mttNumber && item.mttNumber.toLowerCase().includes(q));
        if (!hit) return false;
      }
      if (selectedStatus !== 'ALL' && item.status !== selectedStatus) return false;
      if (
        selectedFacility !== 'ALL' &&
        item.fromLocation !== selectedFacility &&
        item.goToLocation !== selectedFacility
      ) {
        return false;
      }
      if (selectedCabinet !== 'ALL' && (item.cabinet || '') !== selectedCabinet) {
        return false;
      }
      return true;
    });
  }, [materialInventory, searchQuery, selectedStatus, selectedFacility, selectedCabinet]);

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const content = String(evt.target?.result || '');
      const imported = parseInventoryCsv(content, materialInventory);
      if (imported.length === 0) {
        showToast('CSV kosong atau kolom Material tidak ditemukan.');
        return;
      }
      await saveManyMaterialInventory(imported);
      showToast(`${imported.length} entri berhasil diimpor dari CSV.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleInlineStatusChange = async (
    item: MaterialInventoryRecord,
    newStatus: MaterialStatus
  ) => {
    await saveMaterialInventory({
      ...item,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredItems.length && filteredItems.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredItems.map((i) => i.id));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedStatus('ALL');
    setSelectedFacility('ALL');
    setSelectedCabinet('ALL');
  };

  const tabs: Array<{
    id: InventoryTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'grid', label: 'Laboratory Spreadsheet Grid', icon: Boxes, badge: materialInventory.length },
    { id: 'cabinets', label: 'Storage Cabinets & Lemari Map', icon: Archive },
    { id: 'stock', label: 'Stock On-Hand & Reagents', icon: Package },
    { id: 'manifest', label: 'Surat Jalan & Manifest (MTT)', icon: FileSpreadsheet, badge: manifests.length || undefined },
    { id: 'labels', label: 'Sample QR & Barcode Labels', icon: QrCode },
  ];

  return (
    <div className="space-y-5">
      {/* Header matching reference design */}
      <div className="no-print flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 border-b border-[#E5EAF0] dark:border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-600 text-white shadow-xs">
            <FlaskConical className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[24px] font-bold tracking-tight text-[#172033] dark:text-white leading-tight">
                Laboratory Material Inventory
              </h1>
              <span className="rounded-md bg-orange-100 dark:bg-orange-500/15 border border-orange-200 dark:border-orange-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-700 dark:text-orange-400">
                FPU - ORF LOG
              </span>
            </div>
            <p className="text-[13px] text-[#718096] dark:text-slate-400 mt-1">
              Receiving, Dispatch, Chemical Storage &amp; Sample Transfer Manifest
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportCsv}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import CSV</span>
          </button>

          <button
            type="button"
            onClick={() => exportInventoryToExcel(filteredItems)}
            disabled={filteredItems.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 disabled:opacity-40 transition-colors"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export ke Excel</span>
          </button>

          <button
            type="button"
            onClick={() => exportInventoryToCSV(filteredItems)}
            disabled={filteredItems.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingItem(null);
              setIsModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-500 shadow-sm transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Material Entry</span>
          </button>
        </div>
      </div>

      {toastMsg && (
        <div className="no-print rounded-lg border border-emerald-500/30 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          {toastMsg}
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="no-print flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 whitespace-nowrap px-3.5 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                active
                  ? 'border-orange-600 text-orange-600 dark:text-orange-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span className="rounded-full bg-orange-100 dark:bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-mono text-orange-700 dark:text-orange-300">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* KPI Summary Cards (6 cards matching reference) */}
      {activeTab === 'grid' && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            <div className="rounded-xl border-2 border-orange-300 dark:border-orange-500/50 bg-white dark:bg-slate-900 p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                <span>Total Records</span>
                <Boxes className="h-4 w-4 opacity-70" />
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                  {metrics.total}
                </span>
                <span className="text-xs text-slate-400">items</span>
              </div>
              <p className="mt-1 text-[10px] text-slate-500 truncate">{metrics.rangeLabel}</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                <span>Received</span>
                <ArrowDownLeft className="h-4 w-4 opacity-70" />
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold font-mono text-sky-600 dark:text-sky-400">
                  {metrics.received}
                </span>
                <span className="text-xs text-sky-500/80">Inbound</span>
              </div>
              <p className="mt-1 text-[10px] text-slate-500 truncate">Stored in Lemari &amp; Staging</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                <span>Delivered</span>
                <ArrowUpRight className="h-4 w-4 opacity-70" />
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold font-mono text-orange-600 dark:text-orange-400">
                  {metrics.delivered}
                </span>
                <span className="text-xs text-orange-500/80">Dispatched</span>
              </div>
              <p className="mt-1 text-[10px] text-slate-500 truncate">Sent to ORF &amp; External</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                <span>Warning</span>
                <AlertTriangle className="h-4 w-4 opacity-80" />
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
                  {metrics.warning}
                </span>
                <span className="text-xs text-amber-500/80">items</span>
              </div>
              <p className="mt-1 text-[10px] text-slate-500 truncate">&lt; 3 bln exp / sisa ≤ 1</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                <span>Expired</span>
                <AlertOctagon className="h-4 w-4 opacity-80" />
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400">
                  {metrics.expired}
                </span>
                <span className="text-xs text-rose-500/80">reagents</span>
              </div>
              <p className="mt-1 text-[10px] text-slate-500 truncate">Lewat tgl kadaluarsa</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                <span>Quality Verified</span>
                <CheckCircle2 className="h-4 w-4 opacity-80" />
              </div>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                  {metrics.qualityPct}%
                </span>
                <span className="text-xs text-emerald-500/80">OK</span>
              </div>
              <p className="mt-1 text-[10px] text-slate-500 truncate">Kondisi kemasan baik</p>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[230px]">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search material, No Dokumen, PIC, Lemari location..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500">Status:</span>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="RECEIVED">RECEIVED</option>
                <option value="DELIVERED">DELIVERED</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500">Facility:</span>
              <select
                value={selectedFacility}
                onChange={(e) => setSelectedFacility(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
              >
                <option value="ALL">All Facilities</option>
                {uniqueFacilities.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500">Cabinet:</span>
              <select
                value={selectedCabinet}
                onChange={(e) => setSelectedCabinet(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
              >
                <option value="ALL">All Cabinets</option>
                {uniqueCabinets.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-slate-500 hover:text-orange-600 underline"
            >
              Reset Filters
            </button>
          </div>

          {/* Spreadsheet Grid Card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Laboratory Receiving and Delivered Material
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Official Material Logbook · Field Production Lab Tracking &amp; Offshore Transfer Records
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                {selectedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('manifest')}
                    className="inline-flex items-center gap-1 rounded-lg bg-orange-500/10 border border-orange-500/30 px-2.5 py-1 text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:bg-orange-500/20"
                  >
                    <FileSpreadsheet className="h-3 w-3" />
                    <span>Buat MTT ({selectedIds.length})</span>
                  </button>
                )}
                <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                  Showing {filteredItems.length} of {materialInventory.length} records
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-orange-600 text-white text-[11px] font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-3 px-3 w-9">
                      <input
                        type="checkbox"
                        checked={filteredItems.length > 0 && selectedIds.length === filteredItems.length}
                        onChange={toggleSelectAll}
                        aria-label="Pilih semua material"
                        className="rounded border-white/50 accent-orange-700"
                      />
                    </th>
                    <th className="py-3 px-3">NO</th>
                    <th className="py-3 px-3">STATUS</th>
                    <th className="py-3 px-3">MATERIAL</th>
                    <th className="py-3 px-3 text-center">QTY</th>
                    <th className="py-3 px-3">UNIT</th>
                    <th className="py-3 px-3">DATE</th>
                    <th className="py-3 px-3">FROM</th>
                    <th className="py-3 px-3">*ATN</th>
                    <th className="py-3 px-3">GO TO</th>
                    <th className="py-3 px-3">SIGN</th>
                    <th className="py-3 px-3">CONDITION</th>
                    <th className="py-3 px-3">REMARKS</th>
                    <th className="py-3 px-3 text-right">AKSI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={14} className="py-14 text-center">
                        <Boxes className="h-8 w-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                          {materialInventory.length === 0
                            ? 'Logbook Inventori Material Masih Kosong'
                            : 'Tidak ada data yang cocok dengan filter'}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Klik <strong>New Material Entry</strong> untuk mencatat penerimaan/pengiriman barang atau gunakan <strong>Import CSV</strong>.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => {
                      const expired = isRecordExpired(item);
                      const lowStock = isRecordLowStock(item);
                      return (
                        <tr
                          key={item.id}
                          className="hover:bg-orange-50/40 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-3">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(item.id)}
                              onChange={() => toggleSelectRow(item.id)}
                              aria-label={`Pilih ${item.material}`}
                              className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                            />
                          </td>
                          <td className="py-3 px-3 font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                            {item.docNo}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <select
                              value={item.status}
                              onChange={(e) =>
                                handleInlineStatusChange(item, e.target.value as MaterialStatus)
                              }
                              aria-label={`Status ${item.material}`}
                              className={`rounded-md border px-2 py-1 text-[10px] font-bold uppercase cursor-pointer focus:outline-none ${
                                item.status === 'RECEIVED'
                                  ? 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300'
                                  : 'bg-orange-50 dark:bg-orange-500/15 border-orange-200 dark:border-orange-500/30 text-orange-700 dark:text-orange-300'
                              }`}
                            >
                              <option value="RECEIVED">RECEIVED</option>
                              <option value="DELIVERED">DELIVERED</option>
                            </select>
                          </td>
                          <td className="py-3 px-3 min-w-[200px]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {item.material}
                              </span>
                              {expired && (
                                <span className="rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold">
                                  EXPIRED
                                </span>
                              )}
                              {!expired && lowStock && (
                                <span className="inline-flex items-center gap-1 rounded bg-amber-50 dark:bg-amber-500/15 border border-amber-300 dark:border-amber-500/30 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                  <AlertTriangle className="h-2.5 w-2.5" />
                                  Sisa {item.qty} {item.unit}
                                </span>
                              )}
                              {item.hazardClass && item.hazardClass !== 'Non-Hazardous' && (
                                <span className="rounded bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400">
                                  {item.hazardClass}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center font-mono font-bold text-orange-600 dark:text-orange-400 whitespace-nowrap">
                            {item.qty}
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {item.unit}
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {item.date}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200">
                              {item.fromLocation}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {item.attention || '-'}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:text-slate-200">
                              {item.goToLocation}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {item.signBy || '-'}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                item.condition === 'OK'
                                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30'
                                  : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30'
                              }`}
                            >
                              {item.condition}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[11px] text-slate-600 dark:text-slate-300 max-w-[180px] truncate">
                            {item.cabinet ? (
                              <span className="inline-flex items-center gap-1">
                                <span className="h-1.5 w-1.5 rounded-full bg-sky-500 shrink-0" />
                                <span className="truncate">{item.cabinet}</span>
                              </span>
                            ) : (
                              item.remarks || '-'
                            )}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItem(item);
                                  setIsModalOpen(true);
                                }}
                                className="rounded p-1 text-slate-400 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-slate-800"
                                title="Edit"
                              >
                                <Edit2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingId(item.id)}
                                className="rounded p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                                title="Hapus"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeTab === 'cabinets' && (
        <StorageCabinetsTab
          items={materialInventory}
          onEditItem={(item) => {
            setEditingItem(item);
            setIsModalOpen(true);
          }}
          onSelectCabinetFilter={(cab) => {
            setSelectedCabinet(cab || 'ALL');
            setActiveTab('grid');
          }}
        />
      )}

      {activeTab === 'stock' && <StockOnHandTab items={materialInventory} />}

      {activeTab === 'manifest' && (
        <ManifestMttTab
          items={materialInventory}
          manifests={manifests}
          selectedItemIds={selectedIds}
          userProfile={userProfile}
          onSaveManifest={saveManifest}
          onDeleteManifest={deleteManifest}
        />
      )}

      {activeTab === 'labels' && (
        <QrBarcodeLabelsTab materials={materialInventory} samples={sampleReceivings} />
      )}

      {/* Add / Edit Modal */}
      <MaterialEntryModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingItem(null);
        }}
        itemToEdit={editingItem}
        existingItems={materialInventory}
        onSave={saveMaterialInventory}
      />

      {/* Delete Confirm Modal */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              Hapus Entri Material?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Catatan inventori ini akan dihapus permanen dari database lokal browser.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingId(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteMaterialInventory(deletingId);
                  setDeletingId(null);
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
