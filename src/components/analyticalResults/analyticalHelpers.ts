import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AnalyticalWorkflowStatus,
  EquipmentRecord,
  LabMonitoringCategory,
  PointParameter,
  ResultApprovalStatus,
  ResultRawAttachment,
  ResultReviewStatus,
  SampleReceivingRecord,
  SampleType,
  SamplingPointGroup,
  SpecEvaluationStatus,
  SpecificationRule,
  TestRequestRecord,
} from '../../types';
import {
  DEFAULT_ORGANIZATION_ID,
  getActivePreviewPermissions,
  hasNavPermission,
  loadLocalTenantNavProfile,
} from '../../config/navigationConfig';
import { getTodayDateStr } from '../../utils/operations';

export interface FlattenedAnalyticalResult {
  resultId: string;
  samplingPointGroup: SamplingPointGroup;
  paramIndex: number;
  param: PointParameter;

  // Core display fields
  sampleId: string;
  sampleType: SampleType | string;
  customer: string;
  samplingPoint: string;
  site: string; // wellOrUnit / originFacility
  testRequestNo: string;
  category: LabMonitoringCategory;
  parameterName: string;
  method: string;
  methodRevision: string;
  rawValue: number | null;
  numericValue: number | null;
  textValue: string;
  decimalPrecision?: number;
  lod?: string;
  loq?: string;
  displayValue: string;
  unit: string;
  analyst: string;
  testDate: string; // analysisDate || sampleDate
  testTime: string;

  // Linked entities (no duplicates)
  linkedSampleReceiving?: SampleReceivingRecord;
  linkedTestRequest?: TestRequestRecord;
  linkedInstrument?: EquipmentRecord;
  calibrationStatusAtTest?: string;

  // Specification evaluation
  matchedRule?: SpecificationRule;
  specText: string;
  evaluation: SpecEvaluationStatus;
  evaluationReason: string;

  // Governance status
  workflowStatus: AnalyticalWorkflowStatus;
  reviewStatus: ResultReviewStatus;
  approvalStatus: ResultApprovalStatus;
  version: number;
  isRevised: boolean;
}

export interface AnalyticalResultPermissions {
  canView: boolean;
  canSubmit: boolean;
  canReview: boolean;
  canApprove: boolean;
  canRevise: boolean;
  canAttach: boolean;
  canManageSpecs: boolean;
  roleId: string;
}

export function getAnalyticalResultPermissions(
  organizationId: string = DEFAULT_ORGANIZATION_ID
): AnalyticalResultPermissions {
  const profile = loadLocalTenantNavProfile(organizationId);
  const perms = getActivePreviewPermissions(profile);
  return {
    canView: hasNavPermission(perms, 'lims.results.view'),
    canSubmit: hasNavPermission(perms, 'lims.results.submit'),
    canReview: hasNavPermission(perms, 'lims.results.review'),
    canApprove: hasNavPermission(perms, 'lims.results.approve'),
    canRevise: hasNavPermission(perms, 'lims.results.revise'),
    canAttach: hasNavPermission(perms, 'lims.results.attach'),
    canManageSpecs: hasNavPermission(perms, 'lims.results.spec.manage'),
    roleId: profile?.previewRoleId || 'platform_admin',
  };
}

export function buildStableResultId(spId: string, param: PointParameter, idx: number): string {
  if (param.resultId) return param.resultId;
  const safeParam = param.id
    ? param.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 14)
    : `P${idx + 1}`;
  return `RES-${spId}-${safeParam}`;
}

export function formatSpecRuleText(rule: SpecificationRule): string {
  if (rule.ruleType === 'text') {
    return rule.textSpec ? `Exact: "${rule.textSpec}"` : 'Text Spec';
  }
  if (rule.ruleType === 'exact') {
    return rule.exactValue !== undefined ? `= ${rule.exactValue} ${rule.unit}` : 'Exact Value';
  }
  const minPart =
    rule.minLimit !== undefined
      ? `${rule.minInclusive ? '>=' : '>'} ${rule.minLimit}`
      : '';
  const maxPart =
    rule.maxLimit !== undefined
      ? `${rule.maxInclusive ? '<=' : '<'} ${rule.maxLimit}`
      : '';
  if (minPart && maxPart) return `${minPart} & ${maxPart} ${rule.unit}`.trim();
  if (minPart) return `${minPart} ${rule.unit}`.trim();
  if (maxPart) return `${maxPart} ${rule.unit}`.trim();
  return 'Unbounded';
}

export function formatFallbackSpecText(param: PointParameter): string {
  if (param.minSpec !== undefined && param.maxSpec !== undefined) {
    return `${param.minSpec} – ${param.maxSpec} ${param.unit}`.trim();
  }
  if (param.minSpec !== undefined) return `>= ${param.minSpec} ${param.unit}`.trim();
  if (param.maxSpec !== undefined) return `<= ${param.maxSpec} ${param.unit}`.trim();
  return 'Not configured';
}

/**
 * Finds the best active SpecificationRule for a parameter based on name, sample type,
 * category, and effectiveDate <= testDate.
 */
export function findMatchingSpecRule(
  paramName: string,
  sampleType: string,
  category: LabMonitoringCategory,
  testDate: string,
  rules: readonly SpecificationRule[],
  explicitRuleId?: string,
  siteId?: string,
  customer?: string
): SpecificationRule | undefined {
  if (explicitRuleId) {
    const exact = rules.find((r) => r.id === explicitRuleId && r.active);
    if (exact) return exact;
  }

  const normalizedParam = paramName.trim().toLowerCase();
  const normSite = (siteId || '').trim().toLowerCase();
  const normCustomer = (customer || '').trim().toLowerCase();

  const candidates = rules.filter((r) => {
    if (!r.active) return false;
    if (r.parameterName.trim().toLowerCase() !== normalizedParam) return false;
    if (r.effectiveDate && testDate && r.effectiveDate > testDate) return false;
    if (r.sampleType && r.sampleType !== 'ALL' && r.sampleType !== sampleType) return false;
    if (r.category && r.category !== 'ALL' && r.category !== category) return false;
    if (r.siteId && r.siteId !== 'ALL' && r.siteId !== 'default-site' && normSite && r.siteId.trim().toLowerCase() !== normSite) return false;
    if (r.customer && r.customer.trim() && r.customer.trim().toLowerCase() !== normCustomer) return false;
    return true;
  });

  if (candidates.length === 0) return undefined;

  // Prefer most specific rule (customer > site > sampleType > category), then latest effectiveDate
  return candidates.sort((a, b) => {
    const score = (r: SpecificationRule) =>
      (r.customer && r.customer.trim() ? 8 : 0) +
      (r.siteId && r.siteId !== 'ALL' && r.siteId !== 'default-site' ? 4 : 0) +
      (r.sampleType && r.sampleType !== 'ALL' ? 2 : 0) +
      (r.category && r.category !== 'ALL' ? 1 : 0);
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return (b.effectiveDate || '').localeCompare(a.effectiveDate || '');
  })[0];
}

export function generateSignatureRef(prefix: 'SUB' | 'REV' | 'APR' | 'COA'): string {
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `SIG-${prefix}-${new Date().getFullYear()}-${hex}`;
}

export function deriveWorkflowStatus(
  param: PointParameter,
  reviewStatus: ResultReviewStatus,
  approvalStatus: ResultApprovalStatus
): AnalyticalWorkflowStatus {
  if (approvalStatus === 'Approved') return 'Approved';
  if (approvalStatus === 'Rejected') return 'Rejected';
  if (param.workflowStatus) {
    // Keep synchronized if legacy fields were updated externally
    if (reviewStatus === 'Pending Review' && param.workflowStatus === 'Draft') return 'Submitted';
    if (approvalStatus === 'Pending Approval' && param.workflowStatus === 'Draft') return 'Awaiting Final Approval';
    return param.workflowStatus;
  }
  if (approvalStatus === 'Pending Approval') return 'Awaiting Final Approval';
  if (reviewStatus === 'Returned for Revision') return 'Revision Required';
  if (reviewStatus === 'Reviewed') return 'Technically Approved';
  if (reviewStatus === 'Pending Review') return 'Submitted';
  return 'Draft';
}

/**
 * Dynamically evaluates a result value against either a configurable SpecificationRule
 * or fallback minSpec/maxSpec limits on the parameter. Never uses hardcoded limits
 * and never auto-approves results.
 */
export function evaluateParameterSpec(
  param: PointParameter,
  rule?: SpecificationRule
): { evaluation: SpecEvaluationStatus; reason: string; specText: string } {
  if (param.notAnalyzed || param.status === 'Not Analyzed') {
    return {
      evaluation: 'NOT EVALUATED',
      reason: 'Result not yet analyzed.',
      specText: rule ? formatSpecRuleText(rule) : formatFallbackSpecText(param),
    };
  }

  if (rule) {
    const specText = formatSpecRuleText(rule);

    // Text / qualitative specification
    if (rule.ruleType === 'text') {
      const actualText = (param.textValue ?? (param.value !== null ? String(param.value) : '')).trim();
      if (!actualText) {
        return { evaluation: 'NOT EVALUATED', reason: 'No text result provided.', specText };
      }
      if (!rule.textSpec) {
        return { evaluation: 'NOT EVALUATED', reason: 'Specification text is empty.', specText };
      }
      const match = actualText.toLowerCase() === rule.textSpec.trim().toLowerCase();
      return {
        evaluation: match ? 'PASS' : 'FAIL',
        reason: match
          ? `Matches qualitative specification (${rule.revision}).`
          : `Expected "${rule.textSpec}" (${rule.revision}), got "${actualText}".`,
        specText,
      };
    }

    // Unit compatibility check for numeric rules
    const ruleUnit = (rule.unit || '').trim().toLowerCase();
    const paramUnit = (param.unit || '').trim().toLowerCase();
    if (ruleUnit && ruleUnit !== '-' && paramUnit && paramUnit !== '-' && ruleUnit !== paramUnit) {
      return {
        evaluation: 'NOT EVALUATED',
        reason: `Unit mismatch: rule uses "${rule.unit}", result uses "${param.unit}".`,
        specText,
      };
    }

    if (param.value === null || param.value === undefined || Number.isNaN(Number(param.value))) {
      return { evaluation: 'NOT EVALUATED', reason: 'No numeric result value.', specText };
    }

    const v = Number(param.value);

    // Exact numeric value rule
    if (rule.ruleType === 'exact') {
      if (rule.exactValue === undefined) {
        return { evaluation: 'NOT EVALUATED', reason: 'Exact value limit not defined.', specText };
      }
      const match = v === rule.exactValue;
      return {
        evaluation: match ? 'PASS' : 'FAIL',
        reason: match
          ? `Matches exact value ${rule.exactValue} (${rule.revision}).`
          : `Expected = ${rule.exactValue}, got ${v} (${rule.revision}).`,
        specText,
      };
    }

    // Range rule with inclusive/exclusive boundaries
    if (rule.minLimit !== undefined) {
      const belowMin = rule.minInclusive ? v < rule.minLimit : v <= rule.minLimit;
      if (belowMin) {
        return {
          evaluation: 'FAIL',
          reason: `Below minimum limit (${rule.minInclusive ? '>=' : '>'} ${rule.minLimit}, ${rule.revision}).`,
          specText,
        };
      }
    }
    if (rule.maxLimit !== undefined) {
      const aboveMax = rule.maxInclusive ? v > rule.maxLimit : v >= rule.maxLimit;
      if (aboveMax) {
        return {
          evaluation: 'FAIL',
          reason: `Above maximum limit (${rule.maxInclusive ? '<=' : '<'} ${rule.maxLimit}, ${rule.revision}).`,
          specText,
        };
      }
    }

    // Optional configurable warning margin band inside limits
    if (rule.warningMarginPercent && rule.warningMarginPercent > 0) {
      const margin = rule.warningMarginPercent / 100;
      if (rule.minLimit !== undefined && rule.maxLimit !== undefined) {
        const span = rule.maxLimit - rule.minLimit;
        if (span > 0) {
          const band = span * margin;
          if (v <= rule.minLimit + band || v >= rule.maxLimit - band) {
            return {
              evaluation: 'WARNING',
              reason: `Within ${rule.warningMarginPercent}% warning margin of specification (${rule.revision}).`,
              specText,
            };
          }
        }
      } else if (rule.maxLimit !== undefined && rule.maxLimit > 0) {
        if (v >= rule.maxLimit * (1 - margin)) {
          return {
            evaluation: 'WARNING',
            reason: `Within ${rule.warningMarginPercent}% warning margin of max limit (${rule.revision}).`,
            specText,
          };
        }
      } else if (rule.minLimit !== undefined && rule.minLimit > 0) {
        if (v <= rule.minLimit * (1 + margin)) {
          return {
            evaluation: 'WARNING',
            reason: `Within ${rule.warningMarginPercent}% warning margin of min limit (${rule.revision}).`,
            specText,
          };
        }
      }
    }

    if (rule.minLimit === undefined && rule.maxLimit === undefined) {
      return { evaluation: 'NOT EVALUATED', reason: 'No bounds configured on rule.', specText };
    }

    return {
      evaluation: 'PASS',
      reason: `Within configured specification (${rule.revision}).`,
      specText,
    };
  }

  // Fallback to existing parameter-level minSpec / maxSpec (from Testing & Analysis)
  const specText = formatFallbackSpecText(param);
  if (param.minSpec === undefined && param.maxSpec === undefined) {
    return {
      evaluation: 'NOT EVALUATED',
      reason: 'No specification rule or limit configured.',
      specText,
    };
  }
  if (param.value === null || param.value === undefined || Number.isNaN(Number(param.value))) {
    return { evaluation: 'NOT EVALUATED', reason: 'No numeric result value.', specText };
  }
  const v = Number(param.value);
  if (param.minSpec !== undefined && v < param.minSpec) {
    return { evaluation: 'FAIL', reason: `Below parameter min limit (${param.minSpec}).`, specText };
  }
  if (param.maxSpec !== undefined && v > param.maxSpec) {
    return { evaluation: 'FAIL', reason: `Above parameter max limit (${param.maxSpec}).`, specText };
  }
  if (param.status === 'Warning') {
    return { evaluation: 'WARNING', reason: 'Flagged as Warning in Testing & Analysis.', specText };
  }
  return { evaluation: 'PASS', reason: 'Within parameter specification limits.', specText };
}

/**
 * Derives centralized Analytical Results directly from existing samplingPoints
 * without duplicating result records in a separate database table.
 */
export function flattenSamplingPointsToResults(
  samplingPoints: readonly SamplingPointGroup[],
  specRules: readonly SpecificationRule[],
  sampleReceivings: readonly SampleReceivingRecord[],
  testRequests: readonly TestRequestRecord[],
  equipment: readonly EquipmentRecord[]
): FlattenedAnalyticalResult[] {
  const results: FlattenedAnalyticalResult[] = [];

  for (const sp of samplingPoints) {
    const linkedSR = sampleReceivings.find(
      (sr) =>
        sr.linkedSamplingPointId === sp.id ||
        (sp.sampleId && sr.sampleId.toLowerCase() === sp.sampleId.toLowerCase())
    );
    const linkedTR = linkedSR
      ? testRequests.find((tr) => tr.sampleReceivingId === linkedSR.id)
      : testRequests.find(
          (tr) => sp.sampleId && tr.sampleId.toLowerCase() === sp.sampleId.toLowerCase()
        );

    const testDate = sp.analysisDate || sp.sampleDate || '';
    const testTime = sp.analysisTime || sp.sampleTime || '';
    const sampleType = sp.sampleType || sp.category;
    const customer = sp.requester || linkedTR?.requesterName || linkedSR?.submittedBy || linkedSR?.originFacility || '-';
    const site = sp.wellOrUnit || linkedSR?.originFacility || '-';

    sp.parameters.forEach((param, idx) => {
      const resultId = buildStableResultId(sp.id, param, idx);
      const matchedRule = findMatchingSpecRule(
        param.name,
        String(sampleType),
        sp.category,
        testDate,
        specRules,
        param.specRuleId,
        site,
        customer
      );
      const evalResult = evaluateParameterSpec(param, matchedRule);

      const linkedInstrument = param.instrumentId
        ? equipment.find((eq) => eq.id === param.instrumentId)
        : undefined;

      const explicitTR = param.linkedTestRequestId
        ? testRequests.find((tr) => tr.id === param.linkedTestRequestId)
        : linkedTR;

      // Derive review & approval status respecting legacy SamplingPointGroup approvals if unset
      let reviewStatus: ResultReviewStatus = param.reviewStatus || 'Draft';
      let approvalStatus: ResultApprovalStatus = param.approvalStatus || 'Not Submitted';

      if (!param.reviewStatus && sp.approvals?.workflowStatus) {
        if (sp.approvals.workflowStatus === 'Pending Review') reviewStatus = 'Pending Review';
        else if (sp.approvals.workflowStatus === 'Pending Approval') {
          reviewStatus = 'Reviewed';
          approvalStatus = param.approvalStatus || 'Pending Approval';
        } else if (sp.approvals.workflowStatus === 'Approved') {
          reviewStatus = 'Reviewed';
          approvalStatus = param.approvalStatus || 'Approved';
        }
      }

      const workflowStatus = deriveWorkflowStatus(param, reviewStatus, approvalStatus);

      const numericVal =
        param.notAnalyzed || param.value === null || param.value === undefined
          ? null
          : Number(param.value);

      const displayValue = param.textValue?.trim()
        ? param.textValue.trim()
        : numericVal === null || Number.isNaN(numericVal)
        ? 'N/A'
        : param.decimalPrecision !== undefined
        ? numericVal.toFixed(Math.min(Math.max(param.decimalPrecision, 0), 8))
        : String(numericVal);

      const version = param.version ?? 1;
      const isRevised = version > 1 || Boolean(param.revisions && param.revisions.length > 0);

      results.push({
        resultId,
        samplingPointGroup: sp,
        paramIndex: idx,
        param,
        sampleId: sp.sampleId || sp.id,
        sampleType,
        customer,
        samplingPoint: sp.samplingPoint,
        site,
        testRequestNo: param.linkedTestRequestNo || explicitTR?.requestNo || '-',
        category: sp.category,
        parameterName: param.name,
        method: param.method || '-',
        methodRevision: param.methodRevision || '-',
        rawValue: param.rawValue ?? null,
        numericValue: numericVal,
        textValue: param.textValue || '',
        decimalPrecision: param.decimalPrecision,
        lod: param.lod,
        loq: param.loq,
        displayValue,
        unit: param.unit || '-',
        analyst: sp.testedBy || '-',
        testDate,
        testTime,
        linkedSampleReceiving: linkedSR,
        linkedTestRequest: explicitTR,
        linkedInstrument,
        calibrationStatusAtTest: param.calibrationStatusAtTest || linkedInstrument?.calibrationStatus,
        matchedRule,
        specText: evalResult.specText,
        evaluation: evalResult.evaluation,
        evaluationReason: evalResult.reason,
        workflowStatus,
        reviewStatus,
        approvalStatus,
        version,
        isRevised,
      });
    });
  }

  return results.sort((a, b) =>
    `${b.testDate}T${b.testTime}`.localeCompare(`${a.testDate}T${a.testTime}`)
  );
}

export function getEvaluationBadgeClasses(evaluation: SpecEvaluationStatus): string {
  switch (evaluation) {
    case 'PASS':
      return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300';
    case 'FAIL':
      return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300';
    case 'WARNING':
      return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300';
    default:
      return 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';
  }
}

export function getReviewBadgeClasses(status: ResultReviewStatus): string {
  switch (status) {
    case 'Reviewed':
      return 'bg-teal-50 dark:bg-teal-500/15 border-teal-200 dark:border-teal-500/30 text-teal-700 dark:text-teal-300';
    case 'Pending Review':
      return 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300';
    case 'Returned for Revision':
      return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300';
    default:
      return 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';
  }
}

export function getApprovalBadgeClasses(status: ResultApprovalStatus): string {
  switch (status) {
    case 'Approved':
      return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300';
    case 'Pending Approval':
      return 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300';
    case 'Rejected':
      return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300';
    default:
      return 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';
  }
}

export function getWorkflowBadgeClasses(status: AnalyticalWorkflowStatus): string {
  switch (status) {
    case 'Approved':
      return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300';
    case 'Awaiting Final Approval':
      return 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300';
    case 'Technically Approved':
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

export const MAX_RAW_ATTACHMENT_BYTES = 2 * 1024 * 1024;

export function detectAttachmentCategory(name: string): ResultRawAttachment['category'] {
  const lower = name.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) return 'Excel';
  if (lower.endsWith('.csv')) return 'CSV';
  if (lower.endsWith('.pdf')) return 'PDF';
  if (lower.endsWith('.txt') || lower.endsWith('.raw') || lower.endsWith('.dat') || lower.endsWith('.json')) {
    return 'Instrument Output';
  }
  return 'Supporting Document';
}

export function readRawAttachmentFile(
  file: File,
  uploadedBy: string
): Promise<ResultRawAttachment> {
  return new Promise((resolve, reject) => {
    if (file.size > MAX_RAW_ATTACHMENT_BYTES) {
      reject(new Error(`File "${file.name}" exceeds the 2 MB limit.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        id: `RAW-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        dataUrl: String(reader.result || ''),
        uploadedBy,
        uploadedAt: new Date().toISOString(),
        category: detectAttachmentCategory(file.name),
      });
    };
    reader.onerror = () => reject(new Error(`Failed to read "${file.name}".`));
    reader.readAsDataURL(file);
  });
}

export function exportAnalyticalResultsToExcel(rows: readonly FlattenedAnalyticalResult[]): void {
  const sheetData = rows.map((r) => ({
    'Result ID': r.resultId,
    'Sample ID': r.sampleId,
    'Sample Type': r.sampleType,
    Customer: r.customer,
    'Sampling Point': r.samplingPoint,
    Site: r.site,
    'Test Request': r.testRequestNo,
    Parameter: r.parameterName,
    Method: r.method,
    'Method Rev': r.methodRevision,
    'Raw Value': r.rawValue ?? '',
    Result: r.displayValue,
    Unit: r.unit,
    LOD: r.lod || '',
    LOQ: r.loq || '',
    Specification: r.specText,
    Evaluation: r.evaluation,
    'Evaluation Notes': r.evaluationReason,
    Analyst: r.analyst,
    'Test Date': r.testDate,
    'Workflow Status': r.workflowStatus,
    'Review Status': r.reviewStatus,
    'Approval Status': r.approvalStatus,
    Version: `v${r.version}`,
    Instrument: r.param.instrumentTag || r.linkedInstrument?.tagNumber || '',
    'Cal Status at Test': r.calibrationStatusAtTest || '',
  }));

  const ws = XLSX.utils.json_to_sheet(sheetData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Analytical Results');
  XLSX.writeFile(wb, `WorkHub_Analytical_Results_${getTodayDateStr()}.xlsx`);
}

export function exportAnalyticalResultsToPDF(rows: readonly FlattenedAnalyticalResult[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  doc.setFontSize(14);
  doc.setTextColor(16, 23, 42);
  doc.text('WorkHub — Analytical Results Register', 30, 34);
  doc.setFontSize(9);
  doc.setTextColor(113, 128, 150);
  doc.text(`Generated: ${new Date().toLocaleString()} · Total records: ${rows.length}`, 30, 48);

  autoTable(doc, {
    startY: 62,
    head: [
      [
        'Sample ID',
        'Customer',
        'Point',
        'TR No.',
        'Parameter',
        'Method',
        'Result',
        'Unit',
        'Spec',
        'Eval',
        'Analyst',
        'Date',
        'Workflow',
        'Ver',
      ],
    ],
    body: rows.map((r) => [
      r.sampleId,
      r.customer,
      r.samplingPoint,
      r.testRequestNo,
      r.parameterName,
      r.method,
      r.displayValue,
      r.unit,
      r.specText,
      r.evaluation,
      r.analyst,
      r.testDate,
      r.workflowStatus,
      `v${r.version}`,
    ]),
    styles: { fontSize: 6.5, cellPadding: 3.5 },
    headStyles: { fillColor: [16, 23, 42], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    margin: { left: 26, right: 26 },
  });

  doc.save(`WorkHub_Analytical_Results_${getTodayDateStr()}.pdf`);
}
