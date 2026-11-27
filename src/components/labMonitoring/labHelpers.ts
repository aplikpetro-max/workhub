import {
  LabJobType,
  LabMonitoringCategory,
  LabMonitoringRecord,
  PointParameter,
  SampleType,
  SamplingPointGroup,
} from '../../types';

export function getTodayLocalYMD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNowLocalHM(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function offsetLocalYMD(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const SAMPLE_TYPE_OPTIONS: SampleType[] = [
  'Liquid',
  'Gas',
  'Chemical',
  'Deposit',
  'Other',
];

export function mapSampleTypeToCategory(sampleType: SampleType): LabMonitoringCategory {
  switch (sampleType) {
    case 'Gas':
      return 'Gas';
    case 'Chemical':
      return 'Chemical';
    case 'Liquid':
    case 'Deposit':
    case 'Other':
    default:
      return 'Liquid';
  }
}

export function inferSampleTypeFromCategory(category?: LabMonitoringCategory): SampleType {
  switch (category) {
    case 'Gas':
      return 'Gas';
    case 'Chemical':
      return 'Chemical';
    case 'Liquid':
    case 'WellTest':
    default:
      return 'Liquid';
  }
}

export function getDisplaySampleType(
  sampleType?: SampleType,
  otherSampleType?: string,
  fallbackCategory?: LabMonitoringCategory
): string {
  const resolved = sampleType || inferSampleTypeFromCategory(fallbackCategory);
  if (resolved === 'Other') {
    return otherSampleType?.trim() ? `Other (${otherSampleType.trim()})` : 'Other';
  }
  return resolved;
}

export function parseNumericAnalysisInput(raw: string): {
  valid: boolean;
  value: number | null;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      valid: false,
      value: null,
      error: 'Nilai hasil analisis wajib diisi atau tandai "Belum tersedia".',
    };
  }
  if (!/^-?(\d+(\.\d+)?|\.\d+)$/.test(trimmed)) {
    return {
      valid: false,
      value: null,
      error: 'Format angka tidak valid. Gunakan angka dan titik desimal (contoh: 3.2 atau 18400).',
    };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { valid: false, value: null, error: 'Nilai angka tidak valid.' };
  }
  return { valid: true, value: num };
}

export function evaluateParameterStatus(
  value: number | null,
  notAnalyzed?: boolean,
  minSpec?: number,
  maxSpec?: number
): PointParameter['status'] {
  if (notAnalyzed || value === null || value === undefined || Number.isNaN(value)) {
    return 'Not Analyzed';
  }
  if (maxSpec !== undefined && !Number.isNaN(maxSpec) && value > maxSpec) {
    return 'Out of Spec';
  }
  if (minSpec !== undefined && !Number.isNaN(minSpec) && value < minSpec) {
    return 'Out of Spec';
  }
  return 'In Spec';
}

export const COMMON_LAB_METHODS = [
  'ASTM D4007',
  'ASTM D3230',
  'ASTM D1293',
  'ASTM D7678',
  'ASTM D4928',
  'ASTM D1298',
  'ASTM D445',
  'EPA 1664A',
  'TD-500D Infrared',
  'Dräger Tube',
  'Titration',
  'Gravimetric',
  'Spectrophotometer',
  'Colorimetric',
  'Potentiometric',
];

export const COMMON_LAB_UNITS = [
  '%',
  'ppm',
  'pH',
  'mg/L',
  'L/day',
  'psig',
  '°C',
  'mol%',
  'mg/Nm3',
  'BFPD',
  'BOPD',
  'cP',
  'SG',
];

export const ADDITIONAL_JOB_TYPES = [
  'Analisis Ulang',
  'Permintaan Mendadak',
  'Investigasi Anomali',
  'Pekerjaan Khusus / Trial',
  'Verifikasi QC',
  'Sample Non-Rutin',
];

export interface UnifiedLabTrendRow {
  uniqueKey: string;
  recordId: string;
  samplingPointId?: string;
  sampleDate: string; // Sampling Date
  sampleTime: string; // Sampling Time
  analysisDate: string; // Analysis Date (falls back to sampleDate for legacy data)
  analysisTime: string; // Analysis Time
  samplingPoint: string;
  wellOrUnit: string;
  sampleId: string;
  sampleTypeDisplay: string;
  category: LabMonitoringCategory;
  jobType: LabJobType;
  parameterName: string;
  method: string;
  unit: string;
  value: number;
  minSpec?: number;
  maxSpec?: number;
  status: 'In Spec' | 'Warning' | 'Out of Spec';
  remarks: string;
  parameterNotes: string;
  additionalJobType?: string;
  analysisPurpose?: string;
  requester?: string;
  testedBy: string;
  shift: string;
}

/**
 * Combines samplingPoints (parameter-level analyzed values) and legacy standalone labRecords
 * without duplicating records that share samplingPointId, and strictly excluding unanalyzed ("Belum tersedia") parameters.
 */
export function buildUnifiedTrendRows(
  samplingPoints: SamplingPointGroup[],
  labRecords: LabMonitoringRecord[]
): UnifiedLabTrendRow[] {
  const rows: UnifiedLabTrendRow[] = [];
  const coveredPointIds = new Set<string>();

  for (const pt of samplingPoints) {
    coveredPointIds.add(pt.id);
    const jobType: LabJobType = pt.jobType || 'Daily Routine';
    const sampleTypeDisplay = getDisplaySampleType(pt.sampleType, pt.otherSampleType, pt.category);
    const analysisDate = pt.analysisDate || pt.sampleDate;
    const analysisTime = pt.analysisTime || pt.sampleTime || '00:00';

    pt.parameters.forEach((param, idx) => {
      if (
        param.notAnalyzed ||
        param.status === 'Not Analyzed' ||
        param.value === null ||
        param.value === undefined ||
        Number.isNaN(Number(param.value))
      ) {
        return;
      }

      const paramUnique = param.id || `p-${idx}`;
      rows.push({
        uniqueKey: `${pt.id}__${paramUnique}`,
        recordId: pt.id,
        samplingPointId: pt.id,
        sampleDate: pt.sampleDate,
        sampleTime: pt.sampleTime || '00:00',
        analysisDate,
        analysisTime,
        samplingPoint: pt.samplingPoint,
        wellOrUnit: pt.wellOrUnit,
        sampleId: pt.sampleId || pt.id,
        sampleTypeDisplay,
        category: pt.category,
        jobType,
        parameterName: param.name,
        method: param.method || '-',
        unit: param.unit || '',
        value: Number(param.value),
        minSpec: param.minSpec,
        maxSpec: param.maxSpec,
        status:
          param.status === 'Out of Spec' || param.status === 'Warning'
            ? param.status
            : 'In Spec',
        remarks: pt.remarks || '',
        parameterNotes: param.remarks || '',
        additionalJobType: pt.additionalJobType,
        analysisPurpose: pt.analysisPurpose,
        requester: pt.requester,
        testedBy: pt.testedBy,
        shift: pt.shift,
      });
    });
  }

  for (const lab of labRecords) {
    if (lab.samplingPointId && coveredPointIds.has(lab.samplingPointId)) {
      continue;
    }
    if (lab.value === null || lab.value === undefined || Number.isNaN(Number(lab.value))) {
      continue;
    }
    rows.push({
      uniqueKey: `LAB__${lab.id}`,
      recordId: lab.id,
      samplingPointId: lab.samplingPointId,
      sampleDate: lab.sampleDate,
      sampleTime: lab.sampleTime || '00:00',
      analysisDate: lab.analysisDate || lab.sampleDate,
      analysisTime: lab.analysisTime || lab.sampleTime || '00:00',
      samplingPoint: lab.samplingPoint,
      wellOrUnit: lab.wellOrUnit,
      sampleId: lab.sampleId || lab.id,
      sampleTypeDisplay: getDisplaySampleType(lab.sampleType, lab.otherSampleType, lab.category),
      category: lab.category,
      jobType: lab.jobType || 'Daily Routine',
      parameterName: lab.parameterName,
      method: lab.method || '-',
      unit: lab.unit || '',
      value: Number(lab.value),
      minSpec: lab.minSpec,
      maxSpec: lab.maxSpec,
      status: lab.status,
      remarks: lab.remarks || '',
      parameterNotes: lab.parameterNotes || '',
      additionalJobType: lab.additionalJobType,
      analysisPurpose: lab.analysisPurpose,
      requester: lab.requester,
      testedBy: lab.testedBy,
      shift: lab.shift,
    });
  }

  return rows.sort((a, b) =>
    `${b.sampleDate}T${b.sampleTime}`.localeCompare(`${a.sampleDate}T${a.sampleTime}`)
  );
}
