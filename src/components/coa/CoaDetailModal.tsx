import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Download,
  ExternalLink,
  FileBadge2,
  GitBranch,
  History,
  Mail,
  Printer,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CoaDocument, CoaDistributionLog, CoaStatus } from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { allocateNextCoaNumber } from '../../services/db';
import {
  getGmailAccessToken,
  isGmailAuthConfigured,
  sendEmailViaGmail,
  signInWithGoogleForGmail,
} from '../../services/gmailService';
import { getTodayDateStr } from '../../utils/operations';
import {
  FlattenedAnalyticalResult,
  generateSignatureRef,
  getEvaluationBadgeClasses,
} from '../analyticalResults/analyticalHelpers';
import {
  buildPublicVerificationUrl,
  CoaPermissions,
  computeSnapshotChecksum,
  generateVerificationToken,
  getCoaStatusBadgeClasses,
  getDefaultCoaSettings,
  snapshotFromFlattenedResult,
  syncPublicVerificationToServer,
} from './coaHelpers';
import { getActiveQcHoldImpactForSample, getQcPermissions } from '../qc/qcHelpers';
import { downloadCoaPdf, printCoaPdf } from './coaPdfGenerator';

interface CoaDetailModalProps {
  coa: CoaDocument | null;
  onClose: () => void;
  permissions: CoaPermissions;
  allResults: readonly FlattenedAnalyticalResult[];
  onSelectCoa: (coa: CoaDocument) => void;
}

export const CoaDetailModal: React.FC<CoaDetailModalProps> = ({
  coa,
  onClose,
  permissions,
  allResults,
  onSelectCoa,
}) => {
  const {
    userProfile,
    coaDocuments,
    coaSettings,
    coaDistributionLogs,
    qcBatches,
    qcSettings,
    equipment,
    saveCoaDocument,
    addCoaDistributionLog,
    appendLimsAuditLog,
  } = useApp();

  const qcPermissions = React.useMemo(() => getQcPermissions(DEFAULT_ORGANIZATION_ID), []);
  const [activeTab, setActiveTab] = useState<'preview' | 'distribute' | 'revisions' | 'logs'>('preview');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [emailTo, setEmailTo] = useState('');
  const [emailCc, setEmailCc] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  const [revAction, setRevAction] = useState<'Amended' | 'Reissued'>('Amended');
  const [revReason, setRevReason] = useState('');
  const [revChangedInfo, setRevChangedInfo] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelBox, setShowCancelBox] = useState(false);
  const [workflowRemarks, setWorkflowRemarks] = useState('');
  const [qcHoldOverrideReason, setQcHoldOverrideReason] = useState('');

  const [isWorking, setIsWorking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!coa) return;
    setActiveTab('preview');
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowCancelBox(false);
    setCancelReason('');
    setWorkflowRemarks('');
    setQcHoldOverrideReason('');
    setRevReason('');
    setRevChangedInfo('');
    setEmailTo('');
    setEmailCc('');
    setEmailMessage(
      `Please find the Certificate of Analysis details for ${coa.certificateNo} (Sample ${coa.sampleSnapshot.sampleId}). You can verify its authenticity at: ${coa.verificationUrl}`
    );

    if (coa.verificationUrl) {
      QRCode.toDataURL(coa.verificationUrl, { width: 220, margin: 1 })
        .then(setQrDataUrl)
        .catch(() => setQrDataUrl(''));
    }
  }, [coa]);

  if (!coa) return null;

  const actor = (userProfile?.name || 'WorkHub User').trim();
  const actorEmail = (userProfile?.email || '').trim();
  const distLogs = coaDistributionLogs.filter((l) => l.coaId === coa.id);
  const isOfficial =
    coa.status === 'Issued' || coa.status === 'Amended' || coa.status === 'Reissued';
  const matchedInstrumentIds = coa.resultsSnapshot
    .map((r) => {
      if (!r.instrumentTag) return '';
      const eq = equipment.find((e) => e.tagNumber === r.instrumentTag);
      return eq?.id || '';
    })
    .filter(Boolean);
  const allSnapshots = [coa.sampleSnapshot, ...(coa.additionalSampleSnapshots || [])];
  const qcHoldReasonsSet = new Set<string>();
  const qcBlockingBatchIds = new Set<string>();
  let qcHoldIsHeld = false;
  for (const snap of allSnapshots) {
    const impact = getActiveQcHoldImpactForSample(
      {
        samplingPointId: snap.samplingPointId,
        sampleId: snap.sampleId,
        methods: coa.resultsSnapshot.map((r) => r.method).filter(Boolean),
        instrumentIds: matchedInstrumentIds,
      },
      qcBatches,
      qcSettings
    );
    if (impact.isHeld) {
      qcHoldIsHeld = true;
      impact.reasons.forEach((r) => qcHoldReasonsSet.add(allSnapshots.length > 1 ? `[${snap.sampleId}] ${r}` : r));
      impact.blockingBatches.forEach((b) => qcBlockingBatchIds.add(b.id));
    }
  }
  const qcHoldImpact = {
    isHeld: qcHoldIsHeld,
    reasons: Array.from(qcHoldReasonsSet),
    blockingBatchIds: Array.from(qcBlockingBatchIds),
  };
  const canOverrideQcHold =
    Boolean(qcSettings?.allowManagerCoaHoldOverride) && qcPermissions.canRelease;
  const isIssuanceBlockedByQcHold =
    !isOfficial && qcHoldImpact.isHeld && (!canOverrideQcHold || !qcHoldOverrideReason.trim());

  const flash = (msg: string) => {
    setSuccessMsg(msg);
    window.setTimeout(() => setSuccessMsg(null), 3500);
  };

  const logDist = async (entry: Omit<CoaDistributionLog, 'id' | 'organizationId' | 'sentAt'>) => {
    await addCoaDistributionLog({
      ...entry,
      id: `CDIST-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      sentAt: new Date().toISOString(),
    });
  };

  const handleWorkflowTransition = async (
    nextStatus: CoaStatus,
    actionCode: string,
    summary: string,
    options?: {
      requireRemarks?: boolean;
      recordReviewer?: boolean;
      recordManager?: boolean;
    }
  ) => {
    const remarks = workflowRemarks.trim();
    if (options?.requireRemarks && !remarks) {
      setErrorMsg('Please enter remarks or reason in the workflow notes box before continuing.');
      return;
    }
    setIsWorking(true);
    setErrorMsg(null);
    try {
      const now = new Date().toISOString();
      const nextAuth = { ...coa.authorizationSnapshot };
      if (options?.recordReviewer) {
        nextAuth.reviewedBy = actor;
        nextAuth.reviewedAt = now;
        nextAuth.reviewSignatureRef = generateSignatureRef('REV');
      }
      if (options?.recordManager) {
        nextAuth.authorizedBy = actor;
        nextAuth.authorizedAt = now;
        nextAuth.coaSignatureRef = nextAuth.coaSignatureRef || generateSignatureRef('COA');
      }
      const nextInternalNotes = remarks
        ? [coa.internalNotes, `[${nextStatus} · ${actor}] ${remarks}`].filter(Boolean).join('\n')
        : coa.internalNotes;

      const updated: CoaDocument = {
        ...coa,
        status: nextStatus,
        authorizationSnapshot: nextAuth,
        internalNotes: nextInternalNotes,
        updatedAt: now,
      };
      await saveCoaDocument(updated);
      await syncPublicVerificationToServer(
        updated,
        coaDocuments.map((d) => (d.id === updated.id ? updated : d))
      );
      await appendLimsAuditLog({
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: updated.siteId,
        entityType: 'coa_document',
        entityId: updated.id,
        entityLabel: `${updated.certificateNo} (v${updated.version})`,
        action: actionCode,
        actor,
        actorEmail: actorEmail || undefined,
        previousState: coa.status,
        newState: nextStatus,
        details: remarks ? `${summary} Remarks: ${remarks}` : summary,
        signatureRef: options?.recordManager
          ? updated.authorizationSnapshot.coaSignatureRef
          : options?.recordReviewer
          ? updated.authorizationSnapshot.reviewSignatureRef
          : undefined,
      });
      setWorkflowRemarks('');
      onSelectCoa(updated);
      flash(summary);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status transition failed.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleApproveReadyToIssue = async () => {
    if (!permissions.canApprove) return;
    await handleWorkflowTransition(
      'Ready to Issue',
      'APPROVE_COA',
      'COA authorized by Laboratory Manager and marked Ready to Issue.',
      { recordManager: true }
    );
  };

  const handleIssueCoa = async () => {
    if (!permissions.canIssue) return;
    if (isIssuanceBlockedByQcHold) {
      setErrorMsg(
        canOverrideQcHold
          ? 'Active QC Hold impacts this sample. Provide a documented Manager override reason before issuing.'
          : 'COA issuance is blocked due to an active QC Hold affecting this sample.'
      );
      return;
    }
    setIsWorking(true);
    setErrorMsg(null);
    try {
      const targetStatus = coa.parentCoaId
        ? coa.revisions[coa.revisions.length - 1]?.action === 'Reissued'
          ? 'Reissued'
          : 'Amended'
        : 'Issued';
      const updated: CoaDocument = {
        ...coa,
        status: targetStatus,
        issueDate: getTodayDateStr(),
        issuedBy: actor,
        issuedByEmail: actorEmail || undefined,
        updatedAt: new Date().toISOString(),
      };
      await saveCoaDocument(updated);
      const nextList = coaDocuments.map((d) => (d.id === updated.id ? updated : d));
      await syncPublicVerificationToServer(updated, nextList);
      if (updated.parentCoaId) {
        const parent = nextList.find((d) => d.id === updated.parentCoaId);
        if (parent) {
          await syncPublicVerificationToServer(parent, nextList);
        }
      }
      await appendLimsAuditLog({
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: updated.siteId,
        entityType: 'coa_document',
        entityId: updated.id,
        entityLabel: `${updated.certificateNo} (v${updated.version})`,
        action: 'ISSUE_COA',
        actor,
        actorEmail: actorEmail || undefined,
        previousState: coa.status,
        newState: targetStatus,
        details: qcHoldImpact.isHeld
          ? `Official certificate issued on ${updated.issueDate}. MANAGER QC HOLD OVERRIDE: ${qcHoldOverrideReason.trim()}`
          : `Official certificate issued on ${updated.issueDate}.`,
        signatureRef: updated.authorizationSnapshot.coaSignatureRef,
      });
      onSelectCoa(updated);
      flash(`Certificate ${updated.certificateNo} officially issued.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Issuance failed.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleDownloadPdf = async () => {
    setIsWorking(true);
    setErrorMsg(null);
    try {
      await downloadCoaPdf(coa);
      await logDist({
        coaId: coa.id,
        certificateNo: coa.certificateNo,
        certificateVersion: coa.version,
        channel: 'PDF Download',
        status: 'Completed',
        sentBy: actor,
      });
      flash(`Downloaded PDF for ${coa.certificateNo}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF download failed.');
    } finally {
      setIsWorking(false);
    }
  };

  const handlePrintPdf = async () => {
    setIsWorking(true);
    setErrorMsg(null);
    try {
      await printCoaPdf(coa);
      await logDist({
        coaId: coa.id,
        certificateNo: coa.certificateNo,
        certificateVersion: coa.version,
        channel: 'Print',
        status: 'Completed',
        sentBy: actor,
      });
      flash(`Opened print view for ${coa.certificateNo}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Print failed.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailTo.trim() || !emailTo.includes('@')) {
      setErrorMsg('Enter a valid recipient email address.');
      return;
    }
    if (!isGmailAuthConfigured()) {
      setErrorMsg(
        'Gmail OAuth integration is not configured in this environment. No email was sent. Download the PDF to distribute manually.'
      );
      await logDist({
        coaId: coa.id,
        certificateNo: coa.certificateNo,
        certificateVersion: coa.version,
        channel: 'Email',
        recipient: emailTo.trim(),
        cc: emailCc.trim() || undefined,
        subject: `Certificate of Analysis ${coa.certificateNo}`,
        status: 'Failed',
        errorMessage: 'Gmail OAuth not configured.',
        sentBy: actor,
      });
      return;
    }

    setIsWorking(true);
    setErrorMsg(null);
    try {
      if (!getGmailAccessToken()) {
        await signInWithGoogleForGmail();
      }
      const subject = `Certificate of Analysis: ${coa.certificateNo} (v${coa.version}) — Sample ${coa.sampleSnapshot.sampleId}`;
      const rowsHtml = coa.resultsSnapshot
        .map(
          (r) =>
            `<tr><td style="padding:6px;border:1px solid #e2e8f0">${r.parameterName}</td><td style="padding:6px;border:1px solid #e2e8f0">${r.displayValue} ${r.unit}</td><td style="padding:6px;border:1px solid #e2e8f0">${r.specText}</td><td style="padding:6px;border:1px solid #e2e8f0">${r.evaluation}</td></tr>`
        )
        .join('');
      const htmlBody = `
        <div style="font-family:Inter,Arial,sans-serif;color:#172033;max-width:680px">
          <h2 style="color:#0F766E;margin-bottom:4px">${coa.companySnapshot.reportHeader}</h2>
          <p style="font-size:13px;color:#475569;margin-top:0">${coa.companySnapshot.organizationName} · ${coa.companySnapshot.laboratoryName}</p>
          <p style="font-size:13px">${emailMessage.replace(/\n/g, '<br/>')}</p>
          <table style="border-collapse:collapse;width:100%;font-size:12px;margin:14px 0">
            <thead><tr style="background:#10172A;color:#fff"><th style="padding:6px;text-align:left">Parameter</th><th style="padding:6px;text-align:left">Result</th><th style="padding:6px;text-align:left">Spec</th><th style="padding:6px;text-align:left">Eval</th></tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <p style="font-size:12px"><strong>Certificate No:</strong> ${coa.certificateNo} (v${coa.version})<br/>
          <strong>Status:</strong> ${coa.status}<br/>
          <strong>Public QR Verification:</strong> <a href="${coa.verificationUrl}">${coa.verificationUrl}</a></p>
        </div>
      `;
      const sent = await sendEmailViaGmail({
        to: emailTo.trim(),
        cc: emailCc.trim() || undefined,
        subject,
        htmlBody,
        textBody: `${subject}\n\n${emailMessage}\n\nVerify: ${coa.verificationUrl}`,
      });
      await logDist({
        coaId: coa.id,
        certificateNo: coa.certificateNo,
        certificateVersion: coa.version,
        channel: 'Email',
        recipient: emailTo.trim(),
        cc: emailCc.trim() || undefined,
        subject,
        status: 'Delivered',
        messageId: sent.messageId,
        sentBy: actor,
      });
      await appendLimsAuditLog({
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: coa.siteId,
        entityType: 'coa_distribution',
        entityId: coa.id,
        entityLabel: coa.certificateNo,
        action: 'EMAIL_COA',
        actor,
        actorEmail: actorEmail || undefined,
        details: `Email sent via Gmail API to ${emailTo.trim()} (Message ID: ${sent.messageId}).`,
      });
      flash(`Email delivered via Gmail to ${emailTo.trim()}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Email delivery failed.';
      setErrorMsg(msg);
      await logDist({
        coaId: coa.id,
        certificateNo: coa.certificateNo,
        certificateVersion: coa.version,
        channel: 'Email',
        recipient: emailTo.trim(),
        cc: emailCc.trim() || undefined,
        subject: `Certificate of Analysis ${coa.certificateNo}`,
        status: 'Failed',
        errorMessage: msg,
        sentBy: actor,
      });
    } finally {
      setIsWorking(false);
    }
  };

  const handleCreateRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permissions.canRevise) return;
    if (!revReason.trim()) {
      setErrorMsg('Revision reason is mandatory.');
      return;
    }

    setIsWorking(true);
    setErrorMsg(null);
    try {
      const settings =
        coaSettings ??
        getDefaultCoaSettings(DEFAULT_ORGANIZATION_ID, coa.companySnapshot.organizationName, coa.companySnapshot.laboratoryName);

      // Re-snapshot ONLY currently approved results for this sample (fallback to existing snapshot if none changed)
      const latestApproved = allResults.filter(
        (r) =>
          r.approvalStatus === 'Approved' &&
          (r.samplingPointGroup.id === coa.sampleSnapshot.samplingPointId ||
            r.sampleId === coa.sampleSnapshot.sampleId)
      );
      const nextSnapshot =
        latestApproved.length > 0
          ? latestApproved.map(snapshotFromFlattenedResult)
          : coa.resultsSnapshot;

      const newCertNo = await allocateNextCoaNumber(DEFAULT_ORGANIZATION_ID, settings.numbering);
      const nextVersion = coa.version + 1;
      const newToken = generateVerificationToken();
      const newUrl = buildPublicVerificationUrl(newToken);
      const checksum = await computeSnapshotChecksum({
        certificateNo: newCertNo,
        version: nextVersion,
        sampleId: coa.sampleSnapshot.sampleId,
        resultsSnapshot: nextSnapshot,
      });
      const now = new Date().toISOString();
      const newCoaId = `COA-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const newDoc: CoaDocument = {
        ...coa,
        id: newCoaId,
        certificateNo: newCertNo,
        version: nextVersion,
        status: 'Awaiting Approval',
        parentCoaId: coa.id,
        previousCertificateNo: coa.certificateNo,
        rootCoaId: coa.rootCoaId || coa.id,
        verificationToken: newToken,
        verificationUrl: newUrl,
        resultsSnapshot: nextSnapshot,
        issueDate: undefined,
        issuedBy: undefined,
        cancelledAt: undefined,
        cancelledBy: undefined,
        cancelReason: undefined,
        needsReviewFlag: false,
        needsReviewReason: undefined,
        revisionReason: revReason.trim(),
        changedInfo: revChangedInfo.trim() || `Created ${revAction} v${nextVersion} from ${coa.certificateNo}.`,
        revisions: [
          ...coa.revisions,
          {
            id: `CREV-${Date.now().toString(36).toUpperCase()}`,
            version: nextVersion,
            action: revAction,
            previousCertificateNo: coa.certificateNo,
            newCertificateNo: newCertNo,
            reason: revReason.trim(),
            changedInfo: revChangedInfo.trim() || `Snapshot refreshed with ${nextSnapshot.length} approved parameter(s).`,
            revisedBy: actor,
            revisedByEmail: actorEmail || undefined,
            revisedAt: now,
            approvalRef: coa.authorizationSnapshot.coaSignatureRef,
          },
        ],
        pdfChecksum: checksum,
        createdBy: actor,
        createdByEmail: actorEmail || undefined,
        createdAt: now,
        updatedAt: now,
      };

      // Never overwrite original COA — save new revision record separately
      await saveCoaDocument(newDoc);
      const nextList = [...coaDocuments, newDoc];
      await syncPublicVerificationToServer(newDoc, nextList);
      await syncPublicVerificationToServer(coa, nextList);

      await appendLimsAuditLog({
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: newDoc.siteId,
        entityType: 'coa_document',
        entityId: newDoc.id,
        entityLabel: `${newDoc.certificateNo} (v${newDoc.version})`,
        action: `COA_${revAction.toUpperCase()}`,
        actor,
        actorEmail: actorEmail || undefined,
        previousState: `${coa.certificateNo} (v${coa.version})`,
        newState: `${newDoc.certificateNo} (v${newDoc.version})`,
        details: `Reason: ${revReason.trim()}. Original certificate preserved.`,
      });

      onSelectCoa(newDoc);
      flash(`Created ${revAction} certificate ${newDoc.certificateNo} (v${nextVersion}).`);
      setActiveTab('preview');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Revision creation failed.');
    } finally {
      setIsWorking(false);
    }
  };

  const handleCancelCoa = async () => {
    if (!permissions.canCancel || !cancelReason.trim()) {
      setErrorMsg('Please provide a documented cancellation reason.');
      return;
    }
    setIsWorking(true);
    setErrorMsg(null);
    try {
      const now = new Date().toISOString();
      const updated: CoaDocument = {
        ...coa,
        status: 'Cancelled',
        cancelledAt: now,
        cancelledBy: actor,
        cancelReason: cancelReason.trim(),
        revisions: [
          ...coa.revisions,
          {
            id: `CREV-${Date.now().toString(36).toUpperCase()}`,
            version: coa.version,
            action: 'Cancelled',
            previousCertificateNo: coa.certificateNo,
            newCertificateNo: coa.certificateNo,
            reason: cancelReason.trim(),
            changedInfo: 'Certificate cancelled / revoked.',
            revisedBy: actor,
            revisedByEmail: actorEmail || undefined,
            revisedAt: now,
          },
        ],
        updatedAt: now,
      };
      await saveCoaDocument(updated);
      await syncPublicVerificationToServer(
        updated,
        coaDocuments.map((d) => (d.id === updated.id ? updated : d))
      );
      await appendLimsAuditLog({
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: updated.siteId,
        entityType: 'coa_document',
        entityId: updated.id,
        entityLabel: updated.certificateNo,
        action: 'CANCEL_COA',
        actor,
        actorEmail: actorEmail || undefined,
        previousState: coa.status,
        newState: 'Cancelled',
        details: cancelReason.trim(),
      });
      setShowCancelBox(false);
      onSelectCoa(updated);
      flash(`Certificate ${updated.certificateNo} cancelled. Public QR now reflects revocation.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Cancellation failed.');
    } finally {
      setIsWorking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
      <div className="flex w-full max-w-5xl max-h-[92vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <FileBadge2 className="h-5 w-5 text-[#12B8A6]" />
              <h2 className="font-mono text-base font-bold text-[#172033] dark:text-white">
                {coa.certificateNo}
              </h2>
              <span className="font-mono text-xs text-[#718096]">v{coa.version}</span>
              <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${getCoaStatusBadgeClasses(coa.status)}`}>
                {coa.status}
              </span>
              {coa.needsReviewFlag && (
                <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  <AlertTriangle className="h-3 w-3" /> Source Revised — Amendment Recommended
                </span>
              )}
            </div>
            <p className="mt-1 text-[11px] text-[#718096]">
              Sample {coa.sampleSnapshot.sampleId}
              {coa.additionalSampleSnapshots && coa.additionalSampleSnapshots.length > 0
                ? ` + ${coa.additionalSampleSnapshots.length} more sample(s)`
                : ''}{' '}
              · Customer: {coa.sampleSnapshot.customer} · SHA-256: <span className="font-mono">{coa.pdfChecksum || '-'}</span>
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-2.5 bg-[#F5F7FA]/50 dark:bg-slate-900/40">
          <div className="flex flex-wrap gap-1">
            {(
              [
                ['preview', 'Certificate Preview', FileBadge2],
                ['distribute', 'PDF & Email Delivery', Send],
                ['revisions', `Revisions (${coa.revisions.length})`, GitBranch],
                ['logs', `Distribution Log (${distLogs.length})`, History],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  activeTab === id
                    ? 'bg-[#0F766E] text-white'
                    : 'text-[#718096] hover:text-[#172033] dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(coa.status === 'Draft' || coa.status === 'Revision Required') && (
              <button
                type="button"
                disabled={isWorking}
                onClick={() =>
                  handleWorkflowTransition(
                    'Awaiting Review',
                    'SUBMIT_COA_FOR_REVIEW',
                    'Certificate submitted for Reviewer verification.'
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" /> Submit for Review
              </button>
            )}
            {(coa.status === 'Awaiting Review' || coa.status === 'Under Review') && (
              <>
                {coa.status === 'Awaiting Review' && (
                  <button
                    type="button"
                    disabled={isWorking}
                    onClick={() =>
                      handleWorkflowTransition(
                        'Under Review',
                        'START_COA_REVIEW',
                        'Certificate review started.'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-50 dark:bg-indigo-950/30 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
                  >
                    Start Review
                  </button>
                )}
                <button
                  type="button"
                  disabled={isWorking}
                  onClick={() =>
                    handleWorkflowTransition(
                      'Revision Required',
                      'RETURN_COA_FOR_REVISION',
                      'Certificate returned for revision.',
                      { requireRemarks: true }
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-orange-300 bg-orange-50 dark:bg-orange-950/30 px-2.5 py-1.5 text-xs font-semibold text-orange-700 dark:text-orange-300"
                >
                  Return for Revision
                </button>
                <button
                  type="button"
                  disabled={isWorking}
                  onClick={() =>
                    handleWorkflowTransition(
                      'Awaiting Final Approval',
                      'REVIEW_APPROVE_COA',
                      'Reviewer approved certificate and escalated to Laboratory Manager.',
                      { recordReviewer: true }
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0d645d]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Approve Review
                </button>
              </>
            )}
            {(coa.status === 'Awaiting Final Approval' || coa.status === 'Awaiting Approval') &&
              permissions.canApprove && (
                <>
                  <button
                    type="button"
                    disabled={isWorking}
                    onClick={() =>
                      handleWorkflowTransition(
                        'Rejected',
                        'REJECT_COA',
                        'Certificate rejected by Laboratory Manager.',
                        { requireRemarks: true }
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300"
                  >
                    <Ban className="h-3.5 w-3.5" /> Reject
                  </button>
                  <button
                    type="button"
                    disabled={isWorking}
                    onClick={handleApproveReadyToIssue}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0d645d]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Final Approve
                  </button>
                </>
              )}
            {(coa.status === 'Approved' || coa.status === 'Ready to Issue') && permissions.canIssue && (
              <button
                type="button"
                disabled={isWorking || isIssuanceBlockedByQcHold}
                onClick={handleIssueCoa}
                className="inline-flex items-center gap-1 rounded-lg bg-[#16A085] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Issue Official COA
              </button>
            )}
            <button
              type="button"
              disabled={isWorking}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5 text-[#12B8A6]" /> PDF
            </button>
            <button
              type="button"
              disabled={isWorking}
              onClick={handlePrintPdf}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2.5 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
          {!isOfficial && coa.status !== 'Cancelled' && coa.status !== 'Rejected' && (
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-900/40 p-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
              <div className="text-[11px] font-semibold text-[#718096] shrink-0">
                Workflow Stage: <span className="text-[#172033] dark:text-white">Analyst → Reviewer → Lab Manager → Issued</span>
              </div>
              <input
                value={workflowRemarks}
                onChange={(e) => setWorkflowRemarks(e.target.value)}
                placeholder="Remarks / revision or rejection reason (required for Return / Reject)..."
                className="flex-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-[11px]"
              />
            </div>
          )}
          {qcHoldImpact.isHeld && (
            <div className="rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 p-3.5 space-y-2 text-rose-800 dark:text-rose-200">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                Active QC Hold Affects This Certificate
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                {qcHoldImpact.reasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
              {!isOfficial && canOverrideQcHold && (
                <div className="pt-1">
                  <label className="block text-[11px] font-semibold mb-1">
                    Manager Exception Override Reason (Audit Logged)
                  </label>
                  <input
                    value={qcHoldOverrideReason}
                    onChange={(e) => setQcHoldOverrideReason(e.target.value)}
                    placeholder="Document justification to issue despite active QC hold..."
                    className="w-full rounded-lg border border-rose-300 dark:border-rose-500/40 bg-white dark:bg-slate-900 px-3 py-1.5 text-[#172033] dark:text-white"
                  />
                </div>
              )}
              {!isOfficial && !canOverrideQcHold && (
                <p className="text-[11px] font-medium">
                  Issuance is blocked until the impacting QC batch is resolved and released.
                </p>
              )}
            </div>
          )}

          {activeTab === 'preview' && (
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-700 bg-white text-[#172033] p-6 shadow-xs space-y-5">
              {/* Company Banner */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl bg-[#10172A] text-white p-4 border-l-4 border-[#12B8A6]">
                <div className="flex items-center gap-3">
                  {coa.companySnapshot.companyLogoDataUrl && (
                    <img
                      src={coa.companySnapshot.companyLogoDataUrl}
                      alt="Logo"
                      className="h-12 w-12 rounded bg-white p-1 object-contain"
                    />
                  )}
                  <div>
                    <div className="text-sm font-bold">{coa.companySnapshot.organizationName}</div>
                    <div className="text-[11px] text-teal-200">{coa.companySnapshot.laboratoryName}</div>
                    <div className="text-[10px] text-slate-300">{coa.companySnapshot.address}</div>
                  </div>
                </div>
                <div className="sm:text-right">
                  <div className="text-xs font-bold tracking-wider">{coa.companySnapshot.reportHeader}</div>
                  <div className="font-mono text-xs text-teal-200 mt-0.5">{coa.certificateNo} (v{coa.version})</div>
                  <div className="text-[10px] text-slate-300">Issue Date: {coa.issueDate || 'Not Issued'}</div>
                </div>
              </div>

              {coa.status === 'Cancelled' && (
                <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 text-center font-bold text-rose-700">
                  CANCELLED CERTIFICATE — {coa.cancelReason || 'Revoked'}
                </div>
              )}

              {/* Sample Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg bg-[#F5F7FA] p-3.5 text-[11px]">
                <div><span className="text-[#718096] block">Sample ID</span><strong>{coa.sampleSnapshot.sampleId}</strong></div>
                <div><span className="text-[#718096] block">Sample Type</span><strong>{coa.sampleSnapshot.sampleType}</strong></div>
                <div><span className="text-[#718096] block">Customer</span><strong>{coa.sampleSnapshot.customer}</strong></div>
                <div><span className="text-[#718096] block">Sampling Point</span><strong>{coa.sampleSnapshot.samplingPoint}</strong></div>
                <div><span className="text-[#718096] block">Site</span><strong>{coa.sampleSnapshot.site}</strong></div>
                <div><span className="text-[#718096] block">Sampling Date</span><strong>{coa.sampleSnapshot.samplingDate}</strong></div>
                <div><span className="text-[#718096] block">Received Date</span><strong>{coa.sampleSnapshot.receivedDate}</strong></div>
                <div><span className="text-[#718096] block">Condition</span><strong>{coa.sampleSnapshot.sampleCondition}</strong></div>
              </div>
              {coa.additionalSampleSnapshots && coa.additionalSampleSnapshots.length > 0 && (
                <div className="rounded-lg border border-[#E5EAF0] bg-[#F5F7FA]/60 p-3 text-[11px] space-y-1.5">
                  <div className="font-bold text-[#172033]">
                    Additional Included Samples ({coa.additionalSampleSnapshots.length})
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {coa.additionalSampleSnapshots.map((s) => (
                      <span
                        key={s.samplingPointId}
                        className="rounded border border-[#E5EAF0] bg-white px-2 py-1 font-mono text-[10px]"
                      >
                        {s.sampleId} · {s.samplingPoint} · {s.sampleType} ({s.samplingDate})
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Approved Results Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[11px] border border-[#E5EAF0]">
                  <thead className="bg-[#10172A] text-white">
                    <tr>
                      <th className="px-3 py-2">Parameter</th>
                      <th className="px-3 py-2">Method</th>
                      <th className="px-3 py-2">Result</th>
                      <th className="px-3 py-2">Unit</th>
                      <th className="px-3 py-2">Specification</th>
                      <th className="px-3 py-2">Evaluation</th>
                      <th className="px-3 py-2">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EAF0]">
                    {coa.resultsSnapshot.map((r) => (
                      <tr key={r.resultId}>
                        <td className="px-3 py-2 font-semibold">{r.parameterName}</td>
                        <td className="px-3 py-2 font-mono">{r.method}</td>
                        <td className="px-3 py-2 font-mono font-bold">{r.displayValue} (v{r.resultVersion})</td>
                        <td className="px-3 py-2">{r.unit}</td>
                        <td className="px-3 py-2 font-mono text-[#4A5568]">{r.specText}</td>
                        <td className="px-3 py-2">
                          <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${getEvaluationBadgeClasses(r.evaluation)}`}>
                            {r.evaluation}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-[#4A5568]">{r.remarks || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Authorization & QR */}
              <div className="flex flex-col md:flex-row items-stretch gap-4">
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
                  <div className="rounded-lg border border-[#E5EAF0] p-3">
                    <span className="text-[10px] uppercase text-[#718096]">Analyst</span>
                    <div className="font-bold mt-1">{coa.authorizationSnapshot.preparedBy || '-'}</div>
                  </div>
                  <div className="rounded-lg border border-[#E5EAF0] p-3">
                    <span className="text-[10px] uppercase text-[#718096]">Reviewer</span>
                    <div className="font-bold mt-1">{coa.authorizationSnapshot.reviewedBy || '-'}</div>
                    <div className="font-mono text-[10px] text-[#12B8A6]">{coa.authorizationSnapshot.reviewSignatureRef || ''}</div>
                  </div>
                  <div className="rounded-lg border border-[#E5EAF0] p-3">
                    <span className="text-[10px] uppercase text-[#718096]">Lab Manager</span>
                    <div className="font-bold mt-1">{coa.authorizationSnapshot.authorizedBy || coa.authorizationSnapshot.approvedBy || '-'}</div>
                    <div className="font-mono text-[10px] text-[#16A085]">{coa.authorizationSnapshot.coaSignatureRef || coa.authorizationSnapshot.approvalSignatureRef || ''}</div>
                  </div>
                </div>
                {qrDataUrl && (
                  <div className="flex flex-col items-center justify-center rounded-lg border border-[#E5EAF0] p-3 shrink-0">
                    <img src={qrDataUrl} alt="QR Verification" className="h-24 w-24" />
                    <a
                      href={coa.verificationUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-[#0F766E] hover:underline"
                    >
                      Test QR Verification <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'distribute' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-white">
                  Email Distribution (Gmail OAuth)
                </h3>
                {!isGmailAuthConfigured() && (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/20 p-3 text-amber-800 dark:text-amber-200">
                    Gmail OAuth is not configured in this environment. Email sends will not be simulated — download the PDF to share manually.
                  </div>
                )}
                <form onSubmit={handleSendEmail} className="space-y-3">
                  <div>
                    <label className="block text-[11px] text-[#718096] mb-1">Recipient Email *</label>
                    <input
                      type="email"
                      required
                      value={emailTo}
                      onChange={(e) => setEmailTo(e.target.value)}
                      placeholder="client@company.com"
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#718096] mb-1">CC (Optional)</label>
                    <input
                      value={emailCc}
                      onChange={(e) => setEmailCc(e.target.value)}
                      placeholder="qa@company.com"
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#718096] mb-1">Message</label>
                    <textarea
                      rows={3}
                      value={emailMessage}
                      onChange={(e) => setEmailMessage(e.target.value)}
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isWorking || !permissions.canDistribute}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-4 py-2 font-semibold text-white hover:bg-[#0d645d] disabled:opacity-40"
                  >
                    <Mail className="h-3.5 w-3.5" /> Send Certificate Notification
                  </button>
                </form>
              </div>

              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#172033] dark:text-white">
                  Direct Export &amp; Public Verification URL
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#10172A] px-4 py-2 font-semibold text-white"
                  >
                    <Download className="h-3.5 w-3.5" /> Download PDF
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintPdf}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-4 py-2 font-semibold"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print PDF
                  </button>
                </div>
                <div className="pt-2">
                  <label className="block text-[11px] text-[#718096] mb-1">Public Verification URL (Tokenized)</label>
                  <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-2 font-mono text-[10px] break-all">
                    {coa.verificationUrl}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'revisions' && (
            <div className="space-y-4">
              {permissions.canRevise && coa.status !== 'Cancelled' && (
                <form onSubmit={handleCreateRevision} className="rounded-xl border border-[#12B8A6]/35 bg-[#12B8A6]/[0.04] p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#0F766E] dark:text-[#21C7B7]">
                    Create Amended / Reissued Certificate (Preserves {coa.certificateNo})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#718096] mb-1">Revision Type</label>
                      <select
                        value={revAction}
                        onChange={(e) => setRevAction(e.target.value as 'Amended' | 'Reissued')}
                        className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                      >
                        <option value="Amended">Amended Certificate</option>
                        <option value="Reissued">Reissued Certificate</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#718096] mb-1">Changed Information</label>
                      <input
                        value={revChangedInfo}
                        onChange={(e) => setRevChangedInfo(e.target.value)}
                        placeholder="e.g. Updated parameter v2 after re-test"
                        className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#718096] mb-1">Mandatory Revision Reason *</label>
                    <textarea
                      required
                      rows={2}
                      value={revReason}
                      onChange={(e) => setRevReason(e.target.value)}
                      placeholder="Explain why a new certificate version is required..."
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="submit"
                      disabled={isWorking}
                      className="rounded-lg bg-[#0F766E] px-4 py-1.5 font-semibold text-white hover:bg-[#0d645d]"
                    >
                      Issue New {revAction} Draft (v{coa.version + 1})
                    </button>
                    {permissions.canCancel && (
                      <button
                        type="button"
                        onClick={() => setShowCancelBox((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-300 px-3 py-1.5 font-semibold text-rose-700 dark:text-rose-300"
                      >
                        <Ban className="h-3.5 w-3.5" /> Cancel This Certificate
                      </button>
                    )}
                  </div>
                </form>
              )}

              {showCancelBox && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/25 p-4 space-y-2.5">
                  <p className="font-bold text-rose-800 dark:text-rose-200">
                    Revoke / Cancel {coa.certificateNo} (Public QR verification will show CANCELLED)
                  </p>
                  <textarea
                    rows={2}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Mandatory cancellation reason..."
                    className="w-full rounded-lg border border-rose-300 bg-white dark:bg-slate-900 px-3 py-1.5"
                  />
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setShowCancelBox(false)} className="rounded-lg border border-[#E5EAF0] px-3 py-1.5">
                      Close
                    </button>
                    <button
                      type="button"
                      disabled={isWorking}
                      onClick={handleCancelCoa}
                      className="rounded-lg bg-[#E05252] px-3.5 py-1.5 font-semibold text-white"
                    >
                      Confirm Cancellation
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {[...coa.revisions].reverse().map((r) => (
                  <div key={r.id} className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#172033] dark:text-white">
                        v{r.version} · {r.action} · {r.newCertificateNo}
                      </span>
                      <span className="font-mono text-[10px] text-[#718096]">
                        {new Date(r.revisedAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1">Reason: {r.reason}</p>
                    <p className="text-[11px] text-[#718096]">
                      Changes: {r.changedInfo} · By {r.revisedBy}
                      {r.previousCertificateNo !== '-' ? ` · Prior: ${r.previousCertificateNo}` : ''}
                    </p>
                  </div>
                ))}
              </div>
              {isOfficial && (
                <p className="text-[11px] text-[#718096] italic">
                  This certificate snapshot is locked and immutable. Corrections always generate a new versioned certificate.
                </p>
              )}
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 overflow-x-auto">
              {distLogs.length === 0 ? (
                <p className="py-10 text-center text-[#718096]">No downloads, prints, or emails recorded for this certificate yet.</p>
              ) : (
                <table className="w-full text-left text-xs min-w-[640px]">
                  <thead className="bg-[#F5F7FA] dark:bg-slate-900/70 text-[10px] uppercase tracking-wider text-[#718096]">
                    <tr>
                      <th className="px-3.5 py-2.5">Date</th>
                      <th className="px-3.5 py-2.5">Channel</th>
                      <th className="px-3.5 py-2.5">Recipient</th>
                      <th className="px-3.5 py-2.5">Status</th>
                      <th className="px-3.5 py-2.5">By</th>
                      <th className="px-3.5 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                    {distLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="px-3.5 py-2 font-mono text-[11px]">{new Date(l.sentAt).toLocaleString()}</td>
                        <td className="px-3.5 py-2 font-semibold">{l.channel}</td>
                        <td className="px-3.5 py-2">{l.recipient || '-'}</td>
                        <td className="px-3.5 py-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              l.status === 'Failed'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {l.status}
                          </span>
                          {l.errorMessage && <div className="text-[10px] text-rose-600">{l.errorMessage}</div>}
                        </td>
                        <td className="px-3.5 py-2 text-[#718096]">{l.sentBy}</td>
                        <td className="px-3.5 py-2 text-right">
                          {l.channel === 'Email' && l.recipient && (
                            <button
                              type="button"
                              onClick={() => {
                                setEmailTo(l.recipient || '');
                                setEmailCc(l.cc || '');
                                setActiveTab('distribute');
                              }}
                              className="text-[11px] font-semibold text-[#12B8A6] hover:underline"
                            >
                              Re-send
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
