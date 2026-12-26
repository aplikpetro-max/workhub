import React, { useMemo } from 'react';
import { Archive, AlertTriangle, AlertOctagon, Flame, Edit2 } from 'lucide-react';
import { MaterialInventoryRecord } from '../../types';
import { isRecordExpired, isRecordWarning } from './inventoryHelpers';

interface StorageCabinetsTabProps {
  items: MaterialInventoryRecord[];
  onEditItem: (item: MaterialInventoryRecord) => void;
  onSelectCabinetFilter: (cabinet: string) => void;
}

export const StorageCabinetsTab: React.FC<StorageCabinetsTabProps> = ({
  items,
  onEditItem,
  onSelectCabinetFilter,
}) => {
  const cabinets = useMemo(() => {
    const map = new Map<string, MaterialInventoryRecord[]>();
    items.forEach((item) => {
      if (item.status !== 'RECEIVED') return;
      const cabName = item.cabinet?.trim() || 'Belum Ditetapkan (Staging)';
      const list = map.get(cabName) || [];
      list.push(item);
      map.set(cabName, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  if (cabinets.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center">
        <Archive className="h-8 w-8 text-slate-400 mx-auto mb-2" />
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          Belum ada data lokasi lemari / penyimpanan
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Tambahkan entri material berstatus RECEIVED dan isi kolom &ldquo;Lemari / Lokasi Simpan&rdquo; untuk melihat peta penyimpanan.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      {cabinets.map(([cabName, cabItems]) => {
        const expiredCount = cabItems.filter(isRecordExpired).length;
        const warningCount = cabItems.filter(isRecordWarning).length;
        const hasFlammable = cabItems.some((i) => i.hazardClass === 'Flammable');
        const totalQty = cabItems.reduce((acc, i) => acc + (Number(i.qty) || 0), 0);

        return (
          <div
            key={cabName}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs flex flex-col"
          >
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                  <Archive className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {cabName}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {cabItems.length} item · Total qty: <span className="font-mono font-semibold">{totalQty}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSelectCabinetFilter(cabName === 'Belum Ditetapkan (Staging)' ? '' : cabName)}
                className="text-[11px] font-semibold text-orange-600 dark:text-orange-400 hover:underline shrink-0"
              >
                Filter
              </button>
            </div>

            {(hasFlammable || warningCount > 0 || expiredCount > 0) && (
              <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800/70 flex flex-wrap items-center gap-2 text-[10px] font-semibold">
                {hasFlammable && (
                  <span className="inline-flex items-center gap-1 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 px-1.5 py-0.5 border border-rose-500/20">
                    <Flame className="h-3 w-3" />
                    FLAMMABLE
                  </span>
                )}
                {warningCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 border border-amber-500/20">
                    <AlertTriangle className="h-3 w-3" />
                    {warningCount} Warning
                  </span>
                )}
                {expiredCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded bg-rose-600/15 text-rose-600 dark:text-rose-400 px-1.5 py-0.5 border border-rose-600/25">
                    <AlertOctagon className="h-3 w-3" />
                    {expiredCount} Expired
                  </span>
                )}
              </div>
            )}

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60 max-h-64 overflow-y-auto flex-1">
              {cabItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => onEditItem(item)}
                  className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer text-xs group"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {item.material}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      NO {item.docNo}
                      {item.expiryDate ? ` · Exp: ${item.expiryDate}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono font-bold text-orange-600 dark:text-orange-400">
                      {item.qty} {item.unit}
                    </span>
                    <Edit2 className="h-3 w-3 text-slate-300 group-hover:text-orange-500 transition-colors" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};
