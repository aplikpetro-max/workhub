import React, { useState } from 'react';
import {
  GitBranch,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Save,
  PenTool,
  Bell,
  Clock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { WorkflowStageDef, WorkflowTemplateRecord } from '../../types';

const MODULE_OPTIONS = [
  'test-requests',
  'analytical-results',
  'certificate-of-analysis',
  'deviation-capa',
  'document-control',
  'qc-management',
  'calibration-management',
];

export const WorkflowBuilderView: React.FC = () => {
  const {
    workflowTemplates,
    saveWorkflowTemplate,
    deleteWorkflowTemplate,
    userProfile,
    language,
    appendLimsAuditLog,
  } = useApp();

  const [selectedId, setSelectedId] = useState<string | null>(workflowTemplates[0]?.id || null);
  const [draft, setDraft] = useState<WorkflowTemplateRecord | null>(null);

  const active = draft || workflowTemplates.find((w) => w.id === selectedId) || null;

  const ensureDraft = (w: WorkflowTemplateRecord): WorkflowTemplateRecord =>
    draft && draft.id === w.id ? draft : { ...w, stages: w.stages.map((s) => ({ ...s })) };

  const mutate = (fn: (w: WorkflowTemplateRecord) => WorkflowTemplateRecord) => {
    if (!active) return;
    setDraft(fn(ensureDraft(active)));
  };

  const startNew = () => {
    const now = new Date().toISOString();
    const rec: WorkflowTemplateRecord = {
      id: `WFL-${Date.now()}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      moduleKey: 'test-requests',
      name: 'New Approval Workflow',
      description: '',
      active: true,
      stages: [
        { id: `stg-${Date.now()}-1`, name: 'Draft / Submit', role: 'Analyst', slaHours: 4, requireSignature: false, notifyOnEnter: false },
        { id: `stg-${Date.now()}-2`, name: 'Technical Review', role: 'Reviewer', slaHours: 24, requireSignature: true, notifyOnEnter: true },
        { id: `stg-${Date.now()}-3`, name: 'Final Approval', role: 'Lab Manager', slaHours: 24, requireSignature: true, notifyOnEnter: true },
      ],
      updatedBy: userProfile.name || 'Admin',
      createdAt: now,
      updatedAt: now,
    };
    setDraft(rec);
    setSelectedId(rec.id);
  };

  const addStage = () => {
    mutate((w) => ({
      ...w,
      stages: [
        ...w.stages,
        {
          id: `stg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: `Stage ${w.stages.length + 1}`,
          role: 'Supervisor',
          slaHours: 24,
          requireSignature: false,
          notifyOnEnter: true,
        },
      ],
    }));
  };

  const updateStage = (idx: number, patch: Partial<WorkflowStageDef>) => {
    mutate((w) => ({
      ...w,
      stages: w.stages.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const moveStage = (idx: number, dir: -1 | 1) => {
    mutate((w) => {
      const target = idx + dir;
      if (target < 0 || target >= w.stages.length) return w;
      const copy = [...w.stages];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...w, stages: copy };
    });
  };

  const removeStage = (idx: number) => {
    mutate((w) => ({
      ...w,
      stages: w.stages.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async () => {
    if (!active) return;
    const now = new Date().toISOString();
    const record: WorkflowTemplateRecord = {
      ...active,
      updatedBy: userProfile.name || 'Admin',
      updatedAt: now,
    };
    await saveWorkflowTemplate(record);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'workflow_template',
      entityId: record.id,
      entityLabel: record.name,
      action: 'Saved Workflow Template',
      actor: userProfile.name || 'Admin',
      actorEmail: userProfile.email,
      newState: record.active ? 'Active' : 'Inactive',
      details: `Module: ${record.moduleKey}, ${record.stages.length} approval stages.`,
    });
    setDraft(null);
    setSelectedId(record.id);
  };

  const handleDelete = async (w: WorkflowTemplateRecord) => {
    await deleteWorkflowTemplate(w.id);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'workflow_template',
      entityId: w.id,
      entityLabel: w.name,
      action: 'Deleted Workflow Template',
      actor: userProfile.name || 'Admin',
      actorEmail: userProfile.email,
      details: `Removed workflow template for ${w.moduleKey}.`,
    });
    if (selectedId === w.id) {
      setSelectedId(null);
      setDraft(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-[#0F766E]/10 text-[#0F766E] dark:text-[#21C7B7] flex items-center justify-center">
            <GitBranch className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#172033] dark:text-white tracking-tight">
              {language === 'id' ? 'Perancang Alur Kerja (Workflow Builder)' : 'Workflow Builder'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'id'
                ? 'Konfigurasi tahapan persetujuan, peran penanggung jawab, SLA jam, tanda tangan elektronik, dan notifikasi.'
                : 'Configure approval stages, responsible roles, SLA hours, e-signature gates, and notification triggers.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] hover:bg-[#0D6660] text-white px-4 py-2 text-sm font-semibold shadow-xs"
        >
          <Plus className="h-4 w-4" />
          {language === 'id' ? 'Alur Kerja Baru' : 'New Workflow'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-1">
            {language === 'id' ? 'Daftar Alur Kerja' : 'Saved Workflows'} ({workflowTemplates.length})
          </div>
          {workflowTemplates.length === 0 && !draft ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11192C] p-6 text-center text-xs text-slate-500">
              {language === 'id' ? 'Belum ada alur kerja tersimpan.' : 'No workflow templates saved yet.'}
            </div>
          ) : (
            <div className="space-y-2">
              {workflowTemplates.map((w) => (
                <div
                  key={w.id}
                  onClick={() => {
                    setSelectedId(w.id);
                    setDraft(null);
                  }}
                  className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                    active?.id === w.id
                      ? 'border-[#0F766E] bg-[#0F766E]/5 dark:bg-[#0F766E]/15'
                      : 'border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[#172033] dark:text-white truncate">{w.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">{w.moduleKey} · {w.stages.length} stages</div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(w);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-8">
          {!active ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11192C] p-12 text-center">
              <GitBranch className="h-9 w-9 mx-auto text-slate-400 mb-3" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {language === 'id' ? 'Pilih alur kerja atau buat baru' : 'Select a workflow or create a new one'}
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Workflow Configuration</span>
                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D6660] px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Workflow
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-500 mb-1">Workflow Name</label>
                  <input
                    type="text"
                    value={active.name}
                    onChange={(e) => mutate((w) => ({ ...w, name: e.target.value }))}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Target Module</label>
                  <select
                    value={active.moduleKey}
                    onChange={(e) => mutate((w) => ({ ...w, moduleKey: e.target.value }))}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm font-mono"
                  >
                    {MODULE_OPTIONS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Visual pipeline preview */}
              <div className="rounded-xl bg-slate-50 dark:bg-[#0E1629] border border-slate-200 dark:border-slate-700 p-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3">
                  Visual Pipeline Preview
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {active.stages.map((s, idx) => (
                    <React.Fragment key={s.id}>
                      <div className="rounded-lg border border-[#0F766E]/30 bg-white dark:bg-[#11192C] px-3 py-2 min-w-[140px]">
                        <div className="text-xs font-bold text-[#172033] dark:text-white">{s.name}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">{s.role}</div>
                        <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400">
                          <span className="inline-flex items-center gap-0.5"><Clock className="h-2.5 w-2.5" />{s.slaHours}h</span>
                          {s.requireSignature && <span className="inline-flex items-center gap-0.5 text-[#0F766E]"><PenTool className="h-2.5 w-2.5" />e-Sign</span>}
                          {s.notifyOnEnter && <span className="inline-flex items-center gap-0.5 text-sky-600"><Bell className="h-2.5 w-2.5" />Notify</span>}
                        </div>
                      </div>
                      {idx < active.stages.length - 1 && (
                        <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* Stage editor */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Stages ({active.stages.length})</span>
                  <button
                    type="button"
                    onClick={addStage}
                    className="inline-flex items-center gap-1 rounded border border-[#0F766E]/40 px-2.5 py-1 text-xs font-semibold text-[#0F766E]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Stage
                  </button>
                </div>

                {active.stages.map((s, idx) => (
                  <div
                    key={s.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-lg border border-slate-200 dark:border-slate-700 p-2.5"
                  >
                    <input
                      type="text"
                      value={s.name}
                      onChange={(e) => updateStage(idx, { name: e.target.value })}
                      placeholder="Stage name"
                      className="sm:col-span-3 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={s.role}
                      onChange={(e) => updateStage(idx, { role: e.target.value })}
                      placeholder="Role"
                      className="sm:col-span-3 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1.5 text-xs"
                    />
                    <div className="sm:col-span-2 flex items-center gap-1">
                      <input
                        type="number"
                        min={1}
                        value={s.slaHours}
                        onChange={(e) => updateStage(idx, { slaHours: Number(e.target.value) || 1 })}
                        className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2 py-1.5 text-xs font-mono"
                      />
                      <span className="text-[10px] text-slate-400">hrs</span>
                    </div>
                    <div className="sm:col-span-2 flex items-center gap-2 text-[11px]">
                      <label className="inline-flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={s.requireSignature}
                          onChange={(e) => updateStage(idx, { requireSignature: e.target.checked })}
                        />
                        Sign
                      </label>
                      <label className="inline-flex items-center gap-1">
                        <input
                          type="checkbox"
                          checked={s.notifyOnEnter}
                          onChange={(e) => updateStage(idx, { notifyOnEnter: e.target.checked })}
                        />
                        Notify
                      </label>
                    </div>
                    <div className="sm:col-span-2 flex items-center justify-end gap-1">
                      <button type="button" onClick={() => moveStage(idx, -1)} className="p-1 text-slate-400 hover:text-slate-700">
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => moveStage(idx, 1)} className="p-1 text-slate-400 hover:text-slate-700">
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" onClick={() => removeStage(idx)} className="p-1 text-slate-400 hover:text-rose-500">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
