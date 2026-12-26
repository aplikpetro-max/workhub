import React, { useEffect, useRef, useState } from 'react';
import { X, Eraser, Upload, PenTool, Trash2, Check } from 'lucide-react';
import { ReportSignatureEntry, ReportSignatureRole } from '../../types';

interface SignaturePadModalProps {
  isOpen: boolean;
  role: ReportSignatureRole;
  roleLabel: string;
  roleSubLabel: string;
  defaultName?: string;
  defaultTitle?: string;
  existing?: ReportSignatureEntry;
  canApplyToAll?: boolean;
  totalSelectedCount?: number;
  onClose: () => void;
  onSave: (entry: ReportSignatureEntry | undefined, applyToAll: boolean) => Promise<void> | void;
}

function formatNowLocalDateTime(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

export const SignaturePadModal: React.FC<SignaturePadModalProps> = ({
  isOpen,
  roleLabel,
  roleSubLabel,
  defaultName = '',
  defaultTitle = '',
  existing,
  canApplyToAll = false,
  totalSelectedCount = 1,
  onClose,
  onSave,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  const [name, setName] = useState(existing?.name || defaultName);
  const [title, setTitle] = useState(existing?.title || defaultTitle);
  const [signedAt, setSignedAt] = useState(existing?.signedAt || formatNowLocalDateTime());
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | null>(null);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [applyToAll, setApplyToAll] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [mode, setMode] = useState<'draw' | 'upload'>('draw');

  useEffect(() => {
    if (!isOpen) return;
    setName(existing?.name || defaultName);
    setTitle(existing?.title || defaultTitle);
    setSignedAt(existing?.signedAt || formatNowLocalDateTime());
    setApplyToAll(false);
    setMode('draw');
    setUploadedDataUrl(null);
    setHasDrawn(false);
  }, [isOpen, existing, defaultName, defaultTitle]);

  useEffect(() => {
    if (!isOpen || mode !== 'draw') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssWidth = rect.width || 460;
    const cssHeight = rect.height || 170;

    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;

    ctx.clearRect(0, 0, cssWidth, cssHeight);

    // Load existing signature onto canvas for reference/re-use
    if (existing?.signatureDataUrl) {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(cssWidth / img.width, cssHeight / img.height, 1);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (cssWidth - w) / 2, (cssHeight - h) / 2, w, h);
        setHasDrawn(true);
      };
      img.src = existing.signatureDataUrl;
    }
  }, [isOpen, mode, existing]);

  if (!isOpen) return null;

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const pos = getPointerPos(e);
    isDrawingRef.current = true;
    lastPointRef.current = pos;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.fillStyle = '#0f172a';
      ctx.arc(pos.x, pos.y, 1.2, 0, Math.PI * 2);
      ctx.fill();
      setHasDrawn(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx || !lastPointRef.current) return;

    const pos = getPointerPos(e);
    ctx.beginPath();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    lastPointRef.current = pos;
    setHasDrawn(true);
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.clearRect(0, 0, rect.width, rect.height);
    setHasDrawn(false);
    setUploadedDataUrl(null);
  };

  const handleUploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedDataUrl(reader.result);
        setHasDrawn(true);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      let dataUrl: string | undefined;
      if (mode === 'upload' && uploadedDataUrl) {
        dataUrl = uploadedDataUrl;
      } else if (mode === 'draw' && hasDrawn && canvasRef.current) {
        // Export crisp PNG with white background so it prints cleanly in PDF
        const src = canvasRef.current;
        const out = document.createElement('canvas');
        out.width = src.width;
        out.height = src.height;
        const octx = out.getContext('2d');
        if (octx) {
          octx.fillStyle = '#ffffff';
          octx.fillRect(0, 0, out.width, out.height);
          octx.drawImage(src, 0, 0);
          dataUrl = out.toDataURL('image/png');
        }
      } else if (existing?.signatureDataUrl && hasDrawn) {
        dataUrl = existing.signatureDataUrl;
      }

      const trimmedName = name.trim();
      if (!trimmedName && !dataUrl) {
        await onSave(undefined, applyToAll);
      } else {
        await onSave(
          {
            name: trimmedName || '-',
            title: title.trim() || undefined,
            signedAt: signedAt.trim() || formatNowLocalDateTime(),
            signatureDataUrl: dataUrl,
          },
          applyToAll
        );
      }
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveSignature = async () => {
    setIsSaving(true);
    try {
      await onSave(undefined, applyToAll);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
              <PenTool className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Tanda Tangan Online — {roleLabel}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{roleSubLabel}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {/* Signer Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nama Lengkap *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama penanda tangan"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Jabatan / Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Lab Analyst / Supervisor"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tanggal &amp; Waktu Tanda Tangan
            </label>
            <input
              type="text"
              value={signedAt}
              onChange={(e) => setSignedAt(e.target.value)}
              placeholder="YYYY-MM-DD HH:mm"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>

          {/* Signature Input Mode Switch */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setMode('draw')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors ${
                    mode === 'draw'
                      ? 'bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <PenTool className="h-3 w-3" />
                  <span>Gambar Langsung</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('upload')}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors ${
                    mode === 'upload'
                      ? 'bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Upload className="h-3 w-3" />
                  <span>Upload Gambar TTD</span>
                </button>
              </div>

              {mode === 'draw' && (
                <button
                  type="button"
                  onClick={handleClearCanvas}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-rose-500"
                >
                  <Eraser className="h-3.5 w-3.5" />
                  <span>Bersihkan</span>
                </button>
              )}
            </div>

            {mode === 'draw' ? (
              <div className="relative rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white overflow-hidden">
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerLeave={handlePointerUp}
                  className="block w-full h-[170px] touch-none cursor-crosshair"
                />
                {!hasDrawn && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400 select-none">
                    Goreskan tanda tangan di area ini (mouse / sentuh)
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-white p-4 text-center space-y-2 min-h-[170px] flex flex-col items-center justify-center">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadFile}
                  className="hidden"
                />
                {uploadedDataUrl || existing?.signatureDataUrl ? (
                  <img
                    src={uploadedDataUrl || existing?.signatureDataUrl}
                    alt="Preview Tanda Tangan"
                    className="max-h-28 object-contain mx-auto"
                  />
                ) : (
                  <Upload className="h-6 w-6 text-slate-400" />
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Pilih File Gambar (PNG/JPG)
                </button>
              </div>
            )}
          </div>

          {canApplyToAll && totalSelectedCount > 1 && (
            <label className="flex items-center gap-2 rounded-lg border border-teal-200 dark:border-teal-500/30 bg-teal-50/70 dark:bg-teal-500/10 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={applyToAll}
                onChange={(e) => setApplyToAll(e.target.checked)}
                className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
              />
              <span>
                Terapkan tanda tangan ini ke semua <strong>{totalSelectedCount}</strong> sampel yang dipilih
              </span>
            </label>
          )}

          {/* Footer Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <div>
              {existing && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleRemoveSignature}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus TTD</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 px-4 py-1.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                <span>{isSaving ? 'Menyimpan...' : 'Simpan Tanda Tangan'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
