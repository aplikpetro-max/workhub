import React, { useState } from 'react';
import {
  Users,
  Plus,
  Search,
  Calendar,
  CheckSquare,
  Trash2,
  Clock,
  MapPin,
  CheckCircle2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { MeetingRecord } from '../../types';

export const MeetingsView: React.FC = () => {
  const {
    meetings,
    saveMeeting,
    deleteMeeting,
    language,
    userProfile,
    openQuickAdd,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Form states
  const todayStr = new Date().toISOString().split('T')[0];
  const nowTime = new Date().toTimeString().slice(0, 5);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayStr);
  const [time, setTime] = useState(nowTime);
  const [location, setLocation] = useState('Main Control Room (MCR) CPP');
  const [organizer, setOrganizer] = useState(userProfile?.name?.split(',')[0] || 'Operations Lead');
  const [attendees, setAttendees] = useState('Ops Team, Field Chemist, HSE Officer, Mechanical Tech');
  const [keyDiscussions, setKeyDiscussions] = useState('');
  const [decisionsMade, setDecisionsMade] = useState('');

  const openAdd = () => {
    setTitle('');
    setDate(todayStr);
    setTime(nowTime);
    setLocation('Main Control Room (MCR) CPP');
    setOrganizer(userProfile?.name?.split(',')[0] || 'Lead Specialist');
    setAttendees('Ops Superintendent, Chemist, Mechanical PIC, HSE');
    setKeyDiscussions('');
    setDecisionsMade('');
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const idSuffix = Math.floor(1000 + Math.random() * 9000);
    const newRecord: MeetingRecord = {
      id: `MTG-2026-${idSuffix}`,
      title,
      date,
      time,
      location,
      organizer,
      attendees,
      keyDiscussions,
      decisionsMade,
      createdAt: new Date().toISOString(),
    };

    await saveMeeting(newRecord);
    setIsModalOpen(false);
  };

  const filtered = meetings.filter((m) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matches =
        m.title.toLowerCase().includes(q) ||
        m.keyDiscussions.toLowerCase().includes(q) ||
        m.decisionsMade.toLowerCase().includes(q) ||
        m.attendees.toLowerCase().includes(q);
      if (!matches) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {language === 'id' ? 'Rapat Operasi & Catatan Keputusan (MoM)' : 'Operations Meetings & Decisions (MoM)'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'id'
              ? 'Dokumentasi rapat koordinasi harian, toolbox safety briefing, dan tindak lanjut keputusan manajerial.'
              : 'Minutes of Meeting (MoM), daily operations calls, toolbox safety briefings, and management decisions.'}
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 shadow-sm transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{language === 'id' ? 'Catat Rapat Baru' : 'Log New Meeting'}</span>
        </button>
      </div>

      {/* Search */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul rapat, peserta, keputusan..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Meeting Cards List */}
      <div className="space-y-4">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-400 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            Tidak ada arsip rapat yang cocok.
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/60 pb-3">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
                    <span className="font-mono font-bold text-teal-600 dark:text-teal-400">
                      {item.id}
                    </span>
                    <span>·</span>
                    <span className="flex items-center gap-1 font-mono">
                      <Calendar className="h-3 w-3" />
                      {item.date} {item.time}
                    </span>
                    <span>·</span>
                    <span className="flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {item.location}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openQuickAdd('followup')}
                    className="flex items-center gap-1 rounded-lg border border-teal-500/30 bg-teal-500/10 px-2.5 py-1 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-500/20"
                  >
                    <CheckSquare className="h-3 w-3" />
                    <span>+ Buat Action Item</span>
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

              <div className="text-xs text-slate-500 dark:text-slate-400">
                <strong>Peserta:</strong> {item.attendees} (Organizer: {item.organizer})
              </div>

              {/* Discussions & Decisions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/40 p-3 border border-slate-100 dark:border-slate-800">
                  <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Poin Diskusi Kunci (Discussions):
                  </span>
                  <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                    {item.keyDiscussions}
                  </p>
                </div>

                <div className="rounded-lg bg-teal-50/20 dark:bg-teal-950/20 p-3 border border-teal-500/20">
                  <span className="font-bold text-teal-700 dark:text-teal-300 block mb-1">
                    Keputusan Disepakati (Decisions Made):
                  </span>
                  <p className="text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                    {item.decisionsMade}
                  </p>
                </div>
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
                Input Catatan Rapat Operasi (MoM)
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
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Judul Rapat / Briefing *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Daily Morning Operations & Safety Briefing"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tanggal
                  </label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Waktu
                  </label>
                  <input
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lokasi / Medium
                  </label>
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Daftar Peserta (Attendees)
                </label>
                <input
                  type="text"
                  value={attendees}
                  onChange={(e) => setAttendees(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Pokok Pembahasan / Diskusi *
                </label>
                <textarea
                  rows={3}
                  required
                  value={keyDiscussions}
                  onChange={(e) => setKeyDiscussions(e.target.value)}
                  placeholder="Review target produksi, progress maintenance, kesiapan operasional..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Keputusan & Kesepakatan (Decisions Made) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={decisionsMade}
                  onChange={(e) => setDecisionsMade(e.target.value)}
                  placeholder="Kesepakatan jadwal pigging, alokasi spare part, instruksi superintendent..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
                />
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
                  Simpan Notulen Rapat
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
              Hapus Notulen Rapat?
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Hapus catatan rapat "{deletingId}"?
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
                  await deleteMeeting(deletingId);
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
