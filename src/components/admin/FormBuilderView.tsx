import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Plus,
  Trash2,
  Eye,
  Edit3,
  ArrowUp,
  ArrowDown,
  Save,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { DynamicFieldType, DynamicFormField, FormTemplateRecord } from '../../types';

const MODULE_OPTIONS = [
  'sample-receiving',
  'test-requests',
  'deviation-capa',
  'operational-monitoring',
  'equipment-instruments',
  'hse',
  'daily-log',
];

const FIELD_TYPES: DynamicFieldType[] = ['text', 'number', 'select', 'date', 'file', 'signature'];

export const FormBuilderView: React.FC = () => {
  const {
    formTemplates,
    saveFormTemplate,
    deleteFormTemplate,
    userProfile,
    language,
    appendLimsAuditLog,
  } = useApp();

  const [selectedId, setSelectedId] = useState<string | null>(formTemplates[0]?.id || null);
  const [previewMode, setPreviewMode] = useState(false);
  const [previewValues, setPreviewValues] = useState<Record<string, string>>({});
  const [editingDraft, setEditingDraft] = useState<FormTemplateRecord | null>(null);
  const [newFieldOptionText, setNewFieldOptionText] = useState<Record<string, string>>({});

  const activeTemplate =
    editingDraft || formTemplates.find((f) => f.id === selectedId) || null;

  const startNewTemplate = () => {
    const now = new Date().toISOString();
    const draft: FormTemplateRecord = {
      id: `FRM-${Date.now()}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      moduleKey: 'sample-receiving',
      name: 'New Custom Form',
      version: 1,
      status: 'Draft',
      description: '',
      fields: [
        {
          id: `fld-${Date.now()}`,
          key: 'field_1',
          label: 'Custom Field',
          type: 'text',
          required: false,
          placeholder: '',
        },
      ],
      updatedBy: userProfile.name || 'Admin',
      createdAt: now,
      updatedAt: now,
    };
    setEditingDraft(draft);
    setSelectedId(draft.id);
    setPreviewMode(false);
  };

  const ensureDraft = (tpl: FormTemplateRecord): FormTemplateRecord => {
    if (editingDraft && editingDraft.id === tpl.id) return editingDraft;
    return { ...tpl, fields: tpl.fields.map((f) => ({ ...f })) };
  };

  const mutateActive = (updater: (t: FormTemplateRecord) => FormTemplateRecord) => {
    if (!activeTemplate) return;
    setEditingDraft(updater(ensureDraft(activeTemplate)));
  };

  const addField = () => {
    mutateActive((t) => ({
      ...t,
      fields: [
        ...t.fields,
        {
          id: `fld-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          key: `field_${t.fields.length + 1}`,
          label: `Field ${t.fields.length + 1}`,
          type: 'text',
          required: false,
          placeholder: '',
        },
      ],
    }));
  };

  const updateField = (idx: number, patch: Partial<DynamicFormField>) => {
    mutateActive((t) => ({
      ...t,
      fields: t.fields.map((f, i) => (i === idx ? { ...f, ...patch } : f)),
    }));
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    mutateActive((t) => {
      const target = idx + dir;
      if (target < 0 || target >= t.fields.length) return t;
      const copy = [...t.fields];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...t, fields: copy };
    });
  };

  const removeField = (idx: number) => {
    mutateActive((t) => ({
      ...t,
      fields: t.fields.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (bumpVersion = false) => {
    if (!activeTemplate) return;
    const now = new Date().toISOString();
    const record: FormTemplateRecord = {
      ...activeTemplate,
      version: bumpVersion ? activeTemplate.version + 1 : activeTemplate.version,
      updatedBy: userProfile.name || 'Admin',
      updatedAt: now,
    };
    await saveFormTemplate(record);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'form_template',
      entityId: record.id,
      entityLabel: `${record.name} (v${record.version})`,
      action: bumpVersion ? 'Published New Form Version' : 'Saved Form Template',
      actor: userProfile.name || 'Admin',
      actorEmail: userProfile.email,
      newState: `${record.status} v${record.version}`,
      details: `Module: ${record.moduleKey}, ${record.fields.length} dynamic fields.`,
    });
    setEditingDraft(null);
    setSelectedId(record.id);
  };

  const handleDelete = async (tpl: FormTemplateRecord) => {
    await deleteFormTemplate(tpl.id);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'form_template',
      entityId: tpl.id,
      entityLabel: tpl.name,
      action: 'Deleted Form Template',
      actor: userProfile.name || 'Admin',
      actorEmail: userProfile.email,
      details: `Removed dynamic form template for ${tpl.moduleKey}.`,
    });
    if (selectedId === tpl.id) {
      setSelectedId(null);
      setEditingDraft(null);
    }
  };

  const isFieldVisible = (field: DynamicFormField) => {
    if (!field.conditionalFieldKey) return true;
    return (previewValues[field.conditionalFieldKey] || '') === (field.conditionalValue || '');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-[#0F766E]/10 text-[#0F766E] dark:text-[#21C7B7] flex items-center justify-center">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#172033] dark:text-white tracking-tight">
              {language === 'id' ? 'Perancang Formulir (Form Builder)' : 'Form Builder'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'id'
                ? 'Rancang field kustom per modul dengan tipe dinamis, aturan visibilitas kondisional, versioning, dan pratinjau langsung.'
                : 'Design custom fields per module with dynamic types, conditional visibility rules, versioning, and live interactive preview.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={startNewTemplate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] hover:bg-[#0D6660] text-white px-4 py-2 text-sm font-semibold shadow-xs"
        >
          <Plus className="h-4 w-4" />
          {language === 'id' ? 'Formulir Baru' : 'New Form Template'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left template list */}
        <div className="lg:col-span-4 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-1">
            {language === 'id' ? 'Daftar Template' : 'Saved Templates'} ({formTemplates.length})
          </div>
          {formTemplates.length === 0 && !editingDraft ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11192C] p-6 text-center text-xs text-slate-500">
              {language === 'id' ? 'Belum ada template formulir.' : 'No form templates yet.'}
            </div>
          ) : (
            <div className="space-y-2">
              {formTemplates.map((tpl) => {
                const isActive = activeTemplate?.id === tpl.id;
                return (
                  <div
                    key={tpl.id}
                    onClick={() => {
                      setSelectedId(tpl.id);
                      setEditingDraft(null);
                      setPreviewMode(false);
                    }}
                    className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                      isActive
                        ? 'border-[#0F766E] bg-[#0F766E]/5 dark:bg-[#0F766E]/15'
                        : 'border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#172033] dark:text-white truncate">{tpl.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">{tpl.moduleKey} · v{tpl.version}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          tpl.status === 'Published'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}>
                          {tpl.status}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(tpl);
                          }}
                          className="p-1 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">{tpl.fields.length} fields</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right designer / preview */}
        <div className="lg:col-span-8">
          {!activeTemplate ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11192C] p-12 text-center">
              <FileSpreadsheet className="h-9 w-9 mx-auto text-slate-400 mb-3" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {language === 'id' ? 'Pilih template atau buat formulir baru' : 'Select a template or create a new form'}
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-4">
              {/* Top actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewMode(false)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      !previewMode ? 'bg-[#0F766E] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Designer
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode(true)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      previewMode ? 'bg-[#0F766E] text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Live Preview
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSave(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#0F766E]/40 px-3 py-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#21C7B7]"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save v{activeTemplate.version}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      mutateActive((t) => ({ ...t, status: 'Published' }));
                      handleSave(true);
                    }}
                    className="rounded-lg bg-[#0F766E] hover:bg-[#0D6660] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Publish v{activeTemplate.version + 1}
                  </button>
                </div>
              </div>

              {!previewMode ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-500 mb-1">Template Name</label>
                      <input
                        type="text"
                        value={activeTemplate.name}
                        onChange={(e) => mutateActive((t) => ({ ...t, name: e.target.value }))}
                        className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-500 mb-1">Target Module</label>
                      <select
                        value={activeTemplate.moduleKey}
                        onChange={(e) => mutateActive((t) => ({ ...t, moduleKey: e.target.value }))}
                        className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm font-mono"
                      >
                        {MODULE_OPTIONS.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-500 mb-1">Description</label>
                      <input
                        type="text"
                        value={activeTemplate.description || ''}
                        onChange={(e) => mutateActive((t) => ({ ...t, description: e.target.value }))}
                        className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-500 mb-1">Status</label>
                      <select
                        value={activeTemplate.status}
                        onChange={(e) =>
                          mutateActive((t) => ({
                            ...t,
                            status: e.target.value as FormTemplateRecord['status'],
                          }))
                        }
                        className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                      >
                        <option value="Draft">Draft</option>
                        <option value="Published">Published</option>
                        <option value="Archived">Archived</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Dynamic Fields ({activeTemplate.fields.length})
                      </span>
                      <button
                        type="button"
                        onClick={addField}
                        className="inline-flex items-center gap-1 rounded border border-[#0F766E]/40 px-2.5 py-1 text-xs font-semibold text-[#0F766E]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Field
                      </button>
                    </div>

                    {activeTemplate.fields.map((field, idx) => (
                      <div
                        key={field.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 p-3 space-y-2 bg-slate-50/40 dark:bg-[#0E1629]/60"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            placeholder="Label"
                            value={field.label}
                            onChange={(e) => updateField(idx, { label: e.target.value })}
                            className="sm:col-span-4 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192C] px-2.5 py-1.5 text-xs"
                          />
                          <input
                            type="text"
                            placeholder="field_key"
                            value={field.key}
                            onChange={(e) =>
                              updateField(idx, { key: e.target.value.replace(/\s+/g, '_').toLowerCase() })
                            }
                            className="sm:col-span-3 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192C] px-2.5 py-1.5 text-xs font-mono"
                          />
                          <select
                            value={field.type}
                            onChange={(e) => updateField(idx, { type: e.target.value as DynamicFieldType })}
                            className="sm:col-span-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192C] px-2 py-1.5 text-xs"
                          >
                            {FIELD_TYPES.map((ft) => (
                              <option key={ft} value={ft}>{ft}</option>
                            ))}
                          </select>
                          <div className="sm:col-span-3 flex items-center justify-end gap-1">
                            <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 mr-1">
                              <input
                                type="checkbox"
                                checked={field.required}
                                onChange={(e) => updateField(idx, { required: e.target.checked })}
                              />
                              Req
                            </label>
                            <button type="button" onClick={() => moveField(idx, -1)} className="p-1 text-slate-400 hover:text-slate-700">
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => moveField(idx, 1)} className="p-1 text-slate-400 hover:text-slate-700">
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button type="button" onClick={() => removeField(idx)} className="p-1 text-slate-400 hover:text-rose-500">
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {field.type === 'select' && (
                          <input
                            type="text"
                            placeholder="Options (comma-separated, e.g. Low, Medium, High)"
                            value={newFieldOptionText[field.id] ?? (field.options || []).join(', ')}
                            onChange={(e) => {
                              setNewFieldOptionText((p) => ({ ...p, [field.id]: e.target.value }));
                              updateField(idx, {
                                options: e.target.value
                                  .split(',')
                                  .map((o) => o.trim())
                                  .filter(Boolean),
                              });
                            }}
                            className="w-full rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192C] px-2.5 py-1.5 text-xs"
                          />
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <select
                            value={field.conditionalFieldKey || ''}
                            onChange={(e) => updateField(idx, { conditionalFieldKey: e.target.value || undefined })}
                            className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192C] px-2 py-1 text-[11px]"
                          >
                            <option value="">Always visible (no condition)</option>
                            {activeTemplate.fields
                              .filter((other) => other.id !== field.id)
                              .map((other) => (
                                <option key={other.id} value={other.key}>
                                  Show only if [{other.key}] equals...
                                </option>
                              ))}
                          </select>
                          {field.conditionalFieldKey && (
                            <input
                              type="text"
                              placeholder="Expected value"
                              value={field.conditionalValue || ''}
                              onChange={(e) => updateField(idx, { conditionalValue: e.target.value })}
                              className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192C] px-2 py-1 text-[11px]"
                            />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-lg bg-slate-50 dark:bg-slate-800/40 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
                    <strong>Interactive Preview:</strong> {activeTemplate.name} ({activeTemplate.moduleKey} · v{activeTemplate.version})
                  </div>
                  <div className="space-y-3">
                    {activeTemplate.fields.filter(isFieldVisible).map((f) => (
                      <div key={f.id}>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          {f.label} {f.required && <span className="text-rose-500">*</span>}
                        </label>
                        {f.type === 'select' ? (
                          <select
                            value={previewValues[f.key] || ''}
                            onChange={(e) => setPreviewValues((p) => ({ ...p, [f.key]: e.target.value }))}
                            className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                          >
                            <option value="">-- Select --</option>
                            {(f.options || []).map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        ) : f.type === 'file' ? (
                          <input type="file" className="w-full text-xs text-slate-500" />
                        ) : f.type === 'signature' ? (
                          <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0E1629] p-4 text-center text-xs text-slate-400">
                            Electronic Signature Field ({f.key})
                          </div>
                        ) : (
                          <input
                            type={f.type}
                            value={previewValues[f.key] || ''}
                            onChange={(e) => setPreviewValues((p) => ({ ...p, [f.key]: e.target.value }))}
                            placeholder={f.placeholder || ''}
                            className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
