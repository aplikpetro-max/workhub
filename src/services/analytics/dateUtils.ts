import type { AnalyticsDatePreset, ReportScheduleFrequency } from '../../types';

export interface DateWindow {
  startDate: string; // YYYY-MM-DD inclusive
  endDate: string; // YYYY-MM-DD inclusive
  days: number;
  label: string;
}

/** Formats a Date object as YYYY-MM-DD in the requested IANA timezone (fallback: UTC). */
export function formatDateInTimezone(date: Date, timezone = 'Asia/Jakarta'): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Invalid timezone fallback to UTC
  }
  return date.toISOString().slice(0, 10);
}

/** Parses YYYY-MM-DD into a UTC midnight Date for pure calendar arithmetic. */
export function parseCalendarDate(dateStr: string): Date | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}/.test(dateStr)) return null;
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

export function addCalendarDays(dateStr: string, delta: number): string {
  const dt = parseCalendarDate(dateStr);
  if (!dt) return dateStr;
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

export function diffCalendarDays(startStr: string, endStr: string): number {
  const s = parseCalendarDate(startStr);
  const e = parseCalendarDate(endStr);
  if (!s || !e) return 0;
  return Math.round((e.getTime() - s.getTime()) / 86_400_000);
}

export function resolveDatePreset(
  preset: AnalyticsDatePreset,
  customStart?: string,
  customEnd?: string,
  timezone = 'Asia/Jakarta',
  referenceDate: Date = new Date()
): DateWindow {
  const todayStr = formatDateInTimezone(referenceDate, timezone);
  const today = parseCalendarDate(todayStr)!;
  const y = today.getUTCFullYear();
  const m = today.getUTCMonth(); // 0..11
  const dow = (today.getUTCDay() + 6) % 7; // Monday = 0 .. Sunday = 6

  let startDate = todayStr;
  let endDate = todayStr;
  let label = 'Today';

  switch (preset) {
    case 'today':
      startDate = todayStr;
      endDate = todayStr;
      label = 'Today';
      break;
    case 'yesterday':
      startDate = addCalendarDays(todayStr, -1);
      endDate = startDate;
      label = 'Yesterday';
      break;
    case 'this_week':
      startDate = addCalendarDays(todayStr, -dow);
      endDate = todayStr;
      label = 'This Week';
      break;
    case 'last_week':
      startDate = addCalendarDays(todayStr, -dow - 7);
      endDate = addCalendarDays(todayStr, -dow - 1);
      label = 'Last Week';
      break;
    case 'this_month':
      startDate = `${y}-${String(m + 1).padStart(2, '0')}-01`;
      endDate = todayStr;
      label = 'This Month';
      break;
    case 'last_month': {
      const prevFirst = new Date(Date.UTC(y, m - 1, 1));
      const prevLast = new Date(Date.UTC(y, m, 0));
      startDate = prevFirst.toISOString().slice(0, 10);
      endDate = prevLast.toISOString().slice(0, 10);
      label = 'Last Month';
      break;
    }
    case 'this_quarter': {
      const qStartMonth = Math.floor(m / 3) * 3;
      startDate = `${y}-${String(qStartMonth + 1).padStart(2, '0')}-01`;
      endDate = todayStr;
      label = `Q${Math.floor(m / 3) + 1} ${y}`;
      break;
    }
    case 'this_year':
      startDate = `${y}-01-01`;
      endDate = todayStr;
      label = `${y} YTD`;
      break;
    case 'custom': {
      const s = customStart && parseCalendarDate(customStart) ? customStart.slice(0, 10) : addCalendarDays(todayStr, -29);
      const e = customEnd && parseCalendarDate(customEnd) ? customEnd.slice(0, 10) : todayStr;
      startDate = s <= e ? s : e;
      endDate = s <= e ? e : s;
      label = `${startDate} → ${endDate}`;
      break;
    }
  }

  const days = Math.max(1, diffCalendarDays(startDate, endDate) + 1);
  return { startDate, endDate, days, label };
}

/** Computes the exact equal-length preceding comparison window. */
export function resolvePreviousWindow(window: DateWindow): DateWindow {
  const prevEnd = addCalendarDays(window.startDate, -1);
  const prevStart = addCalendarDays(prevEnd, -(window.days - 1));
  return {
    startDate: prevStart,
    endDate: prevEnd,
    days: window.days,
    label: `${prevStart} → ${prevEnd}`,
  };
}

export function isDateInWindow(dateValue: string | undefined, window: DateWindow): boolean {
  if (!dateValue) return false;
  const d = dateValue.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  return d >= window.startDate && d <= window.endDate;
}

/** Parses either ISO timestamp or date+HH:mm into epoch ms. Returns null if invalid. */
export function parseDateTimeMs(dateOrIso?: string, timeHHmm?: string): number | null {
  if (!dateOrIso) return null;
  if (dateOrIso.includes('T')) {
    const ms = Date.parse(dateOrIso);
    return Number.isNaN(ms) ? null : ms;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOrIso.slice(0, 10))) return null;
  const t = timeHHmm && /^\d{2}:\d{2}/.test(timeHHmm) ? timeHHmm.slice(0, 5) : '00:00';
  const ms = Date.parse(`${dateOrIso.slice(0, 10)}T${t}:00Z`);
  return Number.isNaN(ms) ? null : ms;
}

export function diffHours(startMs: number | null, endMs: number | null): number | null {
  if (startMs === null || endMs === null) return null;
  if (endMs < startMs) return null;
  return (endMs - startMs) / 3_600_000;
}

export function computeMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function monthBucket(dateStr?: string): string {
  if (!dateStr || dateStr.length < 7) return 'Unknown';
  return dateStr.slice(0, 7);
}

export function computeNextRunIso(
  frequency: ReportScheduleFrequency,
  fromDate: Date = new Date()
): string {
  const next = new Date(fromDate.getTime());
  switch (frequency) {
    case 'daily':
      next.setUTCDate(next.getUTCDate() + 1);
      break;
    case 'weekly':
      next.setUTCDate(next.getUTCDate() + 7);
      break;
    case 'monthly':
      next.setUTCMonth(next.getUTCMonth() + 1);
      break;
    case 'quarterly':
      next.setUTCMonth(next.getUTCMonth() + 3);
      break;
    case 'annual':
      next.setUTCFullYear(next.getUTCFullYear() + 1);
      break;
    default:
      next.setUTCDate(next.getUTCDate() + 7);
  }
  return next.toISOString();
}
