import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { ReportBrandingConfig, ReportExportFormat } from '../../types';

/** Generates a deterministic lightweight integrity checksum for export traceability. */
export function computeExportChecksum(payload: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `FNV-${(h >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

/** Protects spreadsheet users against CSV/Excel formula injection (CWE-1236). */
export function sanitizeSpreadsheetCell(value: string | number | null | undefined): string | number {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? value : '';
  const str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const safe = sanitizeSpreadsheetCell(value);
  const str = String(safe);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(
  headers: string[],
  rows: Record<string, string | number | null>[]
): string {
  const headLine = headers.map((h) => escapeCsvCell(h)).join(',');
  const bodyLines = rows.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(','));
  // UTF-8 BOM for proper international character rendering in Excel
  return `\uFEFF${[headLine, ...bodyLines].join('\r\n')}`;
}

export interface ExportPayload {
  filenameBase: string;
  headers: string[];
  rows: Record<string, string | number | null>[];
  branding: ReportBrandingConfig;
  reportingPeriod: string;
  filterSummary: string;
  sourceSummary: string;
  summaryPairs?: { label: string; value: string }[];
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAnalyticsCsv(payload: ExportPayload): { checksum: string; rowCount: number } {
  const csv = buildCsvContent(payload.headers, payload.rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `${payload.filenameBase}.csv`);
  return { checksum: computeExportChecksum(csv), rowCount: payload.rows.length };
}

export function exportAnalyticsExcel(payload: ExportPayload): { checksum: string; rowCount: number } {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary & Metadata
  const summaryRows: (string | number)[][] = [
    [payload.branding.companyName || 'WorkHub Enterprise Platform'],
    [payload.branding.reportTitle || 'Analytics Report'],
    ['Confidentiality', payload.branding.confidentialityLabel],
    ['Reporting Period', payload.reportingPeriod],
    ['Filter Context', payload.filterSummary],
    ['Data Source', payload.sourceSummary],
    ['Prepared By', payload.branding.preparedBy || '—'],
    ['Reviewed By', payload.branding.reviewedBy || '—'],
    ['Generated At', new Date().toISOString()],
    ['Total Data Rows', payload.rows.length],
  ];
  if (payload.summaryPairs && payload.summaryPairs.length > 0) {
    summaryRows.push([]);
    summaryRows.push(['Metric', 'Value']);
    for (const p of payload.summaryPairs) summaryRows.push([p.label, p.value]);
  }
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 28 }, { wch: 52 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // Sheet 2: Data Table with autofilter & sanitized cells
  const dataAoa: (string | number)[][] = [
    payload.headers,
    ...payload.rows.map((r) => payload.headers.map((h) => sanitizeSpreadsheetCell(r[h]))),
  ];
  const wsData = XLSX.utils.aoa_to_sheet(dataAoa);
  wsData['!cols'] = payload.headers.map((h) => ({ wch: Math.max(14, Math.min(36, h.length + 6)) }));
  if (payload.headers.length > 0) {
    const endCol = XLSX.utils.encode_col(payload.headers.length - 1);
    wsData['!autofilter'] = { ref: `A1:${endCol}${Math.max(1, payload.rows.length + 1)}` };
  }
  XLSX.utils.book_append_sheet(wb, wsData, 'Data');

  const outBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const blob = new Blob([outBuf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, `${payload.filenameBase}.xlsx`);
  return {
    checksum: computeExportChecksum(JSON.stringify({ headers: payload.headers, count: payload.rows.length, title: payload.branding.reportTitle })),
    rowCount: payload.rows.length,
  };
}

export function exportAnalyticsPdf(payload: ExportPayload): { checksum: string; rowCount: number } {
  const orientation = payload.headers.length > 6 ? 'landscape' : 'portrait';
  const doc = new jsPDF({ orientation, unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const generatedStr = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';

  // Navy executive header band
  doc.setFillColor(14, 22, 41); // #0E1629
  doc.rect(0, 0, pageWidth, 64, 'F');
  doc.setFillColor(15, 118, 110); // #0F766E accent bar
  doc.rect(0, 64, pageWidth, 3, 'F');

  let textX = 32;
  if (payload.branding.organizationLogoDataUrl?.startsWith('data:image/')) {
    try {
      doc.addImage(payload.branding.organizationLogoDataUrl, 'PNG', 32, 14, 36, 36);
      textX = 78;
    } catch {
      textX = 32;
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(payload.branding.reportTitle || 'WorkHub Analytics Report', textX, 31);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${payload.branding.companyName || 'WorkHub Enterprise Platform'}${payload.branding.headerText ? ` · ${payload.branding.headerText}` : ''}`,
    textX,
    47
  );

  // Confidentiality pill top-right
  doc.setFontSize(8);
  doc.setTextColor(45, 212, 191);
  doc.text(payload.branding.confidentialityLabel.toUpperCase(), pageWidth - 32, 28, { align: 'right' });
  if (payload.branding.includeTimestamp) {
    doc.setTextColor(203, 213, 225);
    doc.text(generatedStr, pageWidth - 32, 44, { align: 'right' });
  }

  // Metadata strip
  doc.setTextColor(51, 65, 85);
  doc.setFontSize(8.5);
  let y = 84;
  doc.text(`Period: ${payload.reportingPeriod}   |   Source: ${payload.sourceSummary}`, 32, y);
  y += 13;
  doc.text(`Filters: ${payload.filterSummary}`, 32, y, { maxWidth: pageWidth - 64 });
  y += 13;
  doc.text(
    `Prepared By: ${payload.branding.preparedBy || '—'}   |   Reviewed By: ${payload.branding.reviewedBy || '—'}`,
    32,
    y
  );
  y += 14;

  // Optional KPI summary table
  if (payload.summaryPairs && payload.summaryPairs.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [['Metric', 'Value']],
      body: payload.summaryPairs.map((p) => [p.label, p.value]),
      margin: { left: 32, right: 32 },
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [15, 118, 110] },
      theme: 'grid',
    });
    y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 14;
  }

  // Main data table
  autoTable(doc, {
    startY: y,
    head: [payload.headers],
    body: payload.rows.map((r) => payload.headers.map((h) => String(r[h] ?? ''))),
    margin: { left: 32, right: 32, bottom: 42 },
    styles: { fontSize: 7.5, cellPadding: 3.5, overflow: 'linebreak' },
    headStyles: { fillColor: [14, 22, 41], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    theme: 'striped',
  });

  // Footer with page numbers
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.setDrawColor(226, 232, 240);
    doc.line(32, pageHeight - 28, pageWidth - 32, pageHeight - 28);
    doc.text(
      payload.branding.footerText || 'Generated by WorkHub Enterprise Analytics & Reporting Engine',
      32,
      pageHeight - 15
    );
    if (payload.branding.includePageNumbers) {
      doc.text(`Page ${i} of ${pageCount}`, pageWidth - 32, pageHeight - 15, { align: 'right' });
    }
  }

  doc.save(`${payload.filenameBase}.pdf`);
  return {
    checksum: computeExportChecksum(JSON.stringify({ headers: payload.headers, count: payload.rows.length, generatedStr })),
    rowCount: payload.rows.length,
  };
}

export function runAnalyticsExport(
  format: ReportExportFormat,
  payload: ExportPayload
): { checksum: string; rowCount: number } {
  if (format === 'CSV') return exportAnalyticsCsv(payload);
  if (format === 'Excel') return exportAnalyticsExcel(payload);
  return exportAnalyticsPdf(payload);
}
