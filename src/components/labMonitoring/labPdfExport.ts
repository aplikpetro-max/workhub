import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { SamplingPointGroup } from '../../types';
import { getDisplaySampleType, getTodayLocalYMD } from './labHelpers';

export type PdfOrientationPreference = 'auto' | 'portrait' | 'landscape';

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: { finalY: number };
}

function shouldUseLandscape(records: SamplingPointGroup[], pref: PdfOrientationPreference): 'portrait' | 'landscape' {
  if (pref === 'portrait' || pref === 'landscape') return pref;

  // Auto-detect if any parameter row has very long content that benefits from A4 landscape
  for (const rec of records) {
    for (const p of rec.parameters) {
      const totalChars =
        (p.name?.length || 0) +
        (p.method?.length || 0) +
        (p.unit?.length || 0) +
        (p.remarks?.length || 0);
      if (totalChars > 95 || (p.remarks && p.remarks.length > 50) || (p.name && p.name.length > 38)) {
        return 'landscape';
      }
    }
  }
  return 'portrait';
}

export function exportLabReportPDF(
  records: SamplingPointGroup[],
  options?: {
    orientation?: PdfOrientationPreference;
    reportAuthor?: string;
  }
): void {
  if (!records || records.length === 0) return;

  const orientation = shouldUseLandscape(records, options?.orientation || 'auto');
  const doc = new jsPDF({
    orientation,
    unit: 'mm',
    format: 'a4',
  }) as JsPdfWithAutoTable;

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const generatedTimestamp = new Date().toLocaleString('id-ID', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  records.forEach((record, sampleIdx) => {
    if (sampleIdx > 0) {
      doc.addPage('a4', orientation);
    }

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
    const analystName = record.testedBy || options?.reportAuthor || 'Aplik Sumas Arifin';

    // Top Corporate Header Band
    doc.setFillColor(15, 23, 42); // Dark Navy #0f172a
    doc.rect(marginX, 12, contentWidth, 22, 'F');

    // Teal accent strip
    doc.setFillColor(13, 148, 136); // Teal #0d9488
    doc.rect(marginX, 12, 3, 22, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text('WorkHub', marginX + 7, 20);

    doc.setFontSize(11);
    doc.setTextColor(204, 251, 241); // Teal 100
    doc.text('Laboratory Analysis Report', marginX + 7, 26.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(226, 232, 240);
    doc.text(`Kategori Pekerjaan: ${jobType}`, pageWidth - marginX - 4, 19, { align: 'right' });
    doc.text(`Tanggal Report: ${generatedTimestamp}`, pageWidth - marginX - 4, 24, { align: 'right' });
    doc.text(`Analis / Operator: ${analystName}`, pageWidth - marginX - 4, 29, { align: 'right' });

    let cursorY = 40;

    // Sample Header Highlight Strip
    doc.setFillColor(240, 253, 250); // Teal 50
    doc.setDrawColor(153, 246, 228); // Teal 200
    doc.roundedRect(marginX, cursorY, contentWidth, 9, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Sample ID: ${sampleIdDisplay}  |  Sampling Point: ${record.samplingPoint}`,
      marginX + 3.5,
      cursorY + 6
    );
    cursorY += 13;

    // SECTION A: Sample Description
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(13, 148, 136);
    doc.text('A. SAMPLE DESCRIPTION', marginX, cursorY);
    cursorY += 2.5;

    const descriptionRows: Array<[string, string, string, string]> = [
      ['Sample ID', sampleIdDisplay, 'Sample Type', sampleTypeDisplay],
      ['Sampling Point', record.samplingPoint, 'Kategori Pekerjaan', jobType],
      ['Sampling Date', samplingDateTime, 'Analysis Date', analysisDateTime],
      ['Analyst / Operator', analystName, 'Shift', record.shift || 'Day Shift'],
    ];

    if (record.wellOrUnit && record.wellOrUnit !== record.samplingPoint) {
      descriptionRows.push(['Sumur / Unit', record.wellOrUnit, 'Status Keseluruhan', record.overallStatus]);
    }

    if (jobType === 'Additional Job') {
      descriptionRows.push([
        'Jenis Pekerjaan',
        record.additionalJobType || '-',
        'Requester',
        record.requester || '-',
      ]);
      if (record.analysisPurpose || record.additionalNotes) {
        descriptionRows.push([
          'Tujuan Analisis',
          record.analysisPurpose || '-',
          'Keterangan Tambahan',
          record.additionalNotes || '-',
        ]);
      }
    }

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        fontSize: 8.5,
        cellPadding: 2.2,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.25,
        overflow: 'linebreak',
      },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: contentWidth * 0.19 },
        1: { cellWidth: contentWidth * 0.31 },
        2: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: contentWidth * 0.19 },
        3: { cellWidth: contentWidth * 0.31 },
      },
      body: descriptionRows,
    });

    cursorY = (doc.lastAutoTable?.finalY ?? cursorY + 28) + 2.5;

    // Sample Description Notes row
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        fontSize: 8.5,
        cellPadding: 2.2,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.25,
        overflow: 'linebreak',
      },
      columnStyles: {
        0: { fontStyle: 'bold', fillColor: [248, 250, 252], cellWidth: contentWidth * 0.19 },
        1: { cellWidth: contentWidth * 0.81 },
      },
      body: [['Notes', record.remarks?.trim() || '-']],
    });

    cursorY = (doc.lastAutoTable?.finalY ?? cursorY + 10) + 7;

    // SECTION B: Analysis Results
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(13, 148, 136);
    doc.text('B. ANALYSIS RESULTS', marginX, cursorY);
    cursorY += 2.5;

    const resultRows = record.parameters.map((param) => {
      const isNotAnalyzed =
        param.notAnalyzed ||
        param.status === 'Not Analyzed' ||
        param.value === null ||
        param.value === undefined;
      const resultStr = isNotAnalyzed ? 'Belum tersedia' : String(param.value);
      const notesParts: string[] = [];
      if (param.remarks?.trim()) notesParts.push(param.remarks.trim());
      if (!isNotAnalyzed && param.status === 'Out of Spec') {
        notesParts.push(
          `[Out of Spec${param.maxSpec !== undefined ? `, Maks: ${param.maxSpec} ${param.unit}` : ''}]`
        );
      }

      return [
        param.name,
        param.method?.trim() || '-',
        param.unit || '-',
        resultStr,
        notesParts.join(' ') || '-',
      ];
    });

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, bottom: 18 },
      theme: 'striped',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
        cellPadding: 2.6,
      },
      styles: {
        fontSize: 8.5,
        cellPadding: 2.4,
        textColor: [15, 23, 42],
        lineColor: [226, 232, 240],
        lineWidth: 0.25,
        overflow: 'linebreak',
        valign: 'middle',
      },
      columnStyles: {
        0: { cellWidth: contentWidth * 0.26, fontStyle: 'bold' }, // Parameter
        1: { cellWidth: contentWidth * 0.18 }, // Method
        2: { cellWidth: contentWidth * 0.11, halign: 'center' }, // Unit
        3: { cellWidth: contentWidth * 0.16, halign: 'right', fontStyle: 'bold' }, // Result
        4: { cellWidth: contentWidth * 0.29 }, // Notes
      },
      head: [['Parameter', 'Method', 'Unit', 'Result', 'Notes']],
      body: resultRows,
      didParseCell: (hookData) => {
        if (hookData.section === 'body' && hookData.column.index === 3) {
          const rawVal = String(hookData.cell.raw || '');
          if (rawVal === 'Belum tersedia') {
            hookData.cell.styles.textColor = [100, 116, 139];
            hookData.cell.styles.fontStyle = 'italic';
          }
          const param = record.parameters[hookData.row.index];
          if (param && param.status === 'Out of Spec') {
            hookData.cell.styles.textColor = [225, 29, 72];
          }
        }
      },
    });
  });

  // Add consistent footer with page numbers on EVERY page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, ph - 12, pw - marginX, ph - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `WorkHub — Laboratory Analysis Report | Dibuat: ${generatedTimestamp}`,
      marginX,
      ph - 7.5
    );
    doc.text(`Halaman ${p} dari ${totalPages}`, pw - marginX, ph - 7.5, {
      align: 'right',
    });
  }

  const today = getTodayLocalYMD();
  const filename =
    records.length === 1
      ? `WorkHub_Lab_Report_${(records[0].sampleId || records[0].id).replace(/[^a-zA-Z0-9_-]/g, '_')}_${today}.pdf`
      : `WorkHub_Lab_Report_${records.length}_Samples_${today}.pdf`;

  doc.save(filename);
}
