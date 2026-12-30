import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Lock,
  Unlock,
  BookmarkCheck,
  Sparkles,
  ArrowUp,
  ArrowDown,
  Settings2,
  X,
  Star,
  Copy,
  Check,
  FileText,
  ClipboardList,
  FlaskConical,
} from 'lucide-react';
import {
  LabJobType,
  LabTemplate,
  LabTemplateParameter,
  PointParameter,
  SampleType,
  SamplingPointGroup,
} from '../../types';
import { useApp } from '../../context/AppContext';
import {
  ADDITIONAL_JOB_TYPES,
  COMMON_LAB_METHODS,
  COMMON_LAB_UNITS,
  evaluateParameterStatus,
  getNowLocalHM,
  getTodayLocalYMD,
  inferSampleTypeFromCategory,
  mapSampleTypeToCategory,
  parseNumericAnalysisInput,
  SAMPLE_TYPE_OPTIONS,
} from './labHelpers';

interface DraftParamRow {
  id: string;
  name: string;
  method: string;
  unit: string;
  rawValue: string;
  notAnalyzed: boolean;
  minSpecStr: string;
  maxSpecStr: string;
  remarks: string; // Parameter-level Notes (distinct from Sample Description Notes)
  error?: string;
}

type TemplateSaveOption = 'use-existing' | 'save-default' | 'save-new';

interface LabEntryWorkspaceProps {
  jobType: LabJobType;
  onJobTypeChange?: (jobType: LabJobType) => void;
  editingRecord?: SamplingPointGroup | null;
  onCancelEdit?: () => void;
  onSaved?: () => void;
  onOpenReport?: (recordId: string) => void;
}

const createEmptyParamRow = (idx: number): DraftParamRow => ({
  id: `P-${Date.now().toString(36)}-${idx}`,
  name: '',
  method: '',
  unit: '',
  rawValue: '',
  notAnalyzed: false,
  minSpecStr: '',
  maxSpecStr: '',
  remarks: '',
});

export const LabEntryWorkspace: React.FC<LabEntryWorkspaceProps> = ({
  jobType,
  onJobTypeChange,
  editingRecord,
  onCancelEdit,
  onSaved,
  onOpenReport,
}) => {
  const {
    samplingPoints,
    sampleReceivings,
    labTemplates,
    saveSamplingPoint,
    saveLabTemplate,
    deleteLabTemplate,
    userProfile,
    setCurrentModule,
  } = useApp();

  const loggedInName = userProfile?.name || 'Aplik Sumas Arifin';

  // Bagian A — Sample Description state
  const [sampleId, setSampleId] = useState<string>('');
  const [sampleType, setSampleType] = useState<SampleType>('Liquid');
  const [otherSampleType, setOtherSampleType] = useState<string>('');
  const [samplingPoint, setSamplingPoint] = useState<string>('');
  const [wellOrUnit, setWellOrUnit] = useState<string>('');
  const [samplingDate, setSamplingDate] = useState<string>(getTodayLocalYMD());
  const [samplingTime, setSamplingTime] = useState<string>(getNowLocalHM());
  const [analysisDate, setAnalysisDate] = useState<string>(getTodayLocalYMD());
  const [analysisTime, setAnalysisTime] = useState<string>(getNowLocalHM());
  const [notes, setNotes] = useState<string>('');
  const [analyst, setAnalyst] = useState<string>(loggedInName);
  const [shift, setShift] = useState<'Day Shift' | 'Night Shift'>('Day Shift');

  // Additional Job specific metadata
  const [additionalJobType, setAdditionalJobType] = useState<string>('Permintaan Mendadak');
  const [analysisPurpose, setAnalysisPurpose] = useState<string>('');
  const [requester, setRequester] = useState<string>('');
  const [additionalNotes, setAdditionalNotes] = useState<string>('');

  // Template & fast-entry control state
  const [activeTemplateId, setActiveTemplateId] = useState<string>('');
  const [activeTemplateSourceLabel, setActiveTemplateSourceLabel] = useState<string>('');
  const [lockFormat, setLockFormat] = useState<boolean>(false);
  const [saveTemplateOption, setSaveTemplateOption] = useState<TemplateSaveOption>('use-existing');
  const [newTemplateName, setNewTemplateName] = useState<string>('');
  const [isTemplateManagerOpen, setIsTemplateManagerOpen] = useState<boolean>(false);

  // Registered sample link from Sample Management (V2.0 workflow)
  const [linkedSampleReceivingId, setLinkedSampleReceivingId] = useState<string>('');

  // Bagian B — Parameter rows
  const [rows, setRows] = useState<DraftParamRow[]>([createEmptyParamRow(0)]);

  // Feedback & saving state
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastSavedRecordId, setLastSavedRecordId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Refs for Tab/Enter fast keyboard navigation across Result inputs
  const resultInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const sampleIdInputRef = useRef<HTMLInputElement | null>(null);

  // Distinct known sampling points (from both templates & historical records)
  const knownSamplingPoints = useMemo(() => {
    const map = new Map<
      string,
      {
        samplingPoint: string;
        wellOrUnit: string;
        sampleType: SampleType;
        otherSampleType?: string;
      }
    >();

    labTemplates.forEach((tpl) => {
      const key = tpl.samplingPoint.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          samplingPoint: tpl.samplingPoint,
          wellOrUnit: tpl.wellOrUnit || tpl.samplingPoint,
          sampleType: tpl.sampleType || inferSampleTypeFromCategory(tpl.category),
          otherSampleType: tpl.otherSampleType,
        });
      }
    });

    samplingPoints.forEach((sp) => {
      const key = sp.samplingPoint.trim().toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          samplingPoint: sp.samplingPoint,
          wellOrUnit: sp.wellOrUnit,
          sampleType: sp.sampleType || inferSampleTypeFromCategory(sp.category),
          otherSampleType: sp.otherSampleType,
        });
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      a.samplingPoint.localeCompare(b.samplingPoint)
    );
  }, [labTemplates, samplingPoints]);

  // Separate templates by jobType for grouped selection
  const dailyTemplates = useMemo(
    () => labTemplates.filter((t) => t.jobType === 'Daily Routine'),
    [labTemplates]
  );
  const additionalTemplates = useMemo(
    () => labTemplates.filter((t) => t.jobType === 'Additional Job'),
    [labTemplates]
  );

  // Registered samples from Sample Management ready for testing (excludes Rejected/Archived)
  const registeredSamplesQueue = useMemo(() => {
    const excluded = new Set(['Rejected', 'Archived', 'Dispatched', 'Delivered']);
    return [...sampleReceivings]
      .filter((sr) => !excluded.has(sr.status))
      .sort((a, b) => {
        const aTested = Boolean(a.linkedSamplingPointId) ? 1 : 0;
        const bTested = Boolean(b.linkedSamplingPointId) ? 1 : 0;
        if (aTested !== bTested) return aTested - bTested;
        return `${b.receivedDate}T${b.receivedTime || '00:00'}`.localeCompare(
          `${a.receivedDate}T${a.receivedTime || '00:00'}`
        );
      });
  }, [sampleReceivings]);

  const awaitingTestingCount = useMemo(
    () => registeredSamplesQueue.filter((sr) => !sr.linkedSamplingPointId).length,
    [registeredSamplesQueue]
  );

  const handleSelectRegisteredSample = (srId: string) => {
    setLinkedSampleReceivingId(srId);
    if (!srId) return;
    const sr = sampleReceivings.find((item) => item.id === srId);
    if (!sr) return;

    setSampleId(sr.sampleId || sr.registerNo);
    setSampleType(sr.sampleType);
    setOtherSampleType(sr.otherSampleType || '');
    setSamplingPoint(sr.samplingPoint);
    setWellOrUnit(sr.originFacility || sr.samplingPoint);
    setSamplingDate(sr.samplingDate || sr.receivedDate || getTodayLocalYMD());
    setSamplingTime(sr.samplingTime || sr.receivedTime || getNowLocalHM());
    setNotes(sr.remarks || '');
    if (onJobTypeChange) {
      const isNonRoutine =
        sr.classification === 'Non-Routine' || sr.classification === 'Additional';
      onJobTypeChange(isNonRoutine ? 'Additional Job' : 'Daily Routine');
    }
    if (sr.requestedParameters && sr.requestedParameters.length > 0) {
      setRows(
        sr.requestedParameters.map((pName, idx) => ({
          id: `P-${Date.now().toString(36)}-${idx}`,
          name: pName,
          method: '',
          unit: '',
          rawValue: '',
          notAnalyzed: false,
          minSpecStr: '',
          maxSpecStr: '',
          remarks: '',
        }))
      );
    }
    setFormError(null);
    setToastMsg(
      `Sampel terdaftar "${sr.registerNo}" (${sr.sampleId}) dimuat dari Sample Management.`
    );
    window.setTimeout(() => setToastMsg(null), 4000);
  };

  // Populate form when editing an existing saved record
  useEffect(() => {
    if (!editingRecord) return;

    setSampleId(editingRecord.sampleId || editingRecord.id || '');
    setSampleType(
      editingRecord.sampleType || inferSampleTypeFromCategory(editingRecord.category)
    );
    setOtherSampleType(editingRecord.otherSampleType || '');
    setSamplingPoint(editingRecord.samplingPoint || '');
    setWellOrUnit(editingRecord.wellOrUnit || '');
    setSamplingDate(editingRecord.sampleDate || getTodayLocalYMD());
    setSamplingTime(editingRecord.sampleTime || getNowLocalHM());
    setAnalysisDate(editingRecord.analysisDate || editingRecord.sampleDate || getTodayLocalYMD());
    setAnalysisTime(editingRecord.analysisTime || editingRecord.sampleTime || getNowLocalHM());
    setNotes(editingRecord.remarks || '');
    setAnalyst(editingRecord.testedBy || loggedInName);
    setShift(editingRecord.shift || 'Day Shift');

    setAdditionalJobType(editingRecord.additionalJobType || 'Permintaan Mendadak');
    setAnalysisPurpose(editingRecord.analysisPurpose || '');
    setRequester(editingRecord.requester || '');
    setAdditionalNotes(editingRecord.additionalNotes || '');

    setActiveTemplateId(editingRecord.templateId || '');
    setActiveTemplateSourceLabel(editingRecord.templateName || '');
    setLinkedSampleReceivingId(editingRecord.linkedSampleReceivingId || '');
    setLockFormat(false);
    setSaveTemplateOption('use-existing');
    setFormError(null);
    setLastSavedRecordId(null);

    if (editingRecord.parameters && editingRecord.parameters.length > 0) {
      setRows(
        editingRecord.parameters.map((p, idx) => ({
          id: p.id || `P-${idx}-${Date.now().toString(36)}`,
          name: p.name,
          method: p.method || '',
          unit: p.unit || '',
          rawValue:
            p.notAnalyzed || p.value === null || p.value === undefined
              ? ''
              : String(p.value),
          notAnalyzed: Boolean(p.notAnalyzed || p.status === 'Not Analyzed'),
          minSpecStr: p.minSpec !== undefined ? String(p.minSpec) : '',
          maxSpecStr: p.maxSpec !== undefined ? String(p.maxSpec) : '',
          remarks: p.remarks || '',
        }))
      );
    } else {
      setRows([createEmptyParamRow(0)]);
    }
  }, [editingRecord, loggedInName]);

  /**
   * Apply template description + parameter structure to form.
   * NEVER overwrites Sample ID (always newly entered), Sampling Date, Analysis Date, or Results (always empty).
   */
  const applyTemplateToForm = (tpl: LabTemplate, autoNotice = false) => {
    setSamplingPoint(tpl.samplingPoint);
    if (tpl.wellOrUnit) {
      setWellOrUnit(tpl.wellOrUnit);
    }
    const tplSampleType = tpl.sampleType || inferSampleTypeFromCategory(tpl.category);
    setSampleType(tplSampleType);
    setOtherSampleType(tpl.otherSampleType || '');

    // Default Analyst & Notes from template (remain freely editable)
    setAnalyst(tpl.defaultAnalyst || tpl.createdBy || loggedInName);
    setNotes(tpl.defaultRemarks ?? '');

    if (jobType === 'Additional Job') {
      if (tpl.defaultAdditionalJobType) setAdditionalJobType(tpl.defaultAdditionalJobType);
      if (tpl.defaultAnalysisPurpose) setAnalysisPurpose(tpl.defaultAnalysisPurpose);
      if (tpl.defaultRequester) setRequester(tpl.defaultRequester);
    }

    // Load parameter structure with EMPTY results and EMPTY parameter notes
    const sortedParams = [...tpl.parameters].sort((a, b) => a.order - b.order);
    setRows(
      sortedParams.map((p, idx) => ({
        id: p.id || `P-${Date.now().toString(36)}-${idx}`,
        name: p.name,
        method: p.method,
        unit: p.unit,
        rawValue: '',
        notAnalyzed: false,
        minSpecStr: p.minSpec !== undefined ? String(p.minSpec) : '',
        maxSpecStr: p.maxSpec !== undefined ? String(p.maxSpec) : '',
        remarks: '',
      }))
    );

    setActiveTemplateId(tpl.id);
    setActiveTemplateSourceLabel(
      `${tpl.name} (${tpl.jobType === 'Daily Routine' ? 'Daily Routine' : 'Additional Job'})`
    );
    setLockFormat(true);
    setSaveTemplateOption('use-existing');
    setFormError(null);

    if (autoNotice) {
      setToastMsg(
        `Format & deskripsi default "${tpl.name}" otomatis dimuat. Silakan isi Sample ID baru, verifikasi tanggal, dan masukkan hasil analisis.`
      );
      setLastSavedRecordId(null);
      setTimeout(() => setToastMsg(null), 5000);
    }
  };

  // Find matching default template for (samplingPoint, optional sampleType)
  const findDefaultTemplate = (spName: string, targetType?: SampleType): LabTemplate | undefined => {
    const normalized = spName.trim().toLowerCase();
    if (!normalized) return undefined;

    if (targetType) {
      const exactBoth = labTemplates.find(
        (t) =>
          t.jobType === jobType &&
          t.isDefaultForSamplingPoint &&
          t.samplingPoint.trim().toLowerCase() === normalized &&
          (t.sampleType || inferSampleTypeFromCategory(t.category)) === targetType
      );
      if (exactBoth) return exactBoth;
    }

    return labTemplates.find(
      (t) =>
        t.jobType === jobType &&
        t.isDefaultForSamplingPoint &&
        t.samplingPoint.trim().toLowerCase() === normalized
    );
  };

  const handleSamplingPointChange = (newValue: string) => {
    setSamplingPoint(newValue);
    setFormError(null);
    if (editingRecord) return;

    const normalized = newValue.trim().toLowerCase();
    if (!normalized) {
      setActiveTemplateId('');
      setActiveTemplateSourceLabel('');
      return;
    }

    // Match default template by Sampling Point (and current Sample Type if multiple exist)
    const defaultTpl = findDefaultTemplate(newValue);
    if (defaultTpl) {
      applyTemplateToForm(defaultTpl, true);
    } else {
      const known = knownSamplingPoints.find(
        (k) => k.samplingPoint.trim().toLowerCase() === normalized
      );
      if (known) {
        setWellOrUnit(known.wellOrUnit);
        setSampleType(known.sampleType);
        setOtherSampleType(known.otherSampleType || '');
      }
      if (activeTemplateId) {
        setActiveTemplateId('');
        setActiveTemplateSourceLabel('');
        setLockFormat(false);
      }
    }
  };

  const handleSampleTypeChange = (nextType: SampleType) => {
    setSampleType(nextType);
    if (nextType !== 'Other') {
      setOtherSampleType('');
    }
    setFormError(null);
    if (editingRecord || !samplingPoint.trim()) return;

    // Check if a default template exists specifically for this Sampling Point + Sample Type
    const specificDefault = labTemplates.find(
      (t) =>
        t.jobType === jobType &&
        t.isDefaultForSamplingPoint &&
        t.samplingPoint.trim().toLowerCase() === samplingPoint.trim().toLowerCase() &&
        (t.sampleType || inferSampleTypeFromCategory(t.category)) === nextType
    );
    if (specificDefault && specificDefault.id !== activeTemplateId) {
      applyTemplateToForm(specificDefault, true);
    }
  };

  const handleSelectTemplateDropdown = (templateId: string) => {
    if (!templateId) {
      setActiveTemplateId('');
      setActiveTemplateSourceLabel('');
      setLockFormat(false);
      return;
    }
    const found = labTemplates.find((t) => t.id === templateId);
    if (found) {
      applyTemplateToForm(found, false);
      setToastMsg(`Template "${found.name}" diterapkan. Sample ID dan tanggal tetap mengikuti sampel baru.`);
      setLastSavedRecordId(null);
      setTimeout(() => setToastMsg(null), 4000);
    }
  };

  const handleResetToFresh = (keepTemplate = false) => {
    setSampleId('');
    setSamplingDate(getTodayLocalYMD());
    setSamplingTime(getNowLocalHM());
    setAnalysisDate(getTodayLocalYMD());
    setAnalysisTime(getNowLocalHM());
    setFormError(null);

    if (keepTemplate && activeTemplateId) {
      setRows((prev) =>
        prev.map((r) => ({
          ...r,
          rawValue: '',
          notAnalyzed: false,
          remarks: '',
          error: undefined,
        }))
      );
    } else {
      setSamplingPoint('');
      setWellOrUnit('');
      setSampleType('Liquid');
      setOtherSampleType('');
      setNotes('');
      setAnalyst(loggedInName);
      setAnalysisPurpose('');
      setRequester('');
      setAdditionalNotes('');
      setActiveTemplateId('');
      setActiveTemplateSourceLabel('');
      setLockFormat(false);
      setSaveTemplateOption('use-existing');
      setNewTemplateName('');
      setRows([createEmptyParamRow(0)]);
    }
  };

  // Row manipulators
  const updateRow = (index: number, patch: Partial<DraftParamRow>) => {
    setRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...patch };
      return next;
    });
  };

  const addRow = () => {
    setRows((prev) => [...prev, createEmptyParamRow(prev.length)]);
  };

  const removeRow = (index: number) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const moveRow = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    setRows((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const markEmptyRowsAsNotAnalyzed = () => {
    setRows((prev) =>
      prev.map((r) =>
        !r.rawValue.trim()
          ? { ...r, notAnalyzed: true, error: undefined }
          : r
      )
    );
  };

  // Fast keyboard navigation: Enter inside Result moves to next active Result cell
  const handleResultKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    currentIndex: number
  ) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      for (let i = currentIndex + 1; i < rows.length; i++) {
        if (!rows[i].notAnalyzed && resultInputRefs.current[i]) {
          resultInputRefs.current[i]?.focus();
          resultInputRefs.current[i]?.select();
          return;
        }
      }
    }
  };

  const existingDefaultForCurrentPointAndType = useMemo(() => {
    const normalized = samplingPoint.trim().toLowerCase();
    if (!normalized) return undefined;
    return labTemplates.find(
      (t) =>
        t.jobType === jobType &&
        t.isDefaultForSamplingPoint &&
        t.samplingPoint.trim().toLowerCase() === normalized &&
        (t.sampleType || inferSampleTypeFromCategory(t.category)) === sampleType
    );
  }, [labTemplates, samplingPoint, sampleType, jobType]);

  const isFirstTimePoint =
    Boolean(samplingPoint.trim()) &&
    !existingDefaultForCurrentPointAndType &&
    !activeTemplateId &&
    !editingRecord;

  // Check Sample ID uniqueness live & on submit
  const duplicateSampleIdRecord = useMemo(() => {
    const normalizedId = sampleId.trim().toLowerCase();
    if (!normalizedId) return undefined;
    return samplingPoints.find(
      (sp) =>
        sp.id !== editingRecord?.id &&
        (sp.sampleId || sp.id).trim().toLowerCase() === normalizedId
    );
  }, [samplingPoints, sampleId, editingRecord?.id]);

  // Bagian A completion indicator
  const isSampleDescriptionReady = Boolean(
    sampleId.trim() &&
      !duplicateSampleIdRecord &&
      samplingPoint.trim() &&
      samplingDate &&
      analysisDate &&
      analyst.trim() &&
      (sampleType !== 'Other' || otherSampleType.trim())
  );

  // Submit & Save integrated Sample Description + Analysis Results
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!sampleId.trim()) {
      setFormError('Bagian A (Sample Description): Sample ID wajib diisi dan unik.');
      sampleIdInputRef.current?.focus();
      return;
    }
    if (duplicateSampleIdRecord) {
      setFormError(
        `Sample ID "${sampleId.trim()}" sudah digunakan pada data tanggal ${duplicateSampleIdRecord.sampleDate} (${duplicateSampleIdRecord.samplingPoint}). Gunakan Sample ID yang unik.`
      );
      sampleIdInputRef.current?.focus();
      return;
    }
    if (sampleType === 'Other' && !otherSampleType.trim()) {
      setFormError('Bagian A (Sample Description): Masukkan jenis sampel pada kolom Other Sample Type.');
      return;
    }
    if (!samplingPoint.trim()) {
      setFormError('Bagian A (Sample Description): Sampling Point wajib diisi atau dipilih.');
      return;
    }
    if (!samplingDate || !analysisDate) {
      setFormError('Bagian A (Sample Description): Sampling Date dan Analysis Date wajib diisi.');
      return;
    }
    if (!analyst.trim()) {
      setFormError('Bagian A (Sample Description): Analyst / Operator wajib diisi.');
      return;
    }
    if (jobType === 'Additional Job' && !additionalJobType.trim()) {
      setFormError('Jenis pekerjaan tambahan wajib diisi untuk Additional Job.');
      return;
    }
    if (rows.length === 0) {
      setFormError('Bagian B (Analysis Results): Minimal harus ada 1 parameter analisis.');
      return;
    }

    let hasValidationError = false;
    let analyzedCount = 0;
    const validatedRows: DraftParamRow[] = rows.map((row) => {
      if (!row.name.trim()) {
        hasValidationError = true;
        return { ...row, error: 'Nama parameter wajib diisi.' };
      }
      if (!row.unit.trim()) {
        hasValidationError = true;
        return { ...row, error: 'Unit wajib diisi.' };
      }
      if (row.notAnalyzed) {
        return { ...row, error: undefined };
      }
      const parsed = parseNumericAnalysisInput(row.rawValue);
      if (!parsed.valid) {
        hasValidationError = true;
        return { ...row, error: parsed.error };
      }
      analyzedCount++;
      return { ...row, error: undefined };
    });

    setRows(validatedRows);

    if (hasValidationError) {
      setFormError(
        'Bagian B (Analysis Results): Periksa kembali parameter, unit, dan nilai angka (atau centang "Belum tersedia").'
      );
      return;
    }
    if (analyzedCount === 0) {
      setFormError(
        'Minimal 1 parameter harus memiliki hasil analisis angka. Tidak dapat menyimpan jika seluruh parameter belum diuji.'
      );
      return;
    }
    if (saveTemplateOption === 'save-new' && !newTemplateName.trim()) {
      setFormError('Masukkan nama format template baru sebelum menyimpan.');
      return;
    }

    setIsSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const derivedCategory = mapSampleTypeToCategory(sampleType);

      const finalParameters: PointParameter[] = validatedRows.map((r, idx) => {
        const minSpec =
          r.minSpecStr.trim() !== '' && !Number.isNaN(Number(r.minSpecStr))
            ? Number(r.minSpecStr)
            : undefined;
        const maxSpec =
          r.maxSpecStr.trim() !== '' && !Number.isNaN(Number(r.maxSpecStr))
            ? Number(r.maxSpecStr)
            : undefined;

        const parsedNum = r.notAnalyzed ? null : Number(r.rawValue.trim());
        const status = evaluateParameterStatus(parsedNum, r.notAnalyzed, minSpec, maxSpec);

        return {
          id: r.id || `P-${idx}-${Date.now().toString(36)}`,
          name: r.name.trim(),
          method: r.method.trim() || undefined,
          value: parsedNum,
          notAnalyzed: r.notAnalyzed,
          unit: r.unit.trim(),
          minSpec,
          maxSpec,
          status,
          remarks: r.remarks.trim() || undefined,
        };
      });

      const hasOutOfSpec = finalParameters.some((p) => p.status === 'Out of Spec');
      const hasNotAnalyzed = finalParameters.some(
        (p) => p.notAnalyzed || p.status === 'Not Analyzed'
      );
      const overallStatus: SamplingPointGroup['overallStatus'] = hasOutOfSpec
        ? 'Out of Spec'
        : hasNotAnalyzed
        ? 'Partial'
        : 'In Spec';

      // Conscious template save (stores Description defaults + Parameter format ONLY, never results/Sample ID/dates)
      let savedTemplateId = activeTemplateId || undefined;
      let savedTemplateName = activeTemplateSourceLabel || undefined;

      if (saveTemplateOption === 'save-default' || saveTemplateOption === 'save-new') {
        const isDefault = saveTemplateOption === 'save-default';
        const targetTplId =
          isDefault && existingDefaultForCurrentPointAndType
            ? existingDefaultForCurrentPointAndType.id
            : `TPL-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

        const tplParams: LabTemplateParameter[] = validatedRows.map((r, idx) => ({
          id: r.id || `TP-${idx}`,
          name: r.name.trim(),
          method: r.method.trim(),
          unit: r.unit.trim(),
          minSpec:
            r.minSpecStr.trim() !== '' && !Number.isNaN(Number(r.minSpecStr))
              ? Number(r.minSpecStr)
              : undefined,
          maxSpec:
            r.maxSpecStr.trim() !== '' && !Number.isNaN(Number(r.maxSpecStr))
              ? Number(r.maxSpecStr)
              : undefined,
          order: idx,
        }));

        const typeLabel =
          sampleType === 'Other' && otherSampleType.trim()
            ? otherSampleType.trim()
            : sampleType;
        const tplName =
          saveTemplateOption === 'save-new'
            ? newTemplateName.trim()
            : `Default - ${samplingPoint.trim()} (${typeLabel})`;

        const templatePayload: LabTemplate = {
          id: targetTplId,
          name: tplName,
          samplingPoint: samplingPoint.trim(),
          wellOrUnit: wellOrUnit.trim() || samplingPoint.trim(),
          sampleType,
          otherSampleType: sampleType === 'Other' ? otherSampleType.trim() : undefined,
          category: derivedCategory,
          jobType,
          isDefaultForSamplingPoint: isDefault,
          parameters: tplParams,
          defaultAnalyst: analyst.trim(),
          defaultRemarks: notes.trim() || undefined,
          defaultAdditionalJobType:
            jobType === 'Additional Job' ? additionalJobType.trim() : undefined,
          defaultAnalysisPurpose:
            jobType === 'Additional Job' ? analysisPurpose.trim() || undefined : undefined,
          defaultRequester: jobType === 'Additional Job' ? requester.trim() || undefined : undefined,
          createdBy: analyst.trim() || loggedInName,
          createdAt:
            isDefault && existingDefaultForCurrentPointAndType
              ? existingDefaultForCurrentPointAndType.createdAt
              : nowIso,
          updatedAt: nowIso,
        };

        await saveLabTemplate(templatePayload);
        savedTemplateId = templatePayload.id;
        savedTemplateName = templatePayload.name;
        setActiveTemplateId(templatePayload.id);
        setActiveTemplateSourceLabel(templatePayload.name);
      }

      const recordId =
        editingRecord?.id ||
        `SMP-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

      const record: SamplingPointGroup = {
        id: recordId,
        jobType,
        templateId: savedTemplateId,
        templateName: savedTemplateName,
        sampleId: sampleId.trim(),
        sampleType,
        otherSampleType: sampleType === 'Other' ? otherSampleType.trim() : undefined,
        samplingPoint: samplingPoint.trim(),
        wellOrUnit: wellOrUnit.trim() || samplingPoint.trim(),
        sampleDate: samplingDate,
        sampleTime: samplingTime || '00:00',
        analysisDate: analysisDate,
        analysisTime: analysisTime || '00:00',
        category: derivedCategory,
        parameters: finalParameters,
        overallStatus,
        testedBy: analyst.trim(),
        shift,
        remarks: notes.trim() || undefined,
        ...(jobType === 'Additional Job'
          ? {
              additionalJobType: additionalJobType.trim(),
              analysisPurpose: analysisPurpose.trim() || undefined,
              requester: requester.trim() || undefined,
              additionalNotes: additionalNotes.trim() || undefined,
            }
          : {}),
        imageAttachment: editingRecord?.imageAttachment,
        sourceImageUrl: editingRecord?.sourceImageUrl,
        linkedSampleReceivingId:
          linkedSampleReceivingId || editingRecord?.linkedSampleReceivingId || undefined,
        createdAt: editingRecord?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      const syncResult = await saveSamplingPoint(record);

      const templateNotice =
        saveTemplateOption === 'save-default'
          ? ' Template deskripsi & parameter default disimpan.'
          : saveTemplateOption === 'save-new'
          ? ` Template baru "${newTemplateName.trim()}" disimpan.`
          : '';
      const registrationNotice = syncResult
        ? ` Terhubung ke Sample Management (${syncResult.registerNo}) & Test Requests (${syncResult.requestNo}).`
        : '';

      setLastSavedRecordId(record.id);
      setToastMsg(
        editingRecord
          ? `Data "${record.sampleId}" (${record.samplingPoint}) berhasil diperbarui.${registrationNotice}`
          : `Data "${record.sampleId}" (${record.samplingPoint}) berhasil disimpan ke database!${registrationNotice}${templateNotice}`
      );

      if (editingRecord && onCancelEdit) {
        onCancelEdit();
      } else {
        if (saveTemplateOption !== 'use-existing') {
          setLockFormat(true);
          setSaveTemplateOption('use-existing');
          setNewTemplateName('');
        }
        handleResetToFresh(true);
      }

      onSaved?.();
    } catch (err) {
      console.error('Error saving lab record:', err);
      setFormError('Terjadi kesalahan saat menyimpan data ke database.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
      {/* Workspace Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-5 py-3.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {editingRecord
                ? `Edit Data ${jobType} (${editingRecord.sampleId || editingRecord.id})`
                : jobType === 'Daily Routine'
                ? 'Input Analisis Rutin Harian (Daily Routine)'
                : 'Input Pekerjaan Tambahan (Additional Job)'}
            </h2>
            {activeTemplateSourceLabel && (
              <span className="inline-flex items-center gap-1 rounded-md bg-teal-500/10 border border-teal-500/20 px-2 py-0.5 text-[11px] font-medium text-teal-700 dark:text-teal-300">
                <BookmarkCheck className="h-3 w-3" />
                <span>Template Aktif: {activeTemplateSourceLabel}</span>
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Alur 2 tahap terintegrasi: isi <strong>Bagian A (Sample Description)</strong> terlebih dahulu, lalu lengkapi <strong>Bagian B (Analysis Results)</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onJobTypeChange && !editingRecord && (
            <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  if (jobType !== 'Daily Routine') {
                    onJobTypeChange('Daily Routine');
                    setActiveTemplateId('');
                    setActiveTemplateSourceLabel('');
                    setLockFormat(false);
                  }
                }}
                className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                  jobType === 'Daily Routine'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Daily Routine
              </button>
              <button
                type="button"
                onClick={() => {
                  if (jobType !== 'Additional Job') {
                    onJobTypeChange('Additional Job');
                    setActiveTemplateId('');
                    setActiveTemplateSourceLabel('');
                    setLockFormat(false);
                  }
                }}
                className={`rounded-md px-3 py-1 font-semibold transition-colors ${
                  jobType === 'Additional Job'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Additional Job
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setIsTemplateManagerOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            <Settings2 className="h-3.5 w-3.5 text-teal-500" />
            <span>Kelola Template ({labTemplates.length})</span>
          </button>

          {editingRecord && onCancelEdit && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20"
            >
              <X className="h-3.5 w-3.5" />
              <span>Batal Edit</span>
            </button>
          )}
        </div>
      </div>

      {/* Feedback Notifications */}
      {toastMsg && (
        <div className="mx-5 mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            <span>{toastMsg}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {lastSavedRecordId && onOpenReport && (
              <button
                type="button"
                onClick={() => onOpenReport(lastSavedRecordId)}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white transition-colors"
              >
                <FileText className="h-3 w-3" />
                <span>Lihat Report &amp; PDF</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setToastMsg(null);
                setLastSavedRecordId(null);
              }}
              className="text-emerald-600 hover:opacity-75"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {formError && (
        <div className="mx-5 mt-4 flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-500 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-5 space-y-6">
        {/* Template Selector Bar */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
            <div className="lg:col-span-5">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {jobType === 'Daily Routine'
                  ? 'Gunakan Template Deskripsi & Parameter Tersimpan'
                  : 'Gunakan Template (Daily Routine / Additional Job)'}
              </label>
              <select
                value={activeTemplateId}
                onChange={(e) => handleSelectTemplateDropdown(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              >
                <option value="">-- Input Manual / Pilih Template Tersimpan --</option>
                {jobType === 'Additional Job' && additionalTemplates.length > 0 && (
                  <optgroup label="Template Additional Job">
                    {additionalTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.isDefaultForSamplingPoint ? '★ ' : ''}
                        {t.name} — {t.samplingPoint} ({t.parameters.length} param)
                      </option>
                    ))}
                  </optgroup>
                )}
                {dailyTemplates.length > 0 && (
                  <optgroup label="Template Daily Routine">
                    {dailyTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.isDefaultForSamplingPoint ? '★ Default · ' : ''}
                        {t.name} — {t.samplingPoint} ({t.parameters.length} param)
                      </option>
                    ))}
                  </optgroup>
                )}
                {jobType === 'Daily Routine' && additionalTemplates.length > 0 && (
                  <optgroup label="Template Additional Job">
                    {additionalTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} — {t.samplingPoint} ({t.parameters.length} param)
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <div className="lg:col-span-7 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLockFormat((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                    lockFormat
                      ? 'border-teal-500/40 bg-teal-500/10 text-teal-700 dark:text-teal-300'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {lockFormat ? (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      <span>Format Terkunci (Klik untuk Edit Method/Unit)</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3.5 w-3.5" />
                      <span>Kunci Method &amp; Unit (Mode Input Cepat)</span>
                    </>
                  )}
                </button>

                {!editingRecord && (
                  <button
                    type="button"
                    onClick={() => handleResetToFresh(false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Reset Form
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Pending Registered Samples Queue (Sample Management -> Testing & Analysis) */}
        {!editingRecord && (
          <div className="rounded-xl border border-teal-500/25 bg-teal-50/50 dark:bg-teal-950/20 p-3.5">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <label className="text-[11px] font-bold text-teal-800 dark:text-teal-300">
                    Pilih Sampel Terdaftar dari Sample Management
                  </label>
                  <span className="rounded bg-teal-600/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-teal-700 dark:text-teal-300">
                    {awaitingTestingCount} menunggu uji
                  </span>
                </div>
                <select
                  value={linkedSampleReceivingId}
                  onChange={(e) => handleSelectRegisteredSample(e.target.value)}
                  className="w-full rounded-lg border border-teal-300/70 dark:border-teal-700/60 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                >
                  <option value="">
                    -- Pilih sampel dari Sample Management (opsional / atau input manual) --
                  </option>
                  {registeredSamplesQueue.map((sr) => (
                    <option key={sr.id} value={sr.id}>
                      {!sr.linkedSamplingPointId ? '[MENUNGGU UJI] ' : '[TERUJI] '}
                      {sr.registerNo} · {sr.sampleId} — {sr.samplingPoint} ({sr.classification || sr.priority})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setCurrentModule('sample-receiving')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-teal-500/35 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-900/30 shrink-0"
              >
                <ClipboardList className="h-3.5 w-3.5" />
                <span>Buka Sample Management</span>
              </button>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* BAGIAN A — SAMPLE DESCRIPTION                                */}
        {/* ============================================================ */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/30 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900 dark:bg-teal-600 text-[11px] font-bold text-white">
                A
              </span>
              <ClipboardList className="h-4 w-4 text-teal-500" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                Bagian A — Sample Description
              </h3>
            </div>
            <span
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                isSampleDescriptionReady
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              {isSampleDescriptionReady
                ? 'Deskripsi Lengkap — Lanjutkan ke Bagian B'
                : 'Lengkapi deskripsi sampel terlebih dahulu'}
            </span>
          </div>

          {/* Row 1: Sample ID, Sample Type, Other Sample Type (conditional), Sampling Point */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5">
            <div className="lg:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Sample ID * <span className="text-[10px] font-normal text-slate-400">(Unik)</span>
              </label>
              <input
                ref={sampleIdInputRef}
                type="text"
                required
                value={sampleId}
                onChange={(e) => {
                  setSampleId(e.target.value);
                  setFormError(null);
                }}
                placeholder="e.g. SAMP-2026-001"
                className={`w-full rounded-lg border px-3 py-2 text-xs font-mono font-semibold focus:outline-none ${
                  duplicateSampleIdRecord
                    ? 'border-rose-500 bg-rose-500/5 text-rose-600 dark:text-rose-400'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-teal-500'
                }`}
              />
              {duplicateSampleIdRecord && (
                <p className="mt-1 text-[10px] text-rose-500 font-medium">
                  Sample ID sudah dipakai! Harus unik.
                </p>
              )}
            </div>

            <div className={sampleType === 'Other' ? 'lg:col-span-2' : 'lg:col-span-3'}>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Sample Type *
              </label>
              <select
                value={sampleType}
                onChange={(e) => handleSampleTypeChange(e.target.value as SampleType)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              >
                {SAMPLE_TYPE_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {sampleType === 'Other' && (
              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Other Sample Type *
                </label>
                <input
                  type="text"
                  required
                  value={otherSampleType}
                  onChange={(e) => setOtherSampleType(e.target.value)}
                  placeholder="Jenis sampel manual"
                  className="w-full rounded-lg border border-teal-500/40 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>
            )}

            <div className={sampleType === 'Other' ? 'lg:col-span-5' : 'lg:col-span-6'}>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Sampling Point *
              </label>
              <input
                type="text"
                required
                list={`sampling-points-list-${jobType}`}
                value={samplingPoint}
                onChange={(e) => handleSamplingPointChange(e.target.value)}
                placeholder="Pilih dari daftar atau ketik Sampling Point baru (e.g. Wellhead TB-04 Header)"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
              <datalist id={`sampling-points-list-${jobType}`}>
                {knownSamplingPoints.map((sp) => (
                  <option key={sp.samplingPoint} value={sp.samplingPoint} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Quick Sampling Point Chips */}
          {knownSamplingPoints.length > 0 && !editingRecord && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-500 dark:text-slate-400 font-medium mr-1">
                Master Sampling Point:
              </span>
              {knownSamplingPoints.slice(0, 8).map((sp) => {
                const hasDefault = labTemplates.some(
                  (t) =>
                    t.jobType === jobType &&
                    t.isDefaultForSamplingPoint &&
                    t.samplingPoint.trim().toLowerCase() === sp.samplingPoint.trim().toLowerCase()
                );
                const isSelected =
                  samplingPoint.trim().toLowerCase() === sp.samplingPoint.trim().toLowerCase();
                return (
                  <button
                    key={sp.samplingPoint}
                    type="button"
                    onClick={() => handleSamplingPointChange(sp.samplingPoint)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] transition-colors ${
                      isSelected
                        ? 'border-teal-500 bg-teal-500/15 text-teal-700 dark:text-teal-300 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:border-teal-500/50'
                    }`}
                  >
                    {hasDefault && <Star className="h-2.5 w-2.5 text-amber-500 fill-amber-500" />}
                    <span>{sp.samplingPoint}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Row 2: Sampling Date (+Time), Analysis Date (+Time), Analyst/Operator, Shift */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5">
            <div className="lg:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Sampling Date &amp; Time *{' '}
                <span className="text-[10px] font-normal text-slate-400">(Pengambilan)</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  required
                  value={samplingDate}
                  onChange={(e) => setSamplingDate(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                />
                <input
                  type="time"
                  required
                  value={samplingTime}
                  onChange={(e) => setSamplingTime(e.target.value)}
                  className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="lg:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Analysis Date &amp; Time *{' '}
                <span className="text-[10px] font-normal text-slate-400">(Analisis Lab)</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="date"
                  required
                  value={analysisDate}
                  onChange={(e) => setAnalysisDate(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                />
                <input
                  type="time"
                  required
                  value={analysisTime}
                  onChange={(e) => setAnalysisTime(e.target.value)}
                  className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Analyst / Operator *
              </label>
              <input
                type="text"
                required
                value={analyst}
                onChange={(e) => setAnalyst(e.target.value)}
                placeholder="Nama Analis"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Shift
              </label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value as 'Day Shift' | 'Night Shift')}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              >
                <option value="Day Shift">Day Shift</option>
                <option value="Night Shift">Night Shift</option>
              </select>
            </div>
          </div>

          {/* Row 3: Notes & Well/Unit */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
            <div className="sm:col-span-8">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Notes (Sample Description)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Keterangan sampel atau analisis (contoh: Routine daily sampling, kondisi emulsi normal)"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Sumur / Unit Terkait <span className="text-[10px] font-normal text-slate-400">(Opsional)</span>
              </label>
              <input
                type="text"
                value={wellOrUnit}
                onChange={(e) => setWellOrUnit(e.target.value)}
                placeholder="e.g. Well TB-04 / V-101"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Additional Job Specific Details */}
          {jobType === 'Additional Job' && (
            <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3.5 space-y-3">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-cyan-500" />
                <span>Detail Pekerjaan Tambahan (Additional Job)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Jenis Pekerjaan Tambahan *
                  </label>
                  <input
                    type="text"
                    required
                    list="additional-job-types"
                    value={additionalJobType}
                    onChange={(e) => setAdditionalJobType(e.target.value)}
                    placeholder="e.g. Analisis Ulang / Investigasi"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                  <datalist id="additional-job-types">
                    {ADDITIONAL_JOB_TYPES.map((jt) => (
                      <option key={jt} value={jt} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Tujuan Analisis
                  </label>
                  <input
                    type="text"
                    value={analysisPurpose}
                    onChange={(e) => setAnalysisPurpose(e.target.value)}
                    placeholder="e.g. Verifikasi tren emulsi"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Requester / Pihak Peminta
                  </label>
                  <input
                    type="text"
                    value={requester}
                    onChange={(e) => setRequester(e.target.value)}
                    placeholder="Opsional (e.g. Production Eng)"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Keterangan Tambahan
                  </label>
                  <input
                    type="text"
                    value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    placeholder="Catatan tambahan permintaan"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* ============================================================ */}
        {/* BAGIAN B — ANALYSIS RESULTS                                  */}
        {/* ============================================================ */}
        <section className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
            <div>
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-teal-600 text-[11px] font-bold text-white">
                  B
                </span>
                <FlaskConical className="h-4 w-4 text-teal-500" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                  Bagian B — Analysis Results ({rows.length} Parameter)
                </h3>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Tekan <kbd className="rounded border border-slate-300 dark:border-slate-700 px-1 py-0.2 font-mono text-[10px]">Tab</kbd> atau{' '}
                <kbd className="rounded border border-slate-300 dark:border-slate-700 px-1 py-0.2 font-mono text-[10px]">Enter</kbd> di kolom Result untuk berpindah cepat ke parameter berikutnya.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={markEmptyRowsAsNotAnalyzed}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                Tandai Kosong = Belum Tersedia
              </button>
              <button
                type="button"
                onClick={() => {
                  setLockFormat(false);
                  addRow();
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-500/10 border border-teal-500/25 px-3 py-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-500/20"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tambah Parameter</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2.5 px-3 w-12">#</th>
                  <th className="py-2.5 px-3 min-w-[180px]">Parameter *</th>
                  <th className="py-2.5 px-3 min-w-[130px]">Method</th>
                  <th className="py-2.5 px-3 w-24">Unit *</th>
                  <th className="py-2.5 px-3 min-w-[140px]">Result *</th>
                  <th className="py-2.5 px-3 min-w-[160px]">Notes (Parameter)</th>
                  <th className="py-2.5 px-3 w-28 text-center">Belum Tersedia</th>
                  {!lockFormat && <th className="py-2.5 px-3 min-w-[125px]">Spec (Min/Max)</th>}
                  {!lockFormat && <th className="py-2.5 px-2 w-12 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {rows.map((row, idx) => {
                  const minNum =
                    row.minSpecStr.trim() !== '' && !Number.isNaN(Number(row.minSpecStr))
                      ? Number(row.minSpecStr)
                      : undefined;
                  const maxNum =
                    row.maxSpecStr.trim() !== '' && !Number.isNaN(Number(row.maxSpecStr))
                      ? Number(row.maxSpecStr)
                      : undefined;

                  const parsedPreview = row.notAnalyzed
                    ? { valid: true, value: null }
                    : row.rawValue.trim()
                    ? parseNumericAnalysisInput(row.rawValue)
                    : null;

                  const previewStatus =
                    row.notAnalyzed
                      ? 'Not Analyzed'
                      : parsedPreview && parsedPreview.valid
                      ? evaluateParameterStatus(parsedPreview.value, false, minNum, maxNum)
                      : null;

                  return (
                    <tr
                      key={row.id}
                      className={
                        row.error
                          ? 'bg-rose-500/5'
                          : row.notAnalyzed
                          ? 'bg-slate-50/60 dark:bg-slate-950/30 opacity-85'
                          : 'hover:bg-slate-50/50 dark:hover:bg-slate-800/20'
                      }
                    >
                      {/* # */}
                      <td className="py-2.5 px-3 font-mono text-slate-400">
                        <div className="flex items-center gap-1">
                          <span>{idx + 1}</span>
                          {!lockFormat && rows.length > 1 && (
                            <div className="flex flex-col">
                              <button
                                type="button"
                                tabIndex={-1}
                                disabled={idx === 0}
                                onClick={() => moveRow(idx, -1)}
                                className="text-slate-400 hover:text-teal-500 disabled:opacity-20"
                                title="Naikkan urutan"
                              >
                                <ArrowUp className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                tabIndex={-1}
                                disabled={idx === rows.length - 1}
                                onClick={() => moveRow(idx, 1)}
                                className="text-slate-400 hover:text-teal-500 disabled:opacity-20"
                                title="Turunkan urutan"
                              >
                                <ArrowDown className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Parameter */}
                      <td className="py-2.5 px-3">
                        {lockFormat ? (
                          <div className="font-semibold text-slate-900 dark:text-slate-100">
                            {row.name}
                          </div>
                        ) : (
                          <input
                            type="text"
                            value={row.name}
                            onChange={(e) =>
                              updateRow(idx, { name: e.target.value, error: undefined })
                            }
                            placeholder="e.g. Water Cut (BS&W)"
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                          />
                        )}
                      </td>

                      {/* Method */}
                      <td className="py-2.5 px-3">
                        {lockFormat ? (
                          <span className="inline-flex rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                            {row.method || '-'}
                          </span>
                        ) : (
                          <>
                            <input
                              type="text"
                              list={`lab-methods-${jobType}`}
                              value={row.method}
                              onChange={(e) => updateRow(idx, { method: e.target.value })}
                              placeholder="e.g. ASTM D4007"
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono text-slate-800 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
                            />
                            {idx === 0 && (
                              <datalist id={`lab-methods-${jobType}`}>
                                {COMMON_LAB_METHODS.map((m) => (
                                  <option key={m} value={m} />
                                ))}
                              </datalist>
                            )}
                          </>
                        )}
                      </td>

                      {/* Unit */}
                      <td className="py-2.5 px-3">
                        {lockFormat ? (
                          <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                            {row.unit}
                          </span>
                        ) : (
                          <>
                            <input
                              type="text"
                              list={`lab-units-${jobType}`}
                              value={row.unit}
                              onChange={(e) =>
                                updateRow(idx, { unit: e.target.value, error: undefined })
                              }
                              placeholder="%, ppm"
                              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs font-mono text-slate-800 dark:text-slate-200 focus:border-teal-500 focus:outline-none"
                            />
                            {idx === 0 && (
                              <datalist id={`lab-units-${jobType}`}>
                                {COMMON_LAB_UNITS.map((u) => (
                                  <option key={u} value={u} />
                                ))}
                              </datalist>
                            )}
                          </>
                        )}
                      </td>

                      {/* Result */}
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <input
                            ref={(el) => {
                              resultInputRefs.current[idx] = el;
                            }}
                            type="text"
                            inputMode="decimal"
                            disabled={row.notAnalyzed}
                            value={row.notAnalyzed ? '' : row.rawValue}
                            onChange={(e) =>
                              updateRow(idx, { rawValue: e.target.value, error: undefined })
                            }
                            onKeyDown={(e) => handleResultKeyDown(e, idx)}
                            placeholder={row.notAnalyzed ? 'Belum tersedia' : 'Nilai...'}
                            className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono font-bold transition-colors focus:outline-none ${
                              row.notAnalyzed
                                ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 italic cursor-not-allowed'
                                : row.error
                                ? 'border-rose-500 bg-rose-500/5 text-rose-600 dark:text-rose-400 focus:ring-1 focus:ring-rose-500'
                                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:border-teal-500 focus:ring-1 focus:ring-teal-500'
                            }`}
                          />
                          {previewStatus === 'Out of Spec' && (
                            <span
                              className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold text-rose-500 shrink-0"
                              title="Out of Spec"
                            >
                              OOS
                            </span>
                          )}
                        </div>
                        {row.error && (
                          <p className="mt-1 text-[10px] font-medium text-rose-500 leading-tight">
                            {row.error}
                          </p>
                        )}
                      </td>

                      {/* Parameter-specific Notes (distinct from Sample Description Notes) */}
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          tabIndex={lockFormat ? -1 : 0}
                          value={row.remarks}
                          onChange={(e) => updateRow(idx, { remarks: e.target.value })}
                          placeholder="Catatan parameter (opsional)"
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200 placeholder-slate-400 focus:border-teal-500 focus:outline-none"
                        />
                      </td>

                      {/* Belum Tersedia checkbox */}
                      <td className="py-2.5 px-3 text-center">
                        <label className="inline-flex items-center justify-center gap-1.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            tabIndex={lockFormat ? -1 : 0}
                            checked={row.notAnalyzed}
                            onChange={(e) =>
                              updateRow(idx, {
                                notAnalyzed: e.target.checked,
                                error: undefined,
                              })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                          />
                        </label>
                      </td>

                      {/* Min/Max Spec when unlocked */}
                      {!lockFormat && (
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              step="any"
                              value={row.minSpecStr}
                              onChange={(e) => updateRow(idx, { minSpecStr: e.target.value })}
                              placeholder="Min"
                              className="w-14 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-[11px] font-mono text-slate-700 dark:text-slate-300"
                            />
                            <span className="text-slate-400">-</span>
                            <input
                              type="number"
                              step="any"
                              value={row.maxSpecStr}
                              onChange={(e) => updateRow(idx, { maxSpecStr: e.target.value })}
                              placeholder="Max"
                              className="w-14 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-1.5 py-1 text-[11px] font-mono text-slate-700 dark:text-slate-300"
                            />
                          </div>
                        </td>
                      )}

                      {/* Delete row */}
                      {!lockFormat && (
                        <td className="py-2.5 px-2 text-right">
                          <button
                            type="button"
                            tabIndex={-1}
                            disabled={rows.length <= 1}
                            onClick={() => removeRow(idx)}
                            className="rounded p-1 text-slate-400 hover:text-rose-500 disabled:opacity-25"
                            title="Hapus baris parameter"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Conscious Template Save Options + Submit Button */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Opsi Template Deskripsi &amp; Format ({jobType}):
              </span>
              {isFirstTimePoint && (
                <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  Belum ada format default untuk Sampling Point &amp; Sample Type ini.
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <label
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs cursor-pointer transition-colors ${
                  saveTemplateOption === 'use-existing'
                    ? 'border-teal-500 bg-teal-500/10 text-teal-700 dark:text-teal-300 font-semibold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name={`tpl-opt-${jobType}`}
                  checked={saveTemplateOption === 'use-existing'}
                  onChange={() => setSaveTemplateOption('use-existing')}
                  className="text-teal-600"
                />
                <span>Gunakan format yang sudah ada</span>
              </label>

              <label
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs cursor-pointer transition-colors ${
                  saveTemplateOption === 'save-default'
                    ? 'border-teal-500 bg-teal-500/10 text-teal-700 dark:text-teal-300 font-semibold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name={`tpl-opt-${jobType}`}
                  checked={saveTemplateOption === 'save-default'}
                  onChange={() => setSaveTemplateOption('save-default')}
                  className="text-teal-600"
                />
                <span>
                  {existingDefaultForCurrentPointAndType
                    ? 'Perbarui sebagai format default'
                    : 'Simpan sebagai format default'}
                </span>
              </label>

              <label
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs cursor-pointer transition-colors ${
                  saveTemplateOption === 'save-new'
                    ? 'border-teal-500 bg-teal-500/10 text-teal-700 dark:text-teal-300 font-semibold'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name={`tpl-opt-${jobType}`}
                  checked={saveTemplateOption === 'save-new'}
                  onChange={() => {
                    setSaveTemplateOption('save-new');
                    if (!newTemplateName && samplingPoint.trim()) {
                      setNewTemplateName(`${samplingPoint.trim()} - ${sampleType}`);
                    }
                  }}
                  className="text-teal-600"
                />
                <span>Simpan sebagai format baru</span>
              </label>
            </div>

            {saveTemplateOption === 'save-new' && (
              <div className="max-w-sm pt-1">
                <input
                  type="text"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  placeholder="Nama format baru (e.g. Wellhead TB-04 Liquid)"
                  className="w-full rounded-lg border border-teal-500/40 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>
            )}

            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              Template menyimpan deskripsi default (Sampling Point, Sample Type, Analyst, Notes) &amp; susunan Method/Unit parameter — tidak menyimpan Sample ID, tanggal, atau hasil analisis lama.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-500 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-teal-500/20 transition-all disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              <span>
                {isSaving
                  ? 'Menyimpan...'
                  : editingRecord
                  ? 'Perbarui Data Analisis'
                  : 'Simpan Data Analisis'}
              </span>
            </button>
          </div>
        </div>
      </form>

      {/* Template Manager Modal */}
      {isTemplateManagerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-3xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-6">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4 bg-slate-50 dark:bg-slate-950/50">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Manajemen Template Deskripsi &amp; Format Analisis
                </h3>
                <p className="text-xs text-slate-500">
                  Mengubah atau menghapus template tidak mempengaruhi data historis yang sudah tersimpan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsTemplateManagerOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 max-h-[65vh] overflow-y-auto space-y-3">
              {labTemplates.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">
                  Belum ada format template yang tersimpan. Isi Bagian A &amp; B lalu pilih{' '}
                  <strong>Simpan sebagai format default</strong> atau{' '}
                  <strong>Simpan sebagai format baru</strong>.
                </div>
              ) : (
                labTemplates.map((tpl) => {
                  const tplType = tpl.sampleType || inferSampleTypeFromCategory(tpl.category);
                  return (
                    <div
                      key={tpl.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {tpl.name}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              tpl.jobType === 'Daily Routine'
                                ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                                : 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                            }`}
                          >
                            {tpl.jobType}
                          </span>
                          {tpl.isDefaultForSamplingPoint && (
                            <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                              <Star className="h-2.5 w-2.5 fill-amber-500" />
                              Default
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-400">
                          Sampling Point: <strong>{tpl.samplingPoint}</strong> · Type:{' '}
                          <strong>
                            {tplType === 'Other' && tpl.otherSampleType
                              ? `Other (${tpl.otherSampleType})`
                              : tplType}
                          </strong>{' '}
                          · Analyst: {tpl.defaultAnalyst || tpl.createdBy}
                        </div>
                        {tpl.defaultRemarks && (
                          <div className="text-[10px] text-slate-500 italic">
                            Default Notes: {tpl.defaultRemarks}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1 pt-1">
                          {tpl.parameters.map((p) => (
                            <span
                              key={p.id}
                              className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[10px] font-mono text-slate-700 dark:text-slate-300"
                            >
                              {p.name} ({p.method || '-'} · {p.unit})
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            applyTemplateToForm(tpl, false);
                            setIsTemplateManagerOpen(false);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-500"
                        >
                          <Copy className="h-3 w-3" />
                          <span>Pakai</span>
                        </button>

                        {!tpl.isDefaultForSamplingPoint && (
                          <button
                            type="button"
                            onClick={async () => {
                              await saveLabTemplate({
                                ...tpl,
                                isDefaultForSamplingPoint: true,
                                updatedAt: new Date().toISOString(),
                              });
                            }}
                            className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Set Default
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => deleteLabTemplate(tpl.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                          title="Hapus Template"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex justify-end border-t border-slate-200 dark:border-slate-800 px-6 py-3 bg-slate-50 dark:bg-slate-950/50">
              <button
                type="button"
                onClick={() => setIsTemplateManagerOpen(false)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
