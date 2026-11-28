import React, { useState, useMemo } from 'react';
import {
  FlaskConical,
  Briefcase,
  TrendingUp,
  AlertTriangle,
  Sparkles,
  Camera,
  FileText,
  ClipboardPlus,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { LabJobType, SamplingPointGroup } from '../../types';
import { ImageSamplingExtractionModal } from './ImageSamplingExtractionModal';
import { LabEntryWorkspace } from './LabEntryWorkspace';
import { LabHistoryList } from './LabHistoryList';
import { LabTrendingView } from './LabTrendingView';
import { LabReportModal } from './LabReportModal';

type LabModuleMode = 'input-data' | 'daily-routine' | 'additional-job' | 'trending';

export const LabMonitoringView: React.FC = () => {
  const {
    samplingPoints,
    labTemplates,
    deleteSamplingPoint,
    language,
  } = useApp();

  const [activeMode, setActiveMode] = useState<LabModuleMode>('input-data');
  const [inputJobType, setInputJobType] = useState<LabJobType>('Daily Routine');
  const [editingRecord, setEditingRecord] = useState<SamplingPointGroup | null>(null);
  const [selectedHistoryIds, setSelectedHistoryIds] = useState<string[]>([]);

  // Modals
  const [isAiScanOpen, setIsAiScanOpen] = useState(false);
  const [reportModalIds, setReportModalIds] = useState<string[] | null>(null);
  const [deletingPointId, setDeletingPointId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const counts = useMemo(() => {
    let daily = 0;
    let additional = 0;
    samplingPoints.forEach((pt) => {
      const jt: LabJobType = pt.jobType || 'Daily Routine';
      if (jt === 'Additional Job') additional++;
      else daily++;
    });
    return { daily, additional };
  }, [samplingPoints]);

  const outOfSpecPoints = useMemo(
    () => samplingPoints.filter((p) => p.overallStatus === 'Out of Spec'),
    [samplingPoints]
  );

  const handleModeSwitch = (mode: LabModuleMode) => {
    setActiveMode(mode);
    if (mode !== 'input-data') {
      setEditingRecord(null);
    }
    setSelectedHistoryIds([]);
  };

  const handleStartEdit = (point: SamplingPointGroup) => {
    const ptType: LabJobType = point.jobType || 'Daily Routine';
    setInputJobType(ptType);
    setEditingRecord(point);
    setActiveMode('input-data');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleHistorySelect = (id: string) => {
    setSelectedHistoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleOpenBatchReportFromHeader = () => {
    if (selectedHistoryIds.length > 0) {
      setReportModalIds(selectedHistoryIds);
    } else if (samplingPoints.length > 0) {
      setReportModalIds([samplingPoints[0].id]);
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {language === 'id'
                ? 'Lab & Monitoring'
                : 'Laboratory & Production Monitoring'}
            </h1>
            <span className="rounded-md bg-teal-500/10 border border-teal-500/20 px-2 py-0.5 text-[11px] font-mono text-teal-600 dark:text-teal-400 font-semibold">
              {labTemplates.length} Template · {samplingPoints.length} Rekaman
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'id'
              ? 'Input deskripsi sampel & hasil analisis terintegrasi, arsip Daily Routine & Additional Job, trending multi-parameter, serta Laboratory Analysis Report PDF.'
              : 'Integrated sample description & lab analysis workflow, Daily Routine & Additional Job archives, multi-parameter trending, and PDF reporting.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {samplingPoints.length > 0 && (
            <button
              type="button"
              onClick={handleOpenBatchReportFromHeader}
              className="flex items-center gap-1.5 rounded-lg border border-teal-500/30 bg-teal-500/10 px-3.5 py-2 text-xs font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-500/20 transition-colors"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>
                {selectedHistoryIds.length > 0
                  ? `Report PDF (${selectedHistoryIds.length})`
                  : 'Report PDF'}
              </span>
            </button>
          )}

          {/* Keep AI Logsheet Upload */}
          <button
            type="button"
            onClick={() => setIsAiScanOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-teal-600 to-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:from-teal-500 hover:to-cyan-500 shadow-md shadow-teal-500/20 transition-all"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <Camera className="h-3.5 w-3.5" />
            <span>{language === 'id' ? 'Upload Foto Logsheet (AI)' : 'Upload Logsheet (AI)'}</span>
          </button>
        </div>
      </div>

      {/* 4 Primary Tabs Navigation */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 shadow-xs">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => handleModeSwitch('input-data')}
            className={`flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition-all ${
              activeMode === 'input-data'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ClipboardPlus className="h-4 w-4" />
            <span>{editingRecord ? 'Edit Data' : 'Input Data'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch('daily-routine')}
            className={`flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition-all ${
              activeMode === 'daily-routine'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <FlaskConical className="h-4 w-4" />
            <span>Daily Routine</span>
            <span
              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                activeMode === 'daily-routine'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {counts.daily}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch('additional-job')}
            className={`flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition-all ${
              activeMode === 'additional-job'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Briefcase className="h-4 w-4" />
            <span>Additional Job</span>
            <span
              className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                activeMode === 'additional-job'
                  ? 'bg-white/20 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {counts.additional}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleModeSwitch('trending')}
            className={`flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold transition-all ${
              activeMode === 'trending'
                ? 'bg-teal-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            <span>Trending &amp; Export</span>
          </button>
        </div>
      </div>

      {/* Out of Spec Alert Banner */}
      {activeMode !== 'trending' && outOfSpecPoints.length > 0 && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-50/40 dark:bg-rose-950/20 p-3.5 text-xs">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-rose-700 dark:text-rose-300">
                Peringatan Parameter Out-of-Spec ({outOfSpecPoints.length} Titik Sampling):
              </span>
              <ul className="mt-1 list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-400">
                {outOfSpecPoints.slice(0, 4).map((p) => (
                  <li key={p.id}>
                    <strong>{p.samplingPoint}</strong> ({p.sampleDate} · {p.sampleId || p.id}) —{' '}
                    {p.parameters
                      .filter((param) => param.status === 'Out of Spec')
                      .map(
                        (param) =>
                          `${param.name}: ${param.value} ${param.unit} (Maks: ${param.maxSpec ?? '-'})`
                      )
                      .join(', ')}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: INPUT DATA */}
      {activeMode === 'input-data' && (
        <LabEntryWorkspace
          key={`entry-workspace-${editingRecord?.id || 'new'}`}
          jobType={inputJobType}
          onJobTypeChange={setInputJobType}
          editingRecord={editingRecord}
          onCancelEdit={() => setEditingRecord(null)}
          onOpenReport={(recordId) => setReportModalIds([recordId])}
        />
      )}

      {/* TAB 2: DAILY ROUTINE */}
      {activeMode === 'daily-routine' && (
        <LabHistoryList
          jobType="Daily Routine"
          samplingPoints={samplingPoints}
          selectedIds={selectedHistoryIds}
          onToggleSelect={handleToggleHistorySelect}
          onSelectAllFiltered={(ids) =>
            setSelectedHistoryIds((prev) => Array.from(new Set([...prev, ...ids])))
          }
          onClearSelection={() => setSelectedHistoryIds([])}
          onOpenReport={(ids) => setReportModalIds(ids)}
          onEdit={handleStartEdit}
          onDeleteRequest={(id) => setDeletingPointId(id)}
          onPreviewImage={(url) => setPreviewImage(url)}
        />
      )}

      {/* TAB 3: ADDITIONAL JOB */}
      {activeMode === 'additional-job' && (
        <LabHistoryList
          jobType="Additional Job"
          samplingPoints={samplingPoints}
          selectedIds={selectedHistoryIds}
          onToggleSelect={handleToggleHistorySelect}
          onSelectAllFiltered={(ids) =>
            setSelectedHistoryIds((prev) => Array.from(new Set([...prev, ...ids])))
          }
          onClearSelection={() => setSelectedHistoryIds([])}
          onOpenReport={(ids) => setReportModalIds(ids)}
          onEdit={handleStartEdit}
          onDeleteRequest={(id) => setDeletingPointId(id)}
          onPreviewImage={(url) => setPreviewImage(url)}
        />
      )}

      {/* TAB 4: TRENDING & EXPORT */}
      {activeMode === 'trending' && <LabTrendingView />}

      {/* Laboratory Analysis Report & PDF Export Modal */}
      <LabReportModal
        isOpen={Boolean(reportModalIds && reportModalIds.length > 0)}
        initialRecordIds={reportModalIds || []}
        onClose={() => setReportModalIds(null)}
      />

      {/* AI Logsheet Extraction Modal (preserved) */}
      <ImageSamplingExtractionModal
        isOpen={isAiScanOpen}
        onClose={() => setIsAiScanOpen(false)}
        onSaved={() => {
          // Automatic re-render via AppContext
        }}
      />

      {/* Delete Confirmation Modal */}
      {deletingPointId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              Konfirmasi Hapus Data Analisis
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Hapus rekaman sampling point <strong className="font-mono">{deletingPointId}</strong>{' '}
              beserta seluruh parameter hasilnya? Template format analisis tidak akan terhapus.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingPointId(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteSamplingPoint(deletingPointId);
                  if (editingRecord?.id === deletingPointId) {
                    setEditingRecord(null);
                  }
                  setSelectedHistoryIds((prev) =>
                    prev.filter((id) => id !== deletingPointId)
                  );
                  setDeletingPointId(null);
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Logsheet Photo Preview Modal */}
      {previewImage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
          <div className="relative max-w-3xl max-h-[85vh] rounded-2xl border border-slate-700 bg-slate-900 p-2 overflow-hidden shadow-2xl">
            <button
              type="button"
              onClick={() => setPreviewImage(null)}
              className="absolute top-4 right-4 z-10 rounded-full bg-slate-950/80 p-1.5 text-white hover:bg-rose-600 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={previewImage}
              alt="Logsheet attachment"
              className="max-h-[80vh] w-auto object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
};
