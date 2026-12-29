import { CertificateCategory, UserCertificate } from '../../types';
import { getTodayDateStr } from '../../utils/operations';

export const CERTIFICATE_CATEGORIES: readonly CertificateCategory[] = [
  'Safety & HSE',
  'Competency / Technical',
  'Laboratory / ISO',
  'Marine / Offshore',
  'Medical / MCU',
  'Other',
] as const;

export const COMMON_CERTIFICATE_PRESETS: readonly {
  name: string;
  category: CertificateCategory;
  defaultIssuer?: string;
}[] = [
  { name: 'BOSIET / FOET', category: 'Marine / Offshore', defaultIssuer: 'OPITO' },
  { name: 'H2S Safety Training', category: 'Safety & HSE' },
  { name: 'Medical Check Up (MCU)', category: 'Medical / MCU' },
  { name: 'Petugas Laboratorium Migas (BNSP)', category: 'Laboratory / ISO', defaultIssuer: 'BNSP / LSP Migas' },
  { name: 'ISO/IEC 17025 Internal Auditor / Analyst', category: 'Laboratory / ISO' },
  { name: 'K3 Umum / Safety Officer', category: 'Safety & HSE', defaultIssuer: 'Kemnaker RI' },
  { name: 'Sea Survival', category: 'Marine / Offshore' },
  { name: 'Basic Fire Fighting', category: 'Safety & HSE' },
  { name: 'First Aid / CPR', category: 'Safety & HSE' },
  { name: 'Confined Space Entry', category: 'Safety & HSE' },
  { name: 'Dangerous Goods / HazMat', category: 'Competency / Technical' },
  { name: 'Gas Tester (AGT)', category: 'Competency / Technical' },
];

export type CertificateValidityStatus = 'valid' | 'expiring' | 'expired' | 'lifetime';

export interface CertificateValidityInfo {
  status: CertificateValidityStatus;
  daysRemaining: number | null;
  labelId: string;
  labelEn: string;
  countdownId: string;
  countdownEn: string;
  badgeClasses: string;
}

export function getCertificateValidity(
  cert: UserCertificate,
  todayStr: string = getTodayDateStr()
): CertificateValidityInfo {
  if (cert.isLifetime || !cert.expiryDate) {
    return {
      status: 'lifetime',
      daysRemaining: null,
      labelId: 'Seumur Hidup',
      labelEn: 'Lifetime',
      countdownId: 'Tidak kedaluwarsa',
      countdownEn: 'No expiration',
      badgeClasses:
        'bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/30 text-sky-700 dark:text-sky-300',
    };
  }

  const todayMs = new Date(`${todayStr}T00:00:00`).getTime();
  const expMs = new Date(`${cert.expiryDate}T00:00:00`).getTime();
  const diffDays = Math.round((expMs - todayMs) / (1000 * 60 * 60 * 24));
  const warnDays = cert.reminderDaysBefore ?? 60;

  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    return {
      status: 'expired',
      daysRemaining: diffDays,
      labelId: 'Kedaluwarsa',
      labelEn: 'Expired',
      countdownId: `Lewat ${abs} hari`,
      countdownEn: `${abs}d overdue`,
      badgeClasses:
        'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300',
    };
  }

  if (diffDays <= warnDays) {
    return {
      status: 'expiring',
      daysRemaining: diffDays,
      labelId: 'Segera Berakhir',
      labelEn: 'Expiring Soon',
      countdownId: diffDays === 0 ? 'Berakhir hari ini' : `${diffDays} hari lagi`,
      countdownEn: diffDays === 0 ? 'Expires today' : `${diffDays}d left`,
      badgeClasses:
        'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-700 dark:text-amber-300',
    };
  }

  return {
    status: 'valid',
    daysRemaining: diffDays,
    labelId: 'Valid',
    labelEn: 'Valid',
    countdownId: `${diffDays} hari lagi`,
    countdownEn: `${diffDays}d left`,
    badgeClasses:
      'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
  };
}

export function exportCertificatesToCSV(
  certificates: readonly UserCertificate[],
  profileName: string
): void {
  const todayStr = getTodayDateStr();
  const headers = [
    'Name',
    'Category',
    'Certificate No',
    'Issuer',
    'Issue Date',
    'Expiry Date',
    'Validity Status',
    'Days Remaining',
    'Notes',
  ];

  const escapeCsv = (val: string | number | undefined) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const rows = certificates.map((c) => {
    const v = getCertificateValidity(c, todayStr);
    return [
      c.name,
      c.category,
      c.certificateNo || '',
      c.issuer,
      c.issueDate,
      c.isLifetime ? 'LIFETIME' : c.expiryDate || '',
      v.labelEn,
      v.daysRemaining === null ? 'N/A' : v.daysRemaining,
      c.notes || '',
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safeName = (profileName || 'user')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .toLowerCase();
  const a = document.createElement('a');
  a.href = url;
  a.download = `certificates_${safeName}_${todayStr}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
