import React, { useMemo, useState } from 'react';
import {
  Search,
  Clock,
  MapPin,
  User,
  Edit2,
  Trash2,
  FileSpreadsheet,
  AlertTriangle,
  CheckCircle2,
  FlaskConical,
  Briefcase,
  FileText,
  Check,
  CalendarClock,
} from 'lucide-react';
import { LabJobType, SampleType, SamplingPointGroup } from '../../types';
import {
  getDisplaySampleType,
  getTodayLocalYMD,
  inferSampleTypeFromCategory,
  offsetLocalYMD,
  SAMPLE_TYPE_OPTIONS,
} from './labHelpers';

interface LabHistoryListProps {
  jobType: LabJobType;
  samplingPoints: SamplingPointGroup[];
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onSelectAllFiltered: (ids: string[]) => void;
  onClearSelection: () => void;
  onOpenReport: (ids: string[]) => void;
  onEdit: (point: SamplingPointGroup) => void;
  onDeleteRequest: (pointId: string) => void;
  onPreviewImage: (imageUrl: string) => void;
}

export const LabHistoryList: React.FC<LabHistoryListProps> = ({
  jobType,
  samplingPoints,
  selectedIds,
  onToggleSelect,
  onSelectAllFiltered,
  onClearSelection,
  onOpenReport,
  onEdit,
  onDeleteRequest,
  onPreviewImage,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSampleType, setSelectedSampleType] = useState<'ALL' | SampleType>('ALL');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | '7d'>('all');

  const today = getTodayLocalYMD();
  const sevenDaysAgo = offsetLocalYMD(-7);

  const recordsForJobType = useMemo(() => {
    return samplingPoints.filter((pt) => {
      const ptType: LabJobType = pt.jobType || 'Daily Routine';
      return ptType === jobType;
    });
  }, [samplingPoints, jobType]);

  const filteredPoints = useMemo(() => {
    return recordsForJobType.filter((pt) => {
      const resolvedSampleType: SampleType =
        pt.sampleType || inferSampleTypeFromCategory(pt.category);

      if (selectedSampleType !== 'ALL' && resolvedSampleType !== selectedSampleType) {
        return false;
      }
      if (dateFilter === 'today' && pt.sampleDate !== today) {
        return false;
      }
      if (dateFilter === '7d' && pt.sampleDate < sevenDaysAgo) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const sampleTypeText = getDisplaySampleType(
          pt.sampleType,
          pt.otherSampleType,
          pt.category
        ).toLowerCase();
        const hit =
          pt.samplingPoint.toLowerCase().includes(q) ||
          pt.wellOrUnit.toLowerCase().includes(q) ||
          (pt.sampleId && pt.sampleId.toLowerCase().includes(q)) ||
          sampleTypeText.includes(q) ||
          (pt.testedBy && pt.testedBy.toLowerCase().includes(q)) ||
          (pt.remarks && pt.remarks.toLowerCase().includes(q)) ||
          (pt.requester && pt.requester.toLowerCase().includes(q)) ||
          (pt.additionalJobType && pt.additionalJobType.toLowerCase().includes(q)) ||
          pt.parameters.some(
            (p) =>
              p.name.toLowerCase().includes(q) ||
              (p.method && p.method.toLowerCase().includes(q)) ||
              (p.remarks && p.remarks.toLowerCase().includes(q))
          );
        if (!hit) return false;
      }
      return true;
    });
  }, [recordsForJobType, selectedSampleType, dateFilter, today, sevenDaysAgo, searchQuery]);

  const filteredIds = useMemo(() => filteredPoints.map((pt) => pt.id), [filteredPoints]);
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));

  return (
    <div className="space-y-4">
      {/* Filter & Search Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xs font-bold text-slate-900 dark:text-white mr-1">
            {jobType === 'Daily Routine'
              ? `Riwayat Daily Routine (${filteredPoints.length})`
              : `Riwayat Additional Job (${filteredPoints.length})`}
          </h3>

          <div className="flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px]">
            {[
              { id: 'all', label: 'Semua' },
              { id: 'today', label: 'Hari Ini' },
              { id: '7d', label: '7 Hari' },
            ].map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDateFilter(d.id as 'all' | 'today' | '7d')}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  dateFilter === d.id
                    ? 'bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 font-bold shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-white'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <select
            value={selectedSampleType}
            onChange={(e) => setSelectedSampleType(e.target.value as 'ALL' | SampleType)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
          >
            <option value="ALL">Semua Sample Type</option>
            {SAMPLE_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {filteredPoints.length > 0 && (
            <button
              type="button"
              onClick={() =>
                allFilteredSelected ? onClearSelection() : onSelectAllFiltered(filteredIds)
              }
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-teal-500/50 hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
            >
              {allFilteredSelected ? 'Batal Pilih Semua' : 'Pilih Semua Tampil'}
            </button>
          )}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari Sampling Point, Sample ID, analis..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-teal-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Multi-sample PDF Report Bar */}
      {selectedIds.length > 0 && (
        <div className="rounded-xl border border-teal-500/35 bg-teal-50/70 dark:bg-teal-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-800 dark:text-slate-100">
            <strong className="font-mono text-teal-700 dark:text-teal-300">
              {selectedIds.length} sampel
            </strong>{' '}
            dipilih untuk digabungkan ke dalam Laboratory Analysis Report PDF (1 sampel per halaman).
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearSelection}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              Batal Pilih
            </button>
            <button
              type="button"
              onClick={() => onOpenReport(selectedIds)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Buat Report PDF ({selectedIds.length} Sampel)</span>
            </button>
          </div>
        </div>
      )}

      {/* Cards Grid */}
      {filteredPoints.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <FlaskConical className="mx-auto h-9 w-9 text-slate-400 mb-2" />
          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
            {jobType === 'Daily Routine'
              ? 'Belum Ada Data Daily Routine pada Filter Ini'
              : 'Belum Ada Data Additional Job pada Filter Ini'}
          </h4>
          <p className="text-xs text-slate-500 mt-1">
            Gunakan form di atas untuk mencatat deskripsi sampel dan hasil analisis laboratorium terbaru.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredPoints.map((point) => {
            const isSelected = selectedIds.includes(point.id);
            const sampleTypeLabel = getDisplaySampleType(
              point.sampleType,
              point.otherSampleType,
              point.category
            );
            const analysisDateStr = point.analysisDate || point.sampleDate;
            const analysisTimeStr = point.analysisTime || point.sampleTime || '00:00';

            return (
              <div
                key={point.id}
                className={`rounded-xl border transition-all shadow-xs bg-white dark:bg-slate-900 overflow-hidden ${
                  isSelected
                    ? 'border-teal-500 ring-1 ring-teal-500/40'
                    : point.overallStatus === 'Out of Spec'
                    ? 'border-rose-500/40 hover:border-rose-500'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                {/* Header */}
                <div className="p-4 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/30">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleSelect(point.id)}
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                          isSelected
                            ? 'border-teal-600 bg-teal-600 text-white'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-teal-500'
                        }`}
                        title="Pilih untuk Report PDF Gabungan"
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </button>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-mono text-[10px] text-teal-700 dark:text-teal-300 font-bold bg-teal-500/10 border border-teal-500/20 px-2 py-0.5 rounded">
                            {point.sampleId || point.id}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-200/70 dark:bg-slate-800 px-2 py-0.5 rounded">
                            {sampleTypeLabel}
                          </span>
                          {point.additionalJobType && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 px-2 py-0.5 rounded">
                              <Briefcase className="h-2.5 w-2.5" />
                              {point.additionalJobType}
                            </span>
                          )}
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded ${
                              point.overallStatus === 'Out of Spec'
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                : point.overallStatus === 'Partial'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {point.overallStatus === 'Out of Spec' ? (
                              <AlertTriangle className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            <span>
                              {point.overallStatus === 'Partial'
                                ? 'Sebagian Diuji'
                                : point.overallStatus}
                            </span>
                          </span>
                        </div>

                        <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5 truncate">
                          {point.samplingPoint}
                        </h4>

                        <div className="flex items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                          {point.wellOrUnit && point.wellOrUnit !== point.samplingPoint && (
                            <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                              <MapPin className="h-3 w-3 text-teal-500" />
                              {point.wellOrUnit}
                            </span>
                          )}
                          <span className="flex items-center gap-1" title="Sampling Date">
                            <Clock className="h-3 w-3 text-slate-400" />
                            Sampling: {point.sampleDate} {point.sampleTime}
                          </span>
                          <span className="flex items-center gap-1" title="Analysis Date">
                            <CalendarClock className="h-3 w-3 text-teal-500" />
                            Analisis: {analysisDateStr} {analysisTimeStr}
                          </span>
                          <span className="flex items-center gap-1">
                            <User className="h-3 w-3 text-slate-400" />
                            {point.testedBy} ({point.shift})
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenReport([point.id])}
                        className="inline-flex items-center gap-1 rounded-lg border border-teal-500/30 bg-teal-500/10 px-2 py-1 text-[11px] font-bold text-teal-700 dark:text-teal-300 hover:bg-teal-500/20 transition-colors"
                        title="Lihat Detail Report & Export PDF"
                      >
                        <FileText className="h-3 w-3" />
                        <span>PDF</span>
                      </button>

                      {point.imageAttachment && (
                        <button
                          type="button"
                          onClick={() => onPreviewImage(point.imageAttachment!)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-teal-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Lihat Foto Logsheet"
                        >
                          <FileSpreadsheet className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onEdit(point)}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-teal-600 dark:hover:text-teal-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        title="Edit Data Analisis"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRequest(point.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                        title="Hapus Data"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Additional Job extra metadata banner */}
                {jobType === 'Additional Job' &&
                  (point.analysisPurpose || point.requester || point.additionalNotes) && (
                    <div className="px-4 py-2 bg-cyan-500/5 border-b border-slate-100 dark:border-slate-800/70 text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                      {point.analysisPurpose && (
                        <span>
                          <strong>Tujuan:</strong> {point.analysisPurpose}
                        </span>
                      )}
                      {point.requester && (
                        <span>
                          <strong>Requester:</strong> {point.requester}
                        </span>
                      )}
                      {point.additionalNotes && (
                        <span>
                          <strong>Info:</strong> {point.additionalNotes}
                        </span>
                      )}
                    </div>
                  )}

                {/* Parameters Table */}
                <div className="p-3.5 space-y-2">
                  <div className="overflow-x-auto rounded-lg border border-slate-100 dark:border-slate-800/80">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950/50 text-[10px] uppercase text-slate-500">
                        <tr>
                          <th className="py-1.5 px-2.5">Parameter</th>
                          <th className="py-1.5 px-2.5">Method</th>
                          <th className="py-1.5 px-2.5">Unit</th>
                          <th className="py-1.5 px-2.5 text-right">Result</th>
                          <th className="py-1.5 px-2.5">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                        {point.parameters.map((param, idx) => {
                          const isNotAnalyzed =
                            param.notAnalyzed ||
                            param.status === 'Not Analyzed' ||
                            param.value === null ||
                            param.value === undefined;
                          const noteText =
                            param.remarks?.trim() ||
                            (!isNotAnalyzed && param.status === 'Out of Spec'
                              ? `Out of Spec${param.maxSpec !== undefined ? ` (Max ${param.maxSpec})` : ''}`
                              : '');

                          return (
                            <tr key={param.id || idx}>
                              <td className="py-1.5 px-2.5 font-medium text-slate-800 dark:text-slate-200">
                                {param.name}
                              </td>
                              <td className="py-1.5 px-2.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                                {param.method || '-'}
                              </td>
                              <td className="py-1.5 px-2.5 font-mono text-[11px] text-slate-500">
                                {param.unit || '-'}
                              </td>
                              <td className="py-1.5 px-2.5 text-right font-mono font-bold tabular-nums">
                                {isNotAnalyzed ? (
                                  <span className="text-[11px] font-normal italic text-slate-400">
                                    Belum tersedia
                                  </span>
                                ) : (
                                  <span
                                    className={
                                      param.status === 'Out of Spec'
                                        ? 'text-rose-500'
                                        : 'text-slate-900 dark:text-white'
                                    }
                                  >
                                    {param.value}
                                  </span>
                                )}
                              </td>
                              <td className="py-1.5 px-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {noteText ? (
                                  <span
                                    className={
                                      !isNotAnalyzed && param.status === 'Out of Spec'
                                        ? 'text-rose-500 font-semibold'
                                        : ''
                                    }
                                  >
                                    {noteText}
                                  </span>
                                ) : (
                                  '-'
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {point.remarks && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40 px-3 py-2 rounded-lg border border-slate-100 dark:border-slate-800/60">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Notes Sampel:{' '}
                      </span>
                      {point.remarks}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
