import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Link2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  DeviationCapaRecord,
  DeviationSource,
  DeviationStatus,
  FollowUpRecord,
} from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getTodayDateStr } from '../../utils/operations';

export const DeviationCapaView: React.FC = () => {
  const {
    deviations,
    userProfile,
    saveDeviation,
    deleteDeviation,
    saveFollowUp,
    appendLimsAuditLog,
    setCurrentModule,
  } = useApp();
  const actor = (userProfile?.name || 'WorkHub User').trim();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DeviationCapaRecord | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [source, setSource] = useState<DeviationSource>('Quality');
  const [severity, setSeverity] = useState<DeviationCapaRecord['severity']>('Medium');
  const [eventDate, setEventDate] = useState(getTodayDateStr());
  const [description, setDescription] = useState('');
  const [containment, setContainment] = useState('');
  const [impact, setImpact] = useState('');
  const [rcaMethod, setRcaMethod] = useState<'5-Why' | 'Fishbone'>('5-Why');
  const [whys, setWhys] = useState<string[]>(['', '', '', '', '']);
  const [rootCause, setRootCause] = useState('');
  const [corrective, setCorrective] = useState('');
  const [preventive, setPreventive] = useState('');
  const [owner, setOwner] = useState(actor);
  const [dueDate, setDueDate] = useState(getTodayDateStr());
  const [status, setStatus] = useState<DeviationStatus>('Open');
  const [effResult, setEffResult] = useState<'' | 'Effective' | 'Not Effective'>('');
  const [effNotes, setEffNotes] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deviations.filter((d) => {
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
      if (q && !`${d.caseNo} ${d.title} ${d.source} ${d.owner}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [deviations, search, statusFilter]);

  const stats = useMemo(() => ({
    total: deviations.length,
    open: deviations.filter((d) => d.status !== 'Closed').length,
    critical: deviations.filter((d) => d.severity === 'Critical' && d.status !== 'Closed').length,
    effCheck: deviations.filter((d) => d.status === 'Effectiveness Check').length,
    closed: deviations.filter((d) => d.status === 'Closed').length,
  }), [deviations]);

  const openNew = () => {
    setEditing(null);
    setTitle(''); setSource('Quality'); setSeverity('Medium'); setEventDate(getTodayDateStr());
    setDescription(''); setContainment(''); setImpact(''); setRcaMethod('5-Why');
    setWhys(['', '', '', '', '']); setRootCause(''); setCorrective(''); setPreventive('');
    setOwner(actor); setDueDate(getTodayDateStr()); setStatus('Open'); setEffResult(''); setEffNotes('');
    setModalOpen(true);
  };

  const openEdit = (d: DeviationCapaRecord) => {
    setEditing(d);
    setTitle(d.title); setSource(d.source); setSeverity(d.severity); setEventDate(d.eventDate);
    setDescription(d.description); setContainment(d.immediateContainment); setImpact(d.impactAssessment);
    setRcaMethod(d.rcaMethod); setWhys(d.fiveWhys || ['', '', '', '', '']);
    setRootCause(d.rootCauseSummary); setCorrective(d.correctiveAction); setPreventive(d.preventiveAction);
    setOwner(d.owner); setDueDate(d.dueDate); setStatus(d.status);
    setEffResult(d.effectivenessResult || ''); setEffNotes(d.effectivenessNotes || '');
    setModalOpen(true);
  };

  const handleSave = async (createActionItem = false) => {
    if (!title.trim()) return;
    if (status === 'Closed' && effResult !== 'Effective') {
      setBanner('Effectiveness verification must be marked "Effective" before closing a Deviation / CAPA case.');
      return;
    }
    const now = new Date().toISOString();
    let linkedFollowUpId = editing?.linkedFollowUpId;
    const caseNo = editing?.caseNo || `DEV-${new Date().getFullYear()}-${String(deviations.length + 1).padStart(3, '0')}`;

    if (createActionItem && !linkedFollowUpId) {
      linkedFollowUpId = `FU-CAPA-${Date.now().toString(36).toUpperCase()}`;
      const fu: FollowUpRecord = {
        id: linkedFollowUpId,
        relatedActivityId: editing?.id || caseNo,
        relatedActivityTitle: `CAPA ${caseNo} (${source})`,
        title: `[${caseNo}] ${title.trim()}`,
        findingDescription: description.trim() || title.trim(),
        requiredAction: `${corrective.trim()}${preventive.trim() ? ` | Preventive: ${preventive.trim()}` : ''}`.trim() || 'Complete CAPA action plan.',
        pic: owner.trim() || actor,
        department: 'Quality',
        priority: severity === 'Critical' ? 'Critical' : severity === 'High' ? 'High' : 'Medium',
        startDate: eventDate,
        dueDate,
        progressPercentage: 0,
        status: 'Open',
        latestUpdate: 'Linked from Deviation & CAPA module.',
        history: [{ id: `HIST-${Date.now().toString(36).toUpperCase()}`, timestamp: now, author: actor, note: 'CAPA task created.', progressPercent: 0, newStatus: 'Open' }],
        createdAt: now,
        updatedAt: now,
      };
      await saveFollowUp(fu);
    }

    const rec: DeviationCapaRecord = {
      id: editing?.id || `CAPA-${Date.now().toString(36).toUpperCase()}`,
      caseNo,
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: userProfile?.facility || 'Main Lab',
      title: title.trim(),
      source,
      severity,
      eventDate,
      description: description.trim(),
      immediateContainment: containment.trim(),
      impactAssessment: impact.trim(),
      rcaMethod,
      fiveWhys: whys,
      rootCauseSummary: rootCause.trim(),
      correctiveAction: corrective.trim(),
      preventiveAction: preventive.trim(),
      owner: owner.trim() || actor,
      dueDate,
      linkedFollowUpId,
      effectivenessResult: effResult || undefined,
      effectivenessNotes: effNotes.trim() || undefined,
      effectivenessVerifiedBy: effResult ? actor : editing?.effectivenessVerifiedBy,
      effectivenessVerifiedAt: effResult ? now : editing?.effectivenessVerifiedAt,
      status: createActionItem && status === 'Open' ? 'CAPA Assigned' : status,
      createdBy: editing?.createdBy || actor,
      createdAt: editing?.createdAt || now,
      updatedAt: now,
    };
    await saveDeviation(rec);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'deviation_capa',
      entityId: rec.id,
      entityLabel: `${rec.caseNo} — ${rec.title}`,
      action: editing ? 'UPDATE_DEVIATION_CAPA' : 'CREATE_DEVIATION_CAPA',
      actor,
      previousState: editing?.status,
      newState: rec.status,
      details: `${rec.source} / ${rec.severity}${linkedFollowUpId ? ` · Action ${linkedFollowUpId}` : ''}`,
    });
    setModalOpen(false);
    setBanner(`Saved ${rec.caseNo}${createActionItem && linkedFollowUpId ? ` & linked Action ${linkedFollowUpId}` : ''}.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#172033] dark:text-white">Deviation &amp; CAPA</h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Active
            </span>
          </div>
          <p className="mt-1 text-xs text-[#718096]">Quality deviations, OOS events, structured 5-Why/Fishbone RCA, CAPA assignment linked to Action Tracker, and effectiveness verification before closure.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setCurrentModule('follow-up')} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-xs font-semibold">Open Action Tracker</button>
          <button type="button" onClick={openNew} className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white">
            <Plus className="h-3.5 w-3.5" /> Log Deviation / CAPA
          </button>
        </div>
      </div>

      {banner && <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-800 dark:text-emerald-200">{banner}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Cases', value: stats.total, color: 'text-[#172033] dark:text-white' },
          { label: 'Open / Active', value: stats.open, color: 'text-[#3986D8]' },
          { label: 'Critical Open', value: stats.critical, color: 'text-[#E05252]' },
          { label: 'Effectiveness Check', value: stats.effCheck, color: 'text-[#E5A52B]' },
          { label: 'Closed', value: stats.closed, color: 'text-[#16A085]' },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
            <div className="text-[11px] text-[#718096]">{k.label}</div>
            <div className={`mt-1 text-xl font-bold font-mono ${k.color}`}>{k.value}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#718096]" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search case no, title, source..." className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA]/60 dark:bg-slate-900 pl-8 pr-3 py-1.5" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
          <option value="ALL">All Statuses</option>
          {['Open','RCA In Progress','CAPA Assigned','Effectiveness Check','Closed'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
              <tr>
                <th className="px-4 py-2.5">Case No</th>
                <th className="px-3 py-2.5">Title / Source</th>
                <th className="px-3 py-2.5">Severity</th>
                <th className="px-3 py-2.5">Owner / Due</th>
                <th className="px-3 py-2.5">Action Link</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-[#718096]">No deviations or CAPA cases logged yet.</td></tr>
              ) : filtered.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-2.5 font-mono font-bold">{d.caseNo}</td>
                  <td className="px-3 py-2.5"><div className="font-semibold">{d.title}</div><div className="text-[10px] text-[#718096]">{d.source} · {d.eventDate}</div></td>
                  <td className="px-3 py-2.5 font-bold">{d.severity}</td>
                  <td className="px-3 py-2.5">{d.owner}<div className="text-[10px] text-[#718096]">Due {d.dueDate}</div></td>
                  <td className="px-3 py-2.5 font-mono text-[11px] text-[#0F766E]">{d.linkedFollowUpId || '-'}</td>
                  <td className="px-3 py-2.5 font-semibold">{d.status}</td>
                  <td className="px-4 py-2.5 text-right space-x-1.5">
                    <button type="button" onClick={() => openEdit(d)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold">Manage</button>
                    <button type="button" onClick={() => deleteDeviation(d.id)} className="rounded-lg border border-rose-200 p-1 text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 p-4">
          <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm"><AlertOctagon className="h-4 w-4 text-rose-500" /> {editing ? editing.caseNo : 'Log Deviation / CAPA'}</div>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Deviation Title *" className="sm:col-span-2 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <select value={source} onChange={(e) => setSource(e.target.value as DeviationSource)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                {['Quality','OOS Result','QC Failure','HSE Incident','Equipment','Customer Complaint','Internal Audit'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={severity} onChange={(e) => setSeverity(e.target.value as DeviationCapaRecord['severity'])} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                {['Low','Medium','High','Critical'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <select value={status} onChange={(e) => setStatus(e.target.value as DeviationStatus)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                {['Open','RCA In Progress','CAPA Assigned','Effectiveness Check','Closed'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Deviation description..." rows={2} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <textarea value={containment} onChange={(e) => setContainment(e.target.value)} placeholder="Immediate Containment..." rows={2} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <textarea value={impact} onChange={(e) => setImpact(e.target.value)} placeholder="Impact Assessment..." rows={2} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold">Root Cause Analysis (RCA)</span>
                <select value={rcaMethod} onChange={(e) => setRcaMethod(e.target.value as '5-Why' | 'Fishbone')} className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px]">
                  <option value="5-Why">5-Why</option>
                  <option value="Fishbone">Fishbone Summary</option>
                </select>
              </div>
              {rcaMethod === '5-Why' && (
                <div className="grid grid-cols-1 gap-1.5">
                  {whys.map((w, i) => (
                    <input key={i} value={w} onChange={(e) => { const next = [...whys]; next[i] = e.target.value; setWhys(next); }} placeholder={`Why #${i + 1}`} className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1" />
                  ))}
                </div>
              )}
              <input value={rootCause} onChange={(e) => setRootCause(e.target.value)} placeholder="Confirmed Root Cause Summary" className="w-full rounded border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <textarea value={corrective} onChange={(e) => setCorrective(e.target.value)} placeholder="Corrective Action (CA)" rows={2} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <textarea value={preventive} onChange={(e) => setPreventive(e.target.value)} placeholder="Preventive Action (PA)" rows={2} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <input value={owner} onChange={(e) => setOwner(e.target.value)} placeholder="Responsible Owner" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl bg-[#F5F7FA] dark:bg-slate-900 p-3">
              <select value={effResult} onChange={(e) => setEffResult(e.target.value as '' | 'Effective' | 'Not Effective')} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5">
                <option value="">Effectiveness Check: Pending</option>
                <option value="Effective">Effective (Required to Close)</option>
                <option value="Not Effective">Not Effective</option>
              </select>
              <input value={effNotes} onChange={(e) => setEffNotes(e.target.value)} placeholder="Effectiveness verification evidence..." className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5" />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-[#E5EAF0] px-3 py-1.5">Cancel</button>
              {!editing?.linkedFollowUpId && (
                <button type="button" onClick={() => handleSave(true)} className="inline-flex items-center gap-1 rounded-lg bg-[#0E1629] px-3 py-1.5 font-semibold text-white">
                  <Link2 className="h-3.5 w-3.5" /> Save &amp; Create Action Item
                </button>
              )}
              <button type="button" onClick={() => handleSave(false)} className="rounded-lg bg-[#0F766E] px-4 py-1.5 font-semibold text-white">Save Case</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
