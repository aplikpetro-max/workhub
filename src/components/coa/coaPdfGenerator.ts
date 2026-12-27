import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import QRCode from 'qrcode';
import { CoaDocument } from '../../types';

interface JsPdfWithAutoTable extends jsPDF {
  lastAutoTable?: { finalY: number };
}

export async function generateCoaPdfDoc(coa: CoaDocument): Promise<jsPDF> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as JsPdfWithAutoTable;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const opts = coa.displayOptionsSnapshot;
  const company = coa.companySnapshot;
  const sample = coa.sampleSnapshot;

  // Generate QR data URL before rendering
  let qrDataUrl: string | null = null;
  if (opts.showQrVerification && coa.verificationUrl) {
    try {
      qrDataUrl = await QRCode.toDataURL(coa.verificationUrl, {
        width: 240,
        margin: 1,
        errorCorrectionLevel: 'M',
      });
    } catch {
      qrDataUrl = null;
    }
  }

  // Header band
  doc.setFillColor(16, 23, 42); // Navy #10172A
  doc.rect(marginX, 12, contentWidth, 26, 'F');
  doc.setFillColor(18, 184, 166); // Teal #12B8A6
  doc.rect(marginX, 12, 3.2, 26, 'F');

  let textStartX = marginX + 7;
  if (company.companyLogoDataUrl) {
    try {
      doc.addImage(company.companyLogoDataUrl, 'PNG', marginX + 6, 15, 18, 18, undefined, 'FAST');
      textStartX = marginX + 27;
    } catch {
      // Ignore malformed logo formats safely
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(company.organizationName || 'WorkHub Laboratory', textStartX, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(204, 251, 241);
  doc.text(company.laboratoryName || '', textStartX, 25);
  doc.setFontSize(7);
  doc.setTextColor(203, 213, 225);
  doc.text(company.address || '', textStartX, 30, { maxWidth: 90 });
  doc.text(`${company.contactEmail || ''}  ${company.contactPhone && company.contactPhone !== '-' ? `| ${company.contactPhone}` : ''}`, textStartX, 34.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(company.reportHeader || 'CERTIFICATE OF ANALYSIS', pageWidth - marginX - 4, 20, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(204, 251, 241);
  doc.text(`No: ${coa.certificateNo}`, pageWidth - marginX - 4, 25.5, { align: 'right' });
  doc.text(`Version: v${coa.version}  ·  Status: ${coa.status}`, pageWidth - marginX - 4, 30, { align: 'right' });
  doc.text(`Issued: ${coa.issueDate || 'Not Issued'}`, pageWidth - marginX - 4, 34.5, { align: 'right' });

  let y = 43;

  // Watermark banner for Draft / Cancelled / Amended / Reissued
  if (coa.status === 'Cancelled' || coa.status === 'Draft' || coa.status === 'Awaiting Approval') {
    doc.setFillColor(coa.status === 'Cancelled' ? 254 : 254, coa.status === 'Cancelled' ? 226 : 243, coa.status === 'Cancelled' ? 226 : 199);
    doc.setDrawColor(coa.status === 'Cancelled' ? 224 : 229, coa.status === 'Cancelled' ? 82 : 165, coa.status === 'Cancelled' ? 82 : 43);
    doc.roundedRect(marginX, y, contentWidth, 8, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(coa.status === 'Cancelled' ? 185 : 146, coa.status === 'Cancelled' ? 28 : 64, coa.status === 'Cancelled' ? 28 : 14);
    const notice =
      coa.status === 'Cancelled'
        ? `CANCELLED CERTIFICATE — ${coa.cancelReason || 'No longer valid'}`
        : `UNOFFICIAL ${coa.status.toUpperCase()} — NOT YET ISSUED`;
    doc.text(notice, pageWidth / 2, y + 5.2, { align: 'center' });
    y += 11.5;
  } else if (coa.previousCertificateNo) {
    doc.setFillColor(240, 249, 255);
    doc.setDrawColor(125, 211, 252);
    doc.roundedRect(marginX, y, contentWidth, 8, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(3, 105, 161);
    doc.text(
      `${coa.status.toUpperCase()} — Supersedes ${coa.previousCertificateNo}${coa.revisionReason ? ` · Reason: ${coa.revisionReason}` : ''}`,
      marginX + 3,
      y + 5.2
    );
    y += 11.5;
  }

  // Sample Information Grid
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 118, 110);
  doc.text('1. SAMPLE INFORMATION', marginX, y);
  y += 2;

  autoTable(doc, {
    startY: y,
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 2.2, textColor: [23, 32, 51], lineColor: [226, 232, 240] },
    columnStyles: {
      0: { fontStyle: 'bold', fillColor: [245, 247, 250], cellWidth: 34 },
      1: { cellWidth: 57 },
      2: { fontStyle: 'bold', fillColor: [245, 247, 250], cellWidth: 34 },
      3: { cellWidth: 57 },
    },
    body: [
      ['Sample ID', sample.sampleId, 'Sample Type', sample.sampleType],
      ['Customer', sample.customer, 'Sampling Point', sample.samplingPoint],
      ['Facility / Site', sample.site, 'Test Request No.', sample.testRequestNo || '-'],
      ['Sampling Date', sample.samplingDate, 'Received Date', sample.receivedDate],
      ['Sample Condition', sample.sampleCondition, 'Register No.', sample.sampleRegisterNo || '-'],
    ],
    margin: { left: marginX, right: marginX },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 32) + 7;

  // Analytical Results Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 118, 110);
  doc.text('2. APPROVED ANALYTICAL RESULTS', marginX, y);
  y += 2;

  const headCols = ['Parameter', 'Method', 'Result', 'Unit', 'Specification', 'Eval'];
  if (opts.showLodLoq) headCols.splice(4, 0, 'LOD/LOQ');
  if (opts.showRemarks) headCols.push('Remarks');

  const bodyRows = coa.resultsSnapshot.map((r) => {
    const methodStr =
      opts.showMethodRevision && r.methodRevision && r.methodRevision !== '-'
        ? `${r.method} (${r.methodRevision})`
        : r.method;
    const row = [
      `${r.parameterName}${opts.showInstrumentTag && r.instrumentTag ? `\n[${r.instrumentTag}]` : ''}`,
      methodStr,
      `${r.displayValue} (v${r.resultVersion})`,
      r.unit,
      r.specText,
      r.evaluation,
    ];
    if (opts.showLodLoq) {
      row.splice(4, 0, r.lod || r.loq ? `${r.lod || '-'}/${r.loq || '-'}` : '-');
    }
    if (opts.showRemarks) {
      row.push(r.remarks || '-');
    }
    return row;
  });

  autoTable(doc, {
    startY: y,
    head: [headCols],
    body: bodyRows,
    styles: { fontSize: 7.2, cellPadding: 2.5, textColor: [23, 32, 51], lineColor: [226, 232, 240] },
    headStyles: { fillColor: [16, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didParseCell(data) {
      if (data.section === 'body') {
        const evalIdx = opts.showLodLoq ? 6 : 5;
        if (data.column.index === evalIdx) {
          const val = String(data.cell.raw || '');
          if (val === 'PASS') data.cell.styles.textColor = [22, 160, 133];
          else if (val === 'FAIL') data.cell.styles.textColor = [224, 82, 82];
          else if (val === 'WARNING') data.cell.styles.textColor = [217, 119, 6];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    },
    margin: { left: marginX, right: marginX },
  });

  y = (doc.lastAutoTable?.finalY ?? y + 36) + 7;

  if (y > pageHeight - 72) {
    doc.addPage('a4', 'portrait');
    y = 20;
  }

  // Authorization & QR block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 118, 110);
  doc.text('3. AUTHORIZATION & VERIFICATION', marginX, y);
  y += 3;

  const qrBoxW = qrDataUrl ? 38 : 0;
  const authWidth = contentWidth - (qrDataUrl ? qrBoxW + 5 : 0);
  const auth = coa.authorizationSnapshot;

  autoTable(doc, {
    startY: y,
    tableWidth: authWidth,
    theme: 'grid',
    styles: { fontSize: 7.2, cellPadding: 2.5, textColor: [23, 32, 51] },
    headStyles: { fillColor: [245, 247, 250], textColor: [71, 85, 105], fontStyle: 'bold' },
    head: [['Analyst / Prepared By', 'Technical Reviewer', 'Laboratory Manager / Approver']],
    body: [
      [
        `${auth.preparedBy || '-'}\n${auth.preparedAt ? auth.preparedAt.split('T')[0] : '-'}`,
        `${auth.reviewedBy || '-'}\n${auth.reviewedAt ? auth.reviewedAt.split('T')[0] : '-'}${
          opts.showSignatureRef && auth.reviewSignatureRef ? `\n${auth.reviewSignatureRef}` : ''
        }`,
        `${auth.authorizedBy || auth.approvedBy || '-'}\n${
          (auth.authorizedAt || auth.approvedAt || '').split('T')[0] || '-'
        }${opts.showSignatureRef && (auth.coaSignatureRef || auth.approvalSignatureRef) ? `\n${auth.coaSignatureRef || auth.approvalSignatureRef}` : ''}`,
      ],
    ],
    margin: { left: marginX },
  });

  if (qrDataUrl) {
    const qrX = marginX + authWidth + 5;
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(qrX, y, qrBoxW, 38, 1.5, 1.5, 'D');
    doc.addImage(qrDataUrl, 'PNG', qrX + 5, y + 3, 28, 28);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(15, 23, 42);
    doc.text('SCAN TO VERIFY', qrX + qrBoxW / 2, y + 34, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5.5);
    doc.setTextColor(100, 116, 139);
    doc.text(coa.pdfChecksum ? `SHA: ${coa.pdfChecksum}` : 'Authentic Record', qrX + qrBoxW / 2, y + 36.8, { align: 'center' });
  }

  // Disclaimer note
  const afterAuthY = Math.max(doc.lastAutoTable?.finalY ?? y + 26, y + (qrDataUrl ? 38 : 26)) + 5;
  if (company.disclaimerText) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6.8);
    doc.setTextColor(100, 116, 139);
    doc.text(company.disclaimerText, marginX, Math.min(afterAuthY, pageHeight - 18), {
      maxWidth: contentWidth,
    });
  }

  // Footer & Page Numbering on every page
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(company.reportFooter || 'WorkHub Enterprise LIMS', marginX, pageHeight - 8.5, {
      maxWidth: contentWidth - 28,
    });
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - marginX, pageHeight - 8.5, { align: 'right' });
  }

  return doc;
}

export async function downloadCoaPdf(coa: CoaDocument): Promise<void> {
  const doc = await generateCoaPdfDoc(coa);
  const safeNo = coa.certificateNo.replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`${safeNo}_v${coa.version}.pdf`);
}

export async function printCoaPdf(coa: CoaDocument): Promise<void> {
  const doc = await generateCoaPdfDoc(coa);
  doc.autoPrint();
  const blobUrl = doc.output('bloburl');
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.src = String(blobUrl);
  document.body.appendChild(iframe);
  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      window.setTimeout(() => {
        iframe.remove();
        URL.revokeObjectURL(String(blobUrl));
      }, 60_000);
    }
  };
}
