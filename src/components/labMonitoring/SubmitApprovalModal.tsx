import React, { useState, useEffect } from 'react';
import {
  X,
  Send,
  Mail,
  AlertCircle,
  CheckCircle2,
  Loader2,
  FileText,
} from 'lucide-react';
import { SamplingPointGroup } from '../../types';
import {
  getCurrentGoogleUser,
  getGmailAccessToken,
  initGmailAuth,
  sendEmailViaGmail,
  signInWithGoogleForGmail,
} from '../../services/gmailService';

export type SubmitStage = 'to-reviewer' | 'to-approver' | 'finalize-approved';

interface SubmitApprovalModalProps {
  isOpen: boolean;
  stage: SubmitStage;
  records: SamplingPointGroup[];
  defaultRecipientEmail?: string;
  defaultRecipientName?: string;
  senderDisplayName: string;
  onClose: () => void;
  onConfirmed: (result: {
    recipientEmail: string;
    recipientName: string;
    emailSent: boolean;
    senderEmail?: string;
  }) => Promise<void>;
}

const DEFAULT_EMAILS_STORAGE_KEY = 'workhub_report_approval_emails_v1';

export function loadSavedApprovalEmails(): {
  reviewerEmail?: string;
  approverEmail?: string;
} {
  try {
    const raw = localStorage.getItem(DEFAULT_EMAILS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveDefaultApprovalEmails(partial: {
  reviewerEmail?: string;
  approverEmail?: string;
}) {
  try {
    const prev = loadSavedApprovalEmails();
    localStorage.setItem(
      DEFAULT_EMAILS_STORAGE_KEY,
      JSON.stringify({ ...prev, ...partial })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export const SubmitApprovalModal: React.FC<SubmitApprovalModalProps> = ({
  isOpen,
  stage,
  records,
  defaultRecipientEmail = '',
  defaultRecipientName = '',
  senderDisplayName,
  onClose,
  onConfirmed,
}) => {
  const [recipientEmail, setRecipientEmail] = useState(defaultRecipientEmail);
  const [recipientName, setRecipientName] = useState(defaultRecipientName);
  const [customMessage, setCustomMessage] = useState('');
  const [googleUserEmail, setGoogleUserEmail] = useState<string | null>(
    getCurrentGoogleUser()?.email || null
  );
  const [hasToken, setHasToken] = useState<boolean>(Boolean(getGmailAccessToken()));
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const unsub = initGmailAuth(
      (user) => {
        setGoogleUserEmail(user.email || null);
        setHasToken(true);
      },
      () => {
        setHasToken(false);
        setGoogleUserEmail(getCurrentGoogleUser()?.email || null);
      }
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setRecipientEmail(defaultRecipientEmail);
    setRecipientName(defaultRecipientName);
    setErrorMsg(null);
    setHasToken(Boolean(getGmailAccessToken()));
    setGoogleUserEmail(getCurrentGoogleUser()?.email || null);

    if (stage === 'to-reviewer') {
      setCustomMessage(
        'Mohon dilakukan review dan tanda tangan pada kolom Mengetahui (Acknowledged By) untuk laporan analisis laboratorium berikut.'
      );
    } else if (stage === 'to-approver') {
      setCustomMessage(
        'Laporan analisis laboratorium telah selesai direview. Mohon dilakukan persetujuan dan tanda tangan pada kolom Disetujui Oleh (Approved By).'
      );
    } else {
      setCustomMessage(
        'Laporan analisis laboratorium telah disetujui secara lengkap oleh seluruh penanda tangan.'
      );
    }
  }, [isOpen, stage, defaultRecipientEmail, defaultRecipientName]);

  if (!isOpen) return null;

  const sampleSummaryList = records.map((r) => {
    const sid = r.sampleId || r.id;
    const statusLabel = r.overallStatus === 'Out of Spec' ? 'OUT OF SPEC' : r.overallStatus;
    return `${sid} — ${r.samplingPoint} (${r.sampleDate}) [${statusLabel}]`;
  });
  const outOfSpecCount = records.filter((r) => r.overallStatus === 'Out of Spec').length;

  const stageMeta =
    stage === 'to-reviewer'
      ? {
          title: 'Submit Report ke Reviewer (Mengetahui)',
          subtitle: 'Meneruskan laporan untuk review & tanda tangan kedua via notifikasi email.',
          roleLabel: 'Reviewer / Mengetahui',
          subject: `[WorkHub] Permintaan Review Laporan Lab — ${
            records.length === 1
              ? records[0].sampleId || records[0].samplingPoint
              : `${records.length} Sampel`
          }`,
          actionLabel: 'Kirim Email & Submit ke Reviewer',
        }
      : stage === 'to-approver'
      ? {
          title: 'Submit Report ke Approver (Disetujui Oleh)',
          subtitle: 'Meneruskan laporan yang telah direview untuk persetujuan akhir via email.',
          roleLabel: 'Approver / Disetujui Oleh',
          subject: `[WorkHub] Permintaan Approval Laporan Lab — ${
            records.length === 1
              ? records[0].sampleId || records[0].samplingPoint
              : `${records.length} Sampel`
          }`,
          actionLabel: 'Kirim Email & Submit ke Approver',
        }
      : {
          title: 'Finalisasi Approval & Kirim Notifikasi',
          subtitle: 'Menandai laporan sebagai Approved dan mengirim pemberitahuan ke pembuat laporan.',
          roleLabel: 'Pembuat Report / Penerima Notifikasi',
          subject: `[WorkHub] Laporan Lab Telah Disetujui (Approved) — ${
            records.length === 1
              ? records[0].sampleId || records[0].samplingPoint
              : `${records.length} Sampel`
          }`,
          actionLabel: 'Finalisasi & Kirim Email',
        };

  const handleGoogleConnect = async () => {
    setErrorMsg(null);
    setIsConnecting(true);
    try {
      const res = await signInWithGoogleForGmail();
      setGoogleUserEmail(res.user.email || null);
      setHasToken(true);
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Gagal menghubungkan akun Google. Pastikan pop-up diizinkan.'
      );
    } finally {
      setIsConnecting(false);
    }
  };

  const buildEmailBodies = () => {
    const appUrl = window.location.origin;
    const textBody = [
      `Yth. ${recipientName.trim() || stageMeta.roleLabel},`,
      '',
      customMessage.trim(),
      '',
      `Pengirim: ${senderDisplayName}`,
      `Jumlah Sampel: ${records.length} sampel`,
      ...(outOfSpecCount > 0 ? [`Perhatian: ${outOfSpecCount} sampel memiliki hasil Out of Spec.`] : []),
      '',
      'Daftar Sampel:',
      ...sampleSummaryList.map((line) => `- ${line}`),
      '',
      `Buka aplikasi WorkHub untuk meninjau & menandatangani: ${appUrl}`,
      '',
      '— WorkHub Laboratory & Operations',
    ].join('\n');

    const rowsHtml = records
      .map((r) => {
        const sid = r.sampleId || r.id;
        const badgeColor =
          r.overallStatus === 'Out of Spec'
            ? 'color:#be123c;background:#ffe4e6;'
            : 'color:#047857;background:#d1fae5;';
        return `
          <tr>
            <td style="padding:8px 10px;border:1px solid #e2e8f0;font-family:monospace;font-size:12px;">${sid}</td>
            <td style="padding:8px 10px;border:1px solid #e2e8f0;font-size:12px;">${r.samplingPoint}</td>
            <td style="padding:8px 10px;border:1px solid #e2e8f0;font-size:12px;">${r.sampleDate}</td>
            <td style="padding:8px 10px;border:1px solid #e2e8f0;font-size:11px;font-weight:bold;">
              <span style="padding:2px 6px;border-radius:4px;${badgeColor}">${r.overallStatus}</span>
            </td>
          </tr>`;
      })
      .join('');

    const htmlBody = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#0f172a;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
        <div style="background:#0f172a;color:#ffffff;padding:18px 22px;border-left:4px solid #0d9488;">
          <div style="font-size:16px;font-weight:bold;">WorkHub — Laboratory Analysis Report</div>
          <div style="font-size:12px;color:#99f6e4;margin-top:2px;">${stageMeta.title}</div>
        </div>
        <div style="padding:20px 22px;font-size:13px;line-height:1.5;">
          <p style="margin-top:0;">Yth. <strong>${recipientName.trim() || stageMeta.roleLabel}</strong>,</p>
          <p>${customMessage.trim()}</p>
          <p style="font-size:12px;color:#475569;">
            <strong>Pengirim:</strong> ${senderDisplayName}<br/>
            <strong>Total Sampel:</strong> ${records.length} sampling point
            ${outOfSpecCount > 0 ? `<br/><span style="color:#be123c;font-weight:bold;">Perhatian: ${outOfSpecCount} sampel berstatus Out of Spec.</span>` : ''}
          </p>
          <table style="width:100%;border-collapse:collapse;margin:14px 0;">
            <thead>
              <tr style="background:#0f172a;color:#ffffff;font-size:11px;text-align:left;">
                <th style="padding:8px 10px;border:1px solid #0f172a;">Sample ID</th>
                <th style="padding:8px 10px;border:1px solid #0f172a;">Sampling Point</th>
                <th style="padding:8px 10px;border:1px solid #0f172a;">Tanggal</th>
                <th style="padding:8px 10px;border:1px solid #0f172a;">Status</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <div style="margin-top:18px;">
            <a href="${appUrl}" style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;font-weight:bold;font-size:12px;padding:10px 18px;border-radius:6px;">
              Buka WorkHub &amp; Tanda Tangani Report
            </a>
          </div>
          <p style="margin-top:20px;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:10px;">
            Email notifikasi otomatis dari WorkHub Laboratory Analysis Report.
          </p>
        </div>
      </div>`;

    return { textBody, htmlBody };
  };

  const handleConfirmAndSend = async (sendEmail: boolean) => {
    setErrorMsg(null);
    const emailClean = recipientEmail.trim();
    if (sendEmail && (!emailClean || !emailClean.includes('@'))) {
      setErrorMsg('Masukkan alamat email penerima yang valid terlebih dahulu.');
      return;
    }

    if (sendEmail && !hasToken) {
      setErrorMsg('Hubungkan akun Gmail dengan tombol "Sign in with Google" terlebih dahulu untuk mengirim notifikasi email.');
      return;
    }

    setIsSending(true);
    try {
      let senderEmail: string | undefined;
      if (sendEmail) {
        const { textBody, htmlBody } = buildEmailBodies();
        const sent = await sendEmailViaGmail({
          to: emailClean,
          subject: stageMeta.subject,
          textBody,
          htmlBody,
        });
        senderEmail = sent.senderEmail;
      }

      if (stage === 'to-reviewer' && emailClean) {
        saveDefaultApprovalEmails({ reviewerEmail: emailClean });
      } else if (stage === 'to-approver' && emailClean) {
        saveDefaultApprovalEmails({ approverEmail: emailClean });
      }

      await onConfirmed({
        recipientEmail: emailClean,
        recipientName: recipientName.trim(),
        emailSent: sendEmail,
        senderEmail,
      });
      onClose();
    } catch (err: any) {
      if (err?.message === 'AUTH_EXPIRED' || err?.message === 'AUTH_REQUIRED') {
        setHasToken(false);
        setErrorMsg('Sesi Gmail berakhir. Silakan klik "Sign in with Google" untuk masuk kembali.');
      } else {
        setErrorMsg(err?.message || 'Gagal mengirim email notifikasi.');
      }
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
              <Mail className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {stageMeta.title}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {stageMeta.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Gmail Connection Status */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs">
              {hasToken ? (
                <div className="flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Gmail terhubung ({googleUserEmail || 'Google Account'})</span>
                </div>
              ) : (
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    Hubungkan Gmail untuk kirim notifikasi email
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Email dikirim atas nama akun Google Anda dengan izin pengguna.
                  </div>
                </div>
              )}
            </div>

            {!hasToken && (
              <button
                type="button"
                disabled={isConnecting}
                onClick={handleGoogleConnect}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs hover:bg-slate-50 disabled:opacity-50 shrink-0"
              >
                {isConnecting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600" />
                ) : (
                  <svg viewBox="0 0 48 48" className="h-4 w-4 shrink-0">
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                )}
                <span>Sign in with Google</span>
              </button>
            )}
          </div>

          {/* Recipient Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Email Penerima ({stageMeta.roleLabel}) *
              </label>
              <input
                type="email"
                required
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="nama@perusahaan.com"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Nama Penerima
              </label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder={stageMeta.roleLabel}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Email Message */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Subjek Email
            </label>
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              {stageMeta.subject}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Pesan Tambahan
            </label>
            <textarea
              rows={3}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>

          {/* Included Samples Confirmation List */}
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
              <span className="inline-flex items-center gap-1">
                <FileText className="h-3.5 w-3.5 text-teal-500" />
                Konfirmasi Daftar Sampel ({records.length} sampel)
              </span>
              {outOfSpecCount > 0 && (
                <span className="text-rose-600 dark:text-rose-400">
                  {outOfSpecCount} Out of Spec
                </span>
              )}
            </div>
            <ul className="max-h-24 overflow-y-auto space-y-1 text-[11px] text-slate-600 dark:text-slate-400 font-mono">
              {sampleSummaryList.map((line, i) => (
                <li key={i} className="truncate">
                  • {line}
                </li>
              ))}
            </ul>
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 dark:border-slate-800 px-5 py-3.5 bg-slate-50/60 dark:bg-slate-950/40">
          <button
            type="button"
            disabled={isSending}
            onClick={() => handleConfirmAndSend(false)}
            className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 underline"
          >
            Update status tanpa kirim email
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSending}
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isSending}
              onClick={() => handleConfirmAndSend(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 px-4 py-1.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
            >
              {isSending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>{isSending ? 'Mengirim...' : stageMeta.actionLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
