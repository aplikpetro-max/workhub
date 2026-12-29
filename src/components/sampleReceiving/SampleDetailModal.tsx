import React from 'react';
import {
  X,
  PackageCheck,
  ClipboardCheck,
  FlaskConical,
  QrCode,
  Edit2,
  Plus,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Clock,
  MapPin,
} from 'lucide-react';
import {
  SampleReceivingRecord,
  SamplingPointGroup,
  TestRequestRecord,
} from '../../types';
import {
  getPriorityBadgeClasses,
  getStatusBadgeClasses,
} from '../testRequests/testRequestHelpers';

interface SampleDetailModalProps {
  sample: SampleReceivingRecord | null;
  linkedRequests: TestRequestRecord[];
  linkedSamplingPoint: SamplingPointGroup | null;
  language: 'id' | 'en';
  onClose: () => void;
  onEditSample: (sample: SampleReceivingRecord) => void;
  onPrintLabel: (sample: SampleReceivingRecord) => void;
  onCreateRequestForSample: (sample: SampleReceivingRecord) => void;
  onViewRequest: (req: TestRequestRecord) => void;
  onOpenAnalyticalResults: () => void;
  onOpenTestingAnalysis: () => void;
}

export const SampleDetailModal: React.FC<SampleDetailModalProps> = ({
  sample,
  linkedRequests,
  linkedSamplingPoint,
  language,
  onClose,
  onEditSample,
  onPrintLabel,
  onCreateRequestForSample,
  onViewRequest,
  onOpenAnalyticalResults,
  onOpenTestingAnalysis,
}) => {
  if (!sample) return null;

  const isConditionGood = sample.condition === 'OK' || sample.condition === 'Intact Seal';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-8 overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-teal-50/50 dark:bg-slate-950/40 px-6 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white">
              <PackageCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-mono text-base font-bold text-slate-900 dark:text-white">
                  {sample.registerNo}
                </h2>
                <span className="rounded-md bg-slate-200/80 dark:bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  {sample.sampleId}
                </span>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase ${getPriorityBadgeClasses(
                    sample.priority
                  )}`}
                >
                  {sample.priority}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {sample.samplingPoint} · {sample.originFacility}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="max-h-[72vh] overflow-y-auto p-6 space-y-5 text-xs">
          {/* Section 1: Sample Metadata & Chain of Custody */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {language === 'id' ? 'Identitas & Penerimaan' : 'Sample Identity & Intake'}
              </h3>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
                <div>
                  <dt className="text-slate-400">Status</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white">{sample.status}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">{language === 'id' ? 'Tipe Sampel' : 'Sample Type'}</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">
                    {sample.sampleType === 'Other' ? sample.otherSampleType || 'Other' : sample.sampleType}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{language === 'id' ? 'Waktu Terima' : 'Received'}</dt>
                  <dd className="font-mono text-slate-800 dark:text-slate-200">
                    {sample.receivedDate} {sample.receivedTime}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{language === 'id' ? 'Waktu Sampling' : 'Sampled'}</dt>
                  <dd className="font-mono text-slate-800 dark:text-slate-200">
                    {sample.samplingDate ? `${sample.samplingDate} ${sample.samplingTime || ''}` : '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{language === 'id' ? 'Pengirim' : 'Submitted By'}</dt>
                  <dd className="text-slate-800 dark:text-slate-200">{sample.submittedBy || '-'}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">{language === 'id' ? 'Penerima Lab' : 'Received By'}</dt>
                  <dd className="text-slate-800 dark:text-slate-200">{sample.receivedBy || '-'}</dd>
                </div>
              </dl>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-teal-600" />
                <span>{language === 'id' ? 'Kondisi, Wadah & Penyimpanan' : 'Container & Custody'}</span>
              </h3>
              <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
                <div>
                  <dt className="text-slate-400">{language === 'id' ? 'Kondisi Fisik' : 'Condition'}</dt>
                  <dd className={`font-semibold ${isConditionGood ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {sample.condition}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{language === 'id' ? 'Lokasi Simpan' : 'Storage'}</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">
                    {sample.storageLocation || '-'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{language === 'id' ? 'Wadah & Jumlah' : 'Container & Qty'}</dt>
                  <dd className="text-slate-800 dark:text-slate-200">
                    {sample.qty} {sample.unit} · {sample.containerType}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">{language === 'id' ? 'Ref. Transport' : 'Transport Ref'}</dt>
                  <dd className="text-slate-800 dark:text-slate-200">
                    {sample.transportRef || '-'}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">{language === 'id' ? 'Catatan' : 'Remarks'}</dt>
                  <dd className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {sample.remarks || '-'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Section 2: Linked Test Requests */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <ClipboardCheck className="h-3.5 w-3.5 text-teal-600" />
                <span>
                  {language === 'id'
                    ? `Test Request Terhubung (${linkedRequests.length})`
                    : `Linked Test Requests (${linkedRequests.length})`}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => onCreateRequestForSample(sample)}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-600/10 border border-teal-600/25 px-2.5 py-1 text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-600/20"
              >
                <Plus className="h-3 w-3" />
                <span>{language === 'id' ? 'Buat Test Request' : 'New Test Request'}</span>
              </button>
            </div>

            {linkedRequests.length === 0 ? (
              <p className="text-slate-500 dark:text-slate-400 italic">
                {language === 'id'
                  ? 'Belum ada permintaan uji terhubung untuk sampel ini.'
                  : 'No test requests linked to this sample yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {linkedRequests.map((tr) => (
                  <div
                    key={tr.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-3.5 py-2.5"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {tr.requestNo}
                        </span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${getStatusBadgeClasses(
                            tr.status
                          )}`}
                        >
                          {tr.status}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {tr.category} · {tr.parameters.length} param
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {tr.assignedLab}
                        {tr.assignedAnalyst ? ` · Analis: ${tr.assignedAnalyst}` : ''} · Due: {tr.dueDate}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onViewRequest(tr)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-teal-700 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-slate-800"
                    >
                      <span>{language === 'id' ? 'Kelola & History' : 'Workflow & History'}</span>
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 3: Linked Testing & Analysis Results */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <FlaskConical className="h-3.5 w-3.5 text-teal-600" />
                <span>
                  {language === 'id'
                    ? 'Hasil Analisis Lab (Testing & Analysis)'
                    : 'Linked Lab Analysis Results'}
                </span>
              </h3>
              <div className="flex items-center gap-2">
                {linkedSamplingPoint ? (
                  <button
                    type="button"
                    onClick={onOpenAnalyticalResults}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                  >
                    <span>{language === 'id' ? 'Buka Analytical Results →' : 'Open Analytical Results →'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenTestingAnalysis}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-600 dark:text-teal-400 hover:underline"
                  >
                    <span>{language === 'id' ? 'Input di Testing & Analysis →' : 'Enter in Testing & Analysis →'}</span>
                  </button>
                )}
              </div>
            </div>

            {!linkedSamplingPoint ? (
              <p className="text-slate-500 dark:text-slate-400 italic">
                {language === 'id'
                  ? 'Hasil pengujian laboratorium belum diinput untuk sampel ini.'
                  : 'No lab analysis results have been recorded for this sample yet.'}
              </p>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-semibold">
                    {linkedSamplingPoint.jobType || 'Daily Routine'}
                  </span>
                  <span>Analis: <strong>{linkedSamplingPoint.testedBy || '-'}</strong></span>
                  <span>Shift: <strong>{linkedSamplingPoint.shift || '-'}</strong></span>
                  <span>
                    Status:{' '}
                    <strong
                      className={
                        linkedSamplingPoint.overallStatus === 'Out of Spec'
                          ? 'text-rose-600 dark:text-rose-400'
                          : linkedSamplingPoint.overallStatus === 'Warning'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }
                    >
                      {linkedSamplingPoint.overallStatus}
                    </strong>
                  </span>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase tracking-wider text-[10px]">
                      <tr>
                        <th className="py-2 px-3">Parameter</th>
                        <th className="py-2 px-3">Method</th>
                        <th className="py-2 px-3 text-right">Result</th>
                        <th className="py-2 px-3">Unit</th>
                        <th className="py-2 px-3">Spec (Min/Max)</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {linkedSamplingPoint.parameters.map((p, idx) => (
                        <tr key={p.id || `${p.name}-${idx}`}>
                          <td className="py-2 px-3 font-medium text-slate-800 dark:text-slate-100">
                            {p.name}
                          </td>
                          <td className="py-2 px-3 text-slate-500">{p.method || '-'}</td>
                          <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900 dark:text-white">
                            {p.notAnalyzed || p.status === 'Not Analyzed'
                              ? '-'
                              : p.textValue?.trim()
                              ? p.textValue
                              : p.value ?? '-'}
                          </td>
                          <td className="py-2 px-3 text-slate-500">{p.unit || '-'}</td>
                          <td className="py-2 px-3 font-mono text-slate-500">
                            {p.minSpec !== undefined || p.maxSpec !== undefined
                              ? `${p.minSpec ?? '-'} / ${p.maxSpec ?? '-'}`
                              : '-'}
                          </td>
                          <td className="py-2 px-3">
                            {p.status === 'Out of Spec' ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400">
                                <AlertTriangle className="h-3 w-3" /> OOS
                              </span>
                            ) : p.status === 'Warning' ? (
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400">
                                <Clock className="h-3 w-3" /> Warning
                              </span>
                            ) : p.status === 'Not Analyzed' || p.notAnalyzed ? (
                              <span className="text-slate-400">Pending</span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                                <CheckCircle2 className="h-3 w-3" /> In Spec
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-6 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPrintLabel(sample)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>{language === 'id' ? 'Cetak Label QR' : 'QR Label'}</span>
            </button>
            <button
              type="button"
              onClick={() => onEditSample(sample)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>{language === 'id' ? 'Edit Sampel' : 'Edit Sample'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-1.5 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90"
          >
            {language === 'id' ? 'Tutup' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
