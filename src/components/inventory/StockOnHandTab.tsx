import React, { useMemo, useState } from 'react';
import { Package, Search, AlertTriangle, AlertOctagon, CheckCircle2 } from 'lucide-react';
import { MaterialInventoryRecord } from '../../types';
import { aggregateStockOnHand, getDaysUntilExpiry } from './inventoryHelpers';

interface StockOnHandTabProps {
  items: MaterialInventoryRecord[];
}

export const StockOnHandTab: React.FC<StockOnHandTabProps> = ({ items }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OK' | 'LOW' | 'EXPIRING' | 'EXPIRED'>('ALL');
  const [hazardFilter, setHazardFilter] = useState('ALL');

  const stockItems = useMemo(() => aggregateStockOnHand(items), [items]);

  const filtered = useMemo(() => {
    return stockItems.filter((s) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !s.material.toLowerCase().includes(q) &&
          !s.cabinets.some((c) => c.toLowerCase().includes(q)) &&
          !s.category.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (hazardFilter !== 'ALL' && s.hazardClass !== hazardFilter) return false;
      return true;
    });
  }, [stockItems, search, statusFilter, hazardFilter]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama reagen / material / lemari..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
        >
          <option value="ALL">Semua Status Stok</option>
          <option value="OK">Stok Aman (OK)</option>
          <option value="LOW">Stok Menipis (≤ Min)</option>
          <option value="EXPIRING">Akan Kadaluarsa (&lt; 90 hr)</option>
          <option value="EXPIRED">Expired</option>
        </select>

        <select
          value={hazardFilter}
          onChange={(e) => setHazardFilter(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none"
        >
          <option value="ALL">Semua Hazard Class</option>
          <option value="Non-Hazardous">Non-Hazardous</option>
          <option value="Flammable">Flammable</option>
          <option value="Corrosive">Corrosive</option>
          <option value="Toxic">Toxic</option>
          <option value="Oxidizer">Oxidizer</option>
          <option value="Irritant">Irritant</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-orange-600 text-white uppercase text-[11px] font-semibold tracking-wider">
              <tr>
                <th className="py-3 px-4">Material / Reagent</th>
                <th className="py-3 px-4">Kategori & Hazard</th>
                <th className="py-3 px-4 text-right">Received</th>
                <th className="py-3 px-4 text-right">Delivered</th>
                <th className="py-3 px-4 text-right">On-Hand</th>
                <th className="py-3 px-4">Lokasi Lemari</th>
                <th className="py-3 px-4">Expiry Terdekat</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Package className="h-7 w-7 mx-auto mb-2 opacity-50" />
                    <p>Belum ada saldo stok yang cocok.</p>
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const daysLeft = getDaysUntilExpiry(s.earliestExpiry);
                  return (
                    <tr key={s.key} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                        <div>{s.material}</div>
                        <div className="text-[10px] font-normal text-slate-400">
                          {s.recordCount} transaksi · Update: {s.latestDate || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-700 dark:text-slate-300">{s.category}</div>
                        {s.hazardClass !== 'Non-Hazardous' && (
                          <span className="inline-block mt-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase">
                            {s.hazardClass}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-sky-600 dark:text-sky-400">
                        +{s.receivedQty} {s.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-orange-600 dark:text-orange-400">
                        -{s.deliveredQty} {s.unit}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {s.onHandQty} {s.unit}
                      </td>
                      <td className="py-3 px-4 text-[11px] text-slate-600 dark:text-slate-300">
                        {s.cabinets.length > 0 ? s.cabinets.join(', ') : '-'}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px]">
                        {s.earliestExpiry ? (
                          <div>
                            <div className="text-slate-800 dark:text-slate-200">{s.earliestExpiry}</div>
                            <div
                              className={`text-[10px] ${
                                daysLeft !== null && daysLeft < 0
                                  ? 'text-rose-500 font-bold'
                                  : daysLeft !== null && daysLeft <= 90
                                  ? 'text-amber-500 font-semibold'
                                  : 'text-slate-400'
                              }`}
                            >
                              {daysLeft !== null
                                ? daysLeft < 0
                                  ? `Lewat ${Math.abs(daysLeft)} hari`
                                  : `${daysLeft} hari lagi`
                                : ''}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {s.status === 'EXPIRED' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25 px-2 py-0.5 text-[10px] font-bold">
                            <AlertOctagon className="h-3 w-3" />
                            EXPIRED
                          </span>
                        ) : s.status === 'EXPIRING' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25 px-2 py-0.5 text-[10px] font-bold">
                            <AlertTriangle className="h-3 w-3" />
                            EXP &lt; 90d
                          </span>
                        ) : s.status === 'LOW' ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25 px-2 py-0.5 text-[10px] font-bold">
                            <AlertTriangle className="h-3 w-3" />
                            Sisa {s.onHandQty} {s.unit}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-bold">
                            <CheckCircle2 className="h-3 w-3" />
                            OK
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
