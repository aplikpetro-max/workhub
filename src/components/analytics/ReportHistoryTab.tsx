import React, { useMemo, useState } from 'react';
import { History, Search, Trash2, CheckCircle2, XCircle, Clock } from 'lucide-react';
import type { ReportExecutionHistoryRecord } from '../../types';

interface Props {
  history: ReportExecutionHistoryRecord[];
  onDeleteHistory: (id: string) => Promise<void>;
}

export const ReportHistoryTab: React.FC<Props> = ({ history, onDeleteHistory }) => {
  const [search, setSearch] = useState('');
  const [formatFilter, setFormatFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((h) => {
      if (formatFilter !== 'ALL' && h.format !== formatFilter) return false;
      if (statusFilter !== 'ALL' && h.status !== statusFilter) return false;
      if (
        q &&
        !h.reportName.toLowerCase().includes(q) &&
        !h.sourceSummary.toLowerCase().includes(q) &&
        !h.checksum.toLowerCase().includes(q) &&
        !h.executedBy.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [history, search, formatFilter, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
        <div>
          <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
            <History className="h-4.5 w-4.5 text-[#0F766E] dark:text-[#21C7B7]" />
            Report Execution &amp; Export History ({filtered.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Immutable-style traceability log with checksums, filter contexts, source summaries, and delivery status.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search report, source, checksum..."
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-8 pr-3 py-1.5 text-xs w-56"
            />
          </div>
          <select
            value={formatFilter}
            onChange={(e) => setFormatFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Formats</option>
            <option value="PDF">PDF</option>
            <option value="Excel">Excel</option>
            <option value="CSV">CSV</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="Completed">Completed</option>
            <option value="Failed">Failed</option>
            <option value="Pending Backend">Pending Backend</option>
          </select>
        </div>
      </div>

      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            No report execution records match your filter. Export any report from the Executive Overview, Report Builder, or Scheduled Reports tabs to record history.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Timestamp</th>
                  <th className="px-4 py-2.5 font-semibold">Report / Context</th>
                  <th className="px-4 py-2.5 font-semibold">Format</th>
                  <th className="px-4 py-2.5 font-semibold">Rows</th>
                  <th className="px-4 py-2.5 font-semibold">Trigger</th>
                  <th className="px-4 py-2.5 font-semibold">Status &amp; Delivery</th>
                  <th className="px-4 py-2.5 font-semibold">Checksum</th>
                  <th className="px-4 py-2.5 font-semibold">Actor</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((h) => {
                  const Icon =
                    h.status === 'Completed'
                      ? CheckCircle2
                      : h.status === 'Failed'
                      ? XCircle
                      : Clock;
                  const statusTone =
                    h.status === 'Completed'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : h.status === 'Failed'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-amber-600 dark:text-amber-400';

                  return (
                    <tr key={h.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {h.executedAt.slice(0, 19).replace('T', ' ')}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-[#172033] dark:text-white">
                          {h.reportName}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {h.sourceSummary} · {h.filterSummary}
                        </div>
                        {h.errorMessage && (
                          <div className="text-[10px] text-rose-600 mt-0.5">{h.errorMessage}</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-mono">{h.format}</td>
                      <td className="px-4 py-2.5 font-mono tabular-nums">{h.rowCount}</td>
                      <td className="px-4 py-2.5 text-[11px] text-slate-500">{h.trigger}</td>
                      <td className="px-4 py-2.5">
                        <div className={`inline-flex items-center gap-1 font-semibold ${statusTone}`}>
                          <Icon className="h-3.5 w-3.5" />
                          {h.status}
                        </div>
                        <div className="text-[10px] text-slate-400">{h.deliveryStatus}</div>
                        {h.retryCount > 0 && (
                          <div className="text-[10px] text-amber-600">Retries: {h.retryCount}</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[10px] text-slate-500">
                        {h.checksum}
                      </td>
                      <td className="px-4 py-2.5 text-[11px] text-slate-600 dark:text-slate-300">
                        {h.executedBy}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteHistory(h.id)}
                          className="rounded p-1 text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Delete history record"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
