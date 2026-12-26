import React, { useState, useEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import { QrCode, Printer, PackageCheck, Boxes } from 'lucide-react';
import { MaterialInventoryRecord, SampleReceivingRecord } from '../../types';

interface QrBarcodeLabelsTabProps {
  materials: MaterialInventoryRecord[];
  samples: SampleReceivingRecord[];
}

interface LabelData {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  meta1: string;
  meta2: string;
  badge?: string;
  qrPayload: string;
  type: 'sample' | 'material';
}

export const BarcodeStrip: React.FC<{ code: string }> = ({ code }) => {
  const bars = useMemo(() => {
    const clean = code || '0000';
    const result: Array<{ x: number; w: number }> = [];
    let x = 2;
    for (let i = 0; i < clean.length; i++) {
      const charCode = clean.charCodeAt(i);
      const pattern = [
        (charCode % 3) + 1,
        ((charCode >> 1) % 2) + 1,
        ((charCode >> 2) % 3) + 1,
        ((charCode >> 3) % 2) + 1,
      ];
      pattern.forEach((w, idx) => {
        if (idx % 2 === 0) {
          result.push({ x, w });
        }
        x += w + 1;
      });
    }
    return { bars: result, totalWidth: Math.max(x + 2, 60) };
  }, [code]);

  return (
    <svg
      viewBox={`0 0 ${bars.totalWidth} 20`}
      className="w-full h-5"
      preserveAspectRatio="none"
      aria-label={`Barcode ${code}`}
    >
      {bars.bars.map((b, idx) => (
        <rect key={idx} x={b.x} y={0} width={b.w} height={20} fill="#0f172a" />
      ))}
    </svg>
  );
};

export const QrImage: React.FC<{ payload: string; size?: number }> = ({
  payload,
  size = 84,
}) => {
  const [src, setSrc] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(payload, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {
        if (active) setSrc('');
      });
    return () => {
      active = false;
    };
  }, [payload, size]);

  if (!src) {
    return (
      <div
        style={{ width: size, height: size }}
        className="rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400"
      >
        <QrCode className="h-5 w-5" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`QR ${payload}`}
      style={{ width: size, height: size }}
      className="rounded border border-slate-200 bg-white p-0.5 shrink-0"
    />
  );
};

export const QrBarcodeLabelsTab: React.FC<QrBarcodeLabelsTabProps> = ({
  materials,
  samples,
}) => {
  const [sourceType, setSourceType] = useState<'sample' | 'material'>(
    samples.length > 0 ? 'sample' : 'material'
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const labelItems: LabelData[] = useMemo(() => {
    if (sourceType === 'sample') {
      return samples.map((s) => ({
        id: s.id,
        code: s.registerNo,
        title: s.sampleId || s.samplingPoint,
        subtitle: `${s.samplingPoint} (${s.originFacility})`,
        meta1: `Type: ${s.sampleType === 'Other' ? s.otherSampleType || 'Other' : s.sampleType} · ${s.qty} ${s.unit}`,
        meta2: `Recv: ${s.receivedDate} ${s.receivedTime}${s.storageLocation ? ` · ${s.storageLocation}` : ''}`,
        badge: s.priority !== 'Routine' ? s.priority.toUpperCase() : s.status,
        qrPayload: `WORKHUB|SAMPLE|${s.registerNo}|${s.sampleId}|${s.samplingPoint}|${s.receivedDate}`,
        type: 'sample',
      }));
    }
    return materials.map((m) => ({
      id: m.id,
      code: `MAT-${m.docNo}`,
      title: m.material,
      subtitle: `${m.qty} ${m.unit} · ${m.fromLocation} → ${m.goToLocation}`,
      meta1: `Loc: ${m.cabinet || '-'} · ${m.status}`,
      meta2: `Date: ${m.date}${m.expiryDate ? ` · Exp: ${m.expiryDate}` : ''}`,
      badge: m.hazardClass && m.hazardClass !== 'Non-Hazardous' ? m.hazardClass.toUpperCase() : m.condition,
      qrPayload: `WORKHUB|MAT|${m.docNo}|${m.material}|${m.qty}${m.unit}|${m.cabinet || ''}`,
      type: 'material',
    }));
  }, [sourceType, samples, materials]);

  const activeLabels = useMemo(() => {
    if (selectedIds.length === 0) return labelItems;
    return labelItems.filter((l) => selectedIds.includes(l.id));
  }, [labelItems, selectedIds]);

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handlePrint = () => {
    document.body.classList.add('printing-inventory-doc');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('printing-inventory-doc');
      }, 300);
    }, 100);
  };

  return (
    <div className="space-y-4">
      <div className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSourceType('sample');
              setSelectedIds([]);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
              sourceType === 'sample'
                ? 'border-orange-500 bg-orange-500/10 text-orange-600 dark:text-orange-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <PackageCheck className="h-3.5 w-3.5" />
            <span>Registered Samples ({samples.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSourceType('material');
              setSelectedIds([]);
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
              sourceType === 'material'
                ? 'border-orange-500 bg-orange-500/10 text-orange-600 dark:text-orange-400'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Boxes className="h-3.5 w-3.5" />
            <span>Material &amp; Reagen ({materials.length})</span>
          </button>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-[11px] text-slate-500 hover:text-orange-600 underline ml-1"
            >
              Reset pilihan ({selectedIds.length})
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handlePrint}
          disabled={activeLabels.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-40 shadow-sm"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>Cetak {activeLabels.length} Label QR</span>
        </button>
      </div>

      {labelItems.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center">
          <QrCode className="h-8 w-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Belum ada label untuk dicetak
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Tambahkan data pada {sourceType === 'sample' ? 'Receiving Sampel' : 'Material Inventory'} terlebih dahulu.
          </p>
        </div>
      ) : (
        <div id="inventory-print-root">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {labelItems.map((label) => {
            const isSelected = selectedIds.includes(label.id);
            const hideOnPrint = selectedIds.length > 0 && !isSelected;
            return (
              <div
                key={label.id}
                onClick={() => toggleId(label.id)}
                className={`rounded-xl border bg-white text-slate-900 p-3.5 cursor-pointer transition-all shadow-xs ${
                  isSelected
                    ? 'border-orange-500 ring-2 ring-orange-500/30'
                    : 'border-slate-300 dark:border-slate-700 hover:border-orange-400'
                } ${hideOnPrint ? 'print:hidden opacity-60' : ''}`}
              >
                <div className="flex items-start gap-3">
                  <QrImage payload={label.qrPayload} size={76} />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-xs font-bold text-orange-700 truncate">
                        {label.code}
                      </span>
                      {label.badge && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-700 shrink-0">
                          {label.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-900 truncate">{label.title}</p>
                    <p className="text-[10px] text-slate-600 line-clamp-1">{label.subtitle}</p>
                    <p className="text-[10px] text-slate-500 truncate">{label.meta1}</p>
                    <p className="text-[10px] font-mono text-slate-500 truncate">{label.meta2}</p>
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-dashed border-slate-300">
                  <BarcodeStrip code={label.code} />
                </div>
              </div>
            );
          })}
          </div>
        </div>
      )}
    </div>
  );
};
