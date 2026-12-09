import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowRightLeft,
  Calendar,
  Copy,
  Printer,
  Download,
  Check,
  RefreshCw,
  Plus,
  Trash2,
  ClipboardList,
  AlertCircle,
} from 'lucide-react';
import { ActivityRecord, Language, UserProfile } from '../../types';

interface HandoverSummaryPanelProps {
  activities: ActivityRecord[];
  userProfile: UserProfile;
  language: Language;
  onUpdateActivity: (act: ActivityRecord) => Promise<void>;
  onOpenDailyLog: () => void;
}

function toLocalYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const HandoverSummaryPanel: React.FC<HandoverSummaryPanelProps> = ({
  activities,
  userProfile,
  language,
  onUpdateActivity,
  onOpenDailyLog,
}) => {
  const todayStr = toLocalYMD(new Date());

  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return toLocalYMD(d);
  });
  const [endDate, setEndDate] = useState(todayStr);
  const [hasManualRange, setHasManualRange] = useState(false);
  const [includeInProgressAuto, setIncludeInProgressAuto] = useState(false);

  const [handoverTitle, setHandoverTitle] = useState('');
  const [outgoingPic, setOutgoingPic] = useState(userProfile?.name || 'Lead Operations');
  const [incomingPic, setIncomingPic] = useState('');
  const [handoverFacility, setHandoverFacility] = useState('FPU Jangkrik');
  const [generalNotes, setGeneralNotes] = useState('');
  const [summaryPoints, setSummaryPoints] = useState<string[]>([]);
  const [copiedToast, setCopiedToast] = useState(false);

  // All activities flagged for Handover (across all dates)
  const allHandoverFlagged = useMemo(
    () => activities.filter((a) => Boolean(a.includeInHandover)),
    [activities]
  );

  // Auto-fit date range on mount if handover activities exist outside default 7 days
  useEffect(() => {
    if (hasManualRange) return;
    const candidates = allHandoverFlagged.length > 0 ? allHandoverFlagged : activities;
    if (candidates.length === 0) return;

    const inDefaultRange = candidates.some(
      (a) => a.activityDate >= startDate && a.activityDate <= endDate
    );
    if (!inDefaultRange) {
      const dates = candidates.map((a) => a.activityDate).filter(Boolean).sort();
      if (dates.length > 0) {
        setStartDate(dates[0]);
        const maxD = dates[dates.length - 1];
        setEndDate(maxD > todayStr ? maxD : todayStr);
      }
    }
  }, [allHandoverFlagged, activities, hasManualRange, startDate, endDate, todayStr]);

  // Matched handover activities for current date range
  const matchedHandoverActivities = useMemo(() => {
    return activities
      .filter((a) => {
        if (a.activityDate < startDate || a.activityDate > endDate) return false;
        if (a.includeInHandover) return true;
        if (includeInProgressAuto && a.status === 'In Progress') return true;
        return false;
      })
      .sort((a, b) => {
        const ta = `${a.activityDate}T${a.activityTime || '00:00'}`;
        const tb = `${b.activityDate}T${b.activityTime || '00:00'}`;
        return ta.localeCompare(tb);
      });
  }, [activities, startDate, endDate, includeInProgressAuto]);

  // Compile summary points & default title when range or source activities change
  const compileHandoverSummary = () => {
    const title =
      language === 'id'
        ? `Rangkuman Handover Operasi (${startDate} s/d ${endDate})`
        : `Operational Shift Handover Summary (${startDate} to ${endDate})`;
    setHandoverTitle(title);

    const points = matchedHandoverActivities.map((act) => {
      const equipPart = act.relatedEquipment ? ` · Tag: ${act.relatedEquipment}` : '';
      const detail = act.handoverNotes?.trim() || act.workResults || act.description;
      return `[${act.activityDate} ${act.activityTime} | ${act.status}] ${act.title} (${act.location}${equipPart}) — ${detail} (PIC: ${act.relatedPersonOrDept})`;
    });
    setSummaryPoints(points);
  };

  useEffect(() => {
    compileHandoverSummary();
  }, [matchedHandoverActivities, startDate, endDate, language]);

  const applyPreset = (preset: 'today' | 'last7' | 'allHandover') => {
    setHasManualRange(true);
    const now = new Date();
    if (preset === 'today') {
      const t = toLocalYMD(now);
      setStartDate(t);
      setEndDate(t);
    } else if (preset === 'last7') {
      const start = new Date();
      start.setDate(now.getDate() - 7);
      setStartDate(toLocalYMD(start));
      setEndDate(toLocalYMD(now));
    } else if (preset === 'allHandover') {
      setHasManualRange(false);
      const dates = (allHandoverFlagged.length > 0 ? allHandoverFlagged : activities)
        .map((a) => a.activityDate)
        .filter(Boolean)
        .sort();
      if (dates.length > 0) {
        setStartDate(dates[0]);
        setEndDate(dates[dates.length - 1] > todayStr ? dates[dates.length - 1] : todayStr);
      }
    }
  };

  const handleCopyHandover = () => {
    const cleanPoints = summaryPoints.map((p) => p.trim()).filter(Boolean);
    const text = `${handoverTitle}
Fasilitas/Lokasi: ${handoverFacility}
Periode: ${startDate} s/d ${endDate}
Disiapkan Oleh (Outgoing): ${outgoingPic || '-'}
Diterima Oleh (Incoming): ${incomingPic || '-'}

=== POIN RANGKUMAN HANDOVER ===
${
  cleanPoints.length > 0
    ? cleanPoints.map((p, idx) => `${idx + 1}. ${p}`).join('\n')
    : '- Tidak ada aktivitas handover pada periode ini.'
}
${
  generalNotes.trim()
    ? `\n=== CATATAN UMUM / BRIEFING SHIFT ===\n${generalNotes.trim()}`
    : ''
}`;

    navigator.clipboard.writeText(text);
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2000);
  };

  const handleDownloadHandoverDoc = () => {
    const cleanPoints = summaryPoints.map((p) => p.trim()).filter(Boolean);
    const content = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${handoverTitle}</title>
<style>
body { font-family: Calibri, sans-serif; line-height: 1.5; color: #111; margin: 2cm; }
h1 { font-size: 16pt; color: #0b192c; border-bottom: 2pt solid #0b192c; padding-bottom: 6pt; }
h2 { font-size: 13pt; color: #4338ca; margin-top: 14pt; }
.meta { font-size: 10pt; color: #444; margin-bottom: 14pt; }
table { width: 100%; border-collapse: collapse; margin-top: 10pt; font-size: 10pt; }
th, td { border: 1px solid #cbd5e1; padding: 6pt; text-align: left; }
th { background: #f1f5f9; }
</style>
</head>
<body>
<h1>${handoverTitle}</h1>
<div class="meta">
  <strong>Perusahaan:</strong> ${userProfile.company}<br>
  <strong>Fasilitas / Lokasi:</strong> ${handoverFacility} | <strong>Periode:</strong> ${startDate} s/d ${endDate}<br>
  <strong>Disiapkan Oleh (Outgoing):</strong> ${outgoingPic || '-'} | <strong>Penerima (Incoming):</strong> ${incomingPic || '____________________'}
</div>
<h2>1. Rangkuman Poin Handover</h2>
<ul>
  ${
    cleanPoints.length > 0
      ? cleanPoints.map((item) => `<li>${item}</li>`).join('')
      : '<li>Tidak ada poin handover pada periode terpilih.</li>'
  }
</ul>
${
  generalNotes.trim()
    ? `<h2>2. Catatan Briefing & Keselamatan</h2><p>${generalNotes.trim().replace(/\n/g, '<br>')}</p>`
    : ''
}
<h2>${generalNotes.trim() ? '3' : '2'}. Daftar Aktivitas Handover Terhubung</h2>
<table>
  <thead>
    <tr>
      <th>Tanggal & Jam</th>
      <th>Judul Aktivitas</th>
      <th>Lokasi / Tag</th>
      <th>Status</th>
      <th>Catatan / Hasil Handover</th>
      <th>PIC</th>
    </tr>
  </thead>
  <tbody>
    ${matchedHandoverActivities
      .map(
        (act) => `<tr>
      <td>${act.activityDate} ${act.activityTime}</td>
      <td>${act.title}</td>
      <td>${act.location}${act.relatedEquipment ? ` (${act.relatedEquipment})` : ''}</td>
      <td>${act.status}</td>
      <td>${act.handoverNotes || act.workResults || act.description}</td>
      <td>${act.relatedPersonOrDept}</td>
    </tr>`
      )
      .join('')}
  </tbody>
</table>
</body>
</html>`;

    const blob = new Blob([content], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `handover_summary_${startDate}_${endDate}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleRemoveFromHandover = async (act: ActivityRecord) => {
    await onUpdateActivity({
      ...act,
      includeInHandover: false,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-6">
      {/* Printable Handover Layout */}
      <div className="print-only hidden font-serif text-black p-8 max-w-4xl mx-auto leading-relaxed text-sm bg-white">
        <div className="border-b-2 border-black pb-4 mb-5 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold uppercase tracking-wider text-black">
              {userProfile.company}
            </h1>
            <p className="text-xs font-semibold text-neutral-700">
              {handoverFacility} · OPERATIONAL HANDOVER SUMMARY
            </p>
          </div>
          <div className="text-right text-xs font-mono">
            <p className="font-bold">HANDOVER REPORT</p>
            <p>
              {startDate} s/d {endDate}
            </p>
          </div>
        </div>

        <h2 className="text-base font-bold uppercase underline text-center mb-4">
          {handoverTitle}
        </h2>

        <div className="grid grid-cols-2 gap-3 border border-black p-3 mb-5 text-xs font-sans">
          <div>
            <span className="font-bold">OUTGOING / DISIAPKAN OLEH:</span> {outgoingPic || '-'}
          </div>
          <div>
            <span className="font-bold">INCOMING / PENERIMA:</span> {incomingPic || '______________________'}
          </div>
        </div>

        <div className="mb-5">
          <h3 className="font-bold text-sm uppercase border-b border-neutral-400 pb-1 mb-2">
            1. Poin Rangkuman Handover
          </h3>
          <ul className="list-disc pl-5 space-y-1.5">
            {summaryPoints
              .map((p) => p.trim())
              .filter(Boolean)
              .map((item, idx) => (
                <li key={idx} className="text-neutral-800">
                  {item}
                </li>
              ))}
          </ul>
        </div>

        {generalNotes.trim() && (
          <div className="mb-5">
            <h3 className="font-bold text-sm uppercase border-b border-neutral-400 pb-1 mb-2">
              2. Catatan Briefing & Keselamatan
            </h3>
            <p className="whitespace-pre-line text-neutral-800">{generalNotes}</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-12 pt-8 border-t border-black text-center text-xs mt-10">
          <div>
            <p className="font-bold mb-10">OUTGOING CREW / PIC:</p>
            <p className="font-bold underline">{outgoingPic || '-'}</p>
          </div>
          <div>
            <p className="font-bold mb-10">INCOMING CREW / RECEIVER:</p>
            <p className="font-bold underline">{incomingPic || '___________________________'}</p>
          </div>
        </div>
      </div>

      {/* Screen Controls */}
      <div className="no-print space-y-5">
        {/* Filter & Sync Configuration */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                <ArrowRightLeft className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {language === 'id' ? 'Menu Khusus Rangkuman Handover' : 'Dedicated Handover Summary'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {language === 'id'
                    ? 'Menghimpun otomatis seluruh aktivitas dari Daily Work Log yang ditandai masuk ke Handover.'
                    : 'Automatically compiles all Daily Work Log activities marked for Handover.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={compileHandoverSummary}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5 text-indigo-500" />
                <span>{language === 'id' ? 'Sinkronkan Ulang' : 'Re-Sync'}</span>
              </button>
              <button
                type="button"
                onClick={onOpenDailyLog}
                className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 shadow-sm transition-colors"
              >
                <ClipboardList className="h-3.5 w-3.5" />
                <span>{language === 'id' ? 'Buka Daily Work Log' : 'Open Daily Work Log'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Dari Tanggal' : 'Start Date'}
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setHasManualRange(true);
                  setStartDate(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Sampai Tanggal' : 'End Date'}
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setHasManualRange(true);
                  setEndDate(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Disiapkan Oleh (Outgoing)' : 'Outgoing PIC'}
              </label>
              <input
                type="text"
                value={outgoingPic}
                onChange={(e) => setOutgoingPic(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {language === 'id' ? 'Penerima Handover (Incoming)' : 'Incoming Crew / PIC'}
              </label>
              <input
                type="text"
                value={incomingPic}
                onChange={(e) => setIncomingPic(e.target.value)}
                placeholder={language === 'id' ? 'Nama penerima / shift pengganti...' : 'Incoming shift / person...'}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/60 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500 flex items-center gap-1 mr-1">
                <Calendar className="h-3.5 w-3.5" />
                <span>Preset:</span>
              </span>
              <button
                type="button"
                onClick={() => applyPreset('today')}
                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => applyPreset('last7')}
                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                7 Hari Terakhir
              </button>
              <button
                type="button"
                onClick={() => applyPreset('allHandover')}
                className="rounded border border-indigo-500/40 bg-indigo-500/10 px-2 py-0.5 font-semibold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20"
              >
                Semua Data Handover ({allHandoverFlagged.length})
              </button>
            </div>

            <label className="flex items-center gap-2 cursor-pointer select-none text-[11px] text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeInProgressAuto}
                onChange={(e) => setIncludeInProgressAuto(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
              />
              <span>
                {language === 'id'
                  ? 'Sertakan otomatis aktivitas berstatus In Progress'
                  : 'Also include In-Progress activities automatically'}
              </span>
            </label>
          </div>
        </div>

        {/* Export / Share Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-indigo-600 dark:text-indigo-400">
              {matchedHandoverActivities.length} {language === 'id' ? 'Aktivitas Handover Terdeteksi' : 'Handover Activities Matched'}
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500 dark:text-slate-400">
              {startDate} s/d {endDate}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyHandover}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {copiedToast ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedToast ? 'Tersalin!' : 'Salin Teks Handover'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Printer className="h-3.5 w-3.5 text-indigo-500" />
              <span>Export PDF / Cetak</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadHandoverDoc}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 shadow-sm transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh DOC Handover</span>
            </button>
          </div>
        </div>

        {/* Editable Handover Summary Card */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                {language === 'id' ? 'Judul Rangkuman Handover' : 'Handover Summary Title'}
              </label>
              <input
                type="text"
                value={handoverTitle}
                onChange={(e) => setHandoverTitle(e.target.value)}
                className="w-full text-base font-bold text-slate-900 dark:text-white bg-transparent border-b border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-indigo-500 focus:outline-none pb-1"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                {language === 'id' ? 'Lokasi / Fasilitas' : 'Facility / Location'}
              </label>
              <input
                type="text"
                value={handoverFacility}
                onChange={(e) => setHandoverFacility(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Bullet Points Editor */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                1. {language === 'id' ? 'Poin-Poin Rangkuman Handover' : 'Handover Summary Points'}
              </h3>
              <button
                type="button"
                onClick={() => setSummaryPoints((prev) => [...prev, ''])}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-500 hover:underline"
              >
                <Plus className="h-3 w-3" />
                <span>{language === 'id' ? 'Tambah Poin Manual' : 'Add Manual Point'}</span>
              </button>
            </div>

            {summaryPoints.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6 text-center space-y-2">
                <AlertCircle className="h-6 w-6 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {language === 'id'
                    ? 'Belum ada aktivitas pada rentang tanggal ini yang ditandai "Masukkan Aktivitas ini ke Handover".'
                    : 'No activities in this date range are marked for Handover yet.'}
                </p>
                <p className="text-[11px] text-slate-400">
                  {language === 'id'
                    ? 'Saat membuat atau mengedit aktivitas di Daily Work Log, centang opsi "Masukkan Aktivitas ini ke Handover".'
                    : 'Check "Include this Activity in Handover" when creating or editing an activity in Daily Work Log.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {summaryPoints.map((pt, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-sm font-bold text-indigo-500 mt-1.5 leading-none">
                      •
                    </span>
                    <textarea
                      rows={2}
                      value={pt}
                      onChange={(e) => {
                        const next = [...summaryPoints];
                        next[idx] = e.target.value;
                        setSummaryPoints(next);
                      }}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-2.5 text-xs text-slate-800 dark:text-slate-200 leading-relaxed focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setSummaryPoints((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-rose-500 mt-2 text-xs"
                      title="Hapus poin"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* General Shift Briefing Notes */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              2. {language === 'id' ? 'Catatan Tambahan / Briefing Keselamatan Handover' : 'General Handover & Safety Notes'}
            </h3>
            <textarea
              rows={2}
              value={generalNotes}
              onChange={(e) => setGeneralNotes(e.target.value)}
              placeholder={
                language === 'id'
                  ? 'Tambahkan arahan khusus untuk shift berikutnya, status alat standby, atau catatan HSE...'
                  : 'Add special notes for incoming shift, standby equipment status, or HSE reminders...'
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-2.5 text-xs text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Linked Handover Activities Table */}
        {matchedHandoverActivities.length > 0 && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
            <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between bg-slate-50/60 dark:bg-slate-950/30">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                {language === 'id' ? 'Daftar Aktivitas Sumber Handover' : 'Source Handover Activities'}
              </h3>
              <span className="text-[11px] font-mono text-slate-500">
                {matchedHandoverActivities.length} item
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-500 bg-slate-50/40 dark:bg-slate-950/20">
                  <tr>
                    <th className="py-2.5 px-4">Waktu</th>
                    <th className="py-2.5 px-4">Aktivitas & Lokasi</th>
                    <th className="py-2.5 px-4">Catatan / Hasil Handover</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {matchedHandoverActivities.map((act) => (
                    <tr key={act.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap text-slate-600 dark:text-slate-300">
                        <div>{act.activityDate}</div>
                        <div className="text-slate-400">{act.activityTime}</div>
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {act.title}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {act.location}
                          {act.relatedEquipment ? ` · Tag: ${act.relatedEquipment}` : ''} · PIC: {act.relatedPersonOrDept}
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-md text-[11px] text-slate-600 dark:text-slate-300">
                        {act.handoverNotes || act.workResults || act.description}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-[11px] font-medium">
                        <span
                          className={
                            act.status === 'Completed'
                              ? 'text-emerald-500'
                              : act.status === 'In Progress'
                              ? 'text-teal-500'
                              : 'text-slate-400'
                          }
                        >
                          {act.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {act.includeInHandover && (
                          <button
                            type="button"
                            onClick={() => handleRemoveFromHandover(act)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 transition-colors"
                            title="Keluarkan dari daftar handover"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Keluarkan</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
