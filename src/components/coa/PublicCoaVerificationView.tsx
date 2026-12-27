import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Database,
  FileCheck2,
  FlaskConical,
  Hash,
  Layers,
  Loader2,
  Server,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  XCircle,
} from 'lucide-react';
import { PublicCoaVerificationPayload } from '../../types';
import { getAllCoaDocuments, getCoaByVerificationToken } from '../../services/db';
import { buildPublicVerificationPayload } from './coaHelpers';

interface PublicCoaVerificationViewProps {
  token: string;
  onExit: () => void;
}

const VALID_TOKEN_PATTERN = /^[a-zA-Z0-9_-]{16,128}$/;

export const PublicCoaVerificationView: React.FC<PublicCoaVerificationViewProps> = ({
  token,
  onExit,
}) => {
  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<PublicCoaVerificationPayload | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function verifyToken() {
      const trimmed = token.trim();
      if (!VALID_TOKEN_PATTERN.test(trimmed)) {
        if (active) {
          setPayload(null);
          setErrorMessage('The verification code format is invalid or incomplete.');
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setErrorMessage(null);

      // 1) Prefer server verification registry (cross-device authoritative snapshot)
      try {
        const res = await fetch(
          `/api/public/verify-coa/${encodeURIComponent(trimmed)}`,
          { cache: 'no-store' }
        );
        if (res.ok) {
          const data = await res.json();
          if (data?.verified && data?.payload && active) {
            setPayload({
              ...data.payload,
              source: 'server',
            });
            setLoading(false);
            return;
          }
        }
      } catch {
        // Network unavailable — proceed to local DB fallback
      }

      // 2) Fallback: check local IndexedDB on the issuing device
      try {
        const localDoc = await getCoaByVerificationToken(trimmed);
        if (localDoc && active) {
          const allLocalCoas = await getAllCoaDocuments();
          setPayload(buildPublicVerificationPayload(localDoc, allLocalCoas, 'local-db'));
          setLoading(false);
          return;
        }
      } catch {
        // Local DB read unavailable
      }

      if (active) {
        setPayload(null);
        setErrorMessage(
          'No certificate matches this verification code in the verification registry or on this device.'
        );
        setLoading(false);
      }
    }

    verifyToken();
    return () => {
      active = false;
    };
  }, [token]);

  const isCancelled = payload?.status === 'Cancelled';
  const isSuperseded = Boolean(payload?.supersededByCertificateNo);
  const isValid = Boolean(payload?.isValid && !isCancelled && !isSuperseded);
  const hasReviewNotice =
    Boolean(payload?.validityNote) &&
    payload?.validityNote.toLowerCase().includes('revised');

  const statusVisual = (() => {
    if (!payload) {
      return {
        label: 'Not Verified',
        headerBg: 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900',
        iconWrap: 'bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400',
        badge: 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30',
        Icon: XCircle,
      };
    }
    if (isCancelled) {
      return {
        label: 'Certificate Cancelled',
        headerBg: 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900',
        iconWrap: 'bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400',
        badge: 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30',
        Icon: ShieldX,
      };
    }
    if (isSuperseded) {
      return {
        label: 'Superseded Version',
        headerBg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900',
        iconWrap: 'bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400',
        badge: 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
        Icon: ShieldAlert,
      };
    }
    if (!isValid) {
      return {
        label: 'Not Officially Issued',
        headerBg: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900',
        iconWrap: 'bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400',
        badge: 'bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
        Icon: AlertTriangle,
      };
    }
    return {
      label: 'Authentic & Valid',
      headerBg: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900',
      iconWrap: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400',
      badge: 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30',
      Icon: ShieldCheck,
    };
  })();

  const StatusIcon = statusVisual.Icon;

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0B1120] text-[#172033] dark:text-slate-100 flex flex-col">
      {/* Minimal Public Header */}
      <header className="bg-[#0E1629] text-white border-b border-white/10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#12B8A6]/15 border border-[#12B8A6]/35 text-[#21C7B7]">
              <Layers className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-[15px] tracking-tight leading-tight">
                WorkHub
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                Public Certificate of Analysis Verification
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 px-3 py-1.5 text-xs font-medium text-slate-100 transition-colors shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to WorkHub
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-start justify-center px-4 sm:px-6 py-10">
        <div className="w-full max-w-2xl">
          {loading ? (
            <div className="rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-12 text-center shadow-sm">
              <Loader2 className="h-8 w-8 mx-auto text-[#0F766E] animate-spin mb-3" />
              <h1 className="text-base font-semibold">Verifying Certificate...</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Checking the public certificate registry for authenticity and current status.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden shadow-sm">
              {/* Verification Status Banner */}
              <div className={`px-6 py-6 border-b flex flex-col sm:flex-row sm:items-center gap-4 ${statusVisual.headerBg}`}>
                <div className={`h-14 w-14 rounded-xl flex items-center justify-center shrink-0 ${statusVisual.iconWrap}`}>
                  <StatusIcon className="h-7 w-7" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-lg font-bold tracking-tight">
                      {statusVisual.label}
                    </h1>
                    {payload && (
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusVisual.badge}`}>
                        {payload.status} · v{payload.version}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                    {payload ? payload.validityNote : errorMessage}
                  </p>
                </div>
              </div>

              {/* Public Certificate Details (Strictly Sanitized) */}
              {payload ? (
                <div className="p-6 space-y-6">
                  {hasReviewNotice && isValid && (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-4 py-3 flex items-start gap-2.5 text-sm text-amber-800 dark:text-amber-200">
                      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>
                        Notice: Source analytical data associated with this sample was updated after issuance. Contact the issuing laboratory to confirm if an amended certificate is available.
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <FileCheck2 className="h-3.5 w-3.5" />
                        Certificate Number
                      </div>
                      <div className="mt-1.5 text-base font-bold font-mono text-[#172033] dark:text-white break-all">
                        {payload.certificateNo}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <Calendar className="h-3.5 w-3.5" />
                        Issue Date
                      </div>
                      <div className="mt-1.5 text-base font-semibold font-mono text-[#172033] dark:text-white">
                        {payload.issueDate || '-'}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Issuing Organization
                      </div>
                      <div className="mt-1 text-sm font-semibold text-[#172033] dark:text-white">
                        {payload.organizationName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {payload.laboratoryName}
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <FlaskConical className="h-3.5 w-3.5" />
                        Sample Reference
                      </div>
                      <div className="mt-1 text-sm font-semibold font-mono text-[#172033] dark:text-white">
                        {payload.sampleReference}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Type: {payload.sampleType}
                      </div>
                    </div>
                  </div>

                  {(payload.previousCertificateNo || payload.supersededByCertificateNo) && (
                    <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
                      {payload.previousCertificateNo && (
                        <div>
                          <span className="text-slate-500 dark:text-slate-400">Supersedes Previous Certificate: </span>
                          <span className="font-mono font-semibold text-[#172033] dark:text-white">
                            {payload.previousCertificateNo}
                          </span>
                        </div>
                      )}
                      {payload.supersededByCertificateNo && (
                        <div>
                          <span className="text-amber-700 dark:text-amber-300 font-medium">Superseded By: </span>
                          <span className="font-mono font-bold text-amber-800 dark:text-amber-200">
                            {payload.supersededByCertificateNo}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Source Transparency Strip */}
                  <div className="pt-4 border-t border-[#E5EAF0] dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <div className="inline-flex items-center gap-1.5">
                      {payload.source === 'server' ? (
                        <>
                          <Server className="h-3.5 w-3.5 text-[#0F766E]" />
                          <span>Verified against Server Verification Registry</span>
                        </>
                      ) : (
                        <>
                          <Database className="h-3.5 w-3.5 text-amber-600" />
                          <span>Verified from Local Device Database (not synced to server registry)</span>
                        </>
                      )}
                    </div>
                    <div className="inline-flex items-center gap-1 font-mono">
                      <CheckCircle2 className="h-3.5 w-3.5 text-slate-400" />
                      Checked {new Date(payload.verifiedAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-6 space-y-4">
                  <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 p-4 text-xs text-slate-600 dark:text-slate-300 space-y-2">
                    <div className="flex items-center gap-1.5 font-semibold text-[#172033] dark:text-white">
                      <Hash className="h-3.5 w-3.5" />
                      Verification Code Checked
                    </div>
                    <div className="font-mono break-all text-slate-500 dark:text-slate-400">
                      {token || '(empty)'}
                    </div>
                    <p className="pt-1 leading-relaxed">
                      If you received a printed or PDF copy of this Certificate of Analysis, ensure the QR code was scanned accurately or contact the issuing laboratory directly to confirm authenticity.
                    </p>
                  </div>
                </div>
              )}

              {/* Privacy Footer */}
              <div className="bg-slate-50 dark:bg-slate-900/60 border-t border-[#E5EAF0] dark:border-slate-800 px-6 py-3.5 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                For privacy and data protection, this public verification portal only displays certificate authenticity metadata. Internal laboratory notes, raw analytical values, contact emails, and attachments are never exposed publicly.
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
