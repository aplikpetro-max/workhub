import React, { useState, useMemo } from 'react';
import {
  FlaskConical,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  Download,
  Trash2,
  TrendingUp,
  Sparkles,
  Camera,
  Layers,
  Edit2,
  FileSpreadsheet,
  Clock,
  User,
  MapPin,
  Maximize2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  SamplingPointGroup,
  LabMonitoringRecord,
  LabMonitoringCategory,
} from '../../types';
import { ParameterTrendChart } from './ParameterTrendChart';
import { ImageSamplingExtractionModal } from './ImageSamplingExtractionModal';
import { PointSamplingEditModal } from './PointSamplingEditModal';

export const LabMonitoringView: React.FC = () => {
  const {
    samplingPoints,
    labRecords,
    deleteSamplingPoint,
    deleteLabRecord,
    language,
    userProfile,
  } = useApp();

  const [viewMode, setViewMode] = useState<'points' | 'parameters'>('points');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedParameter, setSelectedParameter] = useState<string>('Water Cut (BS&W)');

  // Modal triggers
  const [isAiScanOpen, setIsAiScanOpen] = useState(false);
  const [isPointModalOpen, setIsPointModalOpen] = useState(false);
  const [pointToEdit, setPointToEdit] = useState<SamplingPointGroup | null>(null);
  const [deletingPointId, setDeletingPointId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const todayStr = new Date().toISOString().split('T')[0];

  // Unique parameters list for trend chart selector
  const uniqueParameters = useMemo(() => {
    const s = new Set<string>();
    labRecords.forEach((r) => {
      if (r.parameterName) s.add(r.parameterName.trim());
    });
    return Array.from(s).sort();
  }, [labRecords]);

  useMemo(() => {
    if (uniqueParameters.length > 0 && !uniqueParameters.includes(selectedParameter)) {
      setSelectedParameter(uniqueParameters[0]);
    }
  }, [uniqueParameters, selectedParameter]);

  // Filtered Sampling Points
  const filteredSamplingPoints = useMemo(() => {
    return samplingPoints.filter((pt) => {
      if (selectedCategory !== 'ALL' && pt.category !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesPoint =
          pt.samplingPoint.toLowerCase().includes(q) ||
          pt.wellOrUnit.toLowerCase().includes(q) ||
          (pt.remarks && pt.remarks.toLowerCase().includes(q)) ||
          pt.parameters.some((p) => p.name.toLowerCase().includes(q));
        if (!matchesPoint) return false;
      }
      return true;
    });
  }, [samplingPoints, selectedCategory, searchQuery]);

  // Filtered individual lab records (for parameters view)
  const filteredRecords = useMemo(() => {
    return labRecords.filter((r) => {
      if (selectedCategory !== 'ALL' && r.category !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          r.parameterName.toLowerCase().includes(q) ||
          r.wellOrUnit.toLowerCase().includes(q) ||
          r.samplingPoint.toLowerCase().includes(q) ||
          (r.remarks && r.remarks.toLowerCase().includes(q)) ||
          r.id.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [labRecords, selectedCategory, searchQuery]);

  const outOfSpecCount = samplingPoints.filter((p) => p.overallStatus === 'Out of Spec').length;

  // Export CSV
  const handleExportCSV = () => {
    const headers = [
      'Point ID',
      'Sampling Point',
      'Well / Unit',
      'Sample Date',
      'Sample Time',
      'Category',
      'Shift',
      'Parameter',
      'Value',
      'Unit',
      'Max Spec',
      'Status',
      'Tested By',
      'Remarks',
    ];

    const rows: string[][] = [];
    samplingPoints.forEach((pt) => {
      pt.parameters.forEach((param) => {
        rows.push([
          `"${pt.id}"`,
          `"${pt.samplingPoint}"`,
          `"${pt.wellOrUnit}"`,
          `"${pt.sampleDate}"`,
          `"${pt.sampleTime}"`,
          `"${pt.category}"`,
          `"${pt.shift}"`,
          `"${param.name}"`,
          String(param.value),
          `"${param.unit}"`,
          param.maxSpec !== undefined ? String(param.maxSpec) : '',
          `"${param.status}"`,
          `"${pt.testedBy}"`,
          `"${(pt.remarks || '').replace(/"/g, '""')}"`,
        ]);
      });
    });

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encoded = encodeURI(csvContent);
    const link = document.createElement('a');
    link.href = encoded;
    link.download = `workhub_sampling_points_${todayStr}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {language === 'id'
                ? 'Pemantauan Laboratorium & Kualitas Produksi'
                : 'Laboratory & Production Monitoring'}
            </h1>
            <span className="rounded-full bg-teal-500/10 border border-teal-500/20 px-2 py-0.5 text-[11px] font-mono text-teal-400 font-semibold">
              Per Point Sampling
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'id'
              ? 'Pencatatan data fluida terstruktur per titik sampling sumur & proses dengan fitur upload foto tiket/logsheet AI.'
              : 'Structured sampling point monitoring with direct logsheet image scan and multi-parameter analysis.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Direct Image Upload & AI Translation Button */}
          <button
            type="button"
            onClick={() => setIsAiScanOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-teal-600 to-cyan-600 px-3.5 py-1.5 text-xs font-bold text-white hover:from-teal-500 hover:to-cyan-500 shadow-md shadow-teal-500/20 transition-all"
          >
            <Sparkles className="h-4 w-4 text-amber-300" />
            <Camera className="h-3.5 w-3.5" />
            <span>{language === 'id' ? 'Upload Foto Logsheet (AI)' : 'Upload Logsheet (AI)'}</span>
          </button>

          {/* Manual Add Point Button */}
          <button
            type="button"
            onClick={() => {
              setPointToEdit(null);
              setIsPointModalOpen(true);
            }}
            className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 shadow-xs transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{language === 'id' ? 'Tambah Point Sampling' : 'New Sampling Point'}</span>
          </button>

          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Out of Spec Alert Banner */}
      {outOfSpecCount > 0 && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-50/20 dark:bg-rose-950/20 p-4 text-xs">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-rose-700 dark:text-rose-300">
                {language === 'id'
                  ? 'Peringatan Titik Sampling Out-of-Spec:'
                  : 'Sampling Point Out-of-Spec Alert:'}
              </span>{' '}
              <span className="text-slate-700 dark:text-slate-300">
                {language === 'id'
                  ? `Terdapat ${outOfSpecCount} titik sampling dengan parameter melampaui batas toleransi proses:`
                  : `${outOfSpecCount} sampling points have parameters that exceeded normal technical specifications:`}
              </span>
              <ul className="mt-1 list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-400">
                {samplingPoints
                  .filter((p) => p.overallStatus === 'Out of Spec')
                  .map((p) => (
                    <li key={p.id}>
                      <strong>{p.wellOrUnit}</strong> ({p.samplingPoint}) ·{' '}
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

      {/* Primary View Mode Switcher + Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          {/* Main View Toggle */}
          <div className="flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setViewMode('points')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-bold transition-all ${
                viewMode === 'points'
                  ? 'bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>{language === 'id' ? 'Per Point Sampling' : 'Per Sampling Point'}</span>
              <span className="ml-1 rounded bg-teal-500/10 px-1.5 py-0.2 font-mono text-[10px]">
                {samplingPoints.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('parameters')}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                viewMode === 'parameters'
                  ? 'bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-xs font-bold'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <TrendingUp className="h-3.5 w-3.5" />
              <span>{language === 'id' ? 'Tren Parameter & Tabel Lengkap' : 'Parameter Trends & Full Grid'}</span>
            </button>
          </div>

          {/* Search bar */}
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === 'id'
                  ? 'Cari titik sampling, sumur, parameter...'
                  : 'Search point, well, parameter...'
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Category Tabs */}
        <div className="flex flex-wrap items-center gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
          {[
            { id: 'ALL', labelId: 'Semua Kategori', labelEn: 'All Categories' },
            { id: 'Liquid', labelId: 'Liquid (BS&W, OIW, Salinity)', labelEn: 'Liquid' },
            { id: 'Chemical', labelId: 'Injeksi Kimia', labelEn: 'Chemical Injection' },
            { id: 'Gas', labelId: 'Gas Alam & H2S', labelEn: 'Gas & H2S' },
            { id: 'WellTest', labelId: 'Uji Sumur (Well Test)', labelEn: 'Well Test' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedCategory(tab.id)}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedCategory === tab.id
                  ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400 font-bold'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {language === 'id' ? tab.labelId : tab.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* VIEW MODE 1: PER POINT SAMPLING (PRIMARY FOCUS) */}
      {viewMode === 'points' && (
        <div className="space-y-4">
          {filteredSamplingPoints.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
              <FlaskConical className="mx-auto h-10 w-10 text-slate-400 mb-2" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {language === 'id'
                  ? 'Belum Ada Data Point Sampling'
                  : 'No Sampling Points Found'}
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
                {language === 'id'
                  ? 'Unggah foto logsheet langsung dari lapangan atau tambahkan titik sampling secara manual.'
                  : 'Upload field logsheet photo or manually create sampling point groups.'}
              </p>
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsAiScanOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-500"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Upload Foto Logsheet (AI)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPointToEdit(null);
                    setIsPointModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Manual</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredSamplingPoints.map((point) => (
                <div
                  key={point.id}
                  className={`rounded-xl border transition-all shadow-xs bg-white dark:bg-slate-900 overflow-hidden ${
                    point.overallStatus === 'Out of Spec'
                      ? 'border-rose-500/40 hover:border-rose-500'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {/* Point Card Header */}
                  <div className="p-4 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-950/30">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[10px] text-teal-600 dark:text-teal-400 font-bold bg-teal-500/10 px-2 py-0.5 rounded">
                            {point.id}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 bg-slate-200 dark:bg-slate-800 px-2 py-0.5 rounded">
                            {point.category}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded ${
                              point.overallStatus === 'Out of Spec'
                                ? 'bg-rose-500/20 text-rose-400'
                                : 'bg-emerald-500/20 text-emerald-400'
                            }`}
                          >
                            {point.overallStatus === 'Out of Spec' ? (
                              <AlertTriangle className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            <span>{point.overallStatus}</span>
                          </span>
                        </div>

                        <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5 truncate">
                          {point.samplingPoint}
                        </h3>

                        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                          <span className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                            <MapPin className="h-3 w-3 text-teal-500" />
                            {point.wellOrUnit}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3 text-slate-400" />
                            {point.sampleDate} {point.sampleTime} ({point.shift})
                          </span>
                          <span className="flex items-center gap-1">
                            <User className="h-3 w-3 text-slate-400" />
                            {point.testedBy}
                          </span>
                        </div>
                      </div>

                      {/* Card actions */}
                      <div className="flex items-center gap-1 shrink-0">
                        {point.imageAttachment && (
                          <button
                            type="button"
                            onClick={() => setPreviewImage(point.imageAttachment || null)}
                            className="rounded-lg p-1.5 text-slate-400 hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Lihat Foto Logsheet"
                          >
                            <FileSpreadsheet className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setPointToEdit(point);
                            setIsPointModalOpen(true);
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Edit Point Sampling"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingPointId(point.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                          title="Hapus Point"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Measured Parameters List */}
                  <div className="p-4 space-y-2.5">
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                      Parameter Terukur ({point.parameters.length}):
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {point.parameters.map((param, pIdx) => (
                        <div
                          key={pIdx}
                          className={`rounded-lg p-2.5 border transition-colors flex items-center justify-between ${
                            param.status === 'Out of Spec'
                              ? 'border-rose-500/30 bg-rose-500/5'
                              : 'border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-950/40'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                              {param.name}
                            </p>
                            <p className="text-[10px] text-slate-400 font-mono">
                              Spec: {param.minSpec !== undefined ? param.minSpec : 0} -{' '}
                              {param.maxSpec !== undefined ? param.maxSpec : '-'} {param.unit}
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            <span
                              className={`font-mono text-sm font-bold tabular-nums ${
                                param.status === 'Out of Spec'
                                  ? 'text-rose-500 font-extrabold'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {param.value} {param.unit}
                            </span>
                            <div className="text-[9px] font-mono mt-0.5">
                              {param.status === 'Out of Spec' ? (
                                <span className="text-rose-500 font-bold uppercase tracking-wider">
                                  Out of Spec
                                </span>
                              ) : (
                                <span className="text-emerald-500">In Spec</span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Remarks & Observation */}
                    {point.remarks && (
                      <div className="mt-3 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/50 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800/60">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">Catatan: </span>
                        {point.remarks}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW MODE 2: HISTORICAL TREND & PARAMETER TABLE */}
      {viewMode === 'parameters' && (
        <div className="space-y-5">
          {/* Interactive Trend Chart Card */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-teal-500" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {language === 'id'
                      ? 'Tren Parameter & Nilai Toleransi Uji'
                      : 'Parameter Historical Trend & Threshold'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === 'id'
                      ? 'Visualisasi fluktuasi pengukuran terhadap garis batas spesifikasi'
                      : 'Time-series curve against upper limit specification'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">
                  {language === 'id' ? 'Pilih Parameter:' : 'Parameter:'}
                </span>
                <select
                  value={selectedParameter}
                  onChange={(e) => setSelectedParameter(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 font-medium focus:outline-none"
                >
                  {uniqueParameters.map((param) => (
                    <option key={param} value={param}>
                      {param}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <ParameterTrendChart
              records={labRecords}
              parameterName={selectedParameter}
              language={language}
            />
          </div>

          {/* Individual records table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">Tanggal & Uji</th>
                    <th className="py-3 px-4">Sumur / Unit</th>
                    <th className="py-3 px-4">Titik Sampling</th>
                    <th className="py-3 px-4">Parameter</th>
                    <th className="py-3 px-4">Hasil Uji</th>
                    <th className="py-3 px-4">Spesifikasi</th>
                    <th className="py-3 px-4">Status QC</th>
                    <th className="py-3 px-4">Analis / Shift</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        {language === 'id'
                          ? 'Tidak ada data pengujian yang cocok.'
                          : 'No lab test records found.'}
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((r) => (
                      <tr
                        key={r.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 px-4 font-mono whitespace-nowrap">
                          <div className="font-semibold text-teal-600 dark:text-teal-400">{r.id}</div>
                          <div className="text-[11px] text-slate-400">
                            {r.sampleDate} {r.sampleTime}
                          </div>
                        </td>

                        <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {r.wellOrUnit}
                        </td>

                        <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400 max-w-xs truncate">
                          {r.samplingPoint}
                        </td>

                        <td className="py-3.5 px-4 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {r.parameterName}
                        </td>

                        <td className="py-3.5 px-4 font-mono font-bold whitespace-nowrap text-sm tabular-nums">
                          <span
                            className={
                              r.status === 'Out of Spec'
                                ? 'text-rose-500'
                                : 'text-slate-900 dark:text-white'
                            }
                          >
                            {r.value} {r.unit}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {r.minSpec !== undefined ? r.minSpec : 0} -{' '}
                          {r.maxSpec !== undefined ? r.maxSpec : '-'} {r.unit}
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                              r.status === 'Out of Spec'
                                ? 'text-rose-500'
                                : 'text-emerald-500'
                            }`}
                          >
                            {r.status === 'Out of Spec' ? (
                              <AlertTriangle className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            <span>{r.status}</span>
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap text-[11px] text-slate-500">
                          <div>{r.testedBy}</div>
                          <div className="text-[10px] text-slate-400">{r.shift}</div>
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => deleteLabRecord(r.id)}
                            className="rounded p-1 text-slate-400 hover:text-rose-500"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* AI Logsheet Extraction Modal */}
      <ImageSamplingExtractionModal
        isOpen={isAiScanOpen}
        onClose={() => setIsAiScanOpen(false)}
        onSaved={() => {
          // Automatic re-render via context
        }}
      />

      {/* Point Sampling Add/Edit Modal */}
      <PointSamplingEditModal
        isOpen={isPointModalOpen}
        onClose={() => {
          setIsPointModalOpen(false);
          setPointToEdit(null);
        }}
        pointToEdit={pointToEdit}
        onSaved={() => {
          // Automatic re-render via context
        }}
      />

      {/* Delete Confirmation Modal for Point Sampling */}
      {deletingPointId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              {language === 'id' ? 'Konfirmasi Hapus Point Sampling' : 'Delete Sampling Point'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {language === 'id'
                ? `Hapus seluruh titik sampling "${deletingPointId}" beserta seluruh parameter di dalamnya?`
                : `Permanently delete sampling point "${deletingPointId}" and all its parameters?`}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingPointId(null)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300"
              >
                {language === 'id' ? 'Batal' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteSamplingPoint(deletingPointId);
                  setDeletingPointId(null);
                }}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                {language === 'id' ? 'Hapus' : 'Delete'}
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
