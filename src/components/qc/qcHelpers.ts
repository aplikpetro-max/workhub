import {
  QcAcceptanceCriteria,
  QcBatchRecord,
  QcBatchStatus,
  QcChartPointEvaluation,
  QcControlChartConfig,
  QcControlChartRulesConfig,
  QcEvaluationRecord,
  QcEvaluationStatus,
  QcOrgSettings,
  QcProficiencyTestRecord,
  QcSampleRecord,
  QcTypeCode,
  QcTypeConfig,
  QcWorkflowStatus,
} from '../../types';
import {
  DEFAULT_ORGANIZATION_ID,
  getActivePreviewPermissions,
  hasNavPermission,
  loadLocalTenantNavProfile,
} from '../../config/navigationConfig';

export interface QcPermissions {
  canView: boolean;
  canCreate: boolean;
  canSubmit: boolean;
  canReview: boolean;
  canApprove: boolean;
  canRelease: boolean;
  canManageCriteria: boolean;
  canManageConfig: boolean;
  canManagePt: boolean;
  canExport: boolean;
  roleId: string;
}

export function getQcPermissions(
  organizationId: string = DEFAULT_ORGANIZATION_ID
): QcPermissions {
  const profile = loadLocalTenantNavProfile(organizationId);
  const perms = getActivePreviewPermissions(profile);
  const roleId = profile?.previewRoleId || 'platform_admin';
  const isAdminOrManager = roleId === 'platform_admin' || roleId === 'lab_manager';
  const isReviewer = roleId === 'reviewer';

  return {
    canView: hasNavPermission(perms, 'lims.qc.view') || isAdminOrManager,
    canCreate: hasNavPermission(perms, 'lims.qc.create') || isAdminOrManager,
    canSubmit: hasNavPermission(perms, 'lims.qc.submit') || isAdminOrManager,
    canReview: hasNavPermission(perms, 'lims.qc.review') || isReviewer || isAdminOrManager,
    canApprove: hasNavPermission(perms, 'lims.qc.approve') || isAdminOrManager,
    canRelease: hasNavPermission(perms, 'lims.qc.release') || isAdminOrManager,
    canManageCriteria:
      hasNavPermission(perms, 'lims.qc.criteria.manage') || isReviewer || isAdminOrManager,
    canManageConfig: hasNavPermission(perms, 'lims.qc.config.manage') || isAdminOrManager,
    canManagePt: hasNavPermission(perms, 'lims.qc.pt.manage') || isReviewer || isAdminOrManager,
    canExport: hasNavPermission(perms, 'lims.qc.view') || isAdminOrManager,
    roleId,
  };
}

export const BUILT_IN_QC_TYPES: readonly QcTypeConfig[] = [
  {
    code: 'Blank',
    label: 'Blank',
    formulaMode: 'blank',
    requiresParentSample: false,
    requiresReferenceValue: false,
    description: 'Method/reagent blank checking background contamination against configured blank limit.',
    active: true,
    isBuiltIn: true,
  },
  {
    code: 'Duplicate',
    label: 'Duplicate',
    formulaMode: 'duplicate',
    requiresParentSample: true,
    requiresReferenceValue: false,
    description: 'Replicate precision evaluation using RPD (%) or absolute difference near zero.',
    active: true,
    isBuiltIn: true,
  },
  {
    code: 'CRM',
    label: 'Certified Reference Material (CRM)',
    formulaMode: 'crm',
    requiresParentSample: false,
    requiresReferenceValue: true,
    description: 'Recovery vs certified value with optional uncertainty band and expiry verification.',
    active: true,
    isBuiltIn: true,
  },
  {
    code: 'LCS',
    label: 'Laboratory Control Sample (LCS)',
    formulaMode: 'recovery',
    requiresParentSample: false,
    requiresReferenceValue: true,
    description: 'Known fortified blank / standard evaluated for percent recovery.',
    active: true,
    isBuiltIn: true,
  },
  {
    code: 'Spike Recovery',
    label: 'Spike Recovery',
    formulaMode: 'spike',
    requiresParentSample: true,
    requiresReferenceValue: true,
    description: 'Spiked sample recovery: ((Spiked - Original) / Added) × 100 with unit/dilution handling.',
    active: true,
    isBuiltIn: true,
  },
  {
    code: 'Matrix Spike',
    label: 'Matrix Spike',
    formulaMode: 'spike',
    requiresParentSample: true,
    requiresReferenceValue: true,
    description: 'Sample-matrix fortification verifying matrix interference and recovery.',
    active: true,
    isBuiltIn: true,
  },
  {
    code: 'Control Sample',
    label: 'Control Sample',
    formulaMode: 'recovery',
    requiresParentSample: false,
    requiresReferenceValue: true,
    description: 'Routine check standard tracked on Levey-Jennings / Shewhart control charts.',
    active: true,
    isBuiltIn: true,
  },
];

export const DEFAULT_CHART_RULES: QcControlChartRulesConfig = {
  enable2SdWarning: true,
  enable3SdAction: true,
  enableShiftRule: true,
  shiftConsecutiveCount: 7,
  enableTrendRule: true,
  trendConsecutiveCount: 6,
  minBaselinePoints: 5,
  warningSdMultiplier: 2,
  actionSdMultiplier: 3,
};

export function getDefaultQcSettings(
  organizationId: string = DEFAULT_ORGANIZATION_ID
): QcOrgSettings {
  return {
    organizationId,
    qcTypes: BUILT_IN_QC_TYPES.map((t) => ({ ...t })),
    defaultQcFrequencyPercent: 10,
    defaultHoldScope: 'batch',
    blockCoaOnActiveQcHold: true,
    allowManagerCoaHoldOverride: true,
    requireDeviationOnFailure: true,
    requireSelfApprovalBlock: true,
    autoHoldBatchOnQcFail: true,
    notifyOnFailure: true,
    defaultChartRules: { ...DEFAULT_CHART_RULES },
    defaultReportFooter:
      'Generated from controlled WorkHub LIMS Quality Control records. Acceptance limits reflect organization-configured criteria.',
    updatedBy: 'System Default',
    updatedAt: new Date().toISOString(),
  };
}

export function getQcFormulaMode(
  qcType: QcTypeCode,
  settings?: QcOrgSettings | null
): QcTypeConfig['formulaMode'] {
  const configured = settings?.qcTypes?.find(
    (t) => t.code.toLowerCase() === qcType.toLowerCase()
  );
  if (configured) return configured.formulaMode;
  const builtIn = BUILT_IN_QC_TYPES.find(
    (t) => t.code.toLowerCase() === qcType.toLowerCase()
  );
  return builtIn?.formulaMode || 'range';
}

// ============================================================
// UNIT CONVERSION & COMPATIBILITY
// ============================================================
const UNIT_TO_PPM_FACTOR: Record<string, number> = {
  '%': 10000,
  'wt%': 10000,
  'vol%': 10000,
  'g/l': 1000,
  'mg/ml': 1000,
  'mg/l': 1,
  'ppm': 1,
  'mg/kg': 1,
  'µg/ml': 1,
  'ug/ml': 1,
  'ppb': 0.001,
  'µg/l': 0.001,
  'ug/l': 0.001,
  'µg/kg': 0.001,
  'ug/kg': 0.001,
  'ng/l': 0.000001,
  'ppt': 0.000001,
};

const MASS_TO_GRAM_FACTOR: Record<string, number> = {
  'kg': 1000,
  'g': 1,
  'mg': 0.001,
  'µg': 0.000001,
  'ug': 0.000001,
};

function normalizeUnit(unit: string): string {
  return (unit || '').trim().toLowerCase().replace(/\s+/g, '');
}

export function convertUnitValue(
  value: number,
  fromUnit: string,
  toUnit: string
): { compatible: boolean; value: number; note?: string } {
  const from = normalizeUnit(fromUnit);
  const to = normalizeUnit(toUnit);
  if (!from || !to || from === to || from === '-' || to === '-') {
    return { compatible: true, value };
  }
  if (from in UNIT_TO_PPM_FACTOR && to in UNIT_TO_PPM_FACTOR) {
    const basePpm = value * UNIT_TO_PPM_FACTOR[from];
    return {
      compatible: true,
      value: basePpm / UNIT_TO_PPM_FACTOR[to],
      note: `Converted ${fromUnit} → ${toUnit}`,
    };
  }
  if (from in MASS_TO_GRAM_FACTOR && to in MASS_TO_GRAM_FACTOR) {
    const baseG = value * MASS_TO_GRAM_FACTOR[from];
    return {
      compatible: true,
      value: baseG / MASS_TO_GRAM_FACTOR[to],
      note: `Converted ${fromUnit} → ${toUnit}`,
    };
  }
  return {
    compatible: false,
    value,
    note: `Incompatible units: "${fromUnit}" vs "${toUnit}"`,
  };
}

// ============================================================
// ACCEPTANCE CRITERIA MATCHING (SPECIFICITY SCORED)
// ============================================================
export function findMatchingQcCriteria(
  sample: Pick<
    QcSampleRecord,
    'qcType' | 'parameterName' | 'sampleType' | 'method' | 'methodRevision' | 'instrumentId' | 'siteId' | 'analysisDate'
  >,
  allCriteria: readonly QcAcceptanceCriteria[]
): QcAcceptanceCriteria | undefined {
  const normParam = sample.parameterName.trim().toLowerCase();
  const normType = sample.qcType.trim().toLowerCase();
  const normMethod = (sample.method || '').trim().toLowerCase();
  const normMethodRev = (sample.methodRevision || '').trim().toLowerCase();
  const normSite = (sample.siteId || '').trim().toLowerCase();

  const candidates = allCriteria.filter((c) => {
    if (!c.active) return false;
    if (c.qcType.trim().toLowerCase() !== normType) return false;
    if (c.parameterName.trim().toLowerCase() !== normParam) return false;
    if (c.effectiveDate && sample.analysisDate && c.effectiveDate > sample.analysisDate) {
      return false;
    }
    if (c.siteId && c.siteId !== 'ALL' && normSite && c.siteId.trim().toLowerCase() !== normSite) {
      return false;
    }
    if (c.sampleType && c.sampleType !== 'ALL' && sample.sampleType && c.sampleType !== sample.sampleType) {
      return false;
    }
    if (c.method && c.method.trim() && normMethod && c.method.trim().toLowerCase() !== normMethod) {
      return false;
    }
    if (
      c.methodRevision &&
      c.methodRevision.trim() &&
      normMethodRev &&
      c.methodRevision.trim().toLowerCase() !== normMethodRev
    ) {
      return false;
    }
    if (c.instrumentId && c.instrumentId.trim() && c.instrumentId !== sample.instrumentId) {
      return false;
    }
    return true;
  });

  if (candidates.length === 0) return undefined;

  return candidates.sort((a, b) => {
    const score = (c: QcAcceptanceCriteria) =>
      (c.instrumentId ? 16 : 0) +
      (c.methodRevision ? 8 : 0) +
      (c.method ? 4 : 0) +
      (c.siteId && c.siteId !== 'ALL' ? 2 : 0) +
      (c.sampleType && c.sampleType !== 'ALL' ? 1 : 0);
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return (b.effectiveDate || '').localeCompare(a.effectiveDate || '') || b.version - a.version;
  })[0];
}

export function formatQcCriteriaSummary(
  criteria: QcAcceptanceCriteria | undefined,
  mode: QcTypeConfig['formulaMode']
): string {
  if (!criteria) return 'No active acceptance criteria configured';
  if (mode === 'blank') {
    const lim = criteria.maxBlankLimit ?? criteria.maxContaminationLimit;
    return lim !== undefined ? `<= ${lim} ${criteria.unit}` : 'Blank limit not set';
  }
  if (mode === 'duplicate') {
    const parts: string[] = [];
    if (criteria.maxRpdPercent !== undefined) parts.push(`RPD <= ${criteria.maxRpdPercent}%`);
    if (criteria.maxAbsDiff !== undefined) parts.push(`|Diff| <= ${criteria.maxAbsDiff} ${criteria.unit}`);
    if (criteria.nearZeroThreshold !== undefined) {
      parts.push(`(near-zero < ${criteria.nearZeroThreshold})`);
    }
    return parts.join(' · ') || 'Duplicate limit not set';
  }
  if (mode === 'crm' || mode === 'spike' || mode === 'recovery') {
    if (criteria.recoveryMinPercent !== undefined && criteria.recoveryMaxPercent !== undefined) {
      return `Recovery ${criteria.recoveryMinPercent}% – ${criteria.recoveryMaxPercent}%`;
    }
    if (criteria.recoveryMaxPercent !== undefined) return `Recovery <= ${criteria.recoveryMaxPercent}%`;
    if (criteria.recoveryMinPercent !== undefined) return `Recovery >= ${criteria.recoveryMinPercent}%`;
    return 'Recovery range not set';
  }
  if (criteria.minValue !== undefined && criteria.maxValue !== undefined) {
    return `${criteria.minValue} – ${criteria.maxValue} ${criteria.unit}`;
  }
  if (criteria.maxValue !== undefined) return `<= ${criteria.maxValue} ${criteria.unit}`;
  if (criteria.minValue !== undefined) return `>= ${criteria.minValue} ${criteria.unit}`;
  return 'Limit not set';
}

// ============================================================
// QC CALCULATION & EVALUATION ENGINE (NO HARDCODED LIMITS)
// ============================================================
export interface QcEvaluationResult {
  status: QcEvaluationStatus;
  reason: string;
  criteriaSummary: string;
  absoluteDiff: number | null;
  rpdPercent: number | null;
  recoveryPercent: number | null;
  evaluationRecord: QcEvaluationRecord;
}

export function roundNum(val: number, decimals = 4): number {
  const f = Math.pow(10, decimals);
  return Math.round(val * f) / f;
}

export function evaluateQcSample(
  sample: Pick<
    QcSampleRecord,
    | 'qcType'
    | 'parameterName'
    | 'unit'
    | 'measuredValue'
    | 'referenceValue'
    | 'referenceUnit'
    | 'duplicateValue1'
    | 'duplicateValue2'
    | 'certifiedUncertainty'
    | 'crmExpiryDate'
    | 'originalSampleValue'
    | 'spikedSampleValue'
    | 'addedConcentration'
    | 'addedConcentrationUnit'
    | 'dilutionFactor'
    | 'analysisDate'
  >,
  criteria: QcAcceptanceCriteria | undefined,
  settings: QcOrgSettings | null | undefined,
  evaluatedBy: string
): QcEvaluationResult {
  const mode = getQcFormulaMode(sample.qcType, settings);
  const now = new Date().toISOString();
  const criteriaSummary = formatQcCriteriaSummary(criteria, mode);

  const finalize = (
    status: QcEvaluationStatus,
    reason: string,
    calc: { absDiff?: number | null; rpd?: number | null; rec?: number | null; extra?: Record<string, number | string | null> }
  ): QcEvaluationResult => {
    const absDiff = calc.absDiff !== undefined && calc.absDiff !== null ? roundNum(calc.absDiff, 4) : null;
    const rpd = calc.rpd !== undefined && calc.rpd !== null ? roundNum(calc.rpd, 2) : null;
    const rec = calc.rec !== undefined && calc.rec !== null ? roundNum(calc.rec, 2) : null;
    return {
      status,
      reason,
      criteriaSummary,
      absoluteDiff: absDiff,
      rpdPercent: rpd,
      recoveryPercent: rec,
      evaluationRecord: {
        id: `QCEV-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
        criteriaId: criteria?.id,
        criteriaVersion: criteria?.version,
        ruleVersion: criteria ? `${criteria.qcType} v${criteria.version} (${criteria.effectiveDate})` : 'No Criteria',
        inputValues: {
          measuredValue: sample.measuredValue ?? null,
          referenceValue: sample.referenceValue ?? null,
          duplicateValue1: sample.duplicateValue1 ?? null,
          duplicateValue2: sample.duplicateValue2 ?? null,
          originalSampleValue: sample.originalSampleValue ?? null,
          spikedSampleValue: sample.spikedSampleValue ?? null,
          addedConcentration: sample.addedConcentration ?? null,
          dilutionFactor: sample.dilutionFactor ?? 1,
          unit: sample.unit,
        },
        calculatedValues: {
          absoluteDiff: absDiff,
          rpdPercent: rpd,
          recoveryPercent: rec,
          ...(calc.extra || {}),
        },
        status,
        reason,
        evaluatedBy,
        evaluatedAt: now,
      },
    };
  };

  if (!criteria) {
    // Still compute descriptive values even if criteria isn't configured yet
    let rpd: number | null = null;
    let absDiff: number | null = null;
    let rec: number | null = null;
    if (
      mode === 'duplicate' &&
      sample.duplicateValue1 !== null &&
      sample.duplicateValue1 !== undefined &&
      sample.duplicateValue2 !== null &&
      sample.duplicateValue2 !== undefined
    ) {
      absDiff = Math.abs(sample.duplicateValue1 - sample.duplicateValue2);
      const denom = (Math.abs(sample.duplicateValue1) + Math.abs(sample.duplicateValue2)) / 2;
      rpd = denom > 0 ? (absDiff / denom) * 100 : null;
    } else if (
      (mode === 'crm' || mode === 'recovery') &&
      sample.measuredValue !== null &&
      sample.measuredValue !== undefined &&
      sample.referenceValue !== null &&
      sample.referenceValue !== undefined &&
      sample.referenceValue !== 0
    ) {
      const conv = convertUnitValue(
        sample.referenceValue,
        sample.referenceUnit || sample.unit,
        sample.unit
      );
      if (conv.compatible && conv.value !== 0) {
        rec = (sample.measuredValue / conv.value) * 100;
      }
    } else if (
      mode === 'spike' &&
      sample.spikedSampleValue !== null &&
      sample.spikedSampleValue !== undefined &&
      sample.originalSampleValue !== null &&
      sample.originalSampleValue !== undefined &&
      sample.addedConcentration !== null &&
      sample.addedConcentration !== undefined &&
      sample.addedConcentration !== 0
    ) {
      const dil = sample.dilutionFactor && sample.dilutionFactor > 0 ? sample.dilutionFactor : 1;
      const conv = convertUnitValue(
        sample.addedConcentration,
        sample.addedConcentrationUnit || sample.unit,
        sample.unit
      );
      if (conv.compatible && conv.value !== 0) {
        rec = (((sample.spikedSampleValue - sample.originalSampleValue) * dil) / conv.value) * 100;
      }
    }
    return finalize(
      'NOT EVALUATED',
      'No active QC acceptance criteria configured for this parameter/method/QC type.',
      { absDiff, rpd, rec }
    );
  }

  // ---- MODE 1: BLANK ----
  if (mode === 'blank') {
    if (sample.measuredValue === null || sample.measuredValue === undefined) {
      return finalize('NOT EVALUATED', 'Measured blank value is required.', {});
    }
    const conv = convertUnitValue(sample.measuredValue, sample.unit, criteria.unit);
    if (!conv.compatible) {
      return finalize('NOT EVALUATED', conv.note || 'Unit mismatch between sample and criteria.', {});
    }
    const limit = criteria.maxBlankLimit ?? criteria.maxContaminationLimit;
    if (limit === undefined) {
      return finalize('NOT EVALUATED', 'Blank acceptance limit is not defined in criteria.', {});
    }
    const absMeasured = Math.abs(conv.value);
    const pass = absMeasured <= limit;
    return finalize(
      pass ? 'PASS' : 'FAIL',
      pass
        ? `Blank result ${roundNum(conv.value, 4)} ${criteria.unit} is within limit <= ${limit} ${criteria.unit}.`
        : `Blank contamination detected: ${roundNum(conv.value, 4)} ${criteria.unit} exceeds limit <= ${limit} ${criteria.unit}.`,
      { extra: { evaluatedValue: roundNum(conv.value, 4), limit } }
    );
  }

  // ---- MODE 2: DUPLICATE (RPD% + near-zero rule) ----
  if (mode === 'duplicate') {
    const x1 = sample.duplicateValue1;
    const x2 = sample.duplicateValue2;
    if (x1 === null || x1 === undefined || x2 === null || x2 === undefined) {
      return finalize('NOT EVALUATED', 'Both Duplicate Result 1 (X1) and Result 2 (X2) are required.', {});
    }
    const conv1 = convertUnitValue(x1, sample.unit, criteria.unit);
    const conv2 = convertUnitValue(x2, sample.unit, criteria.unit);
    if (!conv1.compatible || !conv2.compatible) {
      return finalize('NOT EVALUATED', 'Unit mismatch between duplicate results and criteria.', {});
    }
    const absDiff = Math.abs(conv1.value - conv2.value);
    const denom = (Math.abs(conv1.value) + Math.abs(conv2.value)) / 2;
    const nearZeroLimit = criteria.nearZeroThreshold ?? 0;

    if (denom === 0 || (nearZeroLimit > 0 && denom < nearZeroLimit)) {
      if (criteria.maxAbsDiff !== undefined) {
        const pass = absDiff <= criteria.maxAbsDiff;
        return finalize(
          pass ? 'PASS' : 'FAIL',
          pass
            ? `Near-zero duplicate evaluated by absolute difference: |Diff| ${roundNum(absDiff, 4)} <= ${criteria.maxAbsDiff} ${criteria.unit}.`
            : `Near-zero duplicate exceeded absolute difference limit: |Diff| ${roundNum(absDiff, 4)} > ${criteria.maxAbsDiff} ${criteria.unit}.`,
          { absDiff, rpd: null, extra: { nearZeroRuleApplied: 'yes' } }
        );
      }
      return finalize(
        'NOT EVALUATED',
        'Denominator is zero or below near-zero threshold; configure a method-specific max absolute difference rule.',
        { absDiff, rpd: null, extra: { nearZeroRuleApplied: 'missing_abs_limit' } }
      );
    }

    const rpd = (absDiff / denom) * 100;
    if (criteria.maxRpdPercent === undefined) {
      return finalize('NOT EVALUATED', 'Maximum RPD (%) is not defined in criteria.', { absDiff, rpd });
    }
    const pass = rpd <= criteria.maxRpdPercent;
    return finalize(
      pass ? 'PASS' : 'FAIL',
      pass
        ? `Duplicate precision RPD ${roundNum(rpd, 2)}% <= ${criteria.maxRpdPercent}%.`
        : `Duplicate precision RPD ${roundNum(rpd, 2)}% exceeds limit <= ${criteria.maxRpdPercent}%.`,
      { absDiff, rpd }
    );
  }

  // ---- MODE 3: CRM / LCS / CONTROL SAMPLE (RECOVERY %) ----
  if (mode === 'crm' || mode === 'recovery') {
    const measured = sample.measuredValue;
    const ref = sample.referenceValue;
    if (measured === null || measured === undefined || ref === null || ref === undefined) {
      return finalize('NOT EVALUATED', 'Both Measured Value and Reference/Certified Value are required.', {});
    }
    if (ref === 0) {
      return finalize('NOT EVALUATED', 'Reference value cannot be zero for recovery calculation.', {});
    }
    const convMeasured = convertUnitValue(measured, sample.unit, criteria.unit);
    const convRef = convertUnitValue(ref, sample.referenceUnit || sample.unit, criteria.unit);
    if (!convMeasured.compatible || !convRef.compatible) {
      return finalize('NOT EVALUATED', 'Unit incompatibility between measured value, reference value, and criteria.', {});
    }

    const expiry = sample.crmExpiryDate || criteria.crmExpiryDate;
    const isExpired = Boolean(mode === 'crm' && expiry && sample.analysisDate && expiry < sample.analysisDate);
    const recovery = (convMeasured.value / convRef.value) * 100;

    if (isExpired) {
      return finalize(
        'FAIL',
        `CRM expired before analysis date (Expiry: ${expiry}, Analysis: ${sample.analysisDate}). Recovery: ${roundNum(recovery, 2)}%.`,
        { rec: recovery, extra: { crmExpired: 'yes' } }
      );
    }

    // Optional certified uncertainty band check
    if (
      mode === 'crm' &&
      criteria.useCertifiedUncertainty &&
      sample.certifiedUncertainty !== null &&
      sample.certifiedUncertainty !== undefined &&
      sample.certifiedUncertainty > 0
    ) {
      const diff = Math.abs(convMeasured.value - convRef.value);
      if (diff <= sample.certifiedUncertainty) {
        return finalize(
          'PASS',
          `Measured value within certified uncertainty (±${sample.certifiedUncertainty} ${criteria.unit}). Recovery: ${roundNum(recovery, 2)}%.`,
          { absDiff: diff, rec: recovery }
        );
      }
    }

    const minR = criteria.recoveryMinPercent;
    const maxR = criteria.recoveryMaxPercent;
    if (minR === undefined && maxR === undefined) {
      return finalize('NOT EVALUATED', 'Recovery acceptance range is not configured.', { rec: recovery });
    }
    const belowMin = minR !== undefined && recovery < minR;
    const aboveMax = maxR !== undefined && recovery > maxR;
    if (belowMin || aboveMax) {
      return finalize(
        'FAIL',
        `Recovery ${roundNum(recovery, 2)}% is outside configured acceptance range (${minR ?? '-'}% – ${maxR ?? '-'}%).`,
        { rec: recovery }
      );
    }
    const warnLow =
      criteria.warningRecoveryMinPercent !== undefined && recovery < criteria.warningRecoveryMinPercent;
    const warnHigh =
      criteria.warningRecoveryMaxPercent !== undefined && recovery > criteria.warningRecoveryMaxPercent;
    if (warnLow || warnHigh) {
      return finalize(
        'WARNING',
        `Recovery ${roundNum(recovery, 2)}% is inside acceptance range but within warning band.`,
        { rec: recovery }
      );
    }
    return finalize(
      'PASS',
      `Recovery ${roundNum(recovery, 2)}% meets configured range (${minR ?? '-'}% – ${maxR ?? '-'}%).`,
      { rec: recovery }
    );
  }

  // ---- MODE 4: SPIKE RECOVERY / MATRIX SPIKE ----
  if (mode === 'spike') {
    const orig = sample.originalSampleValue;
    const spiked = sample.spikedSampleValue;
    const added = sample.addedConcentration;
    if (
      orig === null || orig === undefined ||
      spiked === null || spiked === undefined ||
      added === null || added === undefined
    ) {
      return finalize(
        'NOT EVALUATED',
        'Original sample result, spiked sample result, and added concentration are all required.',
        {}
      );
    }
    if (added === 0) {
      return finalize('NOT EVALUATED', 'Added standard concentration cannot be zero.', {});
    }
    const convOrig = convertUnitValue(orig, sample.unit, criteria.unit);
    const convSpiked = convertUnitValue(spiked, sample.unit, criteria.unit);
    const convAdded = convertUnitValue(added, sample.addedConcentrationUnit || sample.unit, criteria.unit);
    if (!convOrig.compatible || !convSpiked.compatible || !convAdded.compatible) {
      return finalize('NOT EVALUATED', 'Unit mismatch in spike recovery inputs vs acceptance criteria.', {});
    }
    const dilution = sample.dilutionFactor && sample.dilutionFactor > 0 ? sample.dilutionFactor : 1;
    const recovery = (((convSpiked.value - convOrig.value) * dilution) / convAdded.value) * 100;
    const minR = criteria.recoveryMinPercent;
    const maxR = criteria.recoveryMaxPercent;
    if (minR === undefined && maxR === undefined) {
      return finalize('NOT EVALUATED', 'Spike recovery acceptance range is not configured.', { rec: recovery });
    }
    const pass = (minR === undefined || recovery >= minR) && (maxR === undefined || recovery <= maxR);
    return finalize(
      pass ? 'PASS' : 'FAIL',
      pass
        ? `Spike recovery ${roundNum(recovery, 2)}% (dilution ×${dilution}) meets range (${minR ?? '-'}% – ${maxR ?? '-'}%).`
        : `Spike recovery ${roundNum(recovery, 2)}% (dilution ×${dilution}) is outside range (${minR ?? '-'}% – ${maxR ?? '-'}%).`,
      { rec: recovery, extra: { dilutionFactor: dilution } }
    );
  }

  // ---- MODE 5: GENERIC RANGE ----
  if (sample.measuredValue === null || sample.measuredValue === undefined) {
    return finalize('NOT EVALUATED', 'Measured value is required.', {});
  }
  const conv = convertUnitValue(sample.measuredValue, sample.unit, criteria.unit);
  if (!conv.compatible) {
    return finalize('NOT EVALUATED', conv.note || 'Unit mismatch.', {});
  }
  if (criteria.minValue === undefined && criteria.maxValue === undefined) {
    return finalize('NOT EVALUATED', 'Min/Max control limits are not configured.', {});
  }
  const pass =
    (criteria.minValue === undefined || conv.value >= criteria.minValue) &&
    (criteria.maxValue === undefined || conv.value <= criteria.maxValue);
  return finalize(
    pass ? 'PASS' : 'FAIL',
    pass
      ? `Value ${roundNum(conv.value, 4)} ${criteria.unit} is within configured range.`
      : `Value ${roundNum(conv.value, 4)} ${criteria.unit} is outside configured range (${criteria.minValue ?? '-'} – ${criteria.maxValue ?? '-'}).`,
    {}
  );
}

// ============================================================
// STATISTICAL CONTROL CHARTS (LEVEY-JENNINGS / SHEWHART)
// ============================================================
export function computeSampleMeanAndSd(values: readonly number[]): {
  count: number;
  mean: number | null;
  sd: number | null;
} {
  const valid = values.filter((v) => Number.isFinite(v));
  const count = valid.length;
  if (count === 0) return { count: 0, mean: null, sd: null };
  const mean = valid.reduce((sum, v) => sum + v, 0) / count;
  if (count < 2) return { count, mean, sd: null };
  const variance = valid.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / (count - 1);
  return { count, mean, sd: Math.sqrt(variance) };
}

export function extractChartMetricValue(
  sample: QcSampleRecord,
  metricMode: QcControlChartConfig['metricMode']
): number | null {
  if (metricMode === 'recovery') {
    return sample.recoveryPercent !== null && sample.recoveryPercent !== undefined
      ? Number(sample.recoveryPercent)
      : null;
  }
  if (metricMode === 'rpd') {
    return sample.rpdPercent !== null && sample.rpdPercent !== undefined
      ? Number(sample.rpdPercent)
      : null;
  }
  return sample.measuredValue !== null && sample.measuredValue !== undefined
    ? Number(sample.measuredValue)
    : null;
}

export interface EvaluatedControlChart {
  insufficientData: boolean;
  message: string;
  count: number;
  mean: number | null;
  sd: number | null;
  warningUpper: number | null;
  warningLower: number | null;
  actionUpper: number | null;
  actionLower: number | null;
  points: QcChartPointEvaluation[];
  outOfControlCount: number;
  warningCount: number;
  shiftCount: number;
  trendCount: number;
}

export function evaluateControlChartSeries(
  samples: readonly QcSampleRecord[],
  config: Pick<
    QcControlChartConfig,
    'metricMode' | 'mean' | 'sd' | 'warningUpper' | 'warningLower' | 'actionUpper' | 'actionLower' | 'rules'
  >,
  useApprovedLimitsOnly: boolean
): EvaluatedControlChart {
  const ordered = [...samples]
    .sort((a, b) =>
      `${a.analysisDate}T${a.analysisTime || '00:00'}`.localeCompare(
        `${b.analysisDate}T${b.analysisTime || '00:00'}`
      )
    )
    .map((s) => ({ sample: s, value: extractChartMetricValue(s, config.metricMode) }))
    .filter((x): x is { sample: QcSampleRecord; value: number } => x.value !== null && Number.isFinite(x.value));

  const minReq = Math.max(config.rules.minBaselinePoints || 5, 2);

  const hasConfiguredLimits =
    config.mean !== null &&
    config.mean !== undefined &&
    config.sd !== null &&
    config.sd !== undefined;

  let mean: number | null = config.mean ?? null;
  let sd: number | null = config.sd ?? null;

  if (!useApprovedLimitsOnly && !hasConfiguredLimits) {
    const stats = computeSampleMeanAndSd(ordered.map((x) => x.value));
    mean = stats.mean;
    sd = stats.sd;
  }

  if (!hasConfiguredLimits && ordered.length < minReq) {
    return {
      insufficientData: true,
      message: `Insufficient historical QC data (${ordered.length}/${minReq} required data points). No synthetic points are generated.`,
      count: ordered.length,
      mean,
      sd,
      warningUpper: null,
      warningLower: null,
      actionUpper: null,
      actionLower: null,
      points: ordered.map((x) => ({
        qcSampleId: x.sample.id,
        qcId: x.sample.qcId,
        analysisDate: x.sample.analysisDate,
        value: roundNum(x.value, 4),
        zScore: null,
        flags: [],
        severity: 'ok',
      })),
      outOfControlCount: 0,
      warningCount: 0,
      shiftCount: 0,
      trendCount: 0,
    };
  }

  if (mean === null || sd === null) {
    return {
      insufficientData: true,
      message: 'Control limits are not yet established from an approved QC dataset.',
      count: ordered.length,
      mean,
      sd,
      warningUpper: null,
      warningLower: null,
      actionUpper: null,
      actionLower: null,
      points: [],
      outOfControlCount: 0,
      warningCount: 0,
      shiftCount: 0,
      trendCount: 0,
    };
  }

  const wMult = config.rules.warningSdMultiplier || 2;
  const aMult = config.rules.actionSdMultiplier || 3;
  const warningUpper = config.warningUpper ?? mean + wMult * sd;
  const warningLower = config.warningLower ?? mean - wMult * sd;
  const actionUpper = config.actionUpper ?? mean + aMult * sd;
  const actionLower = config.actionLower ?? mean - aMult * sd;

  let outOfControlCount = 0;
  let warningCount = 0;
  let shiftCount = 0;
  let trendCount = 0;

  const shiftN = Math.max(config.rules.shiftConsecutiveCount || 7, 3);
  const trendN = Math.max(config.rules.trendConsecutiveCount || 6, 3);

  const points: QcChartPointEvaluation[] = ordered.map((item, idx) => {
    const v = item.value;
    const zScore = sd > 0 ? roundNum((v - mean!) / sd, 2) : 0;
    const flags: string[] = [];
    let severity: QcChartPointEvaluation['severity'] = 'ok';

    if (config.rules.enable3SdAction && (v > actionUpper || v < actionLower)) {
      flags.push(`Beyond ±${aMult}SD Action Limit`);
      severity = 'action';
      outOfControlCount++;
    } else if (config.rules.enable2SdWarning && (v > warningUpper || v < warningLower)) {
      flags.push(`Beyond ±${wMult}SD Warning Limit`);
      severity = 'warning';
      warningCount++;
    }

    // Shift detection: N consecutive points strictly above or below mean
    if (config.rules.enableShiftRule && idx >= shiftN - 1) {
      const windowVals = ordered.slice(idx - shiftN + 1, idx + 1).map((x) => x.value);
      const allAbove = windowVals.every((w) => w > mean!);
      const allBelow = windowVals.every((w) => w < mean!);
      if (allAbove || allBelow) {
        flags.push(`Shift (${shiftN} pts ${allAbove ? 'above' : 'below'} mean)`);
        if (severity === 'ok') severity = 'shift';
        shiftCount++;
      }
    }

    // Trend detection: N consecutive strictly increasing or decreasing points
    if (config.rules.enableTrendRule && idx >= trendN - 1) {
      const windowVals = ordered.slice(idx - trendN + 1, idx + 1).map((x) => x.value);
      let inc = true;
      let dec = true;
      for (let i = 1; i < windowVals.length; i++) {
        if (windowVals[i] <= windowVals[i - 1]) inc = false;
        if (windowVals[i] >= windowVals[i - 1]) dec = false;
      }
      if (inc || dec) {
        flags.push(`Trend (${trendN} pts ${inc ? 'increasing' : 'decreasing'})`);
        if (severity === 'ok') severity = 'trend';
        trendCount++;
      }
    }

    return {
      qcSampleId: item.sample.id,
      qcId: item.sample.qcId,
      analysisDate: item.sample.analysisDate,
      value: roundNum(v, 4),
      zScore,
      flags,
      severity,
    };
  });

  return {
    insufficientData: false,
    message:
      outOfControlCount > 0
        ? `${outOfControlCount} out-of-control point(s) detected.`
        : 'Control chart active from live QC dataset.',
    count: ordered.length,
    mean: roundNum(mean, 4),
    sd: roundNum(sd, 4),
    warningUpper: roundNum(warningUpper, 4),
    warningLower: roundNum(warningLower, 4),
    actionUpper: roundNum(actionUpper, 4),
    actionLower: roundNum(actionLower, 4),
    points,
    outOfControlCount,
    warningCount,
    shiftCount,
    trendCount,
  };
}

// ============================================================
// PROFICIENCY TESTING (Z-SCORE)
// ============================================================
export function calculatePtZScore(
  labResult: number | null | undefined,
  assignedValue: number | null | undefined,
  proficiencySd: number | null | undefined,
  satisfactoryLimit = 2,
  questionableLimit = 3
): { zScore: number | null; evaluation: QcProficiencyTestRecord['evaluation'] } {
  if (
    labResult === null || labResult === undefined ||
    assignedValue === null || assignedValue === undefined ||
    proficiencySd === null || proficiencySd === undefined
  ) {
    return { zScore: null, evaluation: 'Pending' };
  }
  if (proficiencySd <= 0) {
    return { zScore: null, evaluation: 'Not Evaluated' };
  }
  const z = (labResult - assignedValue) / proficiencySd;
  const absZ = Math.abs(z);
  const rounded = roundNum(z, 2);
  if (absZ <= satisfactoryLimit) return { zScore: rounded, evaluation: 'Satisfactory' };
  if (absZ <= questionableLimit) return { zScore: rounded, evaluation: 'Questionable' };
  return { zScore: rounded, evaluation: 'Unsatisfactory' };
}

// ============================================================
// COA / ANALYTICAL RESULT QC HOLD IMPACT ASSESSMENT
// ============================================================
export interface QcHoldImpact {
  isHeld: boolean;
  blockingBatches: QcBatchRecord[];
  reasons: string[];
}

/**
 * Checks whether any active On-Hold / QC Failed batch impacts a specific sample.
 * Strictly honors each batch's configured holdScope and affectedSampleIds so unrelated
 * samples across the laboratory are NEVER held automatically.
 */
export function getActiveQcHoldImpactForSample(
  sample: {
    samplingPointId?: string;
    sampleId?: string;
    methods?: string[];
    instrumentIds?: string[];
  },
  qcBatches: readonly QcBatchRecord[],
  qcSettings?: QcOrgSettings | null
): QcHoldImpact {
  if (qcSettings && !qcSettings.blockCoaOnActiveQcHold) {
    return { isHeld: false, blockingBatches: [], reasons: [] };
  }

  const activeHoldBatches = qcBatches.filter(
    (b) => b.status === 'On Hold' || b.status === 'QC Failed' || b.releaseStatus === 'On Hold'
  );
  if (activeHoldBatches.length === 0) {
    return { isHeld: false, blockingBatches: [], reasons: [] };
  }

  const normMethods = (sample.methods || []).map((m) => m.trim().toLowerCase()).filter(Boolean);
  const normInstruments = (sample.instrumentIds || []).filter(Boolean);
  const blocking: QcBatchRecord[] = [];
  const reasons: string[] = [];

  for (const batch of activeHoldBatches) {
    // Explicit impact assessment list takes highest precedence when present
    if (batch.affectedSampleIds && batch.affectedSampleIds.length > 0) {
      const hitSample =
        (sample.sampleId && batch.affectedSampleIds.includes(sample.sampleId)) ||
        (sample.samplingPointId && batch.associatedSamplingPointIds.includes(sample.samplingPointId));
      if (hitSample) {
        blocking.push(batch);
        reasons.push(`Batch ${batch.batchNo} (${batch.status}) lists sample ${sample.sampleId || sample.samplingPointId} as affected.`);
      }
      continue;
    }

    const scope = batch.holdScope || 'batch';
    const inBatch =
      (sample.samplingPointId && batch.associatedSamplingPointIds.includes(sample.samplingPointId)) ||
      (sample.sampleId && batch.associatedSampleIds.includes(sample.sampleId));
    const methodMatch =
      Boolean(batch.method) && normMethods.includes(batch.method.trim().toLowerCase());
    const instrumentMatch =
      Boolean(batch.instrumentId) && normInstruments.includes(batch.instrumentId!);

    let impacted = false;
    if (scope === 'batch') impacted = Boolean(inBatch);
    else if (scope === 'method') impacted = methodMatch || Boolean(inBatch);
    else if (scope === 'instrument') impacted = instrumentMatch || Boolean(inBatch);
    else if (scope === 'method_and_instrument') {
      impacted = (methodMatch && instrumentMatch) || Boolean(inBatch);
    }

    if (impacted) {
      blocking.push(batch);
      reasons.push(
        `Batch ${batch.batchNo} (${batch.status}, scope: ${scope.replace(/_/g, ' ')}) affects ${batch.parameterName}${batch.method ? ` / ${batch.method}` : ''}.`
      );
    }
  }

  return {
    isHeld: blocking.length > 0,
    blockingBatches: blocking,
    reasons,
  };
}

// ============================================================
// BADGE STYLE HELPERS
// ============================================================
export function getQcEvalBadgeClasses(status: QcEvaluationStatus): string {
  switch (status) {
    case 'PASS':
      return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300';
    case 'WARNING':
      return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300';
    case 'FAIL':
      return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300';
    case 'PENDING REVIEW':
      return 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300';
    default:
      return 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';
  }
}

export function getQcBatchBadgeClasses(status: QcBatchStatus): string {
  switch (status) {
    case 'QC Passed':
    case 'Released':
      return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300';
    case 'Closed':
      return 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';
    case 'QC Failed':
    case 'On Hold':
      return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300';
    case 'Awaiting QC Evaluation':
      return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300';
    case 'In Progress':
      return 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300';
    default:
      return 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';
  }
}

export function getQcWorkflowBadgeClasses(status: QcWorkflowStatus): string {
  switch (status) {
    case 'Approved':
      return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300';
    case 'Reviewed':
      return 'bg-teal-50 dark:bg-teal-500/15 border-teal-200 dark:border-teal-500/30 text-teal-700 dark:text-teal-300';
    case 'Submitted':
    case 'Under Review':
      return 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300';
    case 'Revision Required':
      return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300';
    case 'Rejected':
      return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300';
    default:
      return 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';
  }
}
