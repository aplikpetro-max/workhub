import React, { useMemo, useState, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  FileBadge2,
  Filter,
  Lock,
  Search,
  Square,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CoaDocument, CoaSampleSnapshot } from '../../types';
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

type InitialCoaStatusOption = 'Draft' | 'Awaiting Review' | 'Awaiting Approval';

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

  // Multi-sample and per-parameter selection state
  const [selectedSpIds, setSelectedSpIds] = useState<string[]>([]);
  const [selectedResultIds, setSelectedResultIds] = useState<Set<string>>(new Set());

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sampleTypeFilter, setSampleTypeFilter] = useState('ALL');
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [samplingPointFilter, setSamplingPointFilter] = useState('ALL');

  const [internalNotes, setInternalNotes] = useState('');
  const [initialStatus, setInitialStatus] = useState<InitialCoaStatusOption>('Draft');
  const [qcHoldOverrideReason, setQcHoldOverrideReason] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const eligibleGroups = useMemo(
    () => getCoaEligibleSampleGroups(allResults, coaDocuments),
    [allResults, coaDocuments]
  );

  // Initialize default selection when modal opens
  useEffect(() => {
    if (!isOpen) {
      setSelectedSpIds([]);
      setSelectedResultIds(new Set());
      setSearchQuery('');
      setDateFrom('');
      setDateTo('');
      setSampleTypeFilter('ALL');
      setCustomerFilter('ALL');
      setSamplingPointFilter('ALL');
      setInternalNotes('');
      setInitialStatus('Draft');
      setQcHoldOverrideReason('');
      setErrorMsg(null);
      return;
    }

    const defaultGroup =
      (initialSamplingPointId
        ? eligibleGroups.find((g) => g.samplingPointId === initialSamplingPointId)
        : undefined) || eligibleGroups[0];

    if (defaultGroup) {
      setSelectedSpIds([defaultGroup.samplingPointId]);
      setSelectedResultIds(new Set(defaultGroup.approvedResults.map((r) => r.resultId)));
    }
  }, [isOpen, initialSamplingPointId, eligibleGroups]);

  // Filter options derived from eligible samples
  const filterOptions = useMemo(() => {
    const sampleTypes = Array.from(new Set(eligibleGroups.map((g) => g.sampleType).filter(Boolean))).sort();
    const customers = Array.from(new Set(eligibleGroups.map((g) => g.customer).filter(Boolean))).sort();
    const samplingPoints = Array.from(new Set(eligibleGroups.map((g) => g.samplingPoint).filter(Boolean))).sort();
    return { sampleTypes, customers, samplingPoints };
  }, [eligibleGroups]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return eligibleGroups.filter((g) => {
      if (dateFrom && g.samplingDate < dateFrom) return false;
      if (dateTo && g.samplingDate > dateTo) return false;
      if (sampleTypeFilter !== 'ALL' && g.sampleType !== sampleTypeFilter) return false;
      if (customerFilter !== 'ALL' && g.customer !== customerFilter) return false;
      if (samplingPointFilter !== 'ALL' && g.samplingPoint !== samplingPointFilter) return false;
      if (q) {
        const hay = `${g.sampleId} ${g.samplingPoint} ${g.customer} ${g.sampleType} ${g.sampleRegisterNo || ''} ${g.testRequestNo || ''} ${g.approvedResults.map((r) => r.parameterName).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [eligibleGroups, searchQuery, dateFrom, dateTo, sampleTypeFilter, customerFilter, samplingPointFilter]);

  const selectedGroups = useMemo(
    () =>
      selectedSpIds
        .map((id) => eligibleGroups.find((g) => g.samplingPointId === id))
        .filter((g): g is NonNullable<typeof g> => Boolean(g)),
    [selectedSpIds, eligibleGroups]
  );

  const selectedResultsList = useMemo(() => {
    const out: Array<{ group: (typeof selectedGroups)[number]; result: FlattenedAnalyticalResult }> = [];
    for (const g of selectedGroups) {
      for (const r of g.approvedResults) {
        if (selectedResultIds.has(r.resultId)) {
          out.push({ group: g, result: r });
        }
      }
    }
    return out;
  }, [selectedGroups, selectedResultIds]);

  const hasSelectedOos = useMemo(
    () => selectedResultsList.some((item) => item.result.evaluation === 'FAIL'),
    [selectedResultsList]
  );

  // Aggregate QC Hold impact across ALL selected samples & selected parameters
  const qcHoldImpact = useMemo(() => {
    if (selectedGroups.length === 0) {
      return { isHeld: false, blockingBatches: [] as string[], reasons: [] as string[] };
    }
    const reasonsSet = new Set<string>();
    const batchesSet = new Set<string>();
    let isHeld = false;

    for (const g of selectedGroups) {
      const chosenForGroup = g.approvedResults.filter((r) => selectedResultIds.has(r.resultId));
      const scopeResults = chosenForGroup.length > 0 ? chosenForGroup : g.approvedResults;
      const impact = getActiveQcHoldImpactForSample(
        {
          samplingPointId: g.samplingPointId,
          sampleId: g.sampleId,
          methods: scopeResults.map((r) => r.method).filter(Boolean),
          instrumentIds: scopeResults
            .map((r) => r.linkedInstrument?.id || r.param.instrumentId || '')
            .filter(Boolean),
        },
        qcBatches,
        qcSettings
      );
      if (impact.isHeld) {
        isHeld = true;
        impact.reasons.forEach((r) => reasonsSet.add(`[${g.sampleId}] ${r}`));
        impact.blockingBatches.forEach((b) => batchesSet.add(b.id));
      }
    }

    return {
      isHeld,
      blockingBatches: Array.from(batchesSet),
      reasons: Array.from(reasonsSet),
    };
  }, [selectedGroups, selectedResultIds, qcBatches, qcSettings]);

  const canOverrideHold =
    Boolean(qcSettings?.allowManagerCoaHoldOverride) && qcPermissions.canRelease;
  const isBlockedByQcHold =
    qcHoldImpact.isHeld && (!canOverrideHold || !qcHoldOverrideReason.trim());

  const toggleSample = (spId: string) => {
    const group = eligibleGroups.find((g) => g.samplingPointId === spId);
    if (!group) return;
    setErrorMsg(null);

    setSelectedSpIds((prev) => {
      const exists = prev.includes(spId);
      if (exists) {
        setSelectedResultIds((prevRes) => {
          const next = new Set(prevRes);
          for (const r of group.approvedResults) next.delete(r.resultId);
          return next;
        });
        return prev.filter((id) => id !== spId);
      }
      setSelectedResultIds((prevRes) => {
        const next = new Set(prevRes);
        for (const r of group.approvedResults) next.add(r.resultId);
        return next;
      });
      return [...prev, spId];
    });
  };

  const toggleParameter = (resultId: string) => {
    setErrorMsg(null);
    setSelectedResultIds((prev) => {
      const next = new Set(prev);
      if (next.has(resultId)) next.delete(resultId);
      else next.add(resultId);
      return next;
    });
  };

  const setGroupParameters = (spId: string, selectAll: boolean) => {
    const group = eligibleGroups.find((g) => g.samplingPointId === spId);
    if (!group) return;
    setSelectedResultIds((prev) => {
      const next = new Set(prev);
      for (const r of group.approvedResults) {
        if (selectAll) next.add(r.resultId);
        else next.delete(r.resultId);
      }
      return next;
    });
  };

  if (!isOpen) return null;

  const toSampleSnapshot = (g: (typeof eligibleGroups)[number]): CoaSampleSnapshot => ({
    sampleId: g.sampleId,
    sampleRegisterNo: g.sampleRegisterNo,
    samplingPointId: g.samplingPointId,
    sampleType: g.sampleType,
    customer: g.customer,
    samplingPoint: g.samplingPoint,
    site: g.site,
    samplingDate: g.samplingDate,
    receivedDate: g.receivedDate,
    sampleCondition: g.sampleCondition,
    testRequestNo: g.testRequestNo,
  });

  const handleGenerate = async () => {
    if (selectedGroups.length === 0) {
      setErrorMsg('Select at least one sample with approved analytical results.');
      return;
    }
    if (selectedResultsList.length === 0) {
      setErrorMsg('Select at least one approved parameter to include in this certificate.');
      return;
    }
    if (isBlockedByQcHold) {
      setErrorMsg(
        canOverrideHold
          ? 'Active QC Hold affects selected sample(s). Provide a documented Manager override reason to continue.'
          : 'Active QC Hold blocks COA generation for selected sample(s) under organization policy.'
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

      // Include selected samples that have at least one checked parameter
      const activeSampleIds = new Set(selectedResultsList.map((x) => x.group.samplingPointId));
      const activeGroups = selectedGroups.filter((g) => activeSampleIds.has(g.samplingPointId));
      const primaryGroup = activeGroups[0];
      const extraGroups = activeGroups.slice(1);

      const resultsSnapshot = selectedResultsList.map(({ group, result }) => {
        const snap = snapshotFromFlattenedResult(result);
        if (activeGroups.length > 1) {
          snap.remarks = [snap.remarks, `Sample: ${group.sampleId}`].filter(Boolean).join(' · ');
        }
        return snap;
      });

      const token = generateVerificationToken();
      const verificationUrl = buildPublicVerificationUrl(token);
      const checksum = await computeSnapshotChecksum({
        certificateNo,
        version: 1,
        sampleId: primaryGroup.sampleId,
        resultsSnapshot,
      });

      const firstRes = selectedResultsList[0].result;
      const now = new Date().toISOString();
      const actor = userProfile?.name || 'WorkHub User';
      const coaId = `COA-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const newCoa: CoaDocument = {
        id: coaId,
        organizationId: DEFAULT_ORGANIZATION_ID,
        siteId: primaryGroup.site || settings.numbering.siteCode,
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
        sampleSnapshot: toSampleSnapshot(primaryGroup),
        ...(extraGroups.length > 0
          ? { additionalSampleSnapshots: extraGroups.map(toSampleSnapshot) }
          : {}),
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
            reason: 'Initial COA generated from selected approved analytical results.',
            changedInfo: `Included ${resultsSnapshot.length} approved parameter(s) across ${activeGroups.length} sample(s).`,
            revisedBy: actor,
            revisedByEmail: userProfile?.email,
            revisedAt: now,
          },
        ],
        pdfChecksum: checksum,
        internalNotes: internalNotes.trim() || undefined,
        hasOosResults: hasSelectedOos,
        createdBy: actor,
        createdByEmail: userProfile?.email,
        createdAt: now,
        updatedAt: now,
      };

      await saveCoaDocument(newCoa);
      await syncPublicVerificationToServer(newCoa, [...coaDocuments, newCoa]);
      const sampleLabel = activeGroups.map((g) => g.sampleId).join(', ');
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
          ? `Generated from ${resultsSnapshot.length} approved result(s) across ${activeGroups.length} sample(s) (${sampleLabel}). MANAGER QC HOLD OVERRIDE: ${qcHoldOverrideReason.trim()}`
          : `Generated from ${resultsSnapshot.length} approved result(s) across ${activeGroups.length} sample(s) (${sampleLabel}).`,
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
      <div className="flex w-full max-w-4xl max-h-[92vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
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
                Select one or more samples and exact approved parameters to build a controlled COA draft.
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
              {/* Filter Bar */}
              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/60 dark:bg-slate-900/40 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#718096]">
                  <Filter className="h-3.5 w-3.5 text-[#12B8A6]" />
                  <span>Filter Eligible Samples ({filteredGroups.length} of {eligibleGroups.length})</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[11px]">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search Sample ID, param, customer..."
                      className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 pl-7 pr-2.5 py-1.5"
                    />
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      title="Sample Date From"
                      className="w-1/2 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
                    />
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      title="Sample Date To"
                      className="w-1/2 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
                    />
                  </div>
                  <select
                    value={sampleTypeFilter}
                    onChange={(e) => setSampleTypeFilter(e.target.value)}
                    className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                  >
                    <option value="ALL">All Sample Types</option>
                    {filterOptions.sampleTypes.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                  <select
                    value={customerFilter}
                    onChange={(e) => setCustomerFilter(e.target.value)}
                    className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                  >
                    <option value="ALL">All Customers</option>
                    {filterOptions.customers.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    value={samplingPointFilter}
                    onChange={(e) => setSamplingPointFilter(e.target.value)}
                    className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 sm:col-span-2 lg:col-span-2"
                  >
                    <option value="ALL">All Sampling Points</option>
                    {filterOptions.samplingPoints.map((sp) => (
                      <option key={sp} value={sp}>{sp}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Multi-Sample Selection */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="text-[11px] font-semibold text-[#718096]">
                    1. Select Sample(s) ({selectedGroups.length} selected)
                  </label>
                  {selectedSpIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSpIds([]);
                        setSelectedResultIds(new Set());
                      }}
                      className="text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      Clear selection
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-1">
                  {filteredGroups.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#CBD5E1] dark:border-slate-700 py-6 text-center text-[#718096]">
                      No eligible samples match the current filters.
                    </div>
                  ) : (
                    filteredGroups.map((g) => {
                      const active = selectedSpIds.includes(g.samplingPointId);
                      const isPrimary = selectedSpIds[0] === g.samplingPointId;
                      const chosenParamCount = g.approvedResults.filter((r) => selectedResultIds.has(r.resultId)).length;
                      return (
                        <button
                          key={g.samplingPointId}
                          type="button"
                          onClick={() => toggleSample(g.samplingPointId)}
                          className={`text-left rounded-xl border p-3 transition-colors ${
                            active
                              ? 'border-[#12B8A6] bg-[#12B8A6]/10'
                              : 'border-[#E5EAF0] dark:border-slate-800 hover:bg-[#F5F7FA] dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 font-mono font-bold text-[#172033] dark:text-white">
                              {active ? (
                                <CheckSquare className="h-4 w-4 text-[#0F766E] shrink-0" />
                              ) : (
                                <Square className="h-4 w-4 text-slate-400 shrink-0" />
                              )}
                              <span>{g.sampleId} — {g.samplingPoint}</span>
                              {isPrimary && (
                                <span className="rounded bg-[#0F766E] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                                  Primary
                                </span>
                              )}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" />
                                {active ? `${chosenParamCount}/${g.approvedResults.length}` : g.approvedResults.length} approved
                              </span>
                              {g.unapprovedCount > 0 && (
                                <span className="rounded bg-amber-50 dark:bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                                  {g.unapprovedCount} excluded
                                </span>
                              )}
                              {g.existingCoaCount > 0 && (
                                <span className="rounded bg-sky-50 dark:bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                                  {g.existingCoaCount} COA
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="mt-1 pl-6 text-[11px] text-[#718096]">
                            Customer: {g.customer} · Type: {g.sampleType} · Sampled: {g.samplingDate}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Per-Parameter Selection & Draft Snapshot Preview */}
              {selectedGroups.length > 0 && (
                <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#172033] dark:text-slate-200">
                      2. Select Parameters &amp; Draft Preview ({selectedResultsList.length} parameter(s) across {selectedGroups.length} sample(s))
                    </span>
                    {hasSelectedOos && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#E05252]">
                        <AlertTriangle className="h-3.5 w-3.5" /> Contains OOS parameter(s)
                      </span>
                    )}
                  </div>

                  <div className="space-y-3">
                    {selectedGroups.map((g) => (
                      <div key={g.samplingPointId} className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 overflow-hidden">
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F5F7FA] dark:bg-slate-900/60 px-3 py-2">
                          <div className="font-mono text-[11px] font-bold text-[#172033] dark:text-white">
                            {g.sampleId} · {g.samplingPoint} ({g.customer})
                          </div>
                          <div className="flex items-center gap-2 text-[10px]">
                            <button
                              type="button"
                              onClick={() => setGroupParameters(g.samplingPointId, true)}
                              className="font-semibold text-[#0F766E] hover:underline"
                            >
                              Select all
                            </button>
                            <span className="text-slate-300">|</span>
                            <button
                              type="button"
                              onClick={() => setGroupParameters(g.samplingPointId, false)}
                              className="font-semibold text-[#718096] hover:underline"
                            >
                              Clear
                            </button>
                          </div>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-[11px]">
                            <thead className="text-[#718096] border-b border-[#E5EAF0] dark:border-slate-800">
                              <tr>
                                <th className="py-1.5 px-3 w-8">Inc.</th>
                                <th className="py-1.5 pr-3">Parameter</th>
                                <th className="py-1.5 pr-3">Method</th>
                                <th className="py-1.5 pr-3">Result</th>
                                <th className="py-1.5 pr-3">Spec</th>
                                <th className="py-1.5 pr-3">Eval</th>
                                <th className="py-1.5 pr-3">Approved By</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                              {g.approvedResults.map((r) => {
                                const checked = selectedResultIds.has(r.resultId);
                                return (
                                  <tr
                                    key={r.resultId}
                                    onClick={() => toggleParameter(r.resultId)}
                                    className={`cursor-pointer transition-colors ${
                                      checked ? 'bg-[#12B8A6]/[0.05]' : 'opacity-60 hover:opacity-100'
                                    }`}
                                  >
                                    <td className="py-1.5 px-3">
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() => {}}
                                        className="rounded border-slate-300 text-[#0F766E] focus:ring-[#12B8A6]"
                                      />
                                    </td>
                                    <td className="py-1.5 pr-3 font-medium">{r.parameterName}</td>
                                    <td className="py-1.5 pr-3 font-mono text-[#718096]">{r.method}</td>
                                    <td className="py-1.5 pr-3 font-mono font-bold">
                                      {r.displayValue} {r.unit} (v{r.version})
                                    </td>
                                    <td className="py-1.5 pr-3 font-mono text-[#718096]">{r.specText}</td>
                                    <td className="py-1.5 pr-3 font-bold">{r.evaluation}</td>
                                    <td className="py-1.5 pr-3 text-[#718096]">{r.param.approvedBy || '-'}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {qcHoldImpact.isHeld && (
                <div className="rounded-xl border border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/30 p-3.5 space-y-2 text-rose-800 dark:text-rose-200">
                  <div className="flex items-center gap-2 font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    Active QC Hold Impacts Selected Sample(s)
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
                    onChange={(e) => setInitialStatus(e.target.value as InitialCoaStatusOption)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  >
                    <option value="Draft">Draft (Prepare &amp; Verify First)</option>
                    <option value="Awaiting Review">Awaiting Review (Submit to Reviewer)</option>
                    <option value="Awaiting Approval">Awaiting Approval (Legacy Direct)</option>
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

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5 text-xs">
          <div className="text-[11px] text-[#718096]">
            Selected: <strong className="text-[#172033] dark:text-white">{selectedGroups.length}</strong> sample(s),{' '}
            <strong className="text-[#172033] dark:text-white">{selectedResultsList.length}</strong> parameter(s)
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-4 py-2 font-semibold">
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedGroups.length === 0 || selectedResultsList.length === 0 || isGenerating || isBlockedByQcHold}
              onClick={handleGenerate}
              className="rounded-lg bg-[#0F766E] px-4 py-2 font-semibold text-white hover:bg-[#0d645d] disabled:opacity-40"
            >
              {isGenerating ? 'Allocating Number...' : 'Generate Immutable COA Snapshot'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
