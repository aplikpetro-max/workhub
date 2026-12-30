import React, { useMemo, useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle2, FileBadge2, Lock, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CoaDocument } from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { allocateNextCoaNumber } from '../../services/db';
import { FlattenedAnalyticalResult, generateSignatureRef } from '../analyticalResults/analyticalHelpers';
import {
  buildPublicVerificationUrl,
  computeSnapshotChecksum,
  generateVerificationToken,
  getCoaEligibleSampleGroups,
  getDefaultCoaSettings,
  snapshotFromFlattenedResult,
  syncPublicVerificationToServer,
} from './coaHelpers';
import { getActiveQcHoldImpactForSample, getQcPermissions } from '../qc/qcHelpers';

interface CoaGenerateModalProps {
  isOpen: boolean;
  onClose: () => void;
  allResults: readonly FlattenedAnalyticalResult[];
  initialSamplingPointId?: string;
  onCreated: (coa: CoaDocument) => void;
}

export const CoaGenerateModal: React.FC<CoaGenerateModalProps> = ({
  isOpen,
  onClose,
  allResults,
  initialSamplingPointId,
  onCreated,
}) => {
  const {
    coaDocuments,
    coaSettings,
    qcBatches,
    qcSettings,
    userProfile,
    saveCoaDocument,
    appendLimsAuditLog,
  } = useApp();
  const qcPermissions = useMemo(() => getQcPermissions(DEFAULT_ORGANIZATION_ID), []);
  const [selectedSpId, setSelectedSpId] = useState<string>('');
  const [internalNotes, setInternalNotes] = useState('');
  const [initialStatus, setInitialStatus] = useState<'Draft' | 'Awaiting Approval'>('Awaiting Approval');
  const [qcHoldOverrideReason, setQcHoldOverrideReason] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && initialSamplingPointId) {
      setSelectedSpId(initialSamplingPointId);
    } else if (!isOpen) {
      setSelectedSpId('');
      setErrorMsg(null);
    }
  }, [isOpen, initialSamplingPointId]);

  const eligibleGroups = useMemo(
    () => getCoaEligibleSampleGroups(allResults, coaDocuments),
    [allResults, coaDocuments]
  );

  const selectedGroup = eligibleGroups.find((g) => g.samplingPointId === selectedSpId) || eligibleGroups[0];

  const qcHoldImpact = useMemo(() => {
    if (!selectedGroup) return { isHeld: false, blockingBatches: [], reasons: [] };
    return getActiveQcHoldImpactForSample(
      {
        samplingPointId: selectedGroup.samplingPointId,
        sampleId: selectedGroup.sampleId,
        methods: selectedGroup.approvedResults.map((r) => r.method).filter(Boolean),
        instrumentIds: selectedGroup.approvedResults
          .map((r) => r.linkedInstrument?.id || r.param.instrumentId || '')
          .filter(Boolean),
      },
      qcBatches,
      qcSettings
    );
  }, [selectedGroup, qcBatches, qcSettings]);

  const canOverrideHold =
    Boolean(qcSettings?.allowManagerCoaHoldOverride) && qcPermissions.canRelease;
  const isBlockedByQcHold =
    qcHoldImpact.isHeld && (!canOverrideHold || !qcHoldOverrideReason.trim());

  if (!isOpen) return null;

  const handleGenerate = async () => {
    if (!selectedGroup) return;
    if (selectedGroup.approvedResults.length === 0) {
      setErrorMsg('Cannot generate COA: zero results have final Manager Approval.');
      return;
    }
    if (isBlockedByQcHold) {
      setErrorMsg(
        canOverrideHold
          ? 'Active QC Hold affects this sample. Provide a documented Manager override reason to continue.'
          : 'Active QC Hold blocks COA generation for this sample under organization policy.'
      );
      return;
    }

    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const settings =
        coaSettings ??
        getDefaultCoaSettings(
          DEFAULT_ORGANIZATION_ID,
          userProfile?.company || 'WorkHub Laboratory',
          userProfile?.facility || 'Main Testing Laboratory',
          userProfile?.email || ''
        );

      const certificateNo = await allocateNextCoaNumber(
        DEFAULT_ORGANIZATION_ID,
        settings.numbering
      );
      const resultsSnapshot = selectedGroup.approvedResults.map(snapshotFromFlattenedResult);
      const token = generateVerificationToken();
      const verificationUrl = buildPublicVerificationUrl(token);
      const checksum = await computeSnapshotChecksum({
        certificateNo,
        version: 1,
        sampleId: selectedGroup.sampleId,
        resultsSnapshot,
      });

      const firstRes = selectedGroup.approvedResults[0];
      const now = new Date().toISOString();
      const actor = userProfile?.name || 'WorkHub User';
      const coaId = `COA-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const newCoa: CoaDocument = {
        id: coaId,
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: selectedGroup.site || settings.numbering.siteCode,
        certificateNo,
        version: 1,
        status: initialStatus,
        verificationToken: token,
        verificationUrl,
        companySnapshot: {
          organizationName: settings.organizationName,
          laboratoryName: settings.laboratoryName,
          companyLogoDataUrl: settings.companyLogoDataUrl,
          address: settings.address,
          contactEmail: settings.contactEmail,
          contactPhone: settings.contactPhone,
          website: settings.website,
          reportHeader: settings.reportHeader,
          reportFooter: settings.reportFooter,
          disclaimerText: settings.disclaimerText,
        },
        sampleSnapshot: {
          sampleId: selectedGroup.sampleId,
          sampleRegisterNo: selectedGroup.sampleRegisterNo,
          samplingPointId: selectedGroup.samplingPointId,
          sampleType: selectedGroup.sampleType,
          customer: selectedGroup.customer,
          samplingPoint: selectedGroup.samplingPoint,
          site: selectedGroup.site,
          samplingDate: selectedGroup.samplingDate,
          receivedDate: selectedGroup.receivedDate,
          sampleCondition: selectedGroup.sampleCondition,
          testRequestNo: selectedGroup.testRequestNo,
        },
        resultsSnapshot,
        authorizationSnapshot: {
          preparedBy: firstRes.analyst,
          preparedAt: firstRes.param.submittedAt || now,
          reviewedBy: firstRes.param.reviewedBy,
          reviewedAt: firstRes.param.reviewedAt,
          reviewSignatureRef: firstRes.param.reviewSignatureRef,
          approvedBy: firstRes.param.approvedBy,
          approvedAt: firstRes.param.approvedAt,
          approvalSignatureRef: firstRes.param.approvalSignatureRef,
          coaSignatureRef: generateSignatureRef('COA'),
        },
        displayOptionsSnapshot: { ...settings.displayOptions },
        revisions: [
          {
            id: `CREV-${Date.now().toString(36).toUpperCase()}`,
            version: 1,
            action: 'Original',
            previousCertificateNo: '-',
            newCertificateNo: certificateNo,
            reason: 'Initial COA generated from approved analytical results.',
            changedInfo: `Included ${resultsSnapshot.length} approved parameter(s).`,
            revisedBy: actor,
            revisedByEmail: userProfile?.email,
            revisedAt: now,
          },
        ],
        pdfChecksum: checksum,
        internalNotes: internalNotes.trim() || undefined,
        hasOosResults: selectedGroup.hasOos,
        createdBy: actor,
        createdByEmail: userProfile?.email,
        createdAt: now,
        updatedAt: now,
      };

      await saveCoaDocument(newCoa);
      await syncPublicVerificationToServer(newCoa, [...coaDocuments, newCoa]);
      await appendLimsAuditLog({
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: newCoa.siteId,
        entityType: 'coa_document',
        entityId: newCoa.id,
        entityLabel: `${newCoa.certificateNo} (v1)`,
        action: 'GENERATE_COA',
        actor,
        actorEmail: userProfile?.email,
        newState: initialStatus,
        details: qcHoldImpact.isHeld
          ? `Generated from ${resultsSnapshot.length} approved result(s) for sample ${selectedGroup.sampleId}. MANAGER QC HOLD OVERRIDE: ${qcHoldOverrideReason.trim()}`
          : `Generated from ${resultsSnapshot.length} approved result(s) for sample ${selectedGroup.sampleId}.`,
        signatureRef: newCoa.authorizationSnapshot.coaSignatureRef,
      });

      onCreated(newCoa);
      setInternalNotes('');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to generate COA.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
      <div className="flex w-full max-w-3xl max-h-[90vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#12B8A6]/15 text-[#12B8A6]">
              <FileBadge2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                Generate Certificate of Analysis
              </h2>
              <p className="text-[11px] text-[#718096]">
                Strictly includes only results with final Laboratory Manager Approval.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-[#718096] hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          {eligibleGroups.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-[#718096]">
              <Lock className="mx-auto h-7 w-7 opacity-40" />
              <p className="font-semibold text-[#172033] dark:text-white">
                No samples have final Manager Approval yet.
              </p>
              <p className="max-w-md mx-auto">
                Unapproved results can never be included in an official COA. Complete the 3-tier review &amp; approval workflow in <strong>Analytical Results</strong> first.
              </p>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-[11px] font-semibold text-[#718096] mb-1.5">
                  Select Sample with Approved Results ({eligibleGroups.length} eligible)
                </label>
                <div className="grid grid-cols-1 gap-2 max-h-52 overflow-y-auto pr-1">
                  {eligibleGroups.map((g) => {
                    const active = selectedGroup?.samplingPointId === g.samplingPointId;
                    return (
                      <button
                        key={g.samplingPointId}
                        type="button"
                        onClick={() => setSelectedSpId(g.samplingPointId)}
                        className={`text-left rounded-xl border p-3 transition-colors ${
                          active
                            ? 'border-[#12B8A6] bg-[#12B8A6]/10'
                            : 'border-[#E5EAF0] dark:border-slate-800 hover:bg-[#F5F7FA] dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#172033] dark:text-white">
                            {g.sampleId} — {g.samplingPoint}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" /> {g.approvedResults.length} approved
                            </span>
                            {g.unapprovedCount > 0 && (
                              <span className="rounded bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                {g.unapprovedCount} excluded (unapproved)
                              </span>
                            )}
                            {g.existingCoaCount > 0 && (
                              <span className="rounded bg-sky-50 dark:bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                                {g.existingCoaCount} existing COA
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="mt-1 text-[11px] text-[#718096]">
                          Customer: {g.customer} · Type: {g.sampleType} · Sampled: {g.samplingDate}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedGroup && (
                <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
                      Snapshot Preview ({selectedGroup.approvedResults.length} Approved Parameter(s))
                    </span>
                    {selectedGroup.hasOos && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E05252]">
                        <AlertTriangle className="h-3.5 w-3.5" /> Contains OOS parameter(s)
                      </span>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="text-[#718096] border-b border-[#E5EAF0] dark:border-slate-800">
                        <tr>
                          <th className="py-1.5 pr-3">Parameter</th>
                          <th className="py-1.5 pr-3">Result</th>
                          <th className="py-1.5 pr-3">Spec</th>
                          <th className="py-1.5 pr-3">Eval</th>
                          <th className="py-1.5">Approved By</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                        {selectedGroup.approvedResults.map((r) => (
                          <tr key={r.resultId}>
                            <td className="py-1.5 pr-3 font-medium">{r.parameterName}</td>
                            <td className="py-1.5 pr-3 font-mono font-bold">
                              {r.displayValue} {r.unit} (v{r.version})
                            </td>
                            <td className="py-1.5 pr-3 font-mono text-[#718096]">{r.specText}</td>
                            <td className="py-1.5 pr-3 font-bold">{r.evaluation}</td>
                            <td className="py-1.5 text-[#718096]">{r.param.approvedBy || '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {qcHoldImpact.isHeld && (
                <div className="rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 p-3.5 space-y-2 text-rose-800 dark:text-rose-200">
                  <div className="flex items-center gap-2 font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Active QC Hold Impacts This Sample
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                    {qcHoldImpact.reasons.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                  {canOverrideHold ? (
                    <div className="pt-1">
                      <label className="block text-[11px] font-semibold mb-1">
                        Manager Exception Override Reason (Audit Logged)
                      </label>
                      <input
                        value={qcHoldOverrideReason}
                        onChange={(e) => setQcHoldOverrideReason(e.target.value)}
                        placeholder="Document technical justification to generate under QC hold..."
                        className="w-full rounded-lg border border-rose-300 dark:border-rose-500/40 bg-white dark:bg-slate-900 px-3 py-1.5 text-[#172033] dark:text-white"
                      />
                    </div>
                  ) : (
                    <p className="text-[11px] font-medium">
                      COA generation is blocked until the impacting QC batch is resolved and released by a Laboratory Manager.
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Initial Workflow Status</label>
                  <select
                    value={initialStatus}
                    onChange={(e) => setInitialStatus(e.target.value as 'Draft' | 'Awaiting Approval')}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  >
                    <option value="Awaiting Approval">Awaiting Approval</option>
                    <option value="Draft">Draft</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Internal Notes (Not shown on public QR)</label>
                  <input
                    value={internalNotes}
                    onChange={(e) => setInternalNotes(e.target.value)}
                    placeholder="Optional internal note"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5 text-xs">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-4 py-2 font-semibold">
            Cancel
          </button>
          <button
            type="button"
            disabled={!selectedGroup || isGenerating || isBlockedByQcHold}
            onClick={handleGenerate}
            className="rounded-lg bg-[#0F766E] px-4 py-2 font-semibold text-white hover:bg-[#0d645d] disabled:opacity-40"
          >
            {isGenerating ? 'Allocating Number...' : 'Generate Immutable COA Snapshot'}
          </button>
        </div>
      </div>
    </div>
  );
};
