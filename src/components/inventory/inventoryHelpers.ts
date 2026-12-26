import * as XLSX from 'xlsx';
import {
  MaterialCategory,
  MaterialCondition,
  MaterialHazardClass,
  MaterialInventoryRecord,
  MaterialStatus,
  SampleReceivingRecord,
} from '../../types';

export function toLocalYMD(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDaysUntilExpiry(expiryDate?: string): number | null {
  if (!expiryDate) return null;
  const target = new Date(`${expiryDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function isRecordExpired(item: MaterialInventoryRecord): boolean {
  if (item.condition === 'Expired') return true;
  const days = getDaysUntilExpiry(item.expiryDate);
  return days !== null && days < 0;
}

export function isRecordExpiringSoon(item: MaterialInventoryRecord): boolean {
  const days = getDaysUntilExpiry(item.expiryDate);
  return days !== null && days >= 0 && days <= 90;
}

export function isRecordLowStock(item: MaterialInventoryRecord): boolean {
  const threshold = item.minStock !== undefined ? item.minStock : 1;
  return item.status === 'RECEIVED' && item.qty <= threshold;
}

export function isRecordWarning(item: MaterialInventoryRecord): boolean {
  if (isRecordExpired(item)) return false;
  return isRecordExpiringSoon(item) || isRecordLowStock(item);
}

export interface StockSummaryItem {
  key: string;
  material: string;
  unit: string;
  category: MaterialCategory;
  hazardClass: MaterialHazardClass;
  receivedQty: number;
  deliveredQty: number;
  onHandQty: number;
  minStock: number;
  cabinets: string[];
  earliestExpiry?: string;
  latestDate: string;
  recordCount: number;
  status: 'OK' | 'LOW' | 'EXPIRING' | 'EXPIRED';
}

export function aggregateStockOnHand(items: MaterialInventoryRecord[]): StockSummaryItem[] {
  const map = new Map<string, StockSummaryItem>();

  items.forEach((item) => {
    const normName = item.material.trim().toLowerCase();
    const normUnit = (item.unit || 'ea').trim().toLowerCase();
    const key = `${normName}__${normUnit}`;

    const existing = map.get(key);
    const recv = item.status === 'RECEIVED' ? Number(item.qty) || 0 : 0;
    const deliv = item.status === 'DELIVERED' ? Number(item.qty) || 0 : 0;
    const cabinet = (item.cabinet || '').trim();

    if (!existing) {
      map.set(key, {
        key,
        material: item.material.trim(),
        unit: item.unit || 'ea',
        category: item.category || 'Chemical',
        hazardClass: item.hazardClass || 'Non-Hazardous',
        receivedQty: recv,
        deliveredQty: deliv,
        onHandQty: recv - deliv,
        minStock: item.minStock !== undefined ? item.minStock : 1,
        cabinets: cabinet ? [cabinet] : [],
        earliestExpiry: item.expiryDate || undefined,
        latestDate: item.date || '',
        recordCount: 1,
        status: 'OK',
      });
    } else {
      existing.receivedQty += recv;
      existing.deliveredQty += deliv;
      existing.onHandQty = existing.receivedQty - existing.deliveredQty;
      existing.recordCount += 1;
      if (item.minStock !== undefined && item.minStock > existing.minStock) {
        existing.minStock = item.minStock;
      }
      if (cabinet && !existing.cabinets.includes(cabinet)) {
        existing.cabinets.push(cabinet);
      }
      if (item.expiryDate && (!existing.earliestExpiry || item.expiryDate < existing.earliestExpiry)) {
        existing.earliestExpiry = item.expiryDate;
      }
      if (item.date && item.date > existing.latestDate) {
        existing.latestDate = item.date;
      }
      if (item.hazardClass && item.hazardClass !== 'Non-Hazardous') {
        existing.hazardClass = item.hazardClass;
      }
    }
  });

  const result = Array.from(map.values()).map((entry) => {
    const days = getDaysUntilExpiry(entry.earliestExpiry);
    if (days !== null && days < 0) {
      entry.status = 'EXPIRED';
    } else if (days !== null && days <= 90) {
      entry.status = 'EXPIRING';
    } else if (entry.onHandQty <= entry.minStock) {
      entry.status = 'LOW';
    } else {
      entry.status = 'OK';
    }
    return entry;
  });

  return result.sort((a, b) => a.material.localeCompare(b.material));
}

export function getNextDocNo(items: MaterialInventoryRecord[]): string {
  let maxNum = 1000;
  items.forEach((item) => {
    const n = parseInt(item.docNo, 10);
    if (!Number.isNaN(n) && n > maxNum) {
      maxNum = n;
    }
  });
  return String(maxNum + 1);
}

export function getNextRegisterNo(items: SampleReceivingRecord[]): string {
  const year = new Date().getFullYear();
  let maxNum = 0;
  items.forEach((item) => {
    const match = item.registerNo.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (!Number.isNaN(n) && n > maxNum) maxNum = n;
    }
  });
  return `REG-${year}-${String(maxNum + 1).padStart(4, '0')}`;
}

export function exportInventoryToExcel(items: MaterialInventoryRecord[]): void {
  const rows = items.map((item) => ({
    NO: item.docNo,
    STATUS: item.status,
    MATERIAL: item.material,
    CATEGORY: item.category,
    QTY: item.qty,
    UNIT: item.unit,
    DATE: item.date,
    FROM: item.fromLocation,
    ATN: item.attention,
    'GO TO': item.goToLocation,
    SIGN: item.signBy,
    CONDITION: item.condition,
    CABINET: item.cabinet || '',
    HAZARD: item.hazardClass || 'Non-Hazardous',
    'EXPIRY DATE': item.expiryDate || '',
    'BATCH / LOT': item.batchOrLot || '',
    TRANSPORT: item.logisticsTransport || '',
    'MTT NO': item.mttNumber || '',
    REMARKS: item.remarks || '',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Material Inventory');
  XLSX.writeFile(wb, `laboratory_material_inventory_${toLocalYMD()}.xlsx`);
}

export function exportInventoryToCSV(items: MaterialInventoryRecord[]): void {
  const headers = [
    'NO',
    'STATUS',
    'MATERIAL',
    'CATEGORY',
    'QTY',
    'UNIT',
    'DATE',
    'FROM',
    'ATN',
    'GO TO',
    'SIGN',
    'CONDITION',
    'CABINET',
    'HAZARD',
    'EXPIRY DATE',
    'BATCH/LOT',
    'TRANSPORT',
    'MTT NO',
    'REMARKS',
  ];

  const escapeCsv = (val: string | number | undefined) =>
    `"${String(val ?? '').replace(/"/g, '""')}"`;

  const lines = [
    headers.join(','),
    ...items.map((item) =>
      [
        escapeCsv(item.docNo),
        escapeCsv(item.status),
        escapeCsv(item.material),
        escapeCsv(item.category),
        item.qty,
        escapeCsv(item.unit),
        escapeCsv(item.date),
        escapeCsv(item.fromLocation),
        escapeCsv(item.attention),
        escapeCsv(item.goToLocation),
        escapeCsv(item.signBy),
        escapeCsv(item.condition),
        escapeCsv(item.cabinet),
        escapeCsv(item.hazardClass),
        escapeCsv(item.expiryDate),
        escapeCsv(item.batchOrLot),
        escapeCsv(item.logisticsTransport),
        escapeCsv(item.mttNumber),
        escapeCsv(item.remarks),
      ].join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `laboratory_material_inventory_${toLocalYMD()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportSampleReceivingToExcel(items: SampleReceivingRecord[]): void {
  const rows = items.map((s) => ({
    'REGISTER NO': s.registerNo,
    'SAMPLE ID': s.sampleId,
    'RECEIVED DATE': s.receivedDate,
    'RECEIVED TIME': s.receivedTime,
    'SAMPLING DATE': s.samplingDate || '',
    'ORIGIN FACILITY': s.originFacility,
    'SAMPLING POINT': s.samplingPoint,
    'SAMPLE TYPE': s.sampleType === 'Other' ? s.otherSampleType || 'Other' : s.sampleType,
    CONTAINER: s.containerType,
    QTY: s.qty,
    UNIT: s.unit,
    'SUBMITTED BY': s.submittedBy,
    'TRANSPORT REF': s.transportRef || '',
    'RECEIVED BY': s.receivedBy,
    CONDITION: s.condition,
    STORAGE: s.storageLocation || '',
    'REQUESTED PARAMETERS': s.requestedParameters.join(', '),
    PRIORITY: s.priority,
    STATUS: s.status,
    REMARKS: s.remarks || '',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sample Register');
  XLSX.writeFile(wb, `sample_receiving_register_${toLocalYMD()}.xlsx`);
}

export function exportSampleReceivingToCSV(items: SampleReceivingRecord[]): void {
  const headers = [
    'REGISTER NO',
    'SAMPLE ID',
    'RECEIVED DATE',
    'RECEIVED TIME',
    'SAMPLING DATE',
    'ORIGIN FACILITY',
    'SAMPLING POINT',
    'SAMPLE TYPE',
    'CONTAINER',
    'QTY',
    'UNIT',
    'SUBMITTED BY',
    'TRANSPORT REF',
    'RECEIVED BY',
    'CONDITION',
    'STORAGE',
    'REQUESTED PARAMETERS',
    'PRIORITY',
    'STATUS',
    'REMARKS',
  ];

  const escapeCsv = (val: string | number | undefined) =>
    `"${String(val ?? '').replace(/"/g, '""')}"`;

  const lines = [
    headers.join(','),
    ...items.map((s) =>
      [
        escapeCsv(s.registerNo),
        escapeCsv(s.sampleId),
        escapeCsv(s.receivedDate),
        escapeCsv(s.receivedTime),
        escapeCsv(s.samplingDate),
        escapeCsv(s.originFacility),
        escapeCsv(s.samplingPoint),
        escapeCsv(s.sampleType === 'Other' ? s.otherSampleType || 'Other' : s.sampleType),
        escapeCsv(s.containerType),
        s.qty,
        escapeCsv(s.unit),
        escapeCsv(s.submittedBy),
        escapeCsv(s.transportRef),
        escapeCsv(s.receivedBy),
        escapeCsv(s.condition),
        escapeCsv(s.storageLocation),
        escapeCsv(s.requestedParameters.join('; ')),
        escapeCsv(s.priority),
        escapeCsv(s.status),
        escapeCsv(s.remarks),
      ].join(',')
    ),
  ];

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sample_receiving_register_${toLocalYMD()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseInventoryCsv(
  text: string,
  existingItems: MaterialInventoryRecord[]
): MaterialInventoryRecord[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headerRow = parseCsvLine(lines[0]).map((h) => h.toUpperCase().replace(/[^A-Z0-9]/g, ''));
  const colIdx = (aliases: string[]) => headerRow.findIndex((h) => aliases.includes(h));

  const idxNo = colIdx(['NO', 'DOCNO', 'NUMBER', 'ID']);
  const idxStatus = colIdx(['STATUS']);
  const idxMaterial = colIdx(['MATERIAL', 'ITEM', 'NAME', 'DESKRIPSI']);
  const idxCategory = colIdx(['CATEGORY', 'KATEGORI']);
  const idxQty = colIdx(['QTY', 'QUANTITY', 'JUMLAH']);
  const idxUnit = colIdx(['UNIT', 'SATUAN']);
  const idxDate = colIdx(['DATE', 'TANGGAL']);
  const idxFrom = colIdx(['FROM', 'ASAL']);
  const idxAtn = colIdx(['ATN', 'ATTN', 'ATTENTION', 'PIC']);
  const idxGoTo = colIdx(['GOTO', 'TO', 'DESTINATION', 'TUJUAN']);
  const idxSign = colIdx(['SIGN', 'SIGNEDBY', 'RECEIVER']);
  const idxCond = colIdx(['CONDITION', 'KONDISI']);
  const idxCabinet = colIdx(['CABINET', 'LEMARI', 'STORAGE', 'LOKASI']);
  const idxHazard = colIdx(['HAZARD', 'HAZARDCLASS']);
  const idxExpiry = colIdx(['EXPIRYDATE', 'EXPIRY', 'EXP']);
  const idxBatch = colIdx(['BATCHLOT', 'BATCH', 'LOT']);
  const idxTransport = colIdx(['TRANSPORT', 'LOGISTICS', 'VESSEL']);
  const idxMtt = colIdx(['MTTNO', 'MTT', 'SURATJALAN']);
  const idxRemarks = colIdx(['REMARKS', 'NOTES', 'KETERANGAN']);

  const nowIso = new Date().toISOString();
  let nextNum = parseInt(getNextDocNo(existingItems), 10);

  const records: MaterialInventoryRecord[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const material = idxMaterial >= 0 ? cols[idxMaterial] : '';
    if (!material) continue;

    const rawStatus = (idxStatus >= 0 ? cols[idxStatus] : 'RECEIVED').toUpperCase();
    const status: MaterialStatus = rawStatus.includes('DELIV') ? 'DELIVERED' : 'RECEIVED';

    const rawCond = (idxCond >= 0 ? cols[idxCond] : 'OK').toLowerCase();
    let condition: MaterialCondition = 'OK';
    if (rawCond.includes('damag') || rawCond.includes('rusak')) condition = 'Damaged';
    else if (rawCond.includes('leak') || rawCond.includes('bocor')) condition = 'Leaking';
    else if (rawCond.includes('expir') || rawCond.includes('kadalu')) condition = 'Expired';

    const rawCat = idxCategory >= 0 ? cols[idxCategory] : 'Chemical';
    const validCats: MaterialCategory[] = [
      'Chemical',
      'Reagent',
      'Glassware',
      'Consumable',
      'Equipment',
      'Sample Container',
      'PPE',
      'Other',
    ];
    const category =
      validCats.find((c) => c.toLowerCase() === rawCat.toLowerCase()) || 'Chemical';

    const rawHazard = idxHazard >= 0 ? cols[idxHazard] : 'Non-Hazardous';
    const validHazards: MaterialHazardClass[] = [
      'Non-Hazardous',
      'Flammable',
      'Corrosive',
      'Toxic',
      'Oxidizer',
      'Irritant',
    ];
    const hazardClass =
      validHazards.find((h) => h.toLowerCase() === rawHazard.toLowerCase()) || 'Non-Hazardous';

    const docNo = idxNo >= 0 && cols[idxNo] ? cols[idxNo] : String(nextNum++);
    const qtyNum = Number(idxQty >= 0 ? cols[idxQty] : 1);

    records.push({
      id: `MAT-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      docNo,
      status,
      material,
      category,
      qty: Number.isFinite(qtyNum) && qtyNum >= 0 ? qtyNum : 1,
      unit: (idxUnit >= 0 && cols[idxUnit]) || 'ea',
      date: (idxDate >= 0 && cols[idxDate]) || toLocalYMD(),
      fromLocation: (idxFrom >= 0 && cols[idxFrom]) || 'ORF',
      attention: (idxAtn >= 0 && cols[idxAtn]) || '',
      goToLocation: (idxGoTo >= 0 && cols[idxGoTo]) || 'FPU',
      signBy: (idxSign >= 0 && cols[idxSign]) || '',
      condition,
      cabinet: idxCabinet >= 0 ? cols[idxCabinet] || undefined : undefined,
      hazardClass,
      expiryDate: idxExpiry >= 0 ? cols[idxExpiry] || undefined : undefined,
      batchOrLot: idxBatch >= 0 ? cols[idxBatch] || undefined : undefined,
      logisticsTransport: idxTransport >= 0 ? cols[idxTransport] || undefined : undefined,
      mttNumber: idxMtt >= 0 ? cols[idxMtt] || undefined : undefined,
      remarks: idxRemarks >= 0 ? cols[idxRemarks] || undefined : undefined,
      minStock: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  return records;
}
