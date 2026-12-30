import {
  CoaDocument,
  CoaResultSnapshot,
  CoaStatus,
  CoaTemplateSettings,
  PublicCoaVerificationPayload,
} from '../../types';
import {
  DEFAULT_ORGANIZATION_ID,
  getActivePreviewPermissions,
  hasNavPermission,
  loadLocalTenantNavProfile,
} from '../../config/navigationConfig';
import { FlattenedAnalyticalResult } from '../analyticalResults/analyticalHelpers';

export interface CoaPermissions {
  canView: boolean;
  canGenerate: boolean;
  canApprove: boolean;
  canIssue: boolean;
  canRevise: boolean;
  canCancel: boolean;
  canDistribute: boolean;
  canManageSettings: boolean;
  roleId: string;
}

export function getCoaPermissions(
  organizationId: string = DEFAULT_ORGANIZATION_ID
): CoaPermissions {
  const profile = loadLocalTenantNavProfile(organizationId);
  const perms = getActivePreviewPermissions(profile);
  const isAdminOrManager =
    profile?.previewRoleId === undefined ||
    profile.previewRoleId === 'platform_admin' ||
    profile.previewRoleId === 'lab_manager';

  return {
    canView: hasNavPermission(perms, 'lims.coa.view'),
    canGenerate: hasNavPermission(perms, 'lims.coa.generate') || hasNavPermission(perms, 'lims.coa.view') && isAdminOrManager,
    canApprove: hasNavPermission(perms, 'lims.coa.approve') || isAdminOrManager,
    canIssue: hasNavPermission(perms, 'lims.coa.issue') || isAdminOrManager,
    canRevise: hasNavPermission(perms, 'lims.coa.revise') || isAdminOrManager,
    canCancel: hasNavPermission(perms, 'lims.coa.cancel') || isAdminOrManager,
    canDistribute: hasNavPermission(perms, 'lims.coa.distribute') || hasNavPermission(perms, 'lims.coa.generate') || isAdminOrManager,
    canManageSettings: hasNavPermission(perms, 'lims.coa.settings') || isAdminOrManager,
    roleId: profile?.previewRoleId || 'platform_admin',
  };
}

export function getDefaultCoaSettings(
  organizationId: string = DEFAULT_ORGANIZATION_ID,
  companyName = 'WorkHub Laboratory',
  facilityName = 'Main Testing Laboratory',
  email = ''
): CoaTemplateSettings {
  return {
    organizationId,
    organizationName: companyName,
    laboratoryName: facilityName,
    address: 'Configure laboratory address in COA Template Settings',
    contactEmail: email || 'lab@example.com',
    contactPhone: '-',
    website: '',
    reportHeader: 'OFFICIAL CERTIFICATE OF ANALYSIS',
    reportFooter: 'This certificate relates only to the sample(s) tested and may not be reproduced except in full.',
    disclaimerText: 'Authorized electronic certificate. Verify authenticity using the QR verification code.',
    numbering: {
      prefix: 'COA',
      siteCode: 'LAB',
      includeYear: true,
      includeMonth: false,
      padding: 4,
      separator: '-',
      suffix: '',
      resetRule: 'yearly',
    },
    displayOptions: {
      showMethodRevision: true,
      showLodLoq: true,
      showRemarks: true,
      showSignatureRef: true,
      showInstrumentTag: true,
      showQrVerification: true,
    },
    updatedBy: 'System Default',
    updatedAt: new Date().toISOString(),
  };
}

export function previewCoaNumberFormat(
  numbering: CoaTemplateSettings['numbering'],
  sampleSeq = 1,
  dateRef: Date = new Date()
): string {
  const year = String(dateRef.getFullYear());
  const month = String(dateRef.getMonth() + 1).padStart(2, '0');
  const prefix = (numbering.prefix || 'COA').trim().toUpperCase();
  const siteCode = (numbering.siteCode || '').trim().toUpperCase();
  const sep = numbering.separator || '-';
  const padding = Math.min(Math.max(Number(numbering.padding) || 4, 2), 8);

  const parts: string[] = [prefix];
  if (siteCode) parts.push(siteCode);
  if (numbering.includeYear) parts.push(year);
  if (numbering.includeMonth) parts.push(month);
  parts.push(String(sampleSeq).padStart(padding, '0'));
  if (numbering.suffix?.trim()) parts.push(numbering.suffix.trim().toUpperCase());
  return parts.join(sep);
}

/** Generates a 192-bit non-guessable URL-safe verification token */
export function generateVerificationToken(): string {
  const bytes = new Uint8Array(24);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function buildPublicVerificationUrl(token: string): string {
  if (typeof window === 'undefined') {
    return `/?verify_coa=${encodeURIComponent(token)}`;
  }
  return `${window.location.origin}/?verify_coa=${encodeURIComponent(token)}`;
}

export function buildPublicVerificationPayload(
  doc: CoaDocument,
  allCoas: readonly CoaDocument[],
  source: 'server' | 'local-db'
): PublicCoaVerificationPayload {
  const supersededBy = allCoas.find(
    (other) =>
      other.id !== doc.id &&
      (other.parentCoaId === doc.id || other.previousCertificateNo === doc.certificateNo)
  );
  const isOfficial = doc.status === 'Issued' || doc.status === 'Amended' || doc.status === 'Reissued';
  const isValid = isOfficial && !supersededBy;

  let validityNote = 'This certificate is officially issued and currently valid.';
  if (doc.status === 'Cancelled') {
    validityNote = `Cancelled on ${doc.cancelledAt ? doc.cancelledAt.split('T')[0] : '-'}. Do not rely on this certificate.`;
  } else if (supersededBy) {
    validityNote = `Superseded by ${supersededBy.certificateNo} (v${supersededBy.version}).`;
  } else if (!isOfficial) {
    validityNote = `Certificate status is "${doc.status}" and is not yet officially issued.`;
  } else if (doc.needsReviewFlag) {
    validityNote = 'Source analytical data has been revised. Please check with the issuing laboratory for an updated amendment.';
  }

  return {
    certificateNo: doc.certificateNo,
    organizationName: doc.companySnapshot.organizationName,
    laboratoryName: doc.companySnapshot.laboratoryName,
    sampleReference: doc.sampleSnapshot.sampleId,
    sampleType: doc.sampleSnapshot.sampleType,
    issueDate: doc.issueDate || doc.createdAt.split('T')[0],
    status: doc.status,
    version: doc.version,
    isValid,
    validityNote,
    previousCertificateNo: doc.previousCertificateNo,
    supersededByCertificateNo: supersededBy?.certificateNo,
    verifiedAt: new Date().toISOString(),
    source,
  };
}

/** Syncs ONLY sanitized public verification metadata to backend server (never internal notes, emails, or attachments) */
export async function syncPublicVerificationToServer(
  doc: CoaDocument,
  allCoas: readonly CoaDocument[]
): Promise<boolean> {
  try {
    const payload = buildPublicVerificationPayload(doc, allCoas, 'server');
    const res = await fetch('/api/coa/register-public-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: doc.verificationToken,
        payload,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function computeSnapshotChecksum(doc: {
  certificateNo: string;
  version: number;
  sampleId: string;
  resultsSnapshot: CoaResultSnapshot[];
}): Promise<string> {
  const canonical = JSON.stringify({
    no: doc.certificateNo,
    v: doc.version,
    sample: doc.sampleId,
    results: doc.resultsSnapshot.map((r) => [r.resultId, r.resultVersion, r.displayValue, r.unit, r.approvedAt]),
  });

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const enc = new TextEncoder().encode(canonical);
    const hashBuf = await crypto.subtle.digest('SHA-256', enc);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 16)
      .toUpperCase();
  }
  return 'CHK-LOCAL';
}

export interface EligibleSampleGroup {
  samplingPointId: string;
  sampleId: string;
  sampleType: string;
  customer: string;
  samplingPoint: string;
  site: string;
  samplingDate: string;
  receivedDate: string;
  sampleCondition: string;
  testRequestNo?: string;
  sampleRegisterNo?: string;
  approvedResults: FlattenedAnalyticalResult[];
  unapprovedCount: number;
  existingCoaCount: number;
  hasOos: boolean;
}

/**
 * Groups flattened analytical results by sampling point/sample and strictly separates
 * officially APPROVED results from unapproved ones. Unapproved results can NEVER be
 * added to an official COA.
 */
export function getCoaEligibleSampleGroups(
  allResults: readonly FlattenedAnalyticalResult[],
  existingCoas: readonly CoaDocument[]
): EligibleSampleGroup[] {
  const map = new Map<string, FlattenedAnalyticalResult[]>();
  for (const r of allResults) {
    const key = r.samplingPointGroup.id;
    const list = map.get(key) || [];
    list.push(r);
    map.set(key, list);
  }

  const groups: EligibleSampleGroup[] = [];
  for (const [spId, items] of map.entries()) {
    const approved = items.filter((i) => i.approvalStatus === 'Approved');
    if (approved.length === 0) continue;
    const first = items[0];
    const sp = first.samplingPointGroup;
    const sr = first.linkedSampleReceiving;
    const tr = first.linkedTestRequest;
    const existingCount = existingCoas.filter((c) => {
      if (c.sampleSnapshot.samplingPointId === spId || c.sampleSnapshot.sampleId === first.sampleId) {
        return true;
      }
      return Boolean(
        c.additionalSampleSnapshots?.some(
          (s) => s.samplingPointId === spId || s.sampleId === first.sampleId
        )
      );
    }).length;

    groups.push({
      samplingPointId: spId,
      sampleId: first.sampleId,
      sampleType: String(first.sampleType),
      customer: first.customer,
      samplingPoint: first.samplingPoint,
      site: first.site,
      samplingDate: sp.sampleDate || first.testDate,
      receivedDate: sr?.receivedDate || sp.sampleDate || first.testDate,
      sampleCondition: sr?.condition || 'Not recorded',
      testRequestNo: tr?.requestNo || (first.testRequestNo !== '-' ? first.testRequestNo : undefined),
      sampleRegisterNo: sr?.registerNo,
      approvedResults: approved,
      unapprovedCount: items.length - approved.length,
      existingCoaCount: existingCount,
      hasOos: approved.some((a) => a.evaluation === 'FAIL'),
    });
  }

  return groups.sort((a, b) => b.samplingDate.localeCompare(a.samplingDate));
}

export function getCoaStatusBadgeClasses(status: CoaStatus): string {
  switch (status) {
    case 'Issued':
      return 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300';
    case 'Amended':
    case 'Reissued':
      return 'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300';
    case 'Approved':
    case 'Ready to Issue':
      return 'bg-teal-50 dark:bg-teal-500/15 border-teal-200 dark:border-teal-500/30 text-teal-700 dark:text-teal-300';
    case 'Awaiting Final Approval':
    case 'Awaiting Approval':
      return 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300';
    case 'Awaiting Review':
    case 'Under Review':
      return 'bg-indigo-50 dark:bg-indigo-500/15 border-indigo-200 dark:border-indigo-500/30 text-indigo-700 dark:text-indigo-300';
    case 'Revision Required':
      return 'bg-orange-50 dark:bg-orange-500/15 border-orange-200 dark:border-orange-500/30 text-orange-700 dark:text-orange-300';
    case 'Rejected':
    case 'Cancelled':
      return 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300';
    case 'Draft':
    default:
      return 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';
  }
}

export function snapshotFromFlattenedResult(r: FlattenedAnalyticalResult): CoaResultSnapshot {
  return {
    resultId: r.resultId,
    resultVersion: r.version,
    parameterName: r.parameterName,
    method: r.method,
    methodRevision: r.methodRevision,
    displayValue: r.displayValue,
    unit: r.unit,
    lod: r.lod,
    loq: r.loq,
    specText: r.specText,
    evaluation: r.evaluation,
    remarks: r.param.remarks,
    instrumentTag: r.param.instrumentTag || r.linkedInstrument?.tagNumber,
    calibrationStatusAtTest: r.calibrationStatusAtTest,
    analyst: r.analyst,
    analystEmail: r.param.submittedByEmail,
    testDate: r.testDate,
    reviewedBy: r.param.reviewedBy,
    reviewedAt: r.param.reviewedAt,
    reviewSignatureRef: r.param.reviewSignatureRef,
    approvedBy: r.param.approvedBy || '-',
    approvedAt: r.param.approvedAt || new Date().toISOString(),
    approvalSignatureRef: r.param.approvalSignatureRef,
  };
}
