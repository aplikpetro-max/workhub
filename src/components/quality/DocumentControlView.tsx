import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileStack,
  Paperclip,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  ControlledDocCategory,
  ControlledDocStatus,
  ControlledDocumentRecord,
  PlatformAttachment,
} from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getTodayDateStr } from '../../utils/operations';

export const DocumentControlView: React.FC = () => {
  const {
    controlledDocuments,
    userProfile,
    saveControlledDocument,
    deleteControlledDocument,
    appendLimsAuditLog,
  } = useApp();
  const actor = (userProfile?.name || 'WorkHub User').trim();

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ControlledDocumentRecord | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const [docNo, setDocNo] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ControlledDocCategory>('SOP');
  const [department, setDepartment] = useState('Laboratory');
  const [version, setVersion] = useState('1.0');
  const [status, setStatus] = useState<ControlledDocStatus>('Draft');
  const [effectiveDate, setEffectiveDate] = useState(getTodayDateStr());
  const [nextReviewDate, setNextReviewDate] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().split('T')[0];
  });
  const [summary, setSummary] = useState('');
  const [attachment, setAttachment] = useState<PlatformAttachment | undefined>();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return controlledDocuments.filter((d) => {
      if (catFilter !== 'ALL' && d.category !== catFilter) return false;
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
      if (q && !`${d.docNo} ${d.title} ${d.department} ${d.owner}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [controlledDocuments, search, catFilter, statusFilter]);

  const stats = useMemo(() => {
    const today = getTodayDateStr();
    return {
      total: controlledDocuments.length,
      approved: controlledDocuments.filter((d) => d.status === 'Approved').length,
      reviewDue: controlledDocuments.filter((d) => d.status === 'Approved' && d.nextReviewDate < today).length,
      inReview: controlledDocuments.filter((d) => d.status === 'Review').length,
    };
  }, [controlledDocuments]);

  const openNew = () => {
    setEditing(null);
    setDocNo(`SOP-${String(controlledDocuments.length + 1).padStart(3, '0')}`);
    setTitle('');
    setCategory('SOP');
    setDepartment('Laboratory');
    setVersion('1.0');
    setStatus('Draft');
    setEffectiveDate(getTodayDateStr());
    setSummary('');
    setAttachment(undefined);
    setModalOpen(true);
  };

  const openEdit = (d: ControlledDocumentRecord) => {
    setEditing(d);
    setDocNo(d.docNo);
    setTitle(d.title);
    setCategory(d.category);
    setDepartment(d.department);
    setVersion(d.version);
    setStatus(d.status);
    setEffectiveDate(d.effectiveDate);
    setNextReviewDate(d.nextReviewDate);
    setSummary(d.summary);
    setAttachment(d.attachment);
    setModalOpen(true);
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setBanner('Document file must be 1 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({
          id: `DOC-${Date.now().toString(36).toUpperCase()}`,
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl: reader.result,
          uploadedBy: actor,
          uploadedAt: new Date().toISOString(),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!docNo.trim() || !title.trim()) return;
    const now = new Date().toISOString();
    const rev = {
      id: `DREV-${Date.now().toString(36).toUpperCase()}`,
      version: version.trim() || '1.0',
      changeSummary: editing ? `Updated (${status})` : 'Initial document created',
      changedBy: actor,
      changedAt: now,
      status,
    };
    const rec: ControlledDocumentRecord = editing
      ? {
          ...editing,
          docNo: docNo.trim(),
          title: title.trim(),
          category,
          department: department.trim(),
          version: version.trim() || editing.version,
          status,
          effectiveDate,
          nextReviewDate,
          approver: status === 'Approved' ? actor : editing.approver,
          approvedAt: status === 'Approved' ? now : editing.approvedAt,
          summary: summary.trim(),
          attachment,
          revisions: [rev, ...editing.revisions],
          updatedAt: now,
        }
      : {
          id: `CDOC-${Date.now().toString(36).toUpperCase()}`,
          docNo: docNo.trim(),
          organizationId: DEFAULT_ORGANIZATION_ID,
          siteId: userProfile?.facility || 'Main Lab',
          title: title.trim(),
          category,
          department: department.trim(),
          version: version.trim() || '1.0',
          status,
          effectiveDate,
          nextReviewDate,
          owner: actor,
          approver: status === 'Approved' ? actor : undefined,
          approvedAt: status === 'Approved' ? now : undefined,
          summary: summary.trim(),
          tags: [],
          attachment,
          acknowledgements: [],
          revisions: [rev],
          createdBy: actor,
          createdAt: now,
          updatedAt: now,
        };
    await saveControlledDocument(rec);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'controlled_document',
      entityId: rec.id,
      entityLabel: `${rec.docNo} v${rec.version}`,
      action: editing ? 'UPDATE_DOCUMENT' : 'CREATE_DOCUMENT',
      actor,
      previousState: editing?.status,
      newState: rec.status,
      details: `${rec.category}: ${rec.title}`,
    });
    setModalOpen(false);
    setBanner(`Saved controlled document ${rec.docNo} (v${rec.version}).`);
  };

  const handleAcknowledge = async (d: ControlledDocumentRecord) => {
    if (d.acknowledgements.some((a) => a.userName === actor && a.version === d.version)) return;
    const updated: ControlledDocumentRecord = {
      ...d,
      acknowledgements: [
        ...d.acknowledgements,
        { id: `ACK-${Date.now()}`, userName: actor, userEmail: userProfile?.email, acknowledgedAt: new Date().toISOString(), version: d.version },
      ],
      updatedAt: new Date().toISOString(),
    };
    await saveControlledDocument(updated);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'controlled_document',
      entityId: d.id,
      entityLabel: `${d.docNo} v${d.version}`,
      action: 'ACKNOWLEDGE_DOCUMENT',
      actor,
      details: `Read and acknowledged v${d.version}`,
    });
    setBanner(`Acknowledged ${d.docNo} v${d.version}.`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#172033] dark:text-white">Document Control</h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Active
            </span>
          </div>
          <p className="mt-1 text-xs text-[#718096]">Central repository for SOPs, Work Instructions, Test Methods, Forms, and SDS with version lifecycle (Draft → Review → Approved → Obsolete) and read acknowledgements.</p>
        </div>
        <button type="button" onClick={openNew} className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white">
          <Plus className="h-3.5 w-3.5" /> Register Document
        </button>
      </div>

      {banner && <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-800 dark:text-emerald-200">{banner}</div>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Documents', value: stats.total, color: 'text-[#172033] dark:text-white' },
          { label: 'Approved & Active', value: stats.approved, color: 'text-[#16A085]' },
          { label: 'In Review', value: stats.inReview, color: 'text-[#3986D8]' },
          { label: 'Review Overdue', value: stats.reviewDue, color: 'text-[#E05252]' },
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
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search doc no, title, dept..." className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA]/60 dark:bg-slate-900 pl-8 pr-3 py-1.5" />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
          <option value="ALL">All Categories</option>
          {['SOP','Work Instruction','Test Method','Form','SDS','Policy','Certificate'].map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
          <option value="ALL">All Statuses</option>
          {['Draft','Review','Approved','Obsolete'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
              <tr>
                <th className="px-4 py-2.5">Doc No</th>
                <th className="px-3 py-2.5">Title / Category</th>
                <th className="px-3 py-2.5">Ver</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Next Review</th>
                <th className="px-3 py-2.5">Read Ack</th>
                <th className="px-3 py-2.5">File</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-10 text-center text-[#718096]">No controlled documents registered yet.</td></tr>
              ) : filtered.map((d) => (
                <tr key={d.id}>
                  <td className="px-4 py-2.5 font-mono font-bold">{d.docNo}</td>
                  <td className="px-3 py-2.5"><div className="font-semibold">{d.title}</div><div className="text-[10px] text-[#718096]">{d.category} · {d.department}</div></td>
                  <td className="px-3 py-2.5 font-mono">v{d.version}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                      d.status === 'Approved' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                      d.status === 'Review' ? 'bg-sky-50 border-sky-200 text-sky-700' :
                      d.status === 'Obsolete' ? 'bg-slate-100 border-slate-200 text-slate-500' :
                      'bg-amber-50 border-amber-200 text-amber-700'
                    }`}>{d.status}</span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">{d.nextReviewDate}</td>
                  <td className="px-3 py-2.5">
                    <button type="button" onClick={() => handleAcknowledge(d)} className="rounded border border-[#E5EAF0] dark:border-slate-700 px-2 py-0.5 text-[10px] font-semibold text-[#0F766E]">
                      Ack ({d.acknowledgements.length})
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-[11px]">
                    {d.attachment ? <a href={d.attachment.dataUrl} download={d.attachment.name} className="text-[#0F766E] underline">{d.attachment.name}</a> : '-'}
                  </td>
                  <td className="px-4 py-2.5 text-right space-x-1.5">
                    <button type="button" onClick={() => openEdit(d)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold">Edit</button>
                    <button type="button" onClick={() => deleteControlledDocument(d.id)} className="rounded-lg border border-rose-200 p-1 text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-sm"><FileStack className="h-4 w-4 text-[#12B8A6]" /> {editing ? `Edit ${editing.docNo}` : 'Register Controlled Document'}</div>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input value={docNo} onChange={(e) => setDocNo(e.target.value)} placeholder="Doc No *" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <select value={category} onChange={(e) => setCategory(e.target.value as ControlledDocCategory)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                {['SOP','Work Instruction','Test Method','Form','SDS','Policy','Certificate'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Document Title *" className="sm:col-span-2 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Department" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="Version (e.g. 1.0)" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              <select value={status} onChange={(e) => setStatus(e.target.value as ControlledDocStatus)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                {['Draft','Review','Approved','Obsolete'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <input type="date" value={nextReviewDate} onChange={(e) => setNextReviewDate(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            </div>
            <textarea value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Summary / Change Notes..." rows={3} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-3 py-1.5 font-semibold">
              <Paperclip className="h-3.5 w-3.5 text-[#12B8A6]" /> {attachment ? attachment.name : 'Attach File (≤1 MB)'}
              <input type="file" className="hidden" onChange={handleUpload} />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-[#E5EAF0] px-3 py-1.5">Cancel</button>
              <button type="button" onClick={handleSave} className="rounded-lg bg-[#0F766E] px-4 py-1.5 font-semibold text-white">Save Document</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
