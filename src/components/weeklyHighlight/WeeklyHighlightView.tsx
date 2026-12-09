import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Calendar,
  Sparkles,
  Copy,
  Printer,
  Download,
  Save,
  Check,
  History,
  Languages,
  Eye,
  Edit3,
  Layers,
  AlertCircle,
  RefreshCw,
  ArrowRightLeft,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  WeeklyReportRecord,
  ReportFormat,
  Language,
} from '../../types';
import { generateReport } from '../../services/reportGenerator';
import { PrintableReport } from './PrintableReport';
import { ReportHistoryModal } from './ReportHistoryModal';
import { HandoverSummaryPanel } from './HandoverSummaryPanel';

function toLocalYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMondayOfWeek(d: Date): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = copy.getDay();
  const diff = copy.getDate() - day + (day === 0 ? -6 : 1);
  copy.setDate(diff);
  return copy;
}

function parseSummaryBullets(summary: string): string[] {
  if (!summary || !summary.trim()) return [];
  const lines = summary
    .split('\n')
    .map((line) => line.replace(/^\s*[-•*]\s+/, '').trim())
    .filter(Boolean);
  return lines;
}

export const WeeklyHighlightView: React.FC = () => {
  const {
    activities,
    followUps,
    labRecords,
    equipment,
    hse,
    meetings,
    reports,
    saveActivity,
    saveReport,
    deleteReport,
    language: appLanguage,
    userProfile,
    setCurrentModule,
  } = useApp();

  const [sectionMode, setSectionMode] = useState<'report' | 'handover'>('report');
  const handoverCount = useMemo(
    () => activities.filter((a) => Boolean(a.includeInHandover)).length,
    [activities]
  );

  // Date range defaults: current week Monday to Sunday (local time)
  const [startDate, setStartDate] = useState(() => {
    return toLocalYMD(getMondayOfWeek(new Date()));
  });

  const [endDate, setEndDate] = useState(() => {
    const sunday = getMondayOfWeek(new Date());
    sunday.setDate(sunday.getDate() + 6);
    return toLocalYMD(sunday);
  });

  const [hasManualDateOverride, setHasManualDateOverride] = useState(false);

  const [format, setFormat] = useState<ReportFormat>('executive');
  const [reportLang, setReportLang] = useState<Language>(appLanguage);
  const [activeTab, setActiveTab] = useState<'structured' | 'markdown'>('structured');

  // Currently loaded report (generated or edited)
  const [currentReport, setCurrentReport] = useState<WeeklyReportRecord | null>(null);

  // Editable fields inside structured preview
  const [editedTitle, setEditedTitle] = useState('');
  const [editedSummaryPoints, setEditedSummaryPoints] = useState<string[]>([]);
  const [editedAccomplishments, setEditedAccomplishments] = useState<string[]>([]);
  const [editedFindings, setEditedFindings] = useState<string[]>([]);
  const [editedIssues, setEditedIssues] = useState<string[]>([]);
  const [editedPriorities, setEditedPriorities] = useState<string[]>([]);
  const [editedMarkdown, setEditedMarkdown] = useState('');

  // UI status
  const [copiedToast, setCopiedToast] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);

  // Compute live matched counts for the selected range
  const syncStats = useMemo(() => {
    const matchedActivities = activities.filter(
      (a) => a.activityDate >= startDate && a.activityDate <= endDate
    );
    const matchedCompleted = matchedActivities.filter((a) => a.status === 'Completed').length;
    const matchedInProgress = matchedActivities.filter((a) => a.status === 'In Progress').length;
    const matchedFollowUps = followUps.filter(
      (f) =>
        (f.startDate <= endDate && (f.completionDate ? f.completionDate >= startDate : true)) ||
        (f.dueDate >= startDate && f.dueDate <= endDate)
    );
    const matchedLab = labRecords.filter(
      (l) => l.sampleDate >= startDate && l.sampleDate <= endDate
    );
    return {
      matchedActivitiesCount: matchedActivities.length,
      matchedCompleted,
      matchedInProgress,
      matchedFollowUpsCount: matchedFollowUps.length,
      matchedLabCount: matchedLab.length,
    };
  }, [activities, followUps, labRecords, startDate, endDate]);

  // Fit date range to cover all logged activities & follow-ups
  const fitRangeToAllLoggedData = () => {
    const dates: string[] = [];
    activities.forEach((a) => {
      if (a.activityDate) dates.push(a.activityDate);
    });
    followUps.forEach((f) => {
      if (f.startDate) dates.push(f.startDate);
      if (f.dueDate) dates.push(f.dueDate);
    });
    if (dates.length === 0) return;
    dates.sort();
    const minDate = dates[0];
    const maxDate = dates[dates.length - 1];
    const today = toLocalYMD(new Date());
    setStartDate(minDate);
    setEndDate(maxDate > today ? maxDate : today);
  };

  // Auto-sync date range on initial view if current week is empty but logged data exists in another week
  useEffect(() => {
    if (
      !hasManualDateOverride &&
      syncStats.matchedActivitiesCount === 0 &&
      syncStats.matchedFollowUpsCount === 0 &&
      (activities.length > 0 || followUps.length > 0)
    ) {
      fitRangeToAllLoggedData();
    }
  }, [
    hasManualDateOverride,
    syncStats.matchedActivitiesCount,
    syncStats.matchedFollowUpsCount,
    activities,
    followUps,
  ]);

  // Auto-generate or update report whenever any underlying record or parameter changes
  useEffect(() => {
    handleGenerate();
  }, [
    startDate,
    endDate,
    format,
    reportLang,
    activities,
    followUps,
    labRecords,
    equipment,
    hse,
    meetings,
    userProfile,
  ]);

  const handleGenerate = () => {
    const generated = generateReport({
      startDate,
      endDate,
      format,
      language: reportLang,
      author: userProfile?.name || 'Aplik Sumas Arifin',
      activities,
      followUps,
      labRecords,
      equipment,
      hse,
      meetings,
    });

    setCurrentReport(generated);
    setEditedTitle(generated.title);
    setEditedSummaryPoints(parseSummaryBullets(generated.executiveSummary));
    setEditedAccomplishments([...generated.keyAccomplishments]);
    setEditedFindings([...generated.importantFindings]);
    setEditedIssues([...generated.outstandingIssues]);
    setEditedPriorities([...generated.nextWeekPriorities]);
    setEditedMarkdown(generated.rawMarkdownContent || '');
  };

  // Quick preset ranges
  const applyPreset = (preset: 'thisWeek' | 'lastWeek' | 'last14' | 'allLogged') => {
    setHasManualDateOverride(true);
    const now = new Date();
    if (preset === 'thisWeek') {
      const monday = getMondayOfWeek(now);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      setStartDate(toLocalYMD(monday));
      setEndDate(toLocalYMD(sunday));
    } else if (preset === 'lastWeek') {
      const monday = getMondayOfWeek(now);
      monday.setDate(monday.getDate() - 7);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      setStartDate(toLocalYMD(monday));
      setEndDate(toLocalYMD(sunday));
    } else if (preset === 'last14') {
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - 14);
      setStartDate(toLocalYMD(start));
      setEndDate(toLocalYMD(end));
    } else if (preset === 'allLogged') {
      setHasManualDateOverride(false);
      fitRangeToAllLoggedData();
    }
  };

  // Sync edits back to current report
  const getCompiledReport = (status: 'Draft' | 'Finalized'): WeeklyReportRecord => {
    const cleanSummaryPoints = editedSummaryPoints.map((s) => s.trim()).filter(Boolean);
    return {
      id: currentReport ? currentReport.id : `REP-${Date.now()}`,
      title: editedTitle,
      startDate,
      endDate,
      format,
      language: reportLang,
      author: userProfile?.name || 'Lead Specialist',
      status,
      executiveSummary: cleanSummaryPoints.map((item) => `- ${item}`).join('\n'),
      keyAccomplishments: editedAccomplishments,
      importantFindings: editedFindings,
      outstandingIssues: editedIssues,
      nextWeekPriorities: editedPriorities,
      rawMarkdownContent: editedMarkdown,
      createdAt: currentReport ? currentReport.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  };

  // Save report (Draft / Finalized)
  const handleSave = async (status: 'Draft' | 'Finalized') => {
    const reportToSave = getCompiledReport(status);
    await saveReport(reportToSave);
    setCurrentReport(reportToSave);
    setSaveToast(status === 'Finalized' ? 'Laporan Final Berhasil Disimpan!' : 'Draf Laporan Tersimpan');
    setTimeout(() => setSaveToast(null), 3000);
  };

  // Copy to clipboard
  const handleCopy = () => {
    let textToCopy = '';
    if (activeTab === 'markdown') {
      textToCopy = editedMarkdown;
    } else {
      textToCopy = `${editedTitle}
Periode: ${startDate} s/d ${endDate} | Format: ${format.toUpperCase()}
Penulis: ${userProfile?.name}

=== 1. RINGKASAN EKSEKUTIF ===
${editedSummaryPoints.filter((s) => s.trim()).map((s) => `- ${s}`).join('\n')}

=== 2. PENCAPAIAN UTAMA ===
${editedAccomplishments.map((a, i) => `${i + 1}. ${a}`).join('\n')}

=== 3. TEMUAN & ANOMALI KUNCI ===
${editedFindings.map((f, i) => `${i + 1}. ${f}`).join('\n')}

=== 4. ISU & TINDAK LANJUT TERTUNDA ===
${editedIssues.map((o, i) => `${i + 1}. ${o}`).join('\n')}

=== 5. PRIORITAS MINGGU DEPAN ===
${editedPriorities.map((p, i) => `${i + 1}. ${p}`).join('\n')}
`;
    }

    navigator.clipboard.writeText(textToCopy);
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2000);
  };

  // Export to Print / PDF
  const handlePrint = () => {
    window.print();
  };

  // Download as Word Document (.doc format)
  const handleDownloadDoc = () => {
    const rep = getCompiledReport('Finalized');
    const content = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${rep.title}</title>
<style>
body { font-family: Calibri, sans-serif; line-height: 1.5; color: #111; margin: 2cm; }
h1 { font-size: 18pt; color: #0b192c; border-bottom: 2pt solid #0b192c; padding-bottom: 6pt; }
h2 { font-size: 14pt; color: #0d9488; margin-top: 16pt; }
h3 { font-size: 12pt; color: #333; }
p, li { font-size: 11pt; }
.meta { font-size: 10pt; color: #666; margin-bottom: 14pt; }
</style>
</head>
<body>
<h1>${userProfile.company}</h1>
<div class="meta">
  <strong>Facility:</strong> ${userProfile.facility} | <strong>Author:</strong> ${rep.author}<br>
  <strong>Report ID:</strong> ${rep.id} | <strong>Period:</strong> ${rep.startDate} to ${rep.endDate} | <strong>Status:</strong> ${rep.status}
</div>
<h2>${rep.title}</h2>
<h3>1. Executive Summary</h3>
<ul>
  ${parseSummaryBullets(rep.executiveSummary).map((item) => `<li>${item}</li>`).join('')}
</ul>
<h3>2. Key Accomplishments & Completed Activities</h3>
<ul>
  ${rep.keyAccomplishments.map((item) => `<li>${item}</li>`).join('')}
</ul>
<h3>3. Important Findings & Monitoring Highlights</h3>
<ul>
  ${rep.importantFindings.map((item) => `<li>${item}</li>`).join('')}
</ul>
<h3>4. Outstanding Issues & Action Items</h3>
<ul>
  ${rep.outstandingIssues.map((item) => `<li>${item}</li>`).join('')}
</ul>
<h3>5. Next Week's Priorities</h3>
<ul>
  ${rep.nextWeekPriorities.map((item) => `<li>${item}</li>`).join('')}
</ul>
</body>
</html>`;

    const blob = new Blob([content], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${rep.id}_weekly_report.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const compiledReportForPrint = getCompiledReport(currentReport?.status || 'Draft');

  return (
    <div className="space-y-6">
      {/* Hidden printable report component for window.print() when Weekly Report tab is active */}
      {sectionMode === 'report' && (
        <PrintableReport report={compiledReportForPrint} userProfile={userProfile} />
      )}

      {/* Top Header & Section Switcher */}
      <div className="no-print space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {appLanguage === 'id' ? 'Generator Sorotan & Laporan Mingguan' : 'Weekly Highlight & Report Generator'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {appLanguage === 'id'
                ? 'Mesin kompilasi otomatis laporan mingguan dan rangkuman handover shift/kru.'
                : 'Automated weekly report compiler and operational shift handover summary.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Sub-menu switcher: Weekly Report vs Handover Summary */}
            <div className="flex items-center p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setSectionMode('report')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  sectionMode === 'report'
                    ? 'bg-white dark:bg-slate-800 text-teal-600 dark:text-teal-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{appLanguage === 'id' ? 'Laporan Mingguan' : 'Weekly Report'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSectionMode('handover')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  sectionMode === 'handover'
                    ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <ArrowRightLeft className="h-3.5 w-3.5" />
                <span>{appLanguage === 'id' ? 'Rangkuman Handover' : 'Handover Summary'}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono ${
                    sectionMode === 'handover'
                      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {handoverCount}
                </span>
              </button>
            </div>

            {sectionMode === 'report' && (
              <>
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <History className="h-3.5 w-3.5" />
                  <span>{appLanguage === 'id' ? 'Arsip Laporan' : 'Archive'} ({reports.length})</span>
                </button>

                <button
                  type="button"
                  onClick={handleGenerate}
                  className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 shadow-sm transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{appLanguage === 'id' ? 'Generate Ulang' : 'Re-Generate'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {sectionMode === 'handover' ? (
        <HandoverSummaryPanel
          activities={activities}
          userProfile={userProfile}
          language={appLanguage}
          onUpdateActivity={saveActivity}
          onOpenDailyLog={() => setCurrentModule('daily-log')}
        />
      ) : (
        <div className="no-print space-y-6">

        {/* Configuration Bar */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Start Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {appLanguage === 'id' ? 'Tanggal Awal Periode' : 'Start Date'}
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setHasManualDateOverride(true);
                  setStartDate(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>

            {/* End Date */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {appLanguage === 'id' ? 'Tanggal Akhir Periode' : 'End Date'}
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setHasManualDateOverride(true);
                  setEndDate(e.target.value);
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>

            {/* Format Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {appLanguage === 'id' ? 'Format Laporan' : 'Report Format'}
              </label>
              <select
                value={format}
                onChange={(e) => {
                  setFormat(e.target.value as ReportFormat);
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              >
                <option value="executive">
                  {appLanguage === 'id' ? '1. Sorotan Eksekutif (Executive Highlight)' : '1. Executive Highlight'}
                </option>
                <option value="detailed">
                  {appLanguage === 'id' ? '2. Laporan Mingguan Terperinci (Detailed Report)' : '2. Detailed Weekly Report'}
                </option>
                <option value="presentation">
                  {appLanguage === 'id' ? '3. Sorotan Rapat Operasi (Meeting Deck)' : '3. Meeting Presentation Highlight'}
                </option>
              </select>
            </div>

            {/* Language Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {appLanguage === 'id' ? 'Bahasa Laporan' : 'Report Language'}
              </label>
              <select
                value={reportLang}
                onChange={(e) => {
                  setReportLang(e.target.value as Language);
                }}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none font-medium"
              >
                <option value="id">Bahasa Indonesia (Standar SKK Migas / Pertamina)</option>
                <option value="en">English (International Oil & Gas Terminology)</option>
              </select>
            </div>
          </div>

          {/* Quick presets */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/60 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-500 mr-1">Preset Rentang:</span>
              <button
                type="button"
                onClick={() => applyPreset('thisWeek')}
                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Minggu Ini
              </button>
              <button
                type="button"
                onClick={() => applyPreset('lastWeek')}
                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Minggu Lalu
              </button>
              <button
                type="button"
                onClick={() => applyPreset('last14')}
                className="rounded border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                14 Hari Terakhir
              </button>
              {(activities.length > 0 || followUps.length > 0) && (
                <button
                  type="button"
                  onClick={() => applyPreset('allLogged')}
                  className="rounded border border-teal-500/40 bg-teal-500/10 px-2 py-0.5 font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-500/20"
                >
                  Semua Data Log ({activities.length})
                </button>
              )}
            </div>

            <div className="text-[11px] text-slate-400">
              *Tersinkronisasi otomatis dengan Daily Work Log, Action Tracker, Lab & Peralatan.
            </div>
          </div>
        </div>

        {/* Live Data Sync Status Banner */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-semibold text-teal-600 dark:text-teal-400 flex items-center gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Data Terkompilasi ({startDate} s/d {endDate}):</span>
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              Daily Log: <strong className="font-mono text-slate-900 dark:text-white">{syncStats.matchedActivitiesCount}</strong>
              <span className="text-slate-400 ml-1">
                ({syncStats.matchedCompleted} Selesai, {syncStats.matchedInProgress} Berjalan)
              </span>
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              Action Tracker: <strong className="font-mono text-slate-900 dark:text-white">{syncStats.matchedFollowUpsCount}</strong>
            </span>
            <span className="text-slate-600 dark:text-slate-300">
              Lab: <strong className="font-mono text-slate-900 dark:text-white">{syncStats.matchedLabCount}</strong>
            </span>
          </div>

          {syncStats.matchedActivitiesCount === 0 && activities.length > 0 && (
            <button
              type="button"
              onClick={() => applyPreset('allLogged')}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 px-3 py-1 text-[11px] font-semibold text-amber-600 dark:text-amber-300 hover:bg-amber-500/25 transition-colors"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              <span>Ada {activities.length} aktivitas di luar rentang ini — Tampilkan Semua</span>
            </button>
          )}
          {activities.length === 0 && followUps.length === 0 && (
            <button
              type="button"
              onClick={() => setCurrentModule('daily-log')}
              className="shrink-0 text-[11px] font-semibold text-teal-500 hover:underline"
            >
              Daily Log & Action Tracker kosong — Catat Aktivitas →
            </button>
          )}
        </div>

        {/* Action Toolbar for Report: Copy, PDF Print, Download DOC, Save Draft, Finalize */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="flex items-center gap-2">
            {/* View Mode switcher */}
            <div className="flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('structured')}
                className={`flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-md ${
                  activeTab === 'structured'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Struktur Laporan</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('markdown')}
                className={`flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-md ${
                  activeTab === 'markdown'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Markdown Raw</span>
              </button>
            </div>

            {saveToast && (
              <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 ml-2">
                <Check className="h-4 w-4" />
                <span>{saveToast}</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {copiedToast ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedToast ? 'Tersalin!' : 'Salin Teks'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Export to PDF via clean browser print"
            >
              <Printer className="h-3.5 w-3.5 text-teal-500" />
              <span>Export PDF / Cetak</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadDoc}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Download Microsoft Word compatible document"
            >
              <Download className="h-3.5 w-3.5 text-blue-500" />
              <span>Unduh DOC</span>
            </button>

            <button
              type="button"
              onClick={() => handleSave('Draft')}
              className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-colors"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Simpan Draf</span>
            </button>

            <button
              type="button"
              onClick={() => handleSave('Finalized')}
              className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 shadow-sm transition-colors"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Finalisasi & Arsip</span>
            </button>
          </div>
        </div>

        {/* Live Editable Report Preview */}
        {activeTab === 'structured' ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6 shadow-sm">
            {/* Title & Metadata */}
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-2">
                <span className="font-mono text-teal-600 dark:text-teal-400 font-bold">
                  {currentReport?.id || 'REP-PREVIEW'}
                </span>
                <span>
                  {startDate} s/d {endDate} · {format.toUpperCase()} · {reportLang.toUpperCase()}
                </span>
              </div>
              <input
                type="text"
                value={editedTitle}
                onChange={(e) => setEditedTitle(e.target.value)}
                className="w-full text-lg font-bold text-slate-900 dark:text-white bg-transparent border-b border-transparent hover:border-slate-300 dark:hover:border-slate-700 focus:border-teal-500 focus:outline-none pb-1"
              />
            </div>

            {/* Section 1: Executive Summary (Bullet Points) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  1. {reportLang === 'id' ? 'Ringkasan Operasional Eksekutif' : 'Executive Operational Summary'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditedSummaryPoints([...editedSummaryPoints, ''])}
                  className="text-[11px] text-teal-500 hover:underline"
                >
                  + Tambah Poin
                </button>
              </div>
              <div className="space-y-2">
                {editedSummaryPoints.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-sm font-bold text-teal-500 mt-1.5 leading-none">•</span>
                    <textarea
                      rows={2}
                      value={item}
                      onChange={(e) => {
                        const next = [...editedSummaryPoints];
                        next[idx] = e.target.value;
                        setEditedSummaryPoints(next);
                      }}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-2.5 text-xs text-slate-800 dark:text-slate-200 leading-relaxed focus:border-teal-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditedSummaryPoints(editedSummaryPoints.filter((_, i) => i !== idx))
                      }
                      className="text-slate-400 hover:text-rose-500 mt-2 text-xs"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 2: Key Accomplishments */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  2. {reportLang === 'id' ? 'Pencapaian Utama & Pekerjaan Selesai' : 'Key Accomplishments & Completed Work'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditedAccomplishments([...editedAccomplishments, ''])}
                  className="text-[11px] text-teal-500 hover:underline"
                >
                  + Tambah Poin
                </button>
              </div>
              <div className="space-y-2">
                {editedAccomplishments.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-slate-400 mt-2">{idx + 1}.</span>
                    <textarea
                      rows={2}
                      value={item}
                      onChange={(e) => {
                        const next = [...editedAccomplishments];
                        next[idx] = e.target.value;
                        setEditedAccomplishments(next);
                      }}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-2.5 text-xs text-slate-800 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setEditedAccomplishments(editedAccomplishments.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-rose-500 mt-2 text-xs"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 3: Important Findings & Anomalies */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  3. {reportLang === 'id' ? 'Temuan Penting & Anomali (Lab / Integritas Peralatan)' : 'Important Findings & Anomalies'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditedFindings([...editedFindings, ''])}
                  className="text-[11px] text-teal-500 hover:underline"
                >
                  + Tambah Poin
                </button>
              </div>
              <div className="space-y-2">
                {editedFindings.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-slate-400 mt-2">{idx + 1}.</span>
                    <textarea
                      rows={2}
                      value={item}
                      onChange={(e) => {
                        const next = [...editedFindings];
                        next[idx] = e.target.value;
                        setEditedFindings(next);
                      }}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-2.5 text-xs text-slate-800 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setEditedFindings(editedFindings.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-rose-500 mt-2 text-xs"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 4: Outstanding Issues & Roadblocks */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
                  4. {reportLang === 'id' ? 'Isu Tertunda & Tindak Lanjut (Outstanding Issues)' : 'Outstanding Issues & Action Items'}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditedIssues([...editedIssues, ''])}
                  className="text-[11px] text-teal-500 hover:underline"
                >
                  + Tambah Poin
                </button>
              </div>
              <div className="space-y-2">
                {editedIssues.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-slate-400 mt-2">{idx + 1}.</span>
                    <textarea
                      rows={2}
                      value={item}
                      onChange={(e) => {
                        const next = [...editedIssues];
                        next[idx] = e.target.value;
                        setEditedIssues(next);
                      }}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-2.5 text-xs text-slate-800 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setEditedIssues(editedIssues.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-rose-500 mt-2 text-xs"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 5: Next Week Priorities */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                  5. {reportLang === 'id' ? 'Prioritas Kerja Minggu Depan' : "Next Week's Operational Priorities"}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditedPriorities([...editedPriorities, ''])}
                  className="text-[11px] text-teal-500 hover:underline"
                >
                  + Tambah Poin
                </button>
              </div>
              <div className="space-y-2">
                {editedPriorities.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="font-mono text-xs text-slate-400 mt-2">{idx + 1}.</span>
                    <textarea
                      rows={2}
                      value={item}
                      onChange={(e) => {
                        const next = [...editedPriorities];
                        next[idx] = e.target.value;
                        setEditedPriorities(next);
                      }}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 p-2.5 text-xs text-slate-800 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setEditedPriorities(editedPriorities.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-rose-500 mt-2 text-xs"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <textarea
              rows={24}
              value={editedMarkdown}
              onChange={(e) => setEditedMarkdown(e.target.value)}
              className="w-full font-mono text-xs text-slate-800 dark:text-slate-200 bg-transparent p-2 focus:outline-none leading-relaxed"
            />
          </div>
        )}
        </div>
      )}

      {/* History Archive Modal */}
      <ReportHistoryModal
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        reports={reports}
        language={appLanguage}
        onSelectReport={(rep) => {
          setCurrentReport(rep);
          setEditedTitle(rep.title);
          setEditedSummaryPoints(parseSummaryBullets(rep.executiveSummary));
          setEditedAccomplishments([...rep.keyAccomplishments]);
          setEditedFindings([...rep.importantFindings]);
          setEditedIssues([...rep.outstandingIssues]);
          setEditedPriorities([...rep.nextWeekPriorities]);
          setEditedMarkdown(rep.rawMarkdownContent || '');
          setStartDate(rep.startDate);
          setEndDate(rep.endDate);
          setFormat(rep.format);
          setReportLang(rep.language);
        }}
        onDeleteReport={async (id) => {
          await deleteReport(id);
        }}
      />
    </div>
  );
};
