import React, { useState, useMemo, useEffect } from 'react';
import { FileSpreadsheet, Plus, Printer, Trash2, Check, FileText, Download } from 'lucide-react';
import { ManifestRecord, MaterialInventoryRecord, UserProfile } from '../../types';
import { toLocalYMD } from './inventoryHelpers';

interface ManifestMttTabProps {
  items: MaterialInventoryRecord[];
  manifests: ManifestRecord[];
  selectedItemIds: string[];
  userProfile: UserProfile;
  onSaveManifest: (manifest: ManifestRecord) => Promise<void>;
  onDeleteManifest: (id: string) => Promise<void>;
}

export const ManifestMttTab: React.FC<ManifestMttTabProps> = ({
  items,
  manifests,
  selectedItemIds,
  userProfile,
  onSaveManifest,
  onDeleteManifest,
}) => {
  const [manifestNo, setManifestNo] = useState(() => {
    const year = new Date().getFullYear();
    const seq = String(manifests.length + 1).padStart(4, '0');
    return `MTT-${year}-${seq}`;
  });
  const [date, setDate] = useState(toLocalYMD());
  const [transportMode, setTransportMode] = useState('Boat Suberco');
  const [fromLocation, setFromLocation] = useState('FPU Jangkrik');
  const [toLocation, setToLocation] = useState('ORF');
  const [attention, setAttention] = useState('');
  const [preparedBy, setPreparedBy] = useState(userProfile?.name || '');
  const [receivedBy, setReceivedBy] = useState('');
  const [notes, setNotes] = useState('');
  const [pickedIds, setPickedIds] = useState<string[]>(selectedItemIds);
  const [previewManifest, setPreviewManifest] = useState<ManifestRecord | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    setPickedIds(selectedItemIds);
  }, [selectedItemIds]);

  const pickedItems = useMemo(
    () => items.filter((item) => pickedIds.includes(item.id)),
    [items, pickedIds]
  );

  const toggleItem = (id: string) => {
    setPickedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleBuildManifest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pickedItems.length === 0) return;

    const nowIso = new Date().toISOString();
    const newManifest: ManifestRecord = {
      id: `MAN-${Date.now()}`,
      manifestNo: manifestNo.trim() || `MTT-${new Date().getFullYear()}-${String(manifests.length + 1).padStart(4, '0')}`,
      date,
      transportMode: transportMode.trim() || 'Boat Suberco',
      fromLocation: fromLocation.trim() || 'FPU',
      toLocation: toLocation.trim() || 'ORF',
      attention: attention.trim(),
      preparedBy: preparedBy.trim() || userProfile?.name || 'Lab Team',
      receivedBy: receivedBy.trim() || undefined,
      notes: notes.trim() || undefined,
      itemIds: pickedItems.map((i) => i.id),
      itemsSnapshot: pickedItems.map((i) => ({
        materialId: i.id,
        docNo: i.docNo,
        material: i.material,
        qty: i.qty,
        unit: i.unit,
        condition: i.condition,
        remarks: i.remarks,
      })),
      status: 'Issued',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await onSaveManifest(newManifest);
    setPreviewManifest(newManifest);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
    setManifestNo(
      `MTT-${new Date().getFullYear()}-${String(manifests.length + 2).padStart(4, '0')}`
    );
    setPickedIds([]);
  };

  const handlePrintManifest = (m: ManifestRecord) => {
    setPreviewManifest(m);
    document.body.classList.add('printing-inventory-doc');
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        document.body.classList.remove('printing-inventory-doc');
      }, 300);
    }, 100);
  };

  const handleDownloadDoc = (m: ManifestRecord) => {
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>${m.manifestNo}</title>
<style>
body { font-family: Calibri, sans-serif; color: #111; margin: 1.5cm; font-size: 10.5pt; }
h1 { font-size: 15pt; color: #c2410c; margin: 0; }
.meta { width: 100%; border-collapse: collapse; margin: 12pt 0; }
.meta td { border: 1px solid #cbd5e1; padding: 5pt 8pt; }
table.items { width: 100%; border-collapse: collapse; margin-top: 10pt; }
table.items th { background: #c2410c; color: #fff; border: 1px solid #c2410c; padding: 6pt; text-align: left; }
table.items td { border: 1px solid #cbd5e1; padding: 6pt; }
.sign { width: 100%; margin-top: 32pt; text-align: center; }
.sign td { width: 50%; padding-top: 40pt; }
</style>
</head>
<body>
<h1>SURAT JALAN &amp; MATERIAL TRANSFER TICKET (MTT)</h1>
<p><strong>${userProfile.company}</strong> · ${userProfile.facility}</p>
<table class="meta">
  <tr><td><strong>No. Manifest:</strong> ${m.manifestNo}</td><td><strong>Tanggal:</strong> ${m.date}</td></tr>
  <tr><td><strong>Dari (From):</strong> ${m.fromLocation}</td><td><strong>Tujuan (To):</strong> ${m.toLocation}</td></tr>
  <tr><td><strong>Transport / Kurir:</strong> ${m.transportMode}</td><td><strong>Attention (*ATN):</strong> ${m.attention || '-'}</td></tr>
</table>
<table class="items">
  <thead><tr><th>No</th><th>Doc No</th><th>Material / Item</th><th>Qty</th><th>Unit</th><th>Kondisi</th><th>Remarks</th></tr></thead>
  <tbody>
    ${m.itemsSnapshot
      .map(
        (it, idx) =>
          `<tr><td>${idx + 1}</td><td>${it.docNo}</td><td>${it.material}</td><td>${it.qty}</td><td>${it.unit}</td><td>${it.condition}</td><td>${it.remarks || ''}</td></tr>`
      )
      .join('')}
  </tbody>
</table>
${m.notes ? `<p><strong>Catatan:</strong> ${m.notes}</p>` : ''}
<table class="sign">
  <tr>
    <td><strong>Prepared / Dispatched By</strong><br><br><br><u>${m.preparedBy}</u></td>
    <td><strong>Received By</strong><br><br><br><u>${m.receivedBy || '____________________'}</u></td>
  </tr>
</table>
</body>
</html>`;

    const blob = new Blob([html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${m.manifestNo}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Isolated printable manifest container */}
      {previewManifest && (
        <div id="inventory-print-root" className="hidden print:block p-8 bg-white text-black font-sans">
          <div className="border-b-2 border-orange-700 pb-4 mb-5 flex items-start justify-between">
            <div>
              <h1 className="text-lg font-bold uppercase text-orange-700">
                Surat Jalan &amp; Material Transfer Ticket (MTT)
              </h1>
              <p className="text-xs font-semibold text-neutral-700 mt-0.5">
                {userProfile.company} · Offshore FPU ⇄ Onshore ORF Lab
              </p>
            </div>
            <div className="text-right font-mono text-xs">
              <div className="font-bold text-sm">{previewManifest.manifestNo}</div>
              <div>Date: {previewManifest.date}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 border border-neutral-400 p-3 text-xs mb-5">
            <div><strong>FROM:</strong> {previewManifest.fromLocation}</div>
            <div><strong>TO:</strong> {previewManifest.toLocation}</div>
            <div><strong>TRANSPORT:</strong> {previewManifest.transportMode}</div>
            <div><strong>*ATN:</strong> {previewManifest.attention || '-'}</div>
          </div>

          <table className="w-full border-collapse text-xs mb-5">
            <thead>
              <tr className="bg-orange-700 text-white">
                <th className="border border-neutral-400 px-2 py-1.5 text-left">#</th>
                <th className="border border-neutral-400 px-2 py-1.5 text-left">Doc No</th>
                <th className="border border-neutral-400 px-2 py-1.5 text-left">Material</th>
                <th className="border border-neutral-400 px-2 py-1.5 text-right">Qty</th>
                <th className="border border-neutral-400 px-2 py-1.5 text-left">Unit</th>
                <th className="border border-neutral-400 px-2 py-1.5 text-left">Condition</th>
                <th className="border border-neutral-400 px-2 py-1.5 text-left">Remarks</th>
              </tr>
            </thead>
            <tbody>
              {previewManifest.itemsSnapshot.map((it, idx) => (
                <tr key={`${it.materialId}-${idx}`}>
                  <td className="border border-neutral-300 px-2 py-1.5">{idx + 1}</td>
                  <td className="border border-neutral-300 px-2 py-1.5 font-mono">{it.docNo}</td>
                  <td className="border border-neutral-300 px-2 py-1.5 font-semibold">{it.material}</td>
                  <td className="border border-neutral-300 px-2 py-1.5 text-right font-mono">{it.qty}</td>
                  <td className="border border-neutral-300 px-2 py-1.5">{it.unit}</td>
                  <td className="border border-neutral-300 px-2 py-1.5">{it.condition}</td>
                  <td className="border border-neutral-300 px-2 py-1.5">{it.remarks || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {previewManifest.notes && (
            <div className="text-xs mb-8">
              <strong>Catatan Pengiriman:</strong> {previewManifest.notes}
            </div>
          )}

          <div className="grid grid-cols-2 gap-12 pt-8 border-t border-black text-center text-xs mt-12">
            <div>
              <p className="font-bold mb-14">DISPATCHED / PREPARED BY</p>
              <p className="font-bold underline">{previewManifest.preparedBy}</p>
            </div>
            <div>
              <p className="font-bold mb-14">RECEIVED BY</p>
              <p className="font-bold underline">
                {previewManifest.receivedBy || '___________________________'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Builder Form */}
      <form
        onSubmit={handleBuildManifest}
        className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-orange-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Buat Surat Jalan &amp; Manifest Transfer (MTT)
            </h3>
          </div>
          {savedToast && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-500">
              <Check className="h-3.5 w-3.5" />
              Manifest diterbitkan &amp; disimpan!
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              No. Manifest / MTT *
            </label>
            <input
              type="text"
              required
              value={manifestNo}
              onChange={(e) => setManifestNo(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Tanggal *
            </label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Transport / Kurir
            </label>
            <input
              type="text"
              value={transportMode}
              onChange={(e) => setTransportMode(e.target.value)}
              placeholder="Boat Suberco / JNE"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Attention (*ATN)
            </label>
            <input
              type="text"
              value={attention}
              onChange={(e) => setAttention(e.target.value)}
              placeholder="e.g. DENI/ASMI"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Dari (From)
            </label>
            <input
              type="text"
              value={fromLocation}
              onChange={(e) => setFromLocation(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Tujuan (To)
            </label>
            <input
              type="text"
              value={toLocation}
              onChange={(e) => setToLocation(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Disiapkan Oleh
            </label>
            <input
              type="text"
              value={preparedBy}
              onChange={(e) => setPreparedBy(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Penerima
            </label>
            <input
              type="text"
              value={receivedBy}
              onChange={(e) => setReceivedBy(e.target.value)}
              placeholder="Opsional"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Select items from logbook */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              Pilih Material untuk Dimasukkan ({pickedIds.length} dipilih)
            </span>
            {items.length > 0 && (
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPickedIds(items.map((i) => i.id))}
                  className="text-orange-600 dark:text-orange-400 hover:underline"
                >
                  Pilih Semua
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setPickedIds([])}
                  className="text-slate-500 hover:underline"
                >
                  Reset
                </button>
              </div>
            )}
          </div>

          <div className="max-h-48 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/60">
            {items.length === 0 ? (
              <p className="p-4 text-center text-xs text-slate-400">
                Belum ada entri material untuk dimasukkan ke manifest.
              </p>
            ) : (
              items.map((it) => {
                const checked = pickedIds.includes(it.id);
                return (
                  <label
                    key={it.id}
                    className={`flex items-center gap-3 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
                      checked ? 'bg-orange-50/60 dark:bg-orange-950/20' : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(it.id)}
                      className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                    />
                    <span className="font-mono text-[11px] font-bold text-slate-500 w-12">
                      {it.docNo}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100 flex-1 truncate">
                      {it.material}
                    </span>
                    <span className="font-mono text-orange-600 dark:text-orange-400">
                      {it.qty} {it.unit}
                    </span>
                    <span className="text-[10px] text-slate-400 hidden sm:inline">
                      {it.fromLocation} → {it.goToLocation}
                    </span>
                  </label>
                );
              })
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan pengiriman (packing, segel, instruksi penanganan)..."
            className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={pickedItems.length === 0}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-orange-600 px-4 py-2 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-40 shadow-sm shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Terbitkan Manifest ({pickedItems.length} item)</span>
          </button>
        </div>
      </form>

      {/* Manifest Archive */}
      <div className="no-print rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-orange-500" />
            <span>Arsip Surat Jalan / Manifest (MTT)</span>
          </h3>
          <span className="font-mono text-[11px] text-slate-500">{manifests.length} dokumen</span>
        </div>

        {manifests.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            Belum ada manifest MTT yang diterbitkan.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
            {manifests.map((m) => (
              <div
                key={m.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/30"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-orange-600 dark:text-orange-400">
                      {m.manifestNo}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="font-mono text-slate-500">{m.date}</span>
                    <span className="text-slate-400">·</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {m.fromLocation} → {m.toLocation}
                    </span>
                    <span className="rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 text-[10px] font-semibold">
                      {m.itemsSnapshot.length} item
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Transport: {m.transportMode} · *ATN: {m.attention || '-'} · PIC: {m.preparedBy}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePrintManifest(m)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Printer className="h-3 w-3 text-orange-500" />
                    <span>Cetak PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadDoc(m)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Download className="h-3 w-3 text-sky-500" />
                    <span>DOC</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteManifest(m.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                    title="Hapus Manifest"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
