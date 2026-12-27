import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  History,
  Lock,
  Search,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getTodayDateStr } from '../../utils/operations';

export const AuditTrailView: React.FC = () => {
  const { limsAuditLogs } = useApp();
  const [search, setSearch] = useState('');
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [actorFilter, setActorFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const entityTypes = useMemo(() => Array.from(new Set(limsAuditLogs.map((l) => l.entityType))).sort(), [limsAuditLogs]);
  const actors = useMemo(() => Array.from(new Set(limsAuditLogs.map((l) => l.actor))).sort(), [limsAuditLogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return limsAuditLogs.filter((l) => {
      const day = l.timestamp.slice(0, 10);
      if (entityFilter !== 'ALL' && l.entityType !== entityFilter) return false;
      if (actorFilter !== 'ALL' && l.actor !== actorFilter) return false;
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      if (q && !`${l.action} ${l.entityLabel} ${l.entityId} ${l.actor} ${l.details}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [limsAuditLogs, search, entityFilter, actorFilter, dateFrom, dateTo]);

  const selected = limsAuditLogs.find((l) => l.id === selectedId) || null;

  const exportExcel = () => {
    const rows = filtered.map((l) => [
      l.timestamp, l.actor, l.entityType, l.entityId, l.entityLabel, l.action, l.previousState || '-', l.newState || '-', l.details, l.signatureRef || '-',
    ]);
    const ws = XLSX.utils.aoa_to_sheet([
      ['Timestamp', 'Actor', 'Module/Entity', 'Record ID', 'Label', 'Action', 'Before', 'After', 'Details', 'Signature Ref'],
      ...rows,
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Audit Trail');
    XLSX.writeFile(wb, `WorkHub_AuditTrail_${getTodayDateStr()}.xlsx`);
  };

  const exportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    doc.setFillColor(14, 22, 41);
    doc.rect(0, 0, 297, 20, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(13);
    doc.text('WorkHub Compliance Audit Trail (Read-Only Export)', 12, 12);
    autoTable(doc, {
      startY: 25,
      head: [['Timestamp', 'Actor', 'Module', 'Action', 'Record', 'Before → After', 'Details']],
      body: filtered.slice(0, 250).map((l) => [
        new Date(l.timestamp).toLocaleString(), l.actor, l.entityType, l.action, l.entityLabel,
        `${l.previousState || '-'} → ${l.newState || '-'}`, l.details,
      ]),
      styles: { fontSize: 7 },
      headStyles: { fillColor: [15, 118, 110] },
    });
    doc.save(`WorkHub_AuditTrail_${getTodayDateStr()}.pdf`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#172033] dark:text-white">Audit Trail</h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Active · Append-Only
            </span>
          </div>
          <p className="mt-1 text-xs text-[#718096]">
            Immutable read-only log of actual Create, Update, Delete, Review, Approve, Sign, and Config events stored in WorkHub_DB. Zero fabricated entries.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={exportExcel} className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-xs font-semibold">
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> Excel
          </button>
          <button type="button" onClick={exportPdf} className="inline-flex items-center gap-1 rounded-lg bg-[#0E1629] px-3 py-2 text-xs font-semibold text-white">
            <Download className="h-3.5 w-3.5" /> PDF Export
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-amber-200/80 dark:border-amber-500/30 bg-amber-50/60 dark:bg-amber-950/20 px-3.5 py-2 text-[11px] text-amber-800 dark:text-amber-200 flex items-center gap-2">
        <Lock className="h-3.5 w-3.5 shrink-0" />
        Read-only compliance log stored in browser IndexedDB (`limsAuditLogs`). For tamper-evident multi-user compliance in production, attach an authenticated server-side append-only store.
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3 text-xs">
        <div className="relative">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#718096]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search action, ID, details..." className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA]/60 dark:bg-slate-900 pl-8 pr-3 py-1.5" />
        </div>
        <select value={entityFilter} onChange={(e) => setEntityFilter(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
          <option value="ALL">All Modules ({entityTypes.length})</option>
          {entityTypes.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
        <select value={actorFilter} onChange={(e) => setActorFilter(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
          <option value="ALL">All Users ({actors.length})</option>
          {actors.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
        <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
                <tr>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-3 py-2.5">Actor</th>
                  <th className="px-3 py-2.5">Module</th>
                  <th className="px-3 py-2.5">Action</th>
                  <th className="px-3 py-2.5">Record</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                {filtered.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-10 text-center text-[#718096]">No audit entries match the current filters.</td></tr>
                ) : filtered.map((l) => (
                  <tr key={l.id} onClick={() => setSelectedId(l.id)} className={`cursor-pointer hover:bg-[#F5F7FA]/70 dark:hover:bg-slate-800/50 ${selectedId === l.id ? 'bg-teal-50/70 dark:bg-teal-950/30' : ''}`}>
                    <td className="px-4 py-2 whitespace-nowrap font-mono text-[11px]">{new Date(l.timestamp).toLocaleString()}</td>
                    <td className="px-3 py-2 font-medium">{l.actor}</td>
                    <td className="px-3 py-2 text-[11px] text-[#718096]">{l.entityType}</td>
                    <td className="px-3 py-2 font-mono font-bold text-[#0F766E] text-[11px]">{l.action}</td>
                    <td className="px-3 py-2 truncate max-w-[180px]">{l.entityLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 text-xs space-y-3">
          <div className="flex items-center gap-2 font-bold text-[#172033] dark:text-white"><History className="h-4 w-4 text-[#12B8A6]" /> Event Diff Inspector</div>
          {!selected ? (
            <p className="text-[#718096]">Select an audit entry to inspect before/after values, metadata, and signature reference.</p>
          ) : (
            <div className="space-y-2.5">
              <div><div className="text-[10px] uppercase text-[#718096]">Action</div><div className="font-mono font-bold text-[#0F766E]">{selected.action}</div></div>
              <div><div className="text-[10px] uppercase text-[#718096]">Record ID</div><div className="font-mono">{selected.entityId}</div></div>
              <div><div className="text-[10px] uppercase text-[#718096]">Actor</div><div>{selected.actor} {selected.actorEmail ? `(${selected.actorEmail})` : ''}</div></div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-rose-50/70 dark:bg-rose-950/20 p-2"><div className="text-[10px] uppercase text-rose-600">Before</div><div className="font-mono">{selected.previousState || '—'}</div></div>
                <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 p-2"><div className="text-[10px] uppercase text-emerald-600">After</div><div className="font-mono">{selected.newState || '—'}</div></div>
              </div>
              <div><div className="text-[10px] uppercase text-[#718096]">Details</div><p className="rounded-lg bg-[#F5F7FA] dark:bg-slate-900 p-2.5">{selected.details}</p></div>
              {selected.signatureRef && <div><div className="text-[10px] uppercase text-[#718096]">Signature Ref</div><div className="font-mono text-[11px]">{selected.signatureRef}</div></div>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
