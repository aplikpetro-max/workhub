import React, { useState, useMemo } from 'react';
import {
  Wrench,
  Plus,
  Search,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Trash2,
  Edit2,
  Shield,
  Layers,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { EquipmentRecord } from '../../types';

export const EquipmentView: React.FC = () => {
  const {
    equipment,
    saveEquipment,
    deleteEquipment,
    language,
    userProfile,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EquipmentRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form states
  const todayStr = new Date().toISOString().split('T')[0];
  const [tagNumber, setTagNumber] = useState('');
  const [name, setName] = useState('');
  const [area, setArea] = useState('CPP Train-1');
  const [system, setSystem] = useState('Pumping & Export');
  const [issueDate, setIssueDate] = useState(todayStr);
  const [problemDescription, setProblemDescription] = useState('');
  const [rootCauseAnalysis, setRootCauseAnalysis] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [downtimeHours, setDowntimeHours] = useState<number>(0);
  const [sparesUsed, setSparesUsed] = useState('');
  const [status, setStatus] = useState<
    'Under Observation' | 'Repaired' | 'Awaiting Spares' | 'Scheduled Overhaul'
  >('Under Observation');
  const [pic, setPic] = useState(userProfile?.name?.split(',')[0] || 'Reliability Eng');

  const openAdd = () => {
    setEditingItem(null);
    setTagNumber('');
    setName('');
    setArea('Central Processing Plant');
    setSystem('Process Pumping');
    setIssueDate(todayStr);
    setProblemDescription('');
    setRootCauseAnalysis('');
    setActionTaken('');
    setDowntimeHours(0);
    setSparesUsed('');
    setStatus('Under Observation');
    setPic(userProfile?.name?.split(',')[0] || 'Maintenance PIC');
    setIsModalOpen(true);
  };

  const openEdit = (item: EquipmentRecord) => {
    setEditingItem(item);
    setTagNumber(item.tagNumber);
    setName(item.name);
    setArea(item.area);
    setSystem(item.system);
    setIssueDate(item.issueDate);
    setProblemDescription(item.problemDescription);
    setRootCauseAnalysis(item.rootCauseAnalysis || '');
    setActionTaken(item.actionTaken);
    setDowntimeHours(item.downtimeHours);
    setSparesUsed(item.sparesUsed || '');
    setStatus(item.status);
    setPic(item.pic);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const idSuffix = Math.floor(1000 + Math.random() * 9000);
    const nowIso = new Date().toISOString();

    const record: EquipmentRecord = {
      id: editingItem ? editingItem.id : `EQP-2026-${idSuffix}`,
      tagNumber,
      name,
      area,
      system,
      issueDate,
      problemDescription,
      rootCauseAnalysis: rootCauseAnalysis.trim() || undefined,
      actionTaken,
      downtimeHours: Number(downtimeHours) || 0,
      sparesUsed: sparesUsed.trim() || undefined,
      status,
      pic,
      createdAt: editingItem ? editingItem.createdAt : nowIso,
      updatedAt: nowIso,
    };

    await saveEquipment(record);
    setIsModalOpen(false);
  };

  const filtered = useMemo(() => {
    return equipment.filter((e) => {
      if (selectedStatus !== 'ALL' && e.status !== selectedStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          e.tagNumber.toLowerCase().includes(q) ||
          e.name.toLowerCase().includes(q) ||
          e.problemDescription.toLowerCase().includes(q) ||
          e.area.toLowerCase().includes(q) ||
          e.pic.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [equipment, selectedStatus, searchQuery]);

  // Aggregate stats
  const underObservation = equipment.filter((e) => e.status === 'Under Observation').length;
  const totalDowntime = equipment.reduce((acc, curr) => acc + curr.downtimeHours, 0);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {language === 'id' ? 'Log Peralatan & Troubleshooting Operasi' : 'Equipment & Troubleshooting Log'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'id'
              ? 'Pencatatan gangguan unit kritikal, analisa akar masalah (RCA), spare part, dan downtime.'
              : 'Tracking asset failures, root-cause investigations, replacement parts, and downtime metrics.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 shadow-sm transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{language === 'id' ? 'Catat Kerusakan / Masalah' : 'Log Equipment Issue'}</span>
        </button>
      </div>

      {/* Summary Stat Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Insiden Peralatan</span>
            <Wrench className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
            {equipment.length}
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/20 bg-amber-50/15 dark:bg-amber-950/20 p-4">
          <div className="flex items-center justify-between text-xs text-amber-700 dark:text-amber-400 font-medium">
            <span>Dalam Pemantauan (Under Observation)</span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-amber-600 dark:text-amber-400 tabular-nums">
            {underObservation}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Akumulasi Downtime</span>
            <Clock className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
            {totalDowntime.toFixed(1)} <span className="text-sm font-sans font-normal text-slate-400">Jam</span>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={language === 'id' ? 'Cari tag (P-102A), nama unit, area...' : 'Search tag, asset name...'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <span className="text-xs text-slate-500">{language === 'id' ? 'Status:' : 'Status:'}</span>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
            >
              <option value="ALL">-- Semua Status --</option>
              <option value="Under Observation">Under Observation</option>
              <option value="Repaired">Repaired</option>
              <option value="Awaiting Spares">Awaiting Spares</option>
              <option value="Scheduled Overhaul">Scheduled Overhaul</option>
            </select>
          </div>
        </div>
      </div>

      {/* Equipment Records Grid / Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.length === 0 ? (
          <div className="col-span-full py-12 text-center text-xs text-slate-400 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {language === 'id' ? 'Tidak ada catatan kerusakan peralatan.' : 'No equipment maintenance records found.'}
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col justify-between hover:border-teal-500/30 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono font-bold text-teal-600 dark:text-teal-400 text-xs">
                    {item.tagNumber}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      item.status === 'Repaired'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : item.status === 'Under Observation'
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1 mb-1">
                  {item.name}
                </h3>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
                  {item.area} · {item.system}
                </div>

                <div className="space-y-2 text-xs">
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-2.5 border border-slate-100 dark:border-slate-800">
                    <span className="font-bold text-slate-700 dark:text-slate-300 block mb-0.5">
                      {language === 'id' ? 'Masalah:' : 'Problem:'}
                    </span>
                    <p className="text-slate-600 dark:text-slate-400 line-clamp-2">
                      {item.problemDescription}
                    </p>
                  </div>

                  {item.rootCauseAnalysis && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      <strong className="text-slate-700 dark:text-slate-300">RCA:</strong> {item.rootCauseAnalysis}
                    </div>
                  )}

                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    <strong className="text-teal-600 dark:text-teal-400">Tindakan:</strong> {item.actionTaken}
                  </div>

                  {item.sparesUsed && (
                    <div className="text-[10px] text-slate-500 italic">
                      Part: {item.sparesUsed}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 mt-4 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                <div className="text-slate-400 font-mono">
                  Downtime: <span className="font-bold text-slate-700 dark:text-slate-200">{item.downtimeHours}h</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="p-1 text-slate-400 hover:text-teal-500"
                    title="Edit"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingId(item.id)}
                    className="p-1 text-slate-400 hover:text-rose-500"
                    title="Delete"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {editingItem ? 'Edit Catatan Peralatan' : 'Input Catatan Kerusakan & Troubleshooting'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tag Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={tagNumber}
                    onChange={(e) => setTagNumber(e.target.value)}
                    placeholder="e.g. P-102A"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nama Unit Peralatan *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Main Crude Transfer Pump"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Area Lokasi
                  </label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Sistem
                  </label>
                  <input
                    type="text"
                    value={system}
                    onChange={(e) => setSystem(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal Insiden
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Deskripsi Kerusakan / Problem *
                </label>
                <textarea
                  rows={2}
                  required
                  value={problemDescription}
                  onChange={(e) => setProblemDescription(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Analisa Akar Masalah (Root Cause Analysis - RCA)
                </label>
                <textarea
                  rows={2}
                  value={rootCauseAnalysis}
                  onChange={(e) => setRootCauseAnalysis(e.target.value)}
                  placeholder="e.g. Kegagalan pelumasan bearing, kontaminasi fluida..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tindakan Perbaikan yang Dilakukan (Action Taken) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={actionTaken}
                  onChange={(e) => setActionTaken(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status Operasional
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as typeof status)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    <option value="Under Observation">Under Observation</option>
                    <option value="Repaired">Repaired</option>
                    <option value="Awaiting Spares">Awaiting Spares</option>
                    <option value="Scheduled Overhaul">Scheduled Overhaul</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Downtime (Jam)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={downtimeHours}
                    onChange={(e) => setDowntimeHours(parseFloat(e.target.value) || 0)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Spare Part Digunakan
                  </label>
                  <input
                    type="text"
                    value={sparesUsed}
                    onChange={(e) => setSparesUsed(e.target.value)}
                    placeholder="e.g. Mechanical Seal Kit"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-500"
                >
                  Simpan Catatan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              Hapus Data Peralatan?
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Hapus log peralatan "{deletingId}"?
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
                  await deleteEquipment(deletingId);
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
