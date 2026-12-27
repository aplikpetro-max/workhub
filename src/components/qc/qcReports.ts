import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  QcBatchRecord,
  QcControlChartConfig,
  QcOrgSettings,
  QcProficiencyTestRecord,
  QcReportType,
  QcSampleRecord,
} from '../../types';
import { getTodayDateStr } from '../../utils/operations';

export const QC_REPORT_DEFINITIONS: readonly {
  id: QcReportType;
  label: string;
  description: string;
}[] = [
  { id: 'daily_qc', label: 'Daily QC Report', description: 'QC samples analyzed today with evaluation status.' },
  { id: 'weekly_summary', label: 'Weekly QC Summary', description: 'Last 7 days of QC measurements, pass/fail summary, and trends.' },
  { id: 'monthly_performance', label: 'Monthly QC Performance', description: 'Last 30 days of QC records, failure rate, and analyst coverage.' },
  { id: 'qc_failure', label: 'QC Failure Report', description: 'Flagged failures, root causes, CAPA links, and retest status.' },
  { id: 'control_chart', label: 'Control Chart Report', description: 'Approved baseline limits (Mean, SD, ±2SD, ±3SD) and chart configurations.' },
  { id: 'duplicate_precision', label: 'Duplicate Precision Report', description: 'Duplicate replicate X1/X2, |Diff|, and RPD (%) evaluation.' },
  { id: 'crm_recovery', label: 'CRM Recovery Report', description: 'Certified Reference Material measured vs certified value and recovery (%).' },
  { id: 'spike_recovery', label: 'Spike Recovery Report', description: 'Spike & Matrix Spike fortification recovery (%) and dilution factors.' },
  { id: 'proficiency_testing', label: 'Proficiency Testing Report', description: 'Inter-laboratory PT submissions, assigned values, z-scores, and outcomes.' },
  { id: 'batch_release', label: 'QC Batch Release Report', description: 'Analytical batch status, hold scope, release authorization, and sign-off.' },
];

export interface QcReportDataset {
  title: string;
  subtitle: string;
  headers: string[];
  rows: (string | number)[][];
}

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
}

export function buildQcReportDataset(
  reportType: QcReportType,
  data: {
    samples: readonly QcSampleRecord[];
    batches: readonly QcBatchRecord[];
    charts: readonly QcControlChartConfig[];
    pts: readonly QcProficiencyTestRecord[];
  }
): QcReportDataset {
  const today = getTodayDateStr();

  switch (reportType) {
    case 'daily_qc': {
      const list = data.samples.filter((s) => s.analysisDate === today);
      return {
        title: 'Daily QC Report',
        subtitle: `Analysis Date: ${today} · ${list.length} record(s)`,
        headers: ['QC ID', 'Type', 'Parameter', 'Method', 'Instrument', 'Analyst', 'Measured', 'Unit', 'Eval', 'Workflow'],
        rows: list.map((s) => [
          s.qcId, s.qcType, s.parameterName, s.method || '-', s.instrumentTag || '-', s.analyst,
          s.measuredValue ?? (s.duplicateValue1 !== undefined && s.duplicateValue1 !== null ? `${s.duplicateValue1} / ${s.duplicateValue2 ?? '-'}` : '-'),
          s.unit, s.evaluation, s.workflowStatus,
        ]),
      };
    }
    case 'weekly_summary': {
      const start = daysAgo(7);
      const list = data.samples.filter((s) => s.analysisDate >= start);
      return {
        title: 'Weekly QC Summary',
        subtitle: `Period: ${start} to ${today} · ${list.length} record(s)`,
        headers: ['Date', 'QC ID', 'Type', 'Batch', 'Parameter', 'RPD %', 'Recovery %', 'Eval', 'Criteria'],
        rows: list.map((s) => [
          s.analysisDate, s.qcId, s.qcType, s.batchNo || '-', s.parameterName,
          s.rpdPercent ?? '-', s.recoveryPercent ?? '-', s.evaluation, s.criteriaSummary || '-',
        ]),
      };
    }
    case 'monthly_performance': {
      const start = daysAgo(30);
      const list = data.samples.filter((s) => s.analysisDate >= start);
      return {
        title: 'Monthly QC Performance Report',
        subtitle: `Period: ${start} to ${today} · ${list.length} record(s)`,
        headers: ['Date', 'QC ID', 'Type', 'Site', 'Parameter', 'Method', 'Analyst', 'Eval', 'CAPA Link'],
        rows: list.map((s) => [
          s.analysisDate, s.qcId, s.qcType, s.siteId, s.parameterName, s.method || '-', s.analyst, s.evaluation, s.linkedFollowUpId || '-',
        ]),
      };
    }
    case 'qc_failure': {
      const list = data.samples.filter((s) => s.evaluation === 'FAIL' || s.isFlaggedFailure);
      return {
        title: 'QC Failure Investigation Report',
        subtitle: `Generated: ${today} · ${list.length} failed/flagged record(s)`,
        headers: ['Date', 'QC ID', 'Type', 'Batch', 'Parameter', 'Reason', 'Root Cause', 'Corrective Action', 'CAPA ID'],
        rows: list.map((s) => [
          s.analysisDate, s.qcId, s.qcType, s.batchNo || '-', s.parameterName,
          s.evaluationReason || '-', s.rootCause || '-', s.correctiveAction || '-', s.linkedFollowUpId || '-',
        ]),
      };
    }
    case 'control_chart': {
      return {
        title: 'Statistical Control Chart Configuration Report',
        subtitle: `Generated: ${today} · ${data.charts.length} chart(s)`,
        headers: ['Title', 'Chart Type', 'Parameter', 'QC Type', 'Metric', 'Baseline n', 'Mean', 'SD', '±2SD Warn', '±3SD Action', 'Status'],
        rows: data.charts.map((c) => [
          c.title, c.chartType, c.parameterName, c.qcType, c.metricMode, c.baselineCount,
          c.mean ?? '-', c.sd ?? '-',
          c.warningLower !== undefined && c.warningUpper !== undefined ? `${c.warningLower} – ${c.warningUpper}` : '-',
          c.actionLower !== undefined && c.actionUpper !== undefined ? `${c.actionLower} – ${c.actionUpper}` : '-',
          c.approvalStatus,
        ]),
      };
    }
    case 'duplicate_precision': {
      const list = data.samples.filter((s) => s.qcType.toLowerCase().includes('duplicate'));
      return {
        title: 'Duplicate Precision Report',
        subtitle: `Generated: ${today} · ${list.length} duplicate record(s)`,
        headers: ['Date', 'QC ID', 'Parent Sample', 'Parameter', 'X1', 'X2', '|Diff|', 'RPD (%)', 'Unit', 'Eval'],
        rows: list.map((s) => [
          s.analysisDate, s.qcId, s.parentSampleId || '-', s.parameterName,
          s.duplicateValue1 ?? '-', s.duplicateValue2 ?? '-', s.absoluteDiff ?? '-', s.rpdPercent ?? '-', s.unit, s.evaluation,
        ]),
      };
    }
    case 'crm_recovery': {
      const list = data.samples.filter((s) => s.qcType === 'CRM' || s.qcType === 'LCS' || s.qcType === 'Control Sample');
      return {
        title: 'CRM & Reference Material Recovery Report',
        subtitle: `Generated: ${today} · ${list.length} record(s)`,
        headers: ['Date', 'QC ID', 'Type', 'Cert Ref', 'Expiry', 'Parameter', 'Certified/Ref', 'Measured', 'Recovery %', 'Eval'],
        rows: list.map((s) => [
          s.analysisDate, s.qcId, s.qcType, s.certificateRef || '-', s.crmExpiryDate || '-',
          s.parameterName, s.referenceValue ?? '-', s.measuredValue ?? '-', s.recoveryPercent ?? '-', s.evaluation,
        ]),
      };
    }
    case 'spike_recovery': {
      const list = data.samples.filter((s) => s.qcType.toLowerCase().includes('spike'));
      return {
        title: 'Spike & Matrix Spike Recovery Report',
        subtitle: `Generated: ${today} · ${list.length} record(s)`,
        headers: ['Date', 'QC ID', 'Type', 'Parent Sample', 'Parameter', 'Original', 'Spiked', 'Added', 'Dilution', 'Recovery %', 'Eval'],
        rows: list.map((s) => [
          s.analysisDate, s.qcId, s.qcType, s.parentSampleId || '-', s.parameterName,
          s.originalSampleValue ?? '-', s.spikedSampleValue ?? '-', s.addedConcentration ?? '-',
          s.dilutionFactor ?? 1, s.recoveryPercent ?? '-', s.evaluation,
        ]),
      };
    }
    case 'proficiency_testing': {
      return {
        title: 'Inter-Laboratory Proficiency Testing Report',
        subtitle: `Generated: ${today} · ${data.pts.length} PT record(s)`,
        headers: ['Submission', 'Program', 'Provider', 'PT Sample ID', 'Parameter', 'Lab Result', 'Assigned', 'σp', 'z-Score', 'Evaluation'],
        rows: data.pts.map((p) => [
          p.submissionDate, p.programName, p.provider, p.ptSampleId, p.parameterName,
          p.labResult ?? '-', p.assignedValue ?? '-', p.proficiencySd ?? '-', p.zScore ?? '-', p.evaluation,
        ]),
      };
    }
    case 'batch_release': {
      return {
        title: 'QC Batch Release Report',
        subtitle: `Generated: ${today} · ${data.batches.length} batch(es)`,
        headers: ['Batch No', 'Method', 'Parameter', 'Instrument', 'Start Date', 'Samples', 'QC Count', 'Status', 'Release Status', 'Released By'],
        rows: data.batches.map((b) => [
          b.batchNo, b.method, b.parameterName, b.instrumentTag || '-', b.startDate,
          b.associatedSampleIds.length, b.associatedQcSampleIds.length, b.status, b.releaseStatus, b.releasedBy || '-',
        ]),
      };
    }
  }
}

export function exportQcReportExcel(dataset: QcReportDataset, reportType: QcReportType): void {
  const sheetRows = [dataset.headers, ...dataset.rows];
  const ws = XLSX.utils.aoa_to_sheet(sheetRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'QC Report');
  XLSX.writeFile(wb, `WorkHub_${reportType}_${getTodayDateStr()}.xlsx`);
}

export function exportQcReportPdf(
  dataset: QcReportDataset,
  reportType: QcReportType,
  settings?: QcOrgSettings | null
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  doc.setFillColor(14, 22, 41);
  doc.rect(0, 0, 297, 22, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text(`WorkHub LIMS — ${dataset.title}`, 14, 10);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(dataset.subtitle, 14, 16);

  autoTable(doc, {
    startY: 28,
    head: [dataset.headers],
    body: dataset.rows.length > 0 ? dataset.rows : [['No records available for the selected report period.']],
    styles: { fontSize: 7.5, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 118, 110], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 12, right: 12, bottom: 18 },
    didDrawPage: (hookData) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setTextColor(113, 128, 150);
      doc.text(
        settings?.defaultReportFooter || 'WorkHub LIMS Quality Control Report',
        12,
        202
      );
      doc.text(`Page ${hookData.pageNumber} of ${pageCount}`, 285, 202, { align: 'right' });
    },
  });

  doc.save(`WorkHub_${reportType}_${getTodayDateStr()}.pdf`);
}
