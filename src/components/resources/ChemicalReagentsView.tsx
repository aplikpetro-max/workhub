import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Beaker,
  CheckCircle2,
  ExternalLink,
  Paperclip,
  Plus,
  Search,
  ShoppingCart,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  MaterialInventoryRecord,
  PlatformAttachment,
  ReagentConsumptionEntry,
} from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getTodayDateStr } from '../../utils/operations';

const GHS_OPTIONS = [
  'Flammable',
  'Corrosive',
  'Toxic',
  'Oxidizer',
  'Irritant',
  'Health Hazard',
  'Environmental',
  'Compressed Gas',
];

export const ChemicalReagentsView: React.FC = () => {
  const {
    materialInventory,
    qcBatches,
    userProfile,
    saveMaterialInventory,
    appendLimsAuditLog,
    setCurrentModule,
  } = useApp();
  const actor = (userProfile?.name || 'WorkHub User').trim();

  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'ALL' | 'OPENED' | 'LOW_STOCK' | 'EXPIRED'>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Consumption form
  const [useQty, setUseQty] = useState('');
  const [useBatchRef, setUseBatchRef] = useState('');
  const [useRemarks, setUseRemarks] = useState('');

  const chemicals = useMemo(() => {
    const today = getTodayDateStr();
    const q = search.trim().toLowerCase();
    return materialInventory
      .filter((m) => m.category === 'Chemical' || m.category === 'Reagent')
      .filter((m) => {
        const effExpiry = m.postOpeningExpiryDate || m.expiryDate;
        const isExpired = Boolean(effExpiry && effExpiry < today);
        const minLvl = m.minStockLevel ?? m.minStock ?? 0;
        const isLow = minLvl > 0 && m.qty <= minLvl;
        if (filterMode === 'OPENED' && !m.openedDate) return false;
        if (filterMode === 'LOW_STOCK' && !isLow) return false;
        if (filterMode === 'EXPIRED' && !isExpired) return false;
        if (q) {
          const hay = `${m.material} ${m.docNo} ${m.batchOrLot || ''} ${m.cabinet || ''} ${m.hazardClass || ''} ${m.sdsRef || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [materialInventory, search, filterMode]);

  const stats = useMemo(() => {
    const today = getTodayDateStr();
    const base = materialInventory.filter((m) => m.category === 'Chemical' || m.category === 'Reagent');
    return {
      total: base.length,
      opened: base.filter((m) => Boolean(m.openedDate)).length,
      expired: base.filter((m) => {
        const d = m.postOpeningExpiryDate || m.expiryDate;
        return Boolean(d && d < today);
      }).length,
      withSds: base.filter((m) => Boolean(m.sdsAttachment || m.sdsRef)).length,
      reorder: base.filter((m) => Boolean(m.reorderRequested)).length,
    };
  }, [materialInventory]);

  const selected = materialInventory.find((m) => m.id === selectedId) || null;

  const updateChemical = async (rec: MaterialInventoryRecord, action: string, details: string) => {
    await saveMaterialInventory({ ...rec, updatedAt: new Date().toISOString() });
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'chemical_reagent',
      entityId: rec.id,
      entityLabel: `${rec.material} (#${rec.docNo})`,
      action,
      actor,
      details,
    });
    setBanner(`Updated ${rec.material}.`);
  };

  const handleSetOpened = async (rec: MaterialInventoryRecord, openedDate: string, shelfDays: number) => {
    let postOpeningExpiryDate: string | undefined;
    if (openedDate && shelfDays > 0) {
      const d = new Date(openedDate);
      d.setDate(d.getDate() + shelfDays);
      postOpeningExpiryDate = d.toISOString().split('T')[0];
    }
    await updateChemical(
      {
        ...rec,
        openedDate: openedDate || undefined,
        postOpeningShelfLifeDays: shelfDays > 0 ? shelfDays : undefined,
        postOpeningExpiryDate,
      },
      'UPDATE_POST_OPENING',
      `Opened ${openedDate || '-'}, post-opening expiry ${postOpeningExpiryDate || '-'}`
    );
  };

  const handleToggleGhs = async (rec: MaterialInventoryRecord, pic: string) => {
    const curr = rec.ghsPictograms || [];
    const next = curr.includes(pic) ? curr.filter((x) => x !== pic) : [...curr, pic];
    await updateChemical({ ...rec, ghsPictograms: next }, 'UPDATE_GHS', `GHS pictograms: ${next.join(', ') || 'none'}`);
  };

  const handleSdsUpload = (e: React.ChangeEvent<HTMLInputElement>, rec: MaterialInventoryRecord) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setBanner('SDS/MSDS file must be 1 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const attachment: PlatformAttachment = {
          id: `SDS-${Date.now().toString(36).toUpperCase()}`,
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl: reader.result,
          uploadedBy: actor,
          uploadedAt: new Date().toISOString(),
        };
        await updateChemical({ ...rec, sdsAttachment: attachment }, 'UPLOAD_SDS', `Uploaded SDS ${file.name}`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLogConsumption = async () => {
    if (!selected) return;
    const qty = Number(useQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      setBanner('Enter a positive consumption quantity.');
      return;
    }
    const entry: ReagentConsumptionEntry = {
      id: `RCONS-${Date.now().toString(36).toUpperCase()}`,
      date: getTodayDateStr(),
      qtyUsed: qty,
      unit: selected.unit,
      batchOrSampleRef: useBatchRef.trim() || 'General Lab Use',
      usedBy: actor,
      remarks: useRemarks.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    await updateChemical(
      {
        ...selected,
        qty: Math.max(0, Number((selected.qty - qty).toFixed(4))),
        consumptionLogs: [entry, ...(selected.consumptionLogs || [])],
      },
      'LOG_CONSUMPTION',
      `Used ${qty} ${selected.unit} for ${entry.batchOrSampleRef}`
    );
    setUseQty('');
    setUseBatchRef('');
    setUseRemarks('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#172033] dark:text-white">
              Chemical &amp; Reagents
            </h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Active · Shared Inventory
            </span>
          </div>
          <p className="mt-1 text-xs text-[#718096]">
            Post-opening shelf life, SDS/MSDS attachments, GHS hazard classifications, consumption per analytical batch, and minimum stock reorder requests.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCurrentModule('material-inventory')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-xs font-semibold"
        >
          Open Material &amp; Logistics <ExternalLink className="h-3.5 w-3.5 text-[#12B8A6]" />
        </button>
      </div>

      {banner && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-800 dark:text-emerald-200">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline text-[11px]">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Chemicals & Reagents', value: stats.total, color: 'text-[#172033] dark:text-white' },
          { label: 'Opened Containers', value: stats.opened, color: 'text-[#3986D8]' },
          { label: 'Expired (Incl. Opened)', value: stats.expired, color: 'text-[#E05252]' },
          { label: 'SDS Linked', value: stats.withSds, color: 'text-[#16A085]' },
          { label: 'Reorder Requested', value: stats.reorder, color: 'text-[#E5A52B]' },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
            <div className="text-[11px] text-[#718096]">{k.label}</div>
            <div className={`mt-1 text-xl font-bold font-mono ${k.color}`}>{k.value}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#718096]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search reagent, lot, cabinet, SDS ref..." className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA]/60 dark:bg-slate-900 pl-8 pr-3 py-1.5" />
        </div>
        <select value={filterMode} onChange={(e) => setFilterMode(e.target.value as typeof filterMode)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
          <option value="ALL">All Chemical Items</option>
          <option value="OPENED">Opened Containers</option>
          <option value="LOW_STOCK">Below Min Stock</option>
          <option value="EXPIRED">Expired</option>
        </select>
      </div>

      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
              <tr>
                <th className="px-4 py-2.5">Material</th>
                <th className="px-3 py-2.5">Lot / Cabinet</th>
                <th className="px-3 py-2.5">Stock / Min</th>
                <th className="px-3 py-2.5">Opened → Exp</th>
                <th className="px-3 py-2.5">GHS / Hazard</th>
                <th className="px-3 py-2.5">SDS</th>
                <th className="px-3 py-2.5">Reorder</th>
                <th className="px-4 py-2.5 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
              {chemicals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#718096]">
                    No Chemical or Reagent items found. Add stock in Material &amp; Logistics with category &ldquo;Chemical&rdquo; or &ldquo;Reagent&rdquo;.
                  </td>
                </tr>
              ) : (
                chemicals.map((m) => {
                  const today = getTodayDateStr();
                  const effExp = m.postOpeningExpiryDate || m.expiryDate;
                  const expired = Boolean(effExp && effExp < today);
                  const minLvl = m.minStockLevel ?? m.minStock ?? 0;
                  const low = minLvl > 0 && m.qty <= minLvl;
                  return (
                    <tr key={m.id} className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#172033] dark:text-white">{m.material}</div>
                        <div className="text-[10px] text-[#718096]">#{m.docNo} · {m.category}</div>
                      </td>
                      <td className="px-3 py-2.5 text-[11px]">{m.batchOrLot || '-'} / {m.cabinet || '-'}</td>
                      <td className="px-3 py-2.5 font-mono">
                        <span className={low ? 'font-bold text-rose-600' : ''}>{m.qty} {m.unit}</span>
                        {minLvl > 0 && <span className="text-[#718096] text-[10px]"> / min {minLvl}</span>}
                      </td>
                      <td className="px-3 py-2.5 text-[11px]">
                        <div>{m.openedDate ? `Opened ${m.openedDate}` : 'Unopened'}</div>
                        <div className={expired ? 'font-bold text-rose-600 inline-flex items-center gap-1' : 'text-[#718096]'}>
                          {expired && <AlertTriangle className="h-3 w-3" />}
                          {effExp || '-'}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-[11px]">
                        {(m.ghsPictograms || []).length > 0 ? (m.ghsPictograms || []).join(', ') : m.hazardClass || '-'}
                      </td>
                      <td className="px-3 py-2.5 text-[11px]">
                        {m.sdsAttachment ? (
                          <a href={m.sdsAttachment.dataUrl} download={m.sdsAttachment.name} className="text-[#0F766E] underline">
                            {m.sdsAttachment.name}
                          </a>
                        ) : (
                          m.sdsRef || '-'
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateChemical(
                              {
                                ...m,
                                reorderRequested: !m.reorderRequested,
                                reorderRequestedAt: !m.reorderRequested ? new Date().toISOString() : undefined,
                              },
                              'TOGGLE_REORDER',
                              `Reorder requested=${!m.reorderRequested}`
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold ${
                            m.reorderRequested
                              ? 'bg-amber-50 border-amber-200 text-amber-700'
                              : 'bg-slate-50 border-slate-200 text-slate-500'
                          }`}
                        >
                          <ShoppingCart className="h-3 w-3" /> {m.reorderRequested ? 'Requested' : 'Request'}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button type="button" onClick={() => setSelectedId(m.id)} className="rounded-lg bg-[#0F766E] px-2.5 py-1 text-[11px] font-semibold text-white">
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 p-4 backdrop-blur-[2px]">
          <div className="flex w-full max-w-4xl max-h-[92vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden text-xs">
            <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Beaker className="h-5 w-5 text-[#12B8A6]" />
                <div>
                  <h2 className="text-sm font-bold text-[#172033] dark:text-white">{selected.material}</h2>
                  <p className="text-[11px] text-[#718096]">Stock: {selected.qty} {selected.unit} · Lot: {selected.batchOrLot || '-'}</p>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedId(null)} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Post-opening & Min Stock */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4">
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Opened Date</label>
                  <input
                    type="date"
                    defaultValue={selected.openedDate || ''}
                    onChange={(e) => handleSetOpened(selected, e.target.value, selected.postOpeningShelfLifeDays || 90)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Post-Opening Shelf Life (Days)</label>
                  <input
                    type="number"
                    min="1"
                    defaultValue={selected.postOpeningShelfLifeDays || 90}
                    onBlur={(e) => handleSetOpened(selected, selected.openedDate || getTodayDateStr(), Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Min Stock Alert Level ({selected.unit})</label>
                  <input
                    type="number"
                    min="0"
                    defaultValue={selected.minStockLevel ?? selected.minStock ?? 0}
                    onBlur={(e) => updateChemical({ ...selected, minStockLevel: Number(e.target.value) || 0 }, 'UPDATE_MIN_STOCK', `Min stock=${e.target.value}`)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                  />
                </div>
              </div>

              {/* GHS & SDS */}
              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-[#172033] dark:text-white">GHS Hazard Classifications &amp; SDS/MSDS</h3>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3 py-1 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Paperclip className="h-3.5 w-3.5 text-[#12B8A6]" /> Upload SDS (≤1 MB)
                    <input type="file" className="hidden" accept=".pdf,image/*" onChange={(e) => handleSdsUpload(e, selected)} />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {GHS_OPTIONS.map((g) => {
                    const active = (selected.ghsPictograms || []).includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        onClick={() => handleToggleGhs(selected, g)}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                          active
                            ? 'bg-rose-50 border-rose-300 text-rose-700 dark:bg-rose-950/30 dark:text-rose-200'
                            : 'border-[#E5EAF0] dark:border-slate-700 text-[#718096]'
                        }`}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reagent Consumption Log */}
              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4 space-y-3">
                <h3 className="font-bold text-[#172033] dark:text-white">Log Consumption (Deducts Stock)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input type="number" step="0.01" value={useQty} onChange={(e) => setUseQty(e.target.value)} placeholder={`Qty (${selected.unit})`} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <input list="qc-batch-list" value={useBatchRef} onChange={(e) => setUseBatchRef(e.target.value)} placeholder="Analytical Batch / Sample Ref" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <datalist id="qc-batch-list">
                    {qcBatches.map((b) => (
                      <option key={b.id} value={b.batchNo} />
                    ))}
                  </datalist>
                  <input value={useRemarks} onChange={(e) => setUseRemarks(e.target.value)} placeholder="Remarks" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <button type="button" onClick={handleLogConsumption} className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 font-semibold text-white">
                    <Plus className="h-3.5 w-3.5" /> Record Usage
                  </button>
                </div>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {(selected.consumptionLogs || []).map((c) => (
                    <div key={c.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-[#F5F7FA] dark:bg-slate-900 px-3 py-1.5">
                      <span><strong className="font-mono">{c.date}</strong> · Used <strong>{c.qtyUsed} {c.unit}</strong> · Ref: {c.batchOrSampleRef} ({c.usedBy})</span>
                      <span className="text-[#718096]">{c.remarks || ''}</span>
                    </div>
                  ))}
                  {!(selected.consumptionLogs?.length) && (
                    <p className="text-[#718096]">No reagent consumption logs recorded yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
