import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Link2,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  FollowUpRecord,
  QmsAuditFinding,
  QmsAuditRecord,
  QmsManagementReviewRecord,
  QmsObjectiveKpi,
  QmsRiskRecord,
} from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getTodayDateStr } from '../../utils/operations';

export const QualityManagementView: React.FC = () => {
  const {
    qmsAudits,
    qmsRisks,
    qmsReviews,
    meetings,
    userProfile,
    saveQmsAudit,
    deleteQmsAudit,
    saveQmsRisk,
    deleteQmsRisk,
    saveQmsReview,
    deleteQmsReview,
    saveFollowUp,
    appendLimsAuditLog,
  } = useApp();

  const actor = (userProfile?.name || 'WorkHub User').trim();
  const [tab, setTab] = useState<'audits' | 'risks' | 'reviews'>('audits');
  const [banner, setBanner] = useState<string | null>(null);

  // Audit form
  const [auditModal, setAuditModal] = useState(false);
  const [editingAudit, setEditingAudit] = useState<QmsAuditRecord | null>(null);
  const [aTitle, setATitle] = useState('');
  const [aStd, setAStd] = useState<QmsAuditRecord['standard']>('ISO/IEC 17025');
  const [aScope, setAScope] = useState('');
  const [aDate, setADate] = useState(getTodayDateStr());
  const [aDept, setADept] = useState('Laboratory');
  const [aStatus, setAStatus] = useState<QmsAuditRecord['status']>('Planned');
  const [fDesc, setFDesc] = useState('');
  const [fClause, setFClause] = useState('');
  const [fSev, setFSev] = useState<QmsAuditFinding['severity']>('Minor NC');
  const [fDue, setFDue] = useState(getTodayDateStr());

  // Risk form
  const [riskModal, setRiskModal] = useState(false);
  const [rTitle, setRTitle] = useState('');
  const [rCat, setRCat] = useState<QmsRiskRecord['category']>('Quality Risk');
  const [rDesc, setRDesc] = useState('');
  const [rLike, setRLike] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [rImpact, setRImpact] = useState<1 | 2 | 3 | 4 | 5>(3);
  const [rMitigation, setRMitigation] = useState('');
  const [rOwner, setROwner] = useState(actor);

  // Review form
  const [revModal, setRevModal] = useState(false);
  const [mvTitle, setMvTitle] = useState('');
  const [mvDate, setMvDate] = useState(getTodayDateStr());
  const [mvMeetingId, setMvMeetingId] = useState('');
  const [mvMinutes, setMvMinutes] = useState('');
  const [mvDecisions, setMvDecisions] = useState('');
  const [mvObjName, setMvObjName] = useState('');
  const [mvObjTarget, setMvObjTarget] = useState('');
  const [mvObjActual, setMvObjActual] = useState('');
  const [mvObjectives, setMvObjectives] = useState<QmsObjectiveKpi[]>([]);

  const stats = useMemo(() => {
    const openFindings = qmsAudits.reduce(
      (s, a) => s + a.findings.filter((f) => f.status !== 'Closed').length,
      0
    );
    const highRisks = qmsRisks.filter((r) => r.riskScore >= 12 && r.status !== 'Closed').length;
    return {
      audits: qmsAudits.length,
      openFindings,
      risks: qmsRisks.length,
      highRisks,
      reviews: qmsReviews.length,
    };
  }, [qmsAudits, qmsRisks, qmsReviews]);

  const flash = (msg: string) => {
    setBanner(msg);
    window.setTimeout(() => setBanner(null), 3500);
  };

  const handleSaveAudit = async () => {
    if (!aTitle.trim()) return;
    const now = new Date().toISOString();
    const rec: QmsAuditRecord = editingAudit
      ? {
          ...editingAudit,
          title: aTitle.trim(),
          standard: aStd,
          scope: aScope.trim(),
          auditDate: aDate,
          auditeeDepartment: aDept.trim(),
          status: aStatus,
          updatedAt: now,
        }
      : {
          id: `AUD-${Date.now().toString(36).toUpperCase()}`,
          auditNo: `IA-${new Date().getFullYear()}-${String(qmsAudits.length + 1).padStart(3, '0')}`,
          organizationId: DEFAULT_ORGANIZATION_ID,
          siteId: userProfile?.facility || 'Main Lab',
          title: aTitle.trim(),
          standard: aStd,
          scope: aScope.trim(),
          auditDate: aDate,
          leadAuditor: actor,
          auditeeDepartment: aDept.trim(),
          status: aStatus,
          findings: [],
          createdBy: actor,
          createdAt: now,
          updatedAt: now,
        };
    await saveQmsAudit(rec);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'qms_audit',
      entityId: rec.id,
      entityLabel: `${rec.auditNo} — ${rec.title}`,
      action: editingAudit ? 'UPDATE_AUDIT' : 'CREATE_AUDIT',
      actor,
      details: `${rec.standard} audit (${rec.status})`,
    });
    setAuditModal(false);
    setEditingAudit(null);
    flash(`Saved audit ${rec.auditNo}.`);
  };

  const handleAddFindingAndCapa = async (audit: QmsAuditRecord) => {
    if (!fDesc.trim()) return;
    const now = new Date().toISOString();
    const fuId = `FU-AUD-${Date.now().toString(36).toUpperCase()}`;
    const fu: FollowUpRecord = {
      id: fuId,
      relatedActivityId: audit.id,
      relatedActivityTitle: `QMS Audit ${audit.auditNo} (${fSev})`,
      title: `[Audit ${audit.auditNo}] ${fDesc.trim().slice(0, 60)}`,
      findingDescription: `Clause ${fClause || '-'}: ${fDesc.trim()}`,
      requiredAction: 'Address internal audit finding and attach objective evidence.',
      pic: actor,
      department: audit.auditeeDepartment || 'Quality',
      priority: fSev === 'Major NC' ? 'Critical' : fSev === 'Minor NC' ? 'High' : 'Medium',
      startDate: getTodayDateStr(),
      dueDate: fDue || getTodayDateStr(),
      progressPercentage: 0,
      status: 'Open',
      latestUpdate: 'Created automatically from Internal Audit finding.',
      history: [{ id: `HIST-${Date.now().toString(36).toUpperCase()}`, timestamp: now, author: actor, note: 'Linked from QMS Internal Audit.', progressPercent: 0, newStatus: 'Open' }],
      createdAt: now,
      updatedAt: now,
    };
    await saveFollowUp(fu);

    const finding: QmsAuditFinding = {
      id: `FND-${Date.now().toString(36).toUpperCase()}`,
      clause: fClause.trim() || undefined,
      severity: fSev,
      description: fDesc.trim(),
      owner: actor,
      dueDate: fDue || getTodayDateStr(),
      status: 'Open',
      linkedFollowUpId: fuId,
    };
    const updated = { ...audit, findings: [...audit.findings, finding], updatedAt: now };
    await saveQmsAudit(updated);
    setEditingAudit(updated);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'qms_audit',
      entityId: audit.id,
      entityLabel: audit.auditNo,
      action: 'ADD_AUDIT_FINDING_CAPA',
      actor,
      details: `Added ${fSev} finding linked to Action Tracker ${fuId}`,
    });
    setFDesc('');
    setFClause('');
    flash(`Added finding and created Action Tracker item ${fuId}.`);
  };

  const handleSaveRisk = async () => {
    if (!rTitle.trim()) return;
    const now = new Date().toISOString();
    const rec: QmsRiskRecord = {
      id: `RSK-${Date.now().toString(36).toUpperCase()}`,
      riskNo: `RR-${new Date().getFullYear()}-${String(qmsRisks.length + 1).padStart(3, '0')}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: userProfile?.facility || 'Main Lab',
      category: rCat,
      title: rTitle.trim(),
      description: rDesc.trim(),
      likelihood: rLike,
      impact: rImpact,
      riskScore: rLike * rImpact,
      mitigationPlan: rMitigation.trim(),
      owner: rOwner.trim() || actor,
      reviewDate: getTodayDateStr(),
      status: 'Open',
      createdBy: actor,
      createdAt: now,
      updatedAt: now,
    };
    await saveQmsRisk(rec);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'qms_risk',
      entityId: rec.id,
      entityLabel: `${rec.riskNo} — ${rec.title}`,
      action: 'CREATE_RISK',
      actor,
      details: `Score ${rec.riskScore} (${rec.likelihood}×${rec.impact})`,
    });
    setRiskModal(false);
    setRTitle('');
    setRDesc('');
    setRMitigation('');
    flash(`Saved risk ${rec.riskNo}.`);
  };

  const handleSaveReview = async () => {
    if (!mvTitle.trim()) return;
    const now = new Date().toISOString();
    const rec: QmsManagementReviewRecord = {
      id: `MR-${Date.now().toString(36).toUpperCase()}`,
      reviewNo: `MR-${new Date().getFullYear()}-${String(qmsReviews.length + 1).padStart(3, '0')}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: userProfile?.facility || 'Main Lab',
      title: mvTitle.trim(),
      reviewDate: mvDate,
      chairperson: actor,
      attendees: '',
      linkedMeetingId: mvMeetingId || undefined,
      minutes: mvMinutes.trim(),
      decisions: mvDecisions.trim(),
      objectives: mvObjectives,
      status: 'Completed',
      createdBy: actor,
      createdAt: now,
      updatedAt: now,
    };
    await saveQmsReview(rec);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'qms_review',
      entityId: rec.id,
      entityLabel: `${rec.reviewNo} — ${rec.title}`,
      action: 'CREATE_MANAGEMENT_REVIEW',
      actor,
      details: `${rec.objectives.length} KPI objective(s)`,
    });
    setRevModal(false);
    setMvTitle('');
    setMvMinutes('');
    setMvDecisions('');
    setMvObjectives([]);
    flash(`Saved Management Review ${rec.reviewNo}.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#172033] dark:text-white">
              Quality Management (QMS)
            </h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Active · ISO 17025 / 9001
            </span>
          </div>
          <p className="mt-1 text-xs text-[#718096]">
            Internal audit scheduling &amp; findings linked to Action Tracker, quality risk &amp; opportunity register, and management review minutes with objective KPIs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setEditingAudit(null);
              setATitle('');
              setAScope('');
              setADate(getTodayDateStr());
              setAStatus('Planned');
              setAuditModal(true);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" /> New Audit
          </button>
          <button type="button" onClick={() => setRiskModal(true)} className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-xs font-semibold">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-500" /> Log Risk
          </button>
          <button type="button" onClick={() => setRevModal(true)} className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-xs font-semibold">
            <FileText className="h-3.5 w-3.5 text-[#3986D8]" /> Management Review
          </button>
        </div>
      </div>

      {banner && <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-800 dark:text-emerald-200">{banner}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Internal Audits', value: stats.audits, color: 'text-[#172033] dark:text-white' },
          { label: 'Open Findings', value: stats.openFindings, color: 'text-[#E05252]' },
          { label: 'Risk Register', value: stats.risks, color: 'text-[#3986D8]' },
          { label: 'High Risks (≥12)', value: stats.highRisks, color: 'text-[#E5A52B]' },
          { label: 'Mgmt Reviews', value: stats.reviews, color: 'text-[#16A085]' },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
            <div className="text-[11px] text-[#718096]">{k.label}</div>
            <div className={`mt-1 text-xl font-bold font-mono ${k.color}`}>{k.value}</div>
          </div>
        ))}
      </div>

      <div className="inline-flex gap-1 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-1 text-xs">
        {([
          ['audits', 'Internal Audits', ClipboardCheck],
          ['risks', 'Risk & Opportunity Register', AlertTriangle],
          ['reviews', 'Management Reviews & KPIs', ShieldCheck],
        ] as const).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold ${tab === id ? 'bg-[#0E1629] dark:bg-[#0F766E] text-white' : 'text-[#718096]'}`}
          >
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>

      {tab === 'audits' && (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
                <tr>
                  <th className="px-4 py-2.5">Audit No</th>
                  <th className="px-3 py-2.5">Title / Standard</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Dept</th>
                  <th className="px-3 py-2.5">Findings</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                {qmsAudits.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-[#718096]">No internal audits scheduled yet.</td></tr>
                ) : qmsAudits.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-mono font-bold">{a.auditNo}</td>
                    <td className="px-3 py-2.5"><div className="font-semibold">{a.title}</div><div className="text-[10px] text-[#718096]">{a.standard}</div></td>
                    <td className="px-3 py-2.5">{a.auditDate}</td>
                    <td className="px-3 py-2.5">{a.auditeeDepartment}</td>
                    <td className="px-3 py-2.5 font-mono">{a.findings.length}</td>
                    <td className="px-3 py-2.5 font-semibold">{a.status}</td>
                    <td className="px-4 py-2.5 text-right space-x-1.5">
                      <button type="button" onClick={() => { setEditingAudit(a); setATitle(a.title); setAStd(a.standard); setAScope(a.scope); setADate(a.auditDate); setADept(a.auditeeDepartment); setAStatus(a.status); setAuditModal(true); }} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold">Manage</button>
                      <button type="button" onClick={() => deleteQmsAudit(a.id)} className="rounded-lg border border-rose-200 p-1 text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'risks' && (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
                <tr>
                  <th className="px-4 py-2.5">Risk No</th>
                  <th className="px-3 py-2.5">Title / Category</th>
                  <th className="px-3 py-2.5">L × I</th>
                  <th className="px-3 py-2.5">Score</th>
                  <th className="px-3 py-2.5">Mitigation Plan</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                {qmsRisks.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-[#718096]">No quality risks or opportunities registered yet.</td></tr>
                ) : qmsRisks.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-mono font-bold">{r.riskNo}</td>
                    <td className="px-3 py-2.5"><div className="font-semibold">{r.title}</div><div className="text-[10px] text-[#718096]">{r.category}</div></td>
                    <td className="px-3 py-2.5 font-mono">{r.likelihood} × {r.impact}</td>
                    <td className="px-3 py-2.5">
                      <span className={`rounded px-2 py-0.5 font-mono font-bold text-[10px] ${r.riskScore >= 12 ? 'bg-rose-50 text-rose-700' : r.riskScore >= 6 ? 'bg-amber-50 text-amber-700' : 'bg-emerald-50 text-emerald-700'}`}>{r.riskScore}</span>
                    </td>
                    <td className="px-3 py-2.5 max-w-xs text-[11px]">{r.mitigationPlan || '-'}</td>
                    <td className="px-3 py-2.5">
                      <select
                        value={r.status}
                        onChange={(e) => saveQmsRisk({ ...r, status: e.target.value as QmsRiskRecord['status'], updatedAt: new Date().toISOString() })}
                        className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-1.5 py-0.5 text-[11px]"
                      >
                        <option value="Open">Open</option>
                        <option value="Mitigating">Mitigating</option>
                        <option value="Controlled">Controlled</option>
                        <option value="Closed">Closed</option>
                      </select>
                    </td>
                    <td className="px-4 py-2.5 text-right"><button type="button" onClick={() => deleteQmsRisk(r.id)} className="rounded-lg border border-rose-200 p-1 text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="space-y-3">
          {qmsReviews.length === 0 ? (
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-10 text-center text-xs text-[#718096]">
              No Management Review minutes recorded yet.
            </div>
          ) : qmsReviews.map((rv) => (
            <div key={rv.id} className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-sm text-[#172033] dark:text-white"><span className="font-mono text-[#0F766E] mr-2">{rv.reviewNo}</span>{rv.title}</div>
                  <div className="text-[11px] text-[#718096]">Date: {rv.reviewDate} · Chair: {rv.chairperson}</div>
                </div>
                <button type="button" onClick={() => deleteQmsReview(rv.id)} className="rounded-lg border border-rose-200 p-1 text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
              {rv.minutes && <p className="text-[#172033] dark:text-slate-200">{rv.minutes}</p>}
              {rv.decisions && <p className="text-[11px] text-[#718096]"><strong>Decisions:</strong> {rv.decisions}</p>}
              {rv.objectives.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  {rv.objectives.map((o) => (
                    <div key={o.id} className="rounded-lg bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2">
                      <div className="font-semibold">{o.objective}</div>
                      <div className="text-[11px] text-[#718096]">Target: {o.target} · Actual: <strong>{o.actual}</strong></div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Audit Modal */}
      {auditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">{editingAudit ? `Manage ${editingAudit.auditNo}` : 'Schedule Internal Audit'}</h2>
              <button type="button" onClick={() => setAuditModal(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={aTitle} onChange={(e) => setATitle(e.target.value)} placeholder="Audit Title *" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 sm:col-span-2" />
              <select value={aStd} onChange={(e) => setAStd(e.target.value as QmsAuditRecord['standard'])} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                <option value="ISO/IEC 17025">ISO/IEC 17025</option>
                <option value="ISO 9001">ISO 9001</option>
                <option value="ISO 14001">ISO 14001</option>
                <option value="ISO 45001">ISO 45001</option>
                <option value="Internal Procedure">Internal Procedure</option>
              </select>
              <input type="date" value={aDate} onChange={(e) => setADate(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <input value={aDept} onChange={(e) => setADept(e.target.value)} placeholder="Department" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <select value={aStatus} onChange={(e) => setAStatus(e.target.value as QmsAuditRecord['status'])} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                <option value="Planned">Planned</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Closed">Closed</option>
              </select>
              <input value={aScope} onChange={(e) => setAScope(e.target.value)} placeholder="Audit Scope" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 sm:col-span-2" />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAuditModal(false)} className="rounded-lg border border-[#E5EAF0] px-3 py-1.5">Cancel</button>
              <button type="button" onClick={handleSaveAudit} className="rounded-lg bg-[#0F766E] px-4 py-1.5 font-semibold text-white">Save Audit</button>
            </div>
            {editingAudit && (
              <div className="border-t border-[#E5EAF0] dark:border-slate-800 pt-3 space-y-2.5">
                <h3 className="font-bold">Findings &amp; Automatic Action Tracker / CAPA Link</h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input value={fClause} onChange={(e) => setFClause(e.target.value)} placeholder="Clause (e.g. 7.7)" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <select value={fSev} onChange={(e) => setFSev(e.target.value as QmsAuditFinding['severity'])} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
                    <option value="Major NC">Major NC</option>
                    <option value="Minor NC">Minor NC</option>
                    <option value="Observation">Observation</option>
                    <option value="OFI">OFI</option>
                  </select>
                  <input type="date" value={fDue} onChange={(e) => setFDue(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <button type="button" onClick={() => handleAddFindingAndCapa(editingAudit)} className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0E1629] px-2.5 py-1.5 font-semibold text-white">
                    <Link2 className="h-3.5 w-3.5" /> Add + CAPA
                  </button>
                  <input value={fDesc} onChange={(e) => setFDesc(e.target.value)} placeholder="Finding description..." className="sm:col-span-4 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                </div>
                <div className="space-y-1">
                  {editingAudit.findings.map((f) => (
                    <div key={f.id} className="rounded-lg bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 flex flex-wrap justify-between gap-2">
                      <span><strong>[{f.severity}]</strong> {f.clause ? `§${f.clause} — ` : ''}{f.description}</span>
                      <span className="font-mono text-[#0F766E]">{f.linkedFollowUpId || '-'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Risk Modal */}
      {riskModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between"><h2 className="text-sm font-bold">Register Quality Risk / Opportunity</h2><button type="button" onClick={() => setRiskModal(false)}><X className="h-4 w-4" /></button></div>
            <input value={rTitle} onChange={(e) => setRTitle(e.target.value)} placeholder="Risk / Opportunity Title *" className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            <div className="grid grid-cols-3 gap-2">
              <select value={rCat} onChange={(e) => setRCat(e.target.value as QmsRiskRecord['category'])} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
                <option value="Quality Risk">Quality Risk</option>
                <option value="Compliance Risk">Compliance Risk</option>
                <option value="Operational Risk">Operational Risk</option>
                <option value="Opportunity">Opportunity</option>
              </select>
              <select value={rLike} onChange={(e) => setRLike(Number(e.target.value) as 1|2|3|4|5)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
                {[1,2,3,4,5].map((n) => <option key={n} value={n}>Likelihood: {n}</option>)}
              </select>
              <select value={rImpact} onChange={(e) => setRImpact(Number(e.target.value) as 1|2|3|4|5)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
                {[1,2,3,4,5].map((n) => <option key={n} value={n}>Impact: {n}</option>)}
              </select>
            </div>
            <textarea value={rDesc} onChange={(e) => setRDesc(e.target.value)} placeholder="Description..." rows={2} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            <textarea value={rMitigation} onChange={(e) => setRMitigation(e.target.value)} placeholder="Mitigation / Action Plan..." rows={2} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            <input value={rOwner} onChange={(e) => setROwner(e.target.value)} placeholder="Risk Owner" className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRiskModal(false)} className="rounded-lg border border-[#E5EAF0] px-3 py-1.5">Cancel</button>
              <button type="button" onClick={handleSaveRisk} className="rounded-lg bg-[#0F766E] px-4 py-1.5 font-semibold text-white">Save (Score: {rLike * rImpact})</button>
            </div>
          </div>
        </div>
      )}

      {/* Management Review Modal */}
      {revModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between"><h2 className="text-sm font-bold">New Management Review</h2><button type="button" onClick={() => setRevModal(false)}><X className="h-4 w-4" /></button></div>
            <input value={mvTitle} onChange={(e) => setMvTitle(e.target.value)} placeholder="Review Title *" className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={mvDate} onChange={(e) => setMvDate(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <select value={mvMeetingId} onChange={(e) => setMvMeetingId(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                <option value="">Optional: Link Meeting/MoM</option>
                {meetings.map((m) => <option key={m.id} value={m.id}>{m.date} — {m.title}</option>)}
              </select>
            </div>
            <textarea value={mvMinutes} onChange={(e) => setMvMinutes(e.target.value)} placeholder="Key Minutes..." rows={2} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            <textarea value={mvDecisions} onChange={(e) => setMvDecisions(e.target.value)} placeholder="Decisions & Resource Needs..." rows={2} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            <div className="space-y-1.5 border-t border-[#E5EAF0] dark:border-slate-800 pt-2">
              <div className="font-semibold">Quality Objective KPIs</div>
              <div className="grid grid-cols-4 gap-1.5">
                <input value={mvObjName} onChange={(e) => setMvObjName(e.target.value)} placeholder="Objective" className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1" />
                <input value={mvObjTarget} onChange={(e) => setMvObjTarget(e.target.value)} placeholder="Target" className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1" />
                <input value={mvObjActual} onChange={(e) => setMvObjActual(e.target.value)} placeholder="Actual" className="rounded border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1" />
                <button
                  type="button"
                  onClick={() => {
                    if (!mvObjName.trim()) return;
                    setMvObjectives([...mvObjectives, { id: `OBJ-${Date.now()}`, objective: mvObjName, target: mvObjTarget, actual: mvObjActual, status: 'On Track' }]);
                    setMvObjName(''); setMvObjTarget(''); setMvObjActual('');
                  }}
                  className="rounded bg-[#0E1629] text-white font-semibold"
                >
                  + Add
                </button>
              </div>
              {mvObjectives.map((o) => <div key={o.id} className="rounded bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1">{o.objective}: Target {o.target} / Actual {o.actual}</div>)}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRevModal(false)} className="rounded-lg border border-[#E5EAF0] px-3 py-1.5">Cancel</button>
              <button type="button" onClick={handleSaveReview} className="rounded-lg bg-[#0F766E] px-4 py-1.5 font-semibold text-white">Save Review</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
