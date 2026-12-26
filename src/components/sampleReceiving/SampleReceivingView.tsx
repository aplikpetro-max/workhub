import React, { useState, useMemo } from 'react';
import {
  PackageCheck,
  Plus,
  Search,
  FileSpreadsheet,
  Download,
  QrCode,
  Edit2,
  Trash2,
  CheckCircle2,
  Clock,
  FlaskConical,
  Printer,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SampleReceivingRecord, SampleReceivingStatus } from '../../types';
import {
  exportSampleReceivingToCSV,
  exportSampleReceivingToExcel,
} from '../inventory/inventoryHelpers';
import { SampleReceivingModal } from './SampleReceivingModal';
import { BarcodeStrip, QrImage } from '../inventory/QrBarcodeLabelsTab';

export const SampleReceivingView: React.FC = () => {
  const {
    sampleReceivings,
    saveSampleReceiving,
    deleteSampleReceiving,
    language,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedPriority, setSelectedPriority] = useState('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SampleReceivingRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [labelPreviewItem, setLabelPreviewItem] = useState<SampleReceivingRecord | null>(null);

  const metrics = useMemo(() => {
    const total = sampleReceivings.length;
    const pending = sampleReceivings.filter((s) => s.status === 'Pending Registration').length;
    const registered = sampleReceivings.filter((s) => s.status === 'Registered').length;
    const inAnalysis = sampleReceivings.filter((s) => s.status === 'In Analysis').length;
    const completed = sampleReceivings.filter(
      (s) => s.status === 'Completed' || s.status === 'Dispatched' || s.status === 'Delivered'
    ).length;
    return { total, pending, registered, inAnalysis, completed };
  }, [sampleReceivings]);

  const filteredItems = useMemo(() => {
    return sampleReceivings.filter((s) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hit =
          s.registerNo.toLowerCase().includes(q) ||
          s.sampleId.toLowerCase().includes(q) ||
          s.samplingPoint.toLowerCase().includes(q) ||
          s.originFacility.toLowerCase().includes(q) ||
          s.submittedBy.toLowerCase().includes(q) ||
          s.receivedBy.toLowerCase().includes(q) ||
          (s.storageLocation && s.storageLocation.toLowerCase().includes(q)) ||
          (s.transportRef && s.transportRef.toLowerCase().includes(q));
        if (!hit) return false;
      }
      if (selectedStatus !== 'ALL' && s.status !== selectedStatus) return false;
      if (selectedType !== 'ALL' && s.sampleType !== selectedType) return false;
      if (selectedPriority !== 'ALL' && s.priority !== selectedPriority) return false;
      return true;
    });
  }, [sampleReceivings, searchQuery, selectedStatus, selectedType, selectedPriority]);

  const handleStatusChange = async (
    item: SampleReceivingRecord,
    newStatus: SampleReceivingStatus
  ) => {
    await saveSampleReceiving({
      ...item,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    });
  };

  const getStatusBadgeStyle = (status: SampleReceivingStatus) => {
    switch (status) {
      case 'Pending Registration':
        return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300';
      case 'Registered':
        return 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300';
      case 'In Analysis':
        return 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300';
      case 'Completed':
        return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300';
      case 'Dispatched':
        return 'bg-teal-50 dark:bg-teal-500/15 border-teal-200 dark:border-teal-500/30 text-teal-700 dark:text-teal-300';
      case 'Delivered':
        return 'bg-orange-50 dark:bg-orange-500/15 border-orange-200 dark:border-orange-500/30 text-orange-700 dark:text-orange-300';
      case 'Rejected':
        return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300';
    }
  };

  const handlePrintSingleLabel = () => {
    document.body.classList.add('printing-inventory-doc');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('printing-inventory-doc');
      }, 300);
    }, 100);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedStatus('ALL');
    setSelectedType('ALL');
    setSelectedPriority('ALL');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="no-print flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
            <PackageCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                {language === 'id' ? 'Receiving & Registrasi Sampel' : 'Sample Receiving & Register'}
              </h1>
              <span className="rounded-md bg-teal-100 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-500/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                SAMPLE REGISTER
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {language === 'id'
                ? 'Logbook penerimaan sampel masuk, pemberian nomor register unik, cek kondisi wadah, dan cetak label QR.'
                : 'Inbound sample receiving logbook, unique registration numbering, condition check, and QR label printing.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportSampleReceivingToExcel(filteredItems)}
            disabled={filteredItems.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 disabled:opacity-40"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export Excel</span>
          </button>

          <button
            type="button"
            onClick={() => exportSampleReceivingToCSV(filteredItems)}
            disabled={filteredItems.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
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
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 shadow-sm"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{language === 'id' ? 'Terima & Register Sampel' : 'Receive & Register Sample'}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="no-print grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <span>Total Diterima</span>
            <PackageCheck className="h-4 w-4 text-teal-500" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-slate-900 dark:text-white">
            {metrics.total}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            <span>Pending Register</span>
            <Clock className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
            {metrics.pending}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
            <span>Registered</span>
            <QrCode className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-sky-600 dark:text-sky-400">
            {metrics.registered}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <span>In Analysis</span>
            <FlaskConical className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-indigo-600 dark:text-indigo-400">
            {metrics.inAnalysis}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
            <span>Completed / Sent</span>
            <CheckCircle2 className="h-4 w-4" />
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
            {metrics.completed}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[230px]">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari No. Register, Sample ID, Sampling Point, Pengirim..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
          />
        </div>

        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
        >
          <option value="ALL">Semua Status</option>
          <option value="Pending Registration">Pending Registration</option>
          <option value="Registered">Registered</option>
          <option value="In Analysis">In Analysis</option>
          <option value="Completed">Completed</option>
          <option value="Dispatched">Dispatched</option>
          <option value="Delivered">Delivered</option>
          <option value="Rejected">Rejected</option>
        </select>

        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
        >
          <option value="ALL">Semua Tipe</option>
          <option value="Liquid">Liquid</option>
          <option value="Gas">Gas</option>
          <option value="Chemical">Chemical</option>
          <option value="Deposit">Deposit</option>
          <option value="Other">Other</option>
        </select>

        <select
          value={selectedPriority}
          onChange={(e) => setSelectedPriority(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
        >
          <option value="ALL">Semua Prioritas</option>
          <option value="Routine">Routine</option>
          <option value="Urgent">Urgent</option>
          <option value="Critical">Critical</option>
        </select>

        <button
          type="button"
          onClick={resetFilters}
          className="text-xs font-medium text-slate-500 hover:text-teal-600 underline"
        >
          Reset Filters
        </button>
      </div>

      {/* Register Table */}
      <div className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-teal-700 text-white text-[11px] font-semibold uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Register No / Sample ID</th>
                <th className="py-3 px-4">Waktu Terima</th>
                <th className="py-3 px-4">Sampling Point &amp; Asal</th>
                <th className="py-3 px-4">Tipe &amp; Wadah</th>
                <th className="py-3 px-4">Parameter Diminta</th>
                <th className="py-3 px-4">Kondisi &amp; Simpan</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center">
                    <PackageCheck className="h-8 w-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      {sampleReceivings.length === 0
                        ? 'Belum ada sampel yang diterima / diregister'
                        : 'Tidak ada data sampel yang cocok'}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Klik <strong>Terima &amp; Register Sampel</strong> untuk mendaftarkan sampel baru.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredItems.map((s) => (
                  <tr
                    key={s.id}
                    className="hover:bg-teal-50/30 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono font-bold text-teal-600 dark:text-teal-400">
                        {s.registerNo}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {s.sampleId}
                        {s.priority !== 'Routine' && (
                          <span
                            className={`ml-1.5 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                              s.priority === 'Critical'
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {s.priority}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap text-slate-600 dark:text-slate-300">
                      <div>{s.receivedDate}</div>
                      <div className="text-slate-400">{s.receivedTime}</div>
                    </td>
                    <td className="py-3 px-4 min-w-[180px]">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {s.samplingPoint}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {s.originFacility} · {s.submittedBy}
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {s.sampleType === 'Other' ? s.otherSampleType || 'Other' : s.sampleType}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {s.qty} {s.unit} · {s.containerType}
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-[200px]">
                      {s.requestedParameters.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {s.requestedParameters.slice(0, 3).map((p) => (
                            <span
                              key={p}
                              className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-700 dark:text-slate-300"
                            >
                              {p}
                            </span>
                          ))}
                          {s.requestedParameters.length > 3 && (
                            <span className="text-[10px] text-slate-400">
                              +{s.requestedParameters.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[11px]">
                      <div
                        className={`font-semibold ${
                          s.condition === 'OK' || s.condition === 'Intact Seal'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {s.condition}
                      </div>
                      <div className="text-slate-500">{s.storageLocation || '-'}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="flex flex-col gap-1 items-start">
                        <select
                          value={s.status}
                          onChange={(e) =>
                            handleStatusChange(s, e.target.value as SampleReceivingStatus)
                          }
                          aria-label={`Status ${s.registerNo}`}
                          className={`rounded-md border px-2 py-1 text-[10px] font-bold cursor-pointer focus:outline-none ${getStatusBadgeStyle(
                            s.status
                          )}`}
                        >
                          <option value="Pending Registration">Pending Registration</option>
                          <option value="Registered">Registered</option>
                          <option value="In Analysis">In Analysis</option>
                          <option value="Completed">Completed</option>
                          <option value="Dispatched">Dispatched</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                        {s.status === 'Pending Registration' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(s, 'Registered')}
                            className="text-[10px] font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                          >
                            Register Sekarang →
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setLabelPreviewItem(s)}
                          className="rounded p-1 text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-slate-800"
                          title="Cetak Label QR"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(s);
                            setIsModalOpen(true);
                          }}
                          className="rounded p-1 text-slate-400 hover:text-teal-600 hover:bg-teal-50 dark:hover:bg-slate-800"
                          title="Edit"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingId(s.id)}
                          className="rounded p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                          title="Hapus"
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

      {/* Add / Edit Modal */}
      <SampleReceivingModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingItem(null);
        }}
        itemToEdit={editingItem}
        existingItems={sampleReceivings}
        onSave={saveSampleReceiving}
      />

      {/* Single Sample QR Label Modal */}
      {labelPreviewItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="no-print flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Label QR Sampel — {labelPreviewItem.registerNo}
              </h3>
              <button
                type="button"
                onClick={() => setLabelPreviewItem(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div
              id="inventory-print-root"
              className="rounded-xl border-2 border-slate-900 bg-white text-slate-900 p-4 space-y-2"
            >
              <div className="flex items-start gap-3">
                <QrImage
                  payload={`WORKHUB|SAMPLE|${labelPreviewItem.registerNo}|${labelPreviewItem.sampleId}|${labelPreviewItem.samplingPoint}|${labelPreviewItem.receivedDate}`}
                  size={92}
                />
                <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                  <div className="font-mono font-bold text-sm text-teal-800">
                    {labelPreviewItem.registerNo}
                  </div>
                  <div className="font-bold text-slate-900 truncate">
                    {labelPreviewItem.sampleId}
                  </div>
                  <div className="text-[11px] text-slate-700 leading-snug">
                    {labelPreviewItem.samplingPoint} ({labelPreviewItem.originFacility})
                  </div>
                  <div className="text-[10px] text-slate-600">
                    {labelPreviewItem.sampleType} · {labelPreviewItem.qty} {labelPreviewItem.unit} · {labelPreviewItem.priority}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500">
                    Recv: {labelPreviewItem.receivedDate} {labelPreviewItem.receivedTime}
                  </div>
                  {labelPreviewItem.storageLocation && (
                    <div className="text-[10px] text-slate-600">
                      Storage: {labelPreviewItem.storageLocation}
                    </div>
                  )}
                </div>
              </div>
              <div className="pt-2 border-t border-dashed border-slate-400">
                <BarcodeStrip code={labelPreviewItem.registerNo} />
              </div>
            </div>

            <div className="no-print flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setLabelPreviewItem(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={handlePrintSingleLabel}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-500"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Cetak Label</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              Hapus Registrasi Sampel?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Data penerimaan sampel ini akan dihapus permanen dari database lokal.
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
                  await deleteSampleReceiving(deletingId);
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
