import React, { useState, useRef } from 'react';
import {
  UploadCloud,
  Sparkles,
  FileImage,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Plus,
  Loader2,
  Eye,
  RefreshCw,
  X,
} from 'lucide-react';
import { SamplingPointGroup, PointParameter, LabMonitoringCategory } from '../../types';
import { useApp } from '../../context/AppContext';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export const ImageSamplingExtractionModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onSaved,
}) => {
  const { language, userProfile, saveSamplingPoint } = useApp();

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [extractedPoints, setExtractedPoints] = useState<SamplingPointGroup[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rawAiSummary, setRawAiSummary] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Handle file select
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setErrorMsg(language === 'id' ? 'Format file harus berupa gambar (JPG, PNG, WEBP).' : 'File must be an image.');
      return;
    }

    setMimeType(file.type);
    setErrorMsg(null);
    setRawAiSummary(null);

    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Generate demo logsheet canvas for instant testing
  const handleLoadDemoImage = () => {
    setErrorMsg(null);
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 650;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw realistic paper logsheet
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header banner
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(20, 20, 860, 60);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('CPP HANDIL - DAILY FLUID SAMPLING & LAB LOGSHEET', 40, 56);

    ctx.fillStyle = '#334155';
    ctx.font = '14px monospace';
    const today = new Date().toISOString().split('T')[0];
    ctx.fillText(`DATE: ${today}    SHIFT: DAY SHIFT    ANALYST: ${userProfile?.name || 'Aplik Sumas Arifin'}`, 40, 110);

    // Table Header
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(20, 130, 860, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('POINT SAMPLING', 35, 153);
    ctx.fillText('WELL / UNIT', 230, 153);
    ctx.fillText('TIME', 360, 153);
    ctx.fillText('PARAMETER & MEASURED VALUES', 440, 153);
    ctx.fillText('REMARKS / METHOD', 720, 153);

    // Rows
    const rows = [
      {
        point: 'Wellhead Sampling Point',
        well: 'Well TB-04',
        time: '08:30',
        params: 'BS&W: 3.5 %  |  Salinity: 12400 ppm  |  pH: 7.2',
        remarks: 'ASTM D4007 Centrifuge',
      },
      {
        point: 'Flowline Header Point',
        well: 'Well TB-09',
        time: '09:15',
        params: 'BS&W: 12.8 % (HIGH) |  Salinity: 18400 ppm',
        remarks: 'Emulsion tendency noted',
      },
      {
        point: 'Water Outlet Line',
        well: 'Separator V-101',
        time: '10:00',
        params: 'OIW: 42 ppm  |  pH: 7.4  |  H2S: 2.1 ppm',
        remarks: 'EPA 1664A Solvent Ext',
      },
      {
        point: 'Injection Header Skid',
        well: 'Skid-02 CPP',
        time: '11:00',
        params: 'Dosing Rate: 48 L/day  |  Inventory: 780 L',
        remarks: 'Demulsifier EC-902',
      },
      {
        point: 'Gas Scrubber Outlet',
        well: 'Fuel Gas Scrubber V-201',
        time: '13:30',
        params: 'H2S Content: 4.8 ppm  |  Moisture: 14 mg/Nm3',
        remarks: 'Dräger Tube Method',
      },
    ];

    rows.forEach((r, idx) => {
      const y = 175 + idx * 75;
      ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f1f5f9';
      ctx.fillRect(20, y - 20, 860, 65);
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(20, y - 20, 860, 65);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(r.point, 35, y + 10);

      ctx.font = '12px monospace';
      ctx.fillStyle = '#0369a1';
      ctx.fillText(r.well, 230, y + 10);

      ctx.fillStyle = '#64748b';
      ctx.fillText(r.time, 360, y + 10);

      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = r.params.includes('HIGH') ? '#dc2626' : '#059669';
      ctx.fillText(r.params, 440, y + 10);

      ctx.font = '11px sans-serif';
      ctx.fillStyle = '#475569';
      ctx.fillText(r.remarks, 720, y + 10);
    });

    // Stamp
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2;
    ctx.strokeRect(710, 540, 150, 60);
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('FIELD VERIFIED', 735, 565);
    ctx.font = '10px monospace';
    ctx.fillText('LABORATORY QC', 740, 582);

    const dataUrl = canvas.toDataURL('image/png');
    setImagePreview(dataUrl);
    setMimeType('image/png');
  };

  // Perform AI extraction via backend Express endpoint
  const handleExtractWithAI = async () => {
    if (!imagePreview) return;
    setIsExtracting(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/extract-sampling-data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: imagePreview,
          mimeType,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `HTTP error ${res.status}`);
      }

      const data = await res.json();
      if (!data.samplingPoints || data.samplingPoints.length === 0) {
        throw new Error(
          language === 'id'
            ? 'Sistem tidak menemukan data sampling pada gambar. Pastikan gambar memuat teks titik sampling dan nilai parameter.'
            : 'No sampling points identified in image.'
        );
      }

      // Attach image preview to each point for visual reference
      const enrichedPoints: SamplingPointGroup[] = data.samplingPoints.map((p: SamplingPointGroup) => ({
        ...p,
        imageAttachment: imagePreview,
        testedBy: p.testedBy || userProfile?.name || 'Aplik Sumas Arifin',
      }));

      setExtractedPoints(enrichedPoints);
      if (data.rawSummary) {
        setRawAiSummary(data.rawSummary);
      }
    } catch (err: unknown) {
      console.error('[AI Extract Error]:', err);
      const message = err instanceof Error ? err.message : 'Gagal mengekstrak data dari gambar.';
      setErrorMsg(message);
    } finally {
      setIsExtracting(false);
    }
  };

  // Update a field inside a Point Sampling
  const updatePoint = (pointIndex: number, field: keyof SamplingPointGroup, val: unknown) => {
    setExtractedPoints((prev) => {
      const next = [...prev];
      next[pointIndex] = { ...next[pointIndex], [field]: val };
      return next;
    });
  };

  // Update a parameter inside a Point Sampling
  const updateParameter = (
    pointIndex: number,
    paramIndex: number,
    field: keyof PointParameter,
    val: unknown
  ) => {
    setExtractedPoints((prev) => {
      const next = [...prev];
      const targetPoint = { ...next[pointIndex] };
      const nextParams = [...targetPoint.parameters];
      nextParams[paramIndex] = { ...nextParams[paramIndex], [field]: val };

      // Re-evaluate parameter status
      const p = nextParams[paramIndex];
      const numVal = Number(p.value);
      let isOutOfSpec = false;
      if (p.maxSpec !== undefined && numVal > p.maxSpec) isOutOfSpec = true;
      if (p.minSpec !== undefined && numVal < p.minSpec) isOutOfSpec = true;
      p.status = isOutOfSpec ? 'Out of Spec' : 'In Spec';

      targetPoint.parameters = nextParams;
      targetPoint.overallStatus = nextParams.some((item) => item.status === 'Out of Spec')
        ? 'Out of Spec'
        : 'In Spec';

      next[pointIndex] = targetPoint;
      return next;
    });
  };

  // Remove parameter
  const removeParameter = (pointIndex: number, paramIndex: number) => {
    setExtractedPoints((prev) => {
      const next = [...prev];
      const targetPoint = { ...next[pointIndex] };
      targetPoint.parameters = targetPoint.parameters.filter((_, idx) => idx !== paramIndex);
      targetPoint.overallStatus = targetPoint.parameters.some((item) => item.status === 'Out of Spec')
        ? 'Out of Spec'
        : 'In Spec';
      next[pointIndex] = targetPoint;
      return next;
    });
  };

  // Add parameter to a Point
  const addParameter = (pointIndex: number) => {
    setExtractedPoints((prev) => {
      const next = [...prev];
      const targetPoint = { ...next[pointIndex] };
      targetPoint.parameters = [
        ...targetPoint.parameters,
        {
          name: 'Parameter Baru',
          value: 0,
          unit: '%',
          status: 'In Spec',
        },
      ];
      next[pointIndex] = targetPoint;
      return next;
    });
  };

  // Remove whole point
  const removePoint = (pointIndex: number) => {
    setExtractedPoints((prev) => prev.filter((_, idx) => idx !== pointIndex));
  };

  // Save all to database
  const handleSaveAll = async () => {
    if (extractedPoints.length === 0) return;
    setIsSaving(true);
    try {
      for (const pt of extractedPoints) {
        await saveSamplingPoint(pt);
      }
      onSaved();
      onClose();
    } catch (err) {
      console.error('Error saving extracted sampling points:', err);
      setErrorMsg(language === 'id' ? 'Gagal menyimpan ke database lokal.' : 'Failed to save to local database.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-5xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-6 flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4 bg-slate-50 dark:bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-400">
              <Sparkles className="h-5 w-5 text-teal-500" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{language === 'id' ? 'Upload Logsheet & Ekstraksi Per Point Sampling (AI)' : 'Upload Logsheet & Extract Per Sampling Point (AI)'}</span>
                <span className="rounded-full bg-teal-500/15 text-teal-400 px-2 py-0.5 text-[10px] font-mono font-bold">
                  Gemini Flash AI
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'id'
                  ? 'Unggah foto logsheet/kertas/whiteboard. Sistem menerjemahkan data secara terstruktur per titik sampling, bukan parameter terpisah.'
                  : 'Upload logsheet photo. Extracted and structured per Sampling Point, containing all associated parameters.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Upload and Sample Section */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {/* Upload Box */}
            <div className="md:col-span-7 flex flex-col justify-center">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              <div
                onClick={() => fileInputRef.current?.click()}
                className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-6 text-center cursor-pointer transition-all ${
                  imagePreview
                    ? 'border-teal-500/50 bg-teal-50/20 dark:bg-teal-950/20'
                    : 'border-slate-300 dark:border-slate-700 hover:border-teal-500 bg-slate-50/50 dark:bg-slate-950/40'
                }`}
              >
                <UploadCloud className="h-10 w-10 text-teal-500 mb-2" />
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {language === 'id' ? 'Klik atau seret foto logsheet ke sini' : 'Click or drop logsheet photo here'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Format gambar: PNG, JPG, JPEG, WEBP (Maksimal 10 MB)
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-200 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300">
                    <FileImage className="h-3.5 w-3.5 text-teal-400" />
                    Pilih File Gambar
                  </span>
                </div>
              </div>

              {/* Demo button */}
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tidak memiliki foto logsheet saat ini?
                </span>
                <button
                  type="button"
                  onClick={handleLoadDemoImage}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-500/20 transition-colors"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Uji dengan Contoh Gambar Logsheet</span>
                </button>
              </div>
            </div>

            {/* Image Preview Box */}
            <div className="md:col-span-5 flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <span className="flex items-center gap-1.5">
                  <Eye className="h-3.5 w-3.5 text-teal-500" />
                  Pratinjau Gambar Logsheet
                </span>
                {imagePreview && (
                  <button
                    type="button"
                    onClick={() => {
                      setImagePreview(null);
                      setExtractedPoints([]);
                      setRawAiSummary(null);
                    }}
                    className="text-[11px] text-rose-500 hover:underline"
                  >
                    Hapus
                  </button>
                )}
              </div>

              <div className="my-2 flex-1 flex items-center justify-center min-h-[160px] max-h-[220px] overflow-hidden rounded-lg bg-slate-900/40">
                {imagePreview ? (
                  <img
                    src={imagePreview}
                    alt="Logsheet preview"
                    className="max-h-full max-w-full object-contain rounded"
                  />
                ) : (
                  <div className="text-center text-xs text-slate-400 p-4">
                    Belum ada gambar yang dipilih
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!imagePreview || isExtracting}
                onClick={handleExtractWithAI}
                className={`w-full flex items-center justify-center gap-2 rounded-lg py-2.5 px-4 text-xs font-bold transition-all ${
                  !imagePreview || isExtracting
                    ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                    : 'bg-teal-600 hover:bg-teal-500 text-white shadow-md shadow-teal-500/20'
                }`}
              >
                {isExtracting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Menerjemahkan per Point Sampling...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Terjemahkan Gambar dengan AI</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Error Message */}
          {errorMsg && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-400">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Ekstraksi Gagal</p>
                <p className="text-[11px] opacity-90">{errorMsg}</p>
              </div>
            </div>
          )}

          {/* AI Extraction Summary Note */}
          {rawAiSummary && (
            <div className="rounded-xl border border-teal-500/20 bg-teal-500/5 p-3 text-xs text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-teal-600 dark:text-teal-400">Ringkasan Analisis AI: </span>
              {rawAiSummary}
            </div>
          )}

          {/* Extracted Points Review Section */}
          {extractedPoints.length > 0 && (
            <div className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <span>Hasil Terjemahan: {extractedPoints.length} Titik Sampling Ditemukan</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Periksa atau sesuaikan data per point sampling di bawah sebelum disimpan ke database operasional.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-slate-500">
                    Otomatis sinkron ke grafik & laporan mingguan
                  </span>
                </div>
              </div>

              {/* Point Sampling Cards */}
              <div className="space-y-4">
                {extractedPoints.map((point, pIdx) => (
                  <div
                    key={point.id || pIdx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 p-4 shadow-sm"
                  >
                    {/* Point Header info */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                      <div className="sm:col-span-4">
                        <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                          Nama Point Sampling
                        </label>
                        <input
                          type="text"
                          value={point.samplingPoint}
                          onChange={(e) => updatePoint(pIdx, 'samplingPoint', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                          Sumur / Fasilitas
                        </label>
                        <input
                          type="text"
                          value={point.wellOrUnit}
                          onChange={(e) => updatePoint(pIdx, 'wellOrUnit', e.target.value)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                          Tanggal & Waktu
                        </label>
                        <div className="flex gap-1">
                          <input
                            type="date"
                            value={point.sampleDate}
                            onChange={(e) => updatePoint(pIdx, 'sampleDate', e.target.value)}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-xs text-slate-900 dark:text-slate-100 font-mono"
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                          Kategori
                        </label>
                        <select
                          value={point.category}
                          onChange={(e) => updatePoint(pIdx, 'category', e.target.value as LabMonitoringCategory)}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                        >
                          <option value="Liquid">Liquid</option>
                          <option value="Chemical">Chemical</option>
                          <option value="Gas">Gas</option>
                          <option value="WellTest">Well Test</option>
                        </select>
                      </div>

                      <div className="sm:col-span-1 flex items-end justify-end">
                        <button
                          type="button"
                          onClick={() => removePoint(pIdx)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors"
                          title="Hapus Point Ini"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Parameters Table for this Point */}
                    <div className="mt-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          Parameter yang Terukur di Point ini ({point.parameters.length}):
                        </span>
                        <button
                          type="button"
                          onClick={() => addParameter(pIdx)}
                          className="inline-flex items-center gap-1 rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-500/10"
                        >
                          <Plus className="h-3 w-3" />
                          Tambah Parameter
                        </button>
                      </div>

                      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800/80">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 text-[10px] uppercase font-semibold">
                            <tr>
                              <th className="py-2 px-3">Nama Parameter</th>
                              <th className="py-2 px-3">Nilai</th>
                              <th className="py-2 px-3">Satuan</th>
                              <th className="py-2 px-3">Max Spec</th>
                              <th className="py-2 px-3">Status</th>
                              <th className="py-2 px-2 text-right">Aksi</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-mono">
                            {point.parameters.map((param, paramIdx) => (
                              <tr key={paramIdx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                                <td className="py-2 px-3">
                                  <input
                                    type="text"
                                    value={param.name}
                                    onChange={(e) =>
                                      updateParameter(pIdx, paramIdx, 'name', e.target.value)
                                    }
                                    className="w-full rounded border border-transparent hover:border-slate-300 dark:hover:border-slate-700 px-1.5 py-0.5 text-xs font-sans font-medium text-slate-900 dark:text-slate-100 bg-transparent focus:bg-white dark:focus:bg-slate-800"
                                  />
                                </td>
                                <td className="py-2 px-3 w-28">
                                  <input
                                    type="number"
                                    step="any"
                                    value={param.value ?? ''}
                                    onChange={(e) =>
                                      updateParameter(
                                        pIdx,
                                        paramIdx,
                                        'value',
                                        e.target.value === '' ? null : parseFloat(e.target.value)
                                      )
                                    }
                                    className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-xs font-bold text-slate-900 dark:text-white"
                                  />
                                </td>
                                <td className="py-2 px-3 w-20">
                                  <input
                                    type="text"
                                    value={param.unit}
                                    onChange={(e) =>
                                      updateParameter(pIdx, paramIdx, 'unit', e.target.value)
                                    }
                                    className="w-full rounded border border-transparent hover:border-slate-300 px-1 py-0.5 text-xs text-slate-600 dark:text-slate-300 bg-transparent"
                                  />
                                </td>
                                <td className="py-2 px-3 w-24">
                                  <input
                                    type="number"
                                    step="any"
                                    value={param.maxSpec ?? ''}
                                    onChange={(e) =>
                                      updateParameter(
                                        pIdx,
                                        paramIdx,
                                        'maxSpec',
                                        e.target.value ? parseFloat(e.target.value) : undefined
                                      )
                                    }
                                    placeholder="-"
                                    className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-xs text-slate-500"
                                  />
                                </td>
                                <td className="py-2 px-3 whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                      param.status === 'Out of Spec'
                                        ? 'bg-rose-500/20 text-rose-400 font-bold'
                                        : 'bg-emerald-500/20 text-emerald-400'
                                    }`}
                                  >
                                    {param.status}
                                  </span>
                                </td>
                                <td className="py-2 px-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => removeParameter(pIdx, paramIdx)}
                                    className="text-slate-400 hover:text-rose-500 p-1"
                                    title="Hapus Parameter"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Remarks input */}
                    <div className="mt-3">
                      <input
                        type="text"
                        value={point.remarks || ''}
                        onChange={(e) => updatePoint(pIdx, 'remarks', e.target.value)}
                        placeholder="Catatan / Metodologi pengujian untuk titik sampling ini..."
                        className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 placeholder-slate-400"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 px-6 py-4 bg-slate-50 dark:bg-slate-950/50">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {extractedPoints.length > 0 && (
              <span>
                Total <strong>{extractedPoints.length}</strong> titik sampling siap disimpan ke sistem.
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {language === 'id' ? 'Tutup' : 'Close'}
            </button>

            {extractedPoints.length > 0 && (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveAll}
                className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-5 py-2 text-xs font-bold text-white hover:bg-teal-500 shadow-md transition-colors disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    <span>Menyimpan ke Database...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Simpan Semua Titik Sampling</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
