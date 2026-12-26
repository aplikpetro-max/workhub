import React, { useMemo, useState, useEffect } from 'react';
import {
  FileText,
  Download,
  Printer,
  X,
  Check,
  PlusCircle,
  AlertTriangle,
  CheckCircle2,
  PenTool,
} from 'lucide-react';
import {
  ReportSignatureEntry,
  ReportSignatureRole,
  SamplingPointGroup,
} from '../../types';
import { useApp } from '../../context/AppContext';
import { getDisplaySampleType } from './labHelpers';
import { exportLabReportPDF, PdfOrientationPreference } from './labPdfExport';
import { SignaturePadModal } from './SignaturePadModal';

interface LabReportModalProps {
  isOpen: boolean;
  initialRecordIds: string[];
  onClose: () => void;
}

export const LabReportModal: React.FC<LabReportModalProps> = ({
  isOpen,
  initialRecordIds,
  onClose,
}) => {
  const { samplingPoints, userProfile, saveSamplingPoint } = useApp();
  const [selectedIds, setSelectedIds] = useState<string[]>(initialRecordIds);
  const [orientation, setOrientation] = useState<PdfOrientationPreference>('auto');
  const [isSamplePickerOpen, setIsSamplePickerOpen] = useState<boolean>(false);
  const [activeSignatureTarget, setActiveSignatureTarget] = useState<{
    recordId: string;
    role: ReportSignatureRole;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedIds(initialRecordIds);
      setIsSamplePickerOpen(false);
      setActiveSignatureTarget(null);
    }
  }, [isOpen, initialRecordIds]);

  // Always resolve fresh actual database records from AppContext
  const selectedRecords: SamplingPointGroup[] = useMemo(() => {
    const map = new Map(samplingPoints.map((sp) => [sp.id, sp]));
    return selectedIds
      .map((id) => map.get(id))
      .filter((item): item is SamplingPointGroup => Boolean(item));
  }, [samplingPoints, selectedIds]);

  if (!isOpen) return null;

  const toggleRecord = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleDownloadPdf = () => {
    if (selectedRecords.length === 0) return;
    exportLabReportPDF(selectedRecords, {
      orientation,
      reportAuthor: userProfile?.name || 'Aplik Sumas Arifin',
    });
  };

  const handlePrintReport = () => {
    if (selectedRecords.length === 0) return;
    document.body.classList.add('printing-lab-report');
    const cleanup = () => {
      document.body.classList.remove('printing-lab-report');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      // Fallback cleanup in case browser suppresses afterprint event
      setTimeout(cleanup, 1500);
    }, 80);
  };

  const SIGNATURE_META: Array<{
    role: ReportSignatureRole;
    label: string;
    subLabel: string;
    defaultTitle: string;
  }> = [
    {
      role: 'preparedBy',
      label: 'DIBUAT OLEH',
      subLabel: 'Prepared By (Pembuat Report)',
      defaultTitle: 'Analyst / Operator',
    },
    {
      role: 'acknowledgedBy',
      label: 'MENGETAHUI',
      subLabel: 'Acknowledged By',
      defaultTitle: 'Supervisor / Coordinator',
    },
    {
      role: 'approvedBy',
      label: 'DISETUJUI OLEH',
      subLabel: 'Approved By',
      defaultTitle: 'Manager / Authorized',
    },
  ];

  const handleSaveSignature = async (
    entry: ReportSignatureEntry | undefined,
    applyToAll: boolean
  ) => {
    if (!activeSignatureTarget) return;
    const { role, recordId } = activeSignatureTarget;
    const targets = applyToAll
      ? selectedRecords
      : selectedRecords.filter((r) => r.id === recordId);

    const nowIso = new Date().toISOString();
    for (const target of targets) {
      const nextApprovals = { ...(target.approvals || {}) };
      if (entry) {
        nextApprovals[role] = entry;
      } else {
        delete nextApprovals[role];
      }
      await saveSamplingPoint({
        ...target,
        approvals: nextApprovals,
        updatedAt: nowIso,
      });
    }
  };

  const activeSigRecord = activeSignatureTarget
    ? selectedRecords.find((r) => r.id === activeSignatureTarget.recordId)
    : undefined;
  const activeSigMeta = activeSignatureTarget
    ? SIGNATURE_META.find((m) => m.role === activeSignatureTarget.role)
    : undefined;

  const reportDateDisplay = new Date().toLocaleString('id-ID', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-5xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-4">
        {/* Modal Toolbar (hidden when printing) */}
        <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 border border-teal-500/25 text-teal-600 dark:text-teal-400">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Laboratory Analysis Report &amp; Export PDF
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedRecords.length} sampel dipilih · Data aktual dari database WorkHub
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsSamplePickerOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <PlusCircle className="h-3.5 w-3.5 text-teal-500" />
              <span>Pilih Sampel ({selectedRecords.length})</span>
            </button>

            <select
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as PdfOrientationPreference)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
              title="Orientasi Kertas A4 PDF"
            >
              <option value="auto">A4 Auto (Portrait / Landscape)</option>
              <option value="portrait">A4 Portrait</option>
              <option value="landscape">A4 Landscape</option>
            </select>

            <button
              type="button"
              disabled={selectedRecords.length === 0}
              onClick={handlePrintReport}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>

            <button
              type="button"
              disabled={selectedRecords.length === 0}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 px-4 py-1.5 text-xs font-bold text-white shadow-sm disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Multi-sample Picker Drawer */}
        {isSamplePickerOpen && (
          <div className="no-print border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/80 px-6 py-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200">
                Pilih Satu atau Beberapa Sampel untuk Digabungkan ke PDF (1 Sampel per Halaman):
              </span>
              <span className="text-[11px] text-slate-500">
                Hasil analisis antar-Sample ID tetap terpisah per halaman.
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-40 overflow-y-auto">
              {samplingPoints.map((pt) => {
                const isChecked = selectedIds.includes(pt.id);
                return (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => toggleRecord(pt.id)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      isChecked
                        ? 'border-teal-500 bg-teal-500/10 text-slate-900 dark:text-white font-semibold'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        isChecked
                          ? 'border-teal-500 bg-teal-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {isChecked && <Check className="h-3 w-3" />}
                    </span>
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] text-teal-600 dark:text-teal-400 truncate">
                        {pt.sampleId || pt.id}
                      </div>
                      <div className="truncate text-[11px]">
                        {pt.samplingPoint} · {pt.sampleDate}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Report Document Preview + Printable Root */}
        <div
          id="lab-report-print-root"
          className="flex-1 overflow-y-auto bg-slate-100 dark:bg-slate-950 p-4 sm:p-6 space-y-6"
        >
          {selectedRecords.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-xs text-slate-500">
              Pilih minimal 1 sampel untuk menampilkan Laboratory Analysis Report.
            </div>
          ) : (
            selectedRecords.map((record, idx) => {
              const jobType = record.jobType || 'Daily Routine';
              const sampleIdDisplay = record.sampleId || record.id;
              const sampleTypeDisplay = getDisplaySampleType(
                record.sampleType,
                record.otherSampleType,
                record.category
              );
              const samplingDateTime = `${record.sampleDate} ${record.sampleTime || '00:00'}`;
              const analysisDateTime = `${record.analysisDate || record.sampleDate} ${
                record.analysisTime || record.sampleTime || '00:00'
              }`;
              const analystName = record.testedBy || userProfile?.name || 'Aplik Sumas Arifin';
              const hasMorePages = idx < selectedRecords.length - 1;

              return (
                <div
                  key={record.id}
                  className={`mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white text-slate-900 shadow-sm overflow-hidden ${
                    hasMorePages ? 'print-page-break' : ''
                  }`}
                >
                  {/* Corporate Header */}
                  <div className="bg-slate-900 text-white px-6 py-4 border-l-4 border-teal-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <div className="text-base font-extrabold tracking-tight">WorkHub</div>
                      <div className="text-xs font-semibold text-teal-300 uppercase tracking-wider">
                        Laboratory Analysis Report
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-200 sm:text-right space-y-0.5 font-mono">
                      <div>
                        Kategori:{' '}
                        <span className="font-sans font-bold text-teal-300">{jobType}</span>
                      </div>
                      <div>Tanggal Report: {reportDateDisplay}</div>
                      <div>Analis: {analystName}</div>
                    </div>
                  </div>

                  {/* Highlight Banner */}
                  <div className="bg-teal-50 border-b border-teal-200 px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="font-bold text-slate-900">
                      Sample ID: <span className="font-mono text-teal-700">{sampleIdDisplay}</span>
                      <span className="mx-2 text-slate-400">|</span>
                      <span>{record.samplingPoint}</span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-bold ${
                        record.overallStatus === 'Out of Spec'
                          ? 'bg-rose-100 text-rose-700'
                          : record.overallStatus === 'Partial'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {record.overallStatus === 'Out of Spec' ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      <span>
                        {record.overallStatus === 'Partial'
                          ? 'Partial Analysis'
                          : record.overallStatus}
                      </span>
                    </span>
                  </div>

                  <div className="p-6 space-y-6">
                    {/* A. Sample Description */}
                    <div className="space-y-2">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-teal-700 border-b border-slate-200 pb-1">
                        A. Sample Description
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs border border-slate-200 rounded-lg p-3.5 bg-slate-50/70">
                        <div className="flex justify-between gap-2 border-b border-slate-200/70 pb-1.5">
                          <span className="font-semibold text-slate-500">Sample ID</span>
                          <span className="font-mono font-bold text-slate-900">{sampleIdDisplay}</span>
                        </div>
                        <div className="flex justify-between gap-2 border-b border-slate-200/70 pb-1.5">
                          <span className="font-semibold text-slate-500">Sample Type</span>
                          <span className="font-semibold text-slate-900">{sampleTypeDisplay}</span>
                        </div>
                        <div className="flex justify-between gap-2 border-b border-slate-200/70 pb-1.5">
                          <span className="font-semibold text-slate-500">Sampling Point</span>
                          <span className="font-semibold text-slate-900 text-right">
                            {record.samplingPoint}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2 border-b border-slate-200/70 pb-1.5">
                          <span className="font-semibold text-slate-500">Kategori Pekerjaan</span>
                          <span className="font-semibold text-slate-900">{jobType}</span>
                        </div>
                        <div className="flex justify-between gap-2 border-b border-slate-200/70 pb-1.5">
                          <span className="font-semibold text-slate-500">Sampling Date</span>
                          <span className="font-mono text-slate-900">{samplingDateTime}</span>
                        </div>
                        <div className="flex justify-between gap-2 border-b border-slate-200/70 pb-1.5">
                          <span className="font-semibold text-slate-500">Analysis Date</span>
                          <span className="font-mono text-slate-900">{analysisDateTime}</span>
                        </div>
                        <div className="flex justify-between gap-2 pb-1">
                          <span className="font-semibold text-slate-500">Analyst / Operator</span>
                          <span className="font-semibold text-slate-900">{analystName}</span>
                        </div>
                        <div className="flex justify-between gap-2 pb-1">
                          <span className="font-semibold text-slate-500">Shift</span>
                          <span className="text-slate-900">{record.shift}</span>
                        </div>

                        {jobType === 'Additional Job' && (
                          <>
                            <div className="flex justify-between gap-2 border-t border-slate-200/70 pt-1.5">
                              <span className="font-semibold text-slate-500">Jenis Pekerjaan</span>
                              <span className="font-semibold text-slate-900">
                                {record.additionalJobType || '-'}
                              </span>
                            </div>
                            <div className="flex justify-between gap-2 border-t border-slate-200/70 pt-1.5">
                              <span className="font-semibold text-slate-500">Requester</span>
                              <span className="text-slate-900">{record.requester || '-'}</span>
                            </div>
                            {record.analysisPurpose && (
                              <div className="sm:col-span-2 flex justify-between gap-2 border-t border-slate-200/70 pt-1.5">
                                <span className="font-semibold text-slate-500">Tujuan Analisis</span>
                                <span className="text-slate-900 text-right">
                                  {record.analysisPurpose}
                                </span>
                              </div>
                            )}
                          </>
                        )}

                        <div className="sm:col-span-2 border-t border-slate-200/80 pt-2">
                          <span className="font-semibold text-slate-500 block mb-0.5">Notes</span>
                          <p className="text-slate-800">{record.remarks?.trim() || '-'}</p>
                        </div>
                      </div>
                    </div>

                    {/* B. Analysis Results */}
                    <div className="space-y-2">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-teal-700 border-b border-slate-200 pb-1">
                        B. Analysis Results
                      </h3>

                      <div className="overflow-x-auto rounded-lg border border-slate-200">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead className="bg-slate-900 text-white text-[11px] uppercase">
                            <tr>
                              <th className="py-2.5 px-3">Parameter</th>
                              <th className="py-2.5 px-3">Method</th>
                              <th className="py-2.5 px-3 text-center">Unit</th>
                              <th className="py-2.5 px-3 text-right">Result</th>
                              <th className="py-2.5 px-3">Notes</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {record.parameters.map((param, pIdx) => {
                              const isNotAnalyzed =
                                param.notAnalyzed ||
                                param.status === 'Not Analyzed' ||
                                param.value === null ||
                                param.value === undefined;
                              return (
                                <tr key={param.id || pIdx} className={pIdx % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                                  <td className="py-2 px-3 font-semibold text-slate-900">
                                    {param.name}
                                  </td>
                                  <td className="py-2 px-3 font-mono text-slate-700">
                                    {param.method?.trim() || '-'}
                                  </td>
                                  <td className="py-2 px-3 text-center font-mono text-slate-700">
                                    {param.unit || '-'}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono font-bold">
                                    {isNotAnalyzed ? (
                                      <span className="font-normal italic text-slate-400">
                                        Belum tersedia
                                      </span>
                                    ) : (
                                      <span
                                        className={
                                          param.status === 'Out of Spec'
                                            ? 'text-rose-600'
                                            : 'text-slate-900'
                                        }
                                      >
                                        {param.value}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2 px-3 text-slate-700">
                                    {param.remarks?.trim() ||
                                      (!isNotAnalyzed && param.status === 'Out of Spec'
                                        ? `Out of Spec${param.maxSpec !== undefined ? ` (Maks: ${param.maxSpec} ${param.unit})` : ''}`
                                        : '-')}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* C. Report Approval & Online Signatures */}
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-1">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-teal-700">
                          C. Report Approval &amp; Signatures
                        </h3>
                        <span className="no-print text-[10px] text-slate-500">
                          Klik kotak tanda tangan untuk menandatangani secara online (otomatis tersimpan ke PDF)
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 print:grid-cols-3 gap-3">
                        {SIGNATURE_META.map((meta) => {
                          const entry = record.approvals?.[meta.role];
                          const isSigned = Boolean(entry?.signatureDataUrl);
                          const displayName =
                            entry?.name ||
                            (meta.role === 'preparedBy' ? analystName : '');
                          const displayTitle = entry?.title || meta.defaultTitle;

                          return (
                            <button
                              key={meta.role}
                              type="button"
                              onClick={() =>
                                setActiveSignatureTarget({
                                  recordId: record.id,
                                  role: meta.role,
                                })
                              }
                              className="group text-center rounded-lg border border-slate-300 bg-white overflow-hidden flex flex-col justify-between transition-all hover:border-teal-500 hover:ring-2 hover:ring-teal-500/20 focus:outline-none"
                            >
                              {/* Box Header */}
                              <div className="w-full bg-slate-50 border-b border-slate-200 px-3 py-2">
                                <div className="flex items-center justify-center gap-1.5">
                                  <span className="text-[11px] font-extrabold tracking-wide text-slate-900">
                                    {meta.label}
                                  </span>
                                  <span
                                    className={`no-print rounded px-1.5 py-0.5 text-[9px] font-bold ${
                                      isSigned
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : 'bg-slate-200/80 text-slate-500'
                                    }`}
                                  >
                                    {isSigned ? 'Signed' : 'Pending'}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {meta.subLabel}
                                </div>
                              </div>

                              {/* Signature Canvas Area */}
                              <div className="h-24 w-full flex items-center justify-center px-3 py-2 bg-white">
                                {entry?.signatureDataUrl ? (
                                  <img
                                    src={entry.signatureDataUrl}
                                    alt={`Tanda tangan ${meta.label}`}
                                    className="max-h-20 max-w-full object-contain"
                                  />
                                ) : (
                                  <span className="no-print inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 group-hover:border-teal-500 px-2.5 py-1.5 text-[11px] font-medium text-slate-400 group-hover:text-teal-600 transition-colors">
                                    <PenTool className="h-3 w-3" />
                                    <span>Tanda Tangan Online</span>
                                  </span>
                                )}
                              </div>

                              {/* Name / Title / Signed Date */}
                              <div className="w-full px-3 pb-3 pt-1">
                                <div className="border-t border-slate-400 pt-1.5">
                                  <div className="text-xs font-bold text-slate-900 truncate">
                                    {displayName || '( .......................... )'}
                                  </div>
                                  <div className="text-[10px] text-slate-600 truncate">
                                    {displayTitle}
                                  </div>
                                  {entry?.signedAt && (
                                    <div className="text-[9px] font-mono text-slate-400 mt-0.5 truncate">
                                      TTD: {entry.signedAt}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Footer per sample card */}
                    <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-[10px] text-slate-400 font-mono">
                      <span>WorkHub — Laboratory Analysis Report</span>
                      <span>
                        Halaman {idx + 1} dari {selectedRecords.length}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Online Signature Pad Modal */}
      {activeSignatureTarget && activeSigRecord && activeSigMeta && (
        <SignaturePadModal
          isOpen={true}
          role={activeSignatureTarget.role}
          roleLabel={activeSigMeta.label}
          roleSubLabel={activeSigMeta.subLabel}
          defaultName={
            activeSignatureTarget.role === 'preparedBy'
              ? activeSigRecord.testedBy || userProfile?.name || ''
              : ''
          }
          defaultTitle={activeSigMeta.defaultTitle}
          existing={activeSigRecord.approvals?.[activeSignatureTarget.role]}
          canApplyToAll={selectedRecords.length > 1}
          totalSelectedCount={selectedRecords.length}
          onClose={() => setActiveSignatureTarget(null)}
          onSave={handleSaveSignature}
        />
      )}
    </div>
  );
};
