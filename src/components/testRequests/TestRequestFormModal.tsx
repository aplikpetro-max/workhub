import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  FilePlus2,
  FlaskConical,
  Paperclip,
  Plus,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  TestRequestAttachment,
  TestRequestCategory,
  TestRequestHistoryEntry,
  TestRequestParameter,
  TestRequestPriority,
  TestRequestRecord,
} from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { formatLocalDateStr } from '../../utils/operations';
import {
  DEFAULT_LAB_UNITS,
  TEST_REQUEST_CATEGORIES,
  TEST_REQUEST_PRIORITIES,
  formatFileSize,
  generateNextRequestNo,
  generateRequestId,
  readAttachmentFile,
} from './testRequestHelpers';

interface TestRequestFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingRecord: TestRequestRecord | null;
  preselectedSampleReceivingId?: string;
  onOpenCatalog: () => void;
  canSubmit: boolean;
}

export const TestRequestFormModal: React.FC<TestRequestFormModalProps> = ({
  isOpen,
  onClose,
  editingRecord,
  preselectedSampleReceivingId,
  onOpenCatalog,
  canSubmit,
}) => {
  const {
    language,
    sampleReceivings,
    testRequests,
    testCatalog,
    labTemplates,
    userProfile,
    saveTestRequest,
    setCurrentModule,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [requestNo, setRequestNo] = useState('');
  const [sampleReceivingId, setSampleReceivingId] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [requesterDepartment, setRequesterDepartment] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [category, setCategory] = useState<TestRequestCategory>('Chemical');
  const [priority, setPriority] = useState<TestRequestPriority>('Routine');
  const [dueDate, setDueDate] = useState('');
  const [assignedLab, setAssignedLab] = useState<string>(DEFAULT_LAB_UNITS[0]);
  const [assignedAnalyst, setAssignedAnalyst] = useState('');
  const [selectedParams, setSelectedParams] = useState<TestRequestParameter[]>([]);
  const [remarks, setRemarks] = useState('');
  const [attachments, setAttachments] = useState<TestRequestAttachment[]>([]);

  // Inline custom parameter input
  const [customParamName, setCustomParamName] = useState('');
  const [customParamMethod, setCustomParamMethod] = useState('');
  const [customParamUnit, setCustomParamUnit] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setCatalogSearch('');
    setCustomParamName('');
    setCustomParamMethod('');
    setCustomParamUnit('');

    if (editingRecord) {
      setRequestNo(editingRecord.requestNo);
      setSampleReceivingId(editingRecord.sampleReceivingId);
      setRequesterName(editingRecord.requesterName);
      setRequesterDepartment(editingRecord.requesterDepartment || '');
      setRequesterEmail(editingRecord.requesterEmail || '');
      setCategory(editingRecord.category);
      setPriority(editingRecord.priority);
      setDueDate(editingRecord.dueDate);
      setAssignedLab(editingRecord.assignedLab);
      setAssignedAnalyst(editingRecord.assignedAnalyst || '');
      setSelectedParams(editingRecord.parameters);
      setRemarks(editingRecord.remarks || '');
      setAttachments(editingRecord.attachments || []);
    } else {
      const nextDate = new Date();
      nextDate.setDate(nextDate.getDate() + 3);
      const targetSample =
        (preselectedSampleReceivingId
          ? sampleReceivings.find((s) => s.id === preselectedSampleReceivingId)
          : undefined) || sampleReceivings[0];
      setRequestNo(generateNextRequestNo(testRequests));
      setSampleReceivingId(targetSample?.id || '');
      setRequesterName(targetSample?.submittedBy && targetSample.submittedBy !== '-' ? targetSample.submittedBy : userProfile?.name || '');
      setRequesterDepartment(targetSample?.originFacility || userProfile?.facility || '');
      setRequesterEmail(userProfile?.email || '');
      setCategory(
        targetSample?.sampleType === 'Gas'
          ? 'Gas'
          : targetSample?.sampleType === 'Chemical'
          ? 'Chemical'
          : targetSample?.sampleType === 'Deposit'
          ? 'Physical'
          : 'Oil & Condensate'
      );
      setPriority(targetSample?.priority || 'Routine');
      setDueDate(formatLocalDateStr(nextDate));
      setAssignedLab(DEFAULT_LAB_UNITS[0]);
      setAssignedAnalyst('');
      setSelectedParams(
        targetSample?.requestedParameters?.length
          ? targetSample.requestedParameters.map((name) => ({
              name,
              unit: '-',
            }))
          : []
      );
      setRemarks(targetSample?.remarks || '');
      setAttachments([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingRecord, preselectedSampleReceivingId]);

  const selectedSample = useMemo(
    () => sampleReceivings.find((s) => s.id === sampleReceivingId),
    [sampleReceivings, sampleReceivingId]
  );

  const requestCountBySample = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of testRequests) {
      if (editingRecord && r.id === editingRecord.id) continue;
      counts.set(r.sampleReceivingId, (counts.get(r.sampleReceivingId) || 0) + 1);
    }
    return counts;
  }, [testRequests, editingRecord]);

  const activeCatalogItems = useMemo(() => {
    return testCatalog.filter((item) => {
      if (!item.active) return false;
      if (catalogSearch.trim()) {
        const q = catalogSearch.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          (item.method || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [testCatalog, catalogSearch]);

  if (!isOpen) return null;

  const isParamSelected = (name: string, method?: string) => {
    return selectedParams.some(
      (p) =>
        p.name.trim().toLowerCase() === name.trim().toLowerCase() &&
        (p.method || '').trim().toLowerCase() === (method || '').trim().toLowerCase()
    );
  };

  const toggleCatalogParam = (item: {
    id?: string;
    code?: string;
    name: string;
    method?: string;
    unit: string;
    minSpec?: number;
    maxSpec?: number;
    category?: TestRequestCategory;
  }) => {
    if (isParamSelected(item.name, item.method)) {
      setSelectedParams((prev) =>
        prev.filter(
          (p) =>
            !(
              p.name.trim().toLowerCase() === item.name.trim().toLowerCase() &&
              (p.method || '').trim().toLowerCase() === (item.method || '').trim().toLowerCase()
            )
        )
      );
    } else {
      setSelectedParams((prev) => [
        ...prev,
        {
          catalogItemId: item.id,
          code: item.code,
          name: item.name,
          method: item.method,
          unit: item.unit || '-',
          minSpec: item.minSpec,
          maxSpec: item.maxSpec,
          category: item.category,
        },
      ]);
    }
  };

  const applyLabTemplate = (templateId: string) => {
    const tpl = labTemplates.find((t) => t.id === templateId);
    if (!tpl) return;
    setSelectedParams((prev) => {
      const next = [...prev];
      for (const p of tpl.parameters) {
        const exists = next.some(
          (e) =>
            e.name.trim().toLowerCase() === p.name.trim().toLowerCase() &&
            (e.method || '').trim().toLowerCase() === (p.method || '').trim().toLowerCase()
        );
        if (!exists) {
          next.push({
            name: p.name,
            method: p.method,
            unit: p.unit || '-',
            minSpec: p.minSpec,
            maxSpec: p.maxSpec,
            category,
          });
        }
      }
      return next;
    });
  };

  const addCustomParameter = () => {
    if (!customParamName.trim()) return;
    if (isParamSelected(customParamName, customParamMethod)) {
      setCustomParamName('');
      setCustomParamMethod('');
      setCustomParamUnit('');
      return;
    }
    setSelectedParams((prev) => [
      ...prev,
      {
        name: customParamName.trim(),
        method: customParamMethod.trim() || undefined,
        unit: customParamUnit.trim() || '-',
        category,
      },
    ]);
    setCustomParamName('');
    setCustomParamMethod('');
    setCustomParamUnit('');
  };

  const removeParameter = (idx: number) => {
    setSelectedParams((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setErrorMsg(null);
    try {
      const uploaded = await Promise.all(
        files.map((f) => readAttachmentFile(f, userProfile?.name || 'WorkHub User'))
      );
      setAttachments((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload attachment.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const removeAttachment = (attId: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== attId));
  };

  const handleSave = async (submitImmediately: boolean) => {
    setErrorMsg(null);
    if (!selectedSample) {
      setErrorMsg(
        language === 'id'
          ? 'Pilih Sample ID dari Sample Management terlebih dahulu.'
          : 'Please select an existing Sample ID from Sample Management.'
      );
      return;
    }
    if (!requesterName.trim()) {
      setErrorMsg(
        language === 'id' ? 'Nama pemohon wajib diisi.' : 'Requester name is required.'
      );
      return;
    }
    if (!dueDate) {
      setErrorMsg(
        language === 'id' ? 'Target tanggal selesai wajib diisi.' : 'Due date is required.'
      );
      return;
    }
    if (selectedParams.length === 0) {
      setErrorMsg(
        language === 'id'
          ? 'Pilih minimal 1 parameter uji.'
          : 'Please select at least 1 test parameter.'
      );
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const actor = userProfile?.name || requesterName.trim();
      const actorEmail = userProfile?.email || undefined;

      const baseHistory: TestRequestHistoryEntry[] = editingRecord
        ? [...editingRecord.history]
        : [
            {
              id: `HIS-${Date.now().toString(36).toUpperCase()}-1`,
              previousStatus: null,
              newStatus: 'Draft',
              user: actor,
              userEmail: actorEmail,
              timestamp: now,
              remarks:
                language === 'id'
                  ? `Permintaan uji ${requestNo} dibuat untuk sampel ${selectedSample.sampleId} (${selectedSample.registerNo}).`
                  : `Test request ${requestNo} created for sample ${selectedSample.sampleId} (${selectedSample.registerNo}).`,
            },
          ];

      let nextStatus = editingRecord ? editingRecord.status : 'Draft';
      if (submitImmediately && nextStatus === 'Draft') {
        nextStatus = 'Submitted';
        baseHistory.push({
          id: `HIS-${Date.now().toString(36).toUpperCase()}-2`,
          previousStatus: 'Draft',
          newStatus: 'Submitted',
          user: actor,
          userEmail: actorEmail,
          timestamp: new Date(Date.now() + 1).toISOString(),
          remarks:
            language === 'id'
              ? 'Permintaan uji diajukan ke laboratorium.'
              : 'Test request submitted to laboratory.',
        });
      }

      const record: TestRequestRecord = {
        id: editingRecord ? editingRecord.id : generateRequestId(requestNo),
        requestNo,
        organizationId: editingRecord?.organizationId || DEFAULT_ORGANIZATION_ID,
        siteId: editingRecord?.siteId || selectedSample.originFacility || userProfile?.facility || 'default-site',
        sampleReceivingId: selectedSample.id,
        sampleId: selectedSample.sampleId,
        sampleRegisterNo: selectedSample.registerNo,
        samplingPoint: selectedSample.samplingPoint,
        originFacility: selectedSample.originFacility,
        sampleType: selectedSample.sampleType,
        requesterName: requesterName.trim(),
        requesterDepartment: requesterDepartment.trim() || undefined,
        requesterEmail: requesterEmail.trim() || undefined,
        category,
        priority,
        dueDate,
        assignedLab: assignedLab.trim() || DEFAULT_LAB_UNITS[0],
        assignedAnalyst: assignedAnalyst.trim() || undefined,
        parameters: selectedParams,
        remarks: remarks.trim() || undefined,
        attachments,
        status: nextStatus,
        history: baseHistory,
        createdBy: editingRecord?.createdBy || actor,
        createdAt: editingRecord?.createdAt || now,
        updatedAt: now,
      };

      await saveTestRequest(record);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save test request.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
      <div className="flex w-full max-w-4xl max-h-[92vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#12B8A6] text-white">
              <FilePlus2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                {editingRecord
                  ? language === 'id'
                    ? `Edit Test Request · ${requestNo}`
                    : `Edit Test Request · ${requestNo}`
                  : language === 'id'
                  ? 'Registrasi Test Request Baru'
                  : 'New Test Request Registration'}
              </h2>
              <p className="text-[11px] font-mono text-[#718096] dark:text-slate-400">
                {requestNo} · Linked to Sample Management (no duplicate sample records)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-[#E05252]/35 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1. Sample Selection (FK to sampleReceivings) */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
                1. {language === 'id' ? 'Pilih Sampel (dari Sample Management) *' : 'Select Existing Sample (Sample Management) *'}
              </h3>
              <span className="text-[11px] text-[#718096]">
                {sampleReceivings.length} {language === 'id' ? 'sampel tersedia' : 'samples available'}
              </span>
            </div>

            {sampleReceivings.length === 0 ? (
              <div className="rounded-xl border border-[#E5A52B]/35 bg-amber-50/70 dark:bg-amber-950/20 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-amber-800 dark:text-amber-200">
                  {language === 'id'
                    ? 'Belum ada sampel terdaftar di Sample Management. Daftarkan sampel terlebih dahulu agar Test Request dapat mereferensikan Sample ID yang valid.'
                    : 'No samples are registered in Sample Management yet. Register a sample first so this request references a valid Sample ID.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    setCurrentModule('sample-receiving');
                  }}
                  className="rounded-lg bg-[#12B8A6] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0ea393] shrink-0"
                >
                  {language === 'id' ? 'Buka Sample Management' : 'Open Sample Management'}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <select
                  value={sampleReceivingId}
                  onChange={(e) => setSampleReceivingId(e.target.value)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                >
                  <option value="">
                    {language === 'id' ? '-- Pilih Sampel Terdaftar --' : '-- Select Registered Sample --'}
                  </option>
                  {sampleReceivings.map((s) => {
                    const count = requestCountBySample.get(s.id) || 0;
                    return (
                      <option key={s.id} value={s.id}>
                        {s.sampleId} ({s.registerNo}) · {s.samplingPoint} · {s.originFacility}
                        {count > 0 ? ` [${count} req]` : ''}
                      </option>
                    );
                  })}
                </select>
                {selectedSample && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-900/50 p-3 text-[11px]">
                    <div>
                      <span className="text-[#718096] block">Register No</span>
                      <span className="font-mono font-semibold text-[#172033] dark:text-white">
                        {selectedSample.registerNo}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#718096] block">Sample ID</span>
                      <span className="font-mono font-semibold text-[#12B8A6]">
                        {selectedSample.sampleId}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#718096] block">Type / Origin</span>
                      <span className="font-medium text-[#172033] dark:text-white">
                        {selectedSample.sampleType} · {selectedSample.originFacility}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#718096] block">Existing Requests</span>
                      <span className="font-mono font-semibold text-[#172033] dark:text-white">
                        {requestCountBySample.get(selectedSample.id) || 0}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 2. Requester & Assignment */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
              2. {language === 'id' ? 'Pemohon, Kategori & Penugasan Lab' : 'Requester, Category & Lab Assignment'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#718096] mb-1">
                  {language === 'id' ? 'Nama Pemohon *' : 'Requester Name *'}
                </label>
                <input
                  value={requesterName}
                  onChange={(e) => setRequesterName(e.target.value)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#718096] mb-1">
                  {language === 'id' ? 'Unit / Departemen' : 'Department / Facility'}
                </label>
                <input
                  value={requesterDepartment}
                  onChange={(e) => setRequesterDepartment(e.target.value)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#718096] mb-1">
                  Email Pemohon
                </label>
                <input
                  type="email"
                  value={requesterEmail}
                  onChange={(e) => setRequesterEmail(e.target.value)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#718096] mb-1">
                  {language === 'id' ? 'Kategori Uji' : 'Test Category'}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TestRequestCategory)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                >
                  {TEST_REQUEST_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#718096] mb-1">
                  {language === 'id' ? 'Prioritas' : 'Priority'}
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TestRequestPriority)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                >
                  {TEST_REQUEST_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#718096] mb-1">
                  {language === 'id' ? 'Target Selesai (Due Date) *' : 'Due Date *'}
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-[#718096] mb-1">
                  {language === 'id' ? 'Laboratorium Tujuan' : 'Assigned Laboratory'}
                </label>
                <input
                  list="workhub-lab-units"
                  value={assignedLab}
                  onChange={(e) => setAssignedLab(e.target.value)}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                />
                <datalist id="workhub-lab-units">
                  {DEFAULT_LAB_UNITS.map((lab) => (
                    <option key={lab} value={lab} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#718096] mb-1">
                  {language === 'id' ? 'Analis (Opsional)' : 'Assigned Analyst (Optional)'}
                </label>
                <input
                  value={assignedAnalyst}
                  onChange={(e) => setAssignedAnalyst(e.target.value)}
                  placeholder="e.g. Lab Analyst"
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 3. Test Parameter Selection */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
                3. {language === 'id' ? `Parameter Uji (${selectedParams.length} dipilih) *` : `Test Parameters (${selectedParams.length} selected) *`}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                {labTemplates.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) applyLabTemplate(e.target.value);
                      e.target.value = '';
                    }}
                    className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] text-[#172033] dark:text-slate-200 focus:border-[#12B8A6] focus:outline-none"
                  >
                    <option value="">
                      {language === 'id' ? '+ Terapkan Lab Template...' : '+ Apply Lab Template...'}
                    </option>
                    {labTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.parameters.length} params)
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={onOpenCatalog}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#12B8A6]/40 bg-[#12B8A6]/10 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] dark:text-[#21C7B7] hover:bg-[#12B8A6]/20"
                >
                  <BookOpen className="h-3 w-3" />
                  <span>{language === 'id' ? 'Kelola Test Catalog' : 'Manage Test Catalog'}</span>
                </button>
              </div>
            </div>

            {/* Catalog Picker */}
            {activeCatalogItems.length > 0 || testCatalog.length > 0 ? (
              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-3 space-y-2.5">
                <input
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder={
                    language === 'id' ? 'Filter parameter dari Test Catalog...' : 'Filter parameters from Test Catalog...'
                  }
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                  {activeCatalogItems.map((item) => {
                    const checked = isParamSelected(item.name, item.method);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleCatalogParam(item)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          checked
                            ? 'border-[#12B8A6] bg-[#12B8A6] text-white'
                            : 'border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#172033] dark:text-slate-200 hover:border-[#12B8A6]/60'
                        }`}
                      >
                        {checked ? <Check className="h-3 w-3" /> : <FlaskConical className="h-3 w-3 opacity-60" />}
                        <span>{item.name}</span>
                        {item.method && <span className="opacity-75 font-mono">({item.method})</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-[#E5EAF0] dark:border-slate-700 px-3.5 py-2.5 text-[11px] text-[#718096] flex flex-wrap items-center justify-between gap-2">
                <span>
                  {language === 'id'
                    ? 'Test Catalog masih kosong. Tambahkan parameter manual di bawah atau impor dari data Lab.'
                    : 'Test Catalog is empty. Add parameters below or import existing parameters from Lab Data.'}
                </span>
                <button
                  type="button"
                  onClick={onOpenCatalog}
                  className="text-[#12B8A6] font-semibold hover:underline"
                >
                  {language === 'id' ? 'Buka Test Catalog' : 'Open Test Catalog'}
                </button>
              </div>
            )}

            {/* Quick Custom Parameter Entry */}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={customParamName}
                onChange={(e) => setCustomParamName(e.target.value)}
                placeholder={language === 'id' ? 'Parameter manual (e.g. pH, BS&W)' : 'Custom parameter name (e.g. pH, BS&W)'}
                className="flex-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
              />
              <input
                value={customParamMethod}
                onChange={(e) => setCustomParamMethod(e.target.value)}
                placeholder={language === 'id' ? 'Metode (opsional)' : 'Method (optional)'}
                className="sm:w-36 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
              />
              <input
                value={customParamUnit}
                onChange={(e) => setCustomParamUnit(e.target.value)}
                placeholder={language === 'id' ? 'Satuan' : 'Unit'}
                className="sm:w-24 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs focus:border-[#12B8A6] focus:outline-none"
              />
              <button
                type="button"
                onClick={addCustomParameter}
                disabled={!customParamName.trim()}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#12B8A6]/40 bg-[#12B8A6]/10 px-3 py-1.5 text-xs font-semibold text-[#0F766E] dark:text-[#21C7B7] hover:bg-[#12B8A6]/20 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{language === 'id' ? 'Tambah' : 'Add'}</span>
              </button>
            </div>

            {/* Selected Parameters Chips */}
            {selectedParams.length > 0 && (
              <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 divide-y divide-[#E5EAF0] dark:divide-slate-800 overflow-hidden">
                {selectedParams.map((p, idx) => (
                  <div
                    key={`${p.name}-${p.method || idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs bg-[#F5F7FA]/50 dark:bg-slate-900/40"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[#172033] dark:text-white">{p.name}</span>
                      <span className="ml-2 font-mono text-[11px] text-[#718096]">
                        {p.method || 'No method'} · {p.unit}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeParameter(idx)}
                      className="rounded p-1 text-[#718096] hover:text-[#E05252]"
                      aria-label="Remove parameter"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. Remarks & Attachments */}
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
                4. {language === 'id' ? 'Catatan / Instruksi Khusus' : 'Remarks / Special Instructions'}
              </label>
              <textarea
                rows={3}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder={
                  language === 'id'
                    ? 'Tambahkan catatan keselamatan, kondisi sampel, atau instruksi pengujian...'
                    : 'Add safety notes, sample handling instructions, or testing remarks...'
                }
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-[#172033] dark:text-white focus:border-[#12B8A6] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
                  5. {language === 'id' ? 'Lampiran (Max 2 MB/file)' : 'Attachments (Max 2 MB/file)'}
                </label>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-medium text-[#172033] dark:text-slate-200 hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
                >
                  <Upload className="h-3 w-3" />
                  <span>{language === 'id' ? 'Unggah File' : 'Upload File'}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={handleFileChange}
                />
              </div>

              {attachments.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#E5EAF0] dark:border-slate-700 px-3 py-5 text-center text-[11px] text-[#718096]">
                  <Paperclip className="mx-auto mb-1 h-4 w-4 opacity-50" />
                  <span>{language === 'id' ? 'Belum ada lampiran.' : 'No files attached.'}</span>
                </div>
              ) : (
                <div className="space-y-1.5 max-h-28 overflow-y-auto">
                  {attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E5EAF0] dark:border-slate-800 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Paperclip className="h-3.5 w-3.5 text-[#12B8A6] shrink-0" />
                        <span className="truncate font-medium">{att.name}</span>
                        <span className="text-[10px] text-[#718096] shrink-0">
                          {formatFileSize(att.size)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeAttachment(att.id)}
                        className="text-[#718096] hover:text-[#E05252]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/60 dark:bg-slate-900/50 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-[#172033] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {language === 'id' ? 'Batal' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={isSaving || sampleReceivings.length === 0}
            onClick={() => handleSave(false)}
            className="rounded-lg border border-[#12B8A6]/40 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-semibold text-[#0F766E] dark:text-[#21C7B7] hover:bg-[#12B8A6]/10 disabled:opacity-40"
          >
            {editingRecord
              ? language === 'id'
                ? 'Simpan Perubahan'
                : 'Save Changes'
              : language === 'id'
              ? 'Simpan sebagai Draft'
              : 'Save as Draft'}
          </button>
          {(!editingRecord || editingRecord.status === 'Draft') && canSubmit && (
            <button
              type="button"
              disabled={isSaving || sampleReceivings.length === 0}
              onClick={() => handleSave(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#12B8A6] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0ea393] disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{language === 'id' ? 'Simpan & Ajukan' : 'Save & Submit'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
