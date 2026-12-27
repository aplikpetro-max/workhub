import React, { useState } from 'react';
import {
  ShieldAlert,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Trash2,
  Award,
  Leaf,
  Users,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { HSEObservationRecord } from '../../types';
import { getTodayDateStr } from '../../utils/operations';

export const HSEView: React.FC = () => {
  const { hse, saveHSE, deleteHSE, language, userProfile } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form states
  const todayStr = getTodayDateStr();
  const nowTime = new Date().toTimeString().slice(0, 5);

  const [location, setLocation] = useState('Manifold TB-04 Area');
  const [type, setType] = useState<
    'Safe Act' | 'Unsafe Act' | 'Unsafe Condition' | 'Environmental / Spill' | 'Near Miss'
  >('Unsafe Condition');
  const [severity, setSeverity] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [description, setDescription] = useState('');
  const [immediateAction, setImmediateAction] = useState('');
  const [recommendation, setRecommendation] = useState('');
  const [reportedBy, setReportedBy] = useState(userProfile?.name?.split(',')[0] || 'Ir. Hendra Pratama');
  const [assignedPIC, setAssignedPIC] = useState('');
  const [status, setStatus] = useState<'Open' | 'Closed' | 'Monitoring'>('Open');

  const openAdd = () => {
    setLocation('CPP Area / Wellpad');
    setType('Unsafe Condition');
    setSeverity('Medium');
    setDescription('');
    setImmediateAction('');
    setRecommendation('');
    setReportedBy(userProfile?.name?.split(',')[0] || 'Observer');
    setAssignedPIC('');
    setStatus('Open');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const idSuffix = Math.floor(1000 + Math.random() * 9000);
    const newRecord: HSEObservationRecord = {
      id: `HSE-2026-${idSuffix}`,
      date: todayStr,
      time: nowTime,
      location,
      type,
      severity,
      description,
      immediateAction,
      recommendation,
      reportedBy,
      assignedPIC: assignedPIC.trim() || undefined,
      status,
      createdAt: new Date().toISOString(),
    };

    await saveHSE(newRecord);
    setIsModalOpen(false);
  };

  const filtered = hse.filter((item) => {
    if (selectedType !== 'ALL' && item.type !== selectedType) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matches =
        item.description.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.immediateAction.toLowerCase().includes(q) ||
        item.reportedBy.toLowerCase().includes(q);
      if (!matches) return false;
    }
    return true;
  });

  const safeActs = hse.filter((h) => h.type === 'Safe Act').length;
  const openUnsafeFindings = hse.filter(
    (h) => h.type !== 'Safe Act' && h.status !== 'Closed'
  ).length;
  const latestObservationDate = hse.reduce<string | null>(
    (latest, item) => (!latest || item.date > latest ? item.date : latest),
    null
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#E5EAF0] dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-[24px] font-bold tracking-tight text-[#172033] dark:text-white leading-tight">
            {language === 'id' ? 'HSE & Keselamatan' : 'HSE & Safety'}
          </h1>
          <p className="text-[13px] text-[#718096] dark:text-slate-400 mt-1">
            {language === 'id'
              ? 'Pencatatan kartu STOP, pengamatan tindakan aman/tidak aman, dan pencegahan insiden lapangan.'
              : 'Safety observation cards, hazard identifications, safe act recognition, and spill prevention.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-[#0fa192] shadow-xs transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>{language === 'id' ? 'Input Observasi HSE' : 'New HSE Observation'}</span>
        </button>
      </div>

      {/* Real-time HSE Summary Banner (Database-driven) */}
      <div className="rounded-xl border border-[#16A085]/25 bg-[#16A085]/5 dark:bg-emerald-950/20 p-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#16A085]/15 text-[#16A085] dark:text-emerald-400 border border-[#16A085]/30">
              <Award className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#16A085] dark:text-emerald-400">
                {language === 'id'
                  ? 'Ringkasan Observasi HSE (Data Aktual)'
                  : 'HSE Observation Summary (Live Data)'}
              </div>
              <div className="text-[14px] font-semibold text-[#172033] dark:text-white mt-0.5 tabular-nums">
                {hse.length === 0
                  ? language === 'id'
                    ? 'Belum ada observasi HSE yang tercatat.'
                    : 'No HSE observations recorded yet.'
                  : language === 'id'
                  ? `${hse.length} total observasi · Terakhir dicatat ${latestObservationDate}`
                  : `${hse.length} total observations · Last recorded ${latestObservationDate}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-5 text-xs">
            <div>
              <span className="text-[#718096] dark:text-slate-400 block text-[11px]">
                {language === 'id' ? 'Total Observasi' : 'Total Logged'}
              </span>
              <span className="font-bold text-[#172033] dark:text-white text-sm tabular-nums">
                {hse.length}
              </span>
            </div>
            <div>
              <span className="text-[#718096] dark:text-slate-400 block text-[11px]">
                {language === 'id' ? 'Tindakan Aman' : 'Safe Acts'}
              </span>
              <span className="font-bold text-[#16A085] text-sm tabular-nums">
                {safeActs}
              </span>
            </div>
            <div>
              <span className="text-[#718096] dark:text-slate-400 block text-[11px]">
                {language === 'id' ? 'Temuan Aktif' : 'Open Findings'}
              </span>
              <span
                className={`font-bold text-sm tabular-nums ${
                  openUnsafeFindings > 0 ? 'text-[#E05252]' : 'text-[#16A085]'
                }`}
              >
                {openUnsafeFindings}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1">
          {['ALL', 'Unsafe Condition', 'Unsafe Act', 'Safe Act', 'Environmental / Spill', 'Near Miss'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSelectedType(t)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedType === t
                  ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400 font-bold'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              {t === 'ALL' ? 'Semua Tipe' : t}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari deskripsi, lokasi, pelapor..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Observation Cards */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            Tidak ada observasi keselamatan yang cocok.
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-teal-600 dark:text-teal-400">
                    {item.id}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="font-mono text-slate-500">{item.date} {item.time}</span>
                  <span className="text-slate-400">·</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">{item.location}</span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      item.type === 'Safe Act'
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : item.severity === 'High'
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {item.type} · Severity: {item.severity}
                  </span>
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

              <p className="text-xs text-slate-800 dark:text-slate-200 mb-2 font-medium">
                {item.description}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300 block mb-0.5">
                    Tindakan Seketika (Immediate Action):
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">{item.immediateAction}</span>
                </div>
                <div>
                  <span className="font-bold text-slate-700 dark:text-slate-300 block mb-0.5">
                    Rekomendasi Pencegahan:
                  </span>
                  <span className="text-slate-600 dark:text-slate-400">{item.recommendation}</span>
                </div>
              </div>

              <div className="flex items-center justify-between mt-2 pt-2 text-[10px] text-slate-400">
                <span>Dilaporkan oleh: <strong className="text-slate-600 dark:text-slate-300">{item.reportedBy}</strong></span>
                <span>Status: <strong className="text-teal-500">{item.status}</strong></span>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-2xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Input Observasi Keselamatan (HSE Observation Card)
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
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tipe Observasi
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as typeof type)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                  >
                    <option value="Unsafe Condition">Unsafe Condition</option>
                    <option value="Unsafe Act">Unsafe Act</option>
                    <option value="Safe Act">Safe Act (Recognition)</option>
                    <option value="Environmental / Spill">Environmental / Spill</option>
                    <option value="Near Miss">Near Miss</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tingkat Severity
                  </label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value as typeof severity)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lokasi Temuan *
                  </label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Uraian Temuan / Pengamatan *
                </label>
                <textarea
                  rows={2}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Deskripsikan kondisi bahaya atau perilaku selamat yang diamati..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tindakan Seketika (Immediate Action) *
                  </label>
                  <input
                    type="text"
                    required
                    value={immediateAction}
                    onChange={(e) => setImmediateAction(e.target.value)}
                    placeholder="Tindakan koreksi langsung di tempat..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Rekomendasi Tindak Lanjut
                  </label>
                  <input
                    type="text"
                    value={recommendation}
                    onChange={(e) => setRecommendation(e.target.value)}
                    placeholder="Langkah pencegahan ke depan..."
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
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
                  Simpan Kartu HSE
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
              Hapus Catatan HSE?
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Hapus kartu observasi "{deletingId}"?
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
                  await deleteHSE(deletingId);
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
