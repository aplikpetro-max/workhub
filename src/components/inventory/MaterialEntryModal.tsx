import React, { useState, useEffect } from 'react';
import { X, FlaskConical } from 'lucide-react';
import {
  MaterialCategory,
  MaterialCondition,
  MaterialHazardClass,
  MaterialInventoryRecord,
  MaterialStatus,
} from '../../types';
import { useApp } from '../../context/AppContext';
import { getNextDocNo, toLocalYMD } from './inventoryHelpers';

interface MaterialEntryModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemToEdit?: MaterialInventoryRecord | null;
  existingItems: MaterialInventoryRecord[];
  onSave: (record: MaterialInventoryRecord) => Promise<void>;
}

const COMMON_UNITS = ['ea', 'box', 'Bottle', 'L', 'mL', 'kg', 'g', 'Can', 'Drum', 'Pack', 'Set'];
const COMMON_CABINETS = ['Lemari 20', 'Lemari 24', 'FPU Lab', 'Area lab', 'Flammable Cabinet', 'Chiller Lab', 'Chemical Storage'];

export const MaterialEntryModal: React.FC<MaterialEntryModalProps> = ({
  isOpen,
  onClose,
  itemToEdit,
  existingItems,
  onSave,
}) => {
  const { language, userProfile } = useApp();

  const [docNo, setDocNo] = useState('');
  const [status, setStatus] = useState<MaterialStatus>('RECEIVED');
  const [material, setMaterial] = useState('');
  const [category, setCategory] = useState<MaterialCategory>('Chemical');
  const [qty, setQty] = useState<string>('1');
  const [unit, setUnit] = useState('ea');
  const [date, setDate] = useState(toLocalYMD());
  const [fromLocation, setFromLocation] = useState('ORF');
  const [attention, setAttention] = useState('');
  const [goToLocation, setGoToLocation] = useState('FPU');
  const [signBy, setSignBy] = useState('');
  const [condition, setCondition] = useState<MaterialCondition>('OK');
  const [cabinet, setCabinet] = useState('');
  const [hazardClass, setHazardClass] = useState<MaterialHazardClass>('Non-Hazardous');
  const [batchOrLot, setBatchOrLot] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [minStock, setMinStock] = useState<string>('1');
  const [logisticsTransport, setLogisticsTransport] = useState('Boat Suberco');
  const [mttNumber, setMttNumber] = useState('');
  const [remarks, setRemarks] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (itemToEdit) {
      setDocNo(itemToEdit.docNo);
      setStatus(itemToEdit.status);
      setMaterial(itemToEdit.material);
      setCategory(itemToEdit.category);
      setQty(String(itemToEdit.qty));
      setUnit(itemToEdit.unit);
      setDate(itemToEdit.date);
      setFromLocation(itemToEdit.fromLocation);
      setAttention(itemToEdit.attention);
      setGoToLocation(itemToEdit.goToLocation);
      setSignBy(itemToEdit.signBy);
      setCondition(itemToEdit.condition);
      setCabinet(itemToEdit.cabinet || '');
      setHazardClass(itemToEdit.hazardClass || 'Non-Hazardous');
      setBatchOrLot(itemToEdit.batchOrLot || '');
      setExpiryDate(itemToEdit.expiryDate || '');
      setMinStock(itemToEdit.minStock !== undefined ? String(itemToEdit.minStock) : '1');
      setLogisticsTransport(itemToEdit.logisticsTransport || '');
      setMttNumber(itemToEdit.mttNumber || '');
      setRemarks(itemToEdit.remarks || '');
    } else {
      setDocNo(getNextDocNo(existingItems));
      setStatus('RECEIVED');
      setMaterial('');
      setCategory('Chemical');
      setQty('1');
      setUnit('Bottle');
      setDate(toLocalYMD());
      setFromLocation('ORF');
      setAttention('');
      setGoToLocation('FPU');
      setSignBy(userProfile?.name ? userProfile.name.split(' ')[0].toUpperCase() : '');
      setCondition('OK');
      setCabinet('');
      setHazardClass('Non-Hazardous');
      setBatchOrLot('');
      setExpiryDate('');
      setMinStock('1');
      setLogisticsTransport('Boat Suberco');
      setMttNumber('');
      setRemarks('');
    }
  }, [itemToEdit, isOpen, existingItems, userProfile]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!material.trim()) return;
    setIsSubmitting(true);
    const nowIso = new Date().toISOString();

    const record: MaterialInventoryRecord = {
      id: itemToEdit?.id || `MAT-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      docNo: docNo.trim() || getNextDocNo(existingItems),
      status,
      material: material.trim(),
      category,
      qty: Math.max(0, Number(qty) || 0),
      unit: unit.trim() || 'ea',
      date: date || toLocalYMD(),
      fromLocation: fromLocation.trim() || 'ORF',
      attention: attention.trim(),
      goToLocation: goToLocation.trim() || 'FPU',
      signBy: signBy.trim(),
      condition,
      cabinet: cabinet.trim() || undefined,
      hazardClass,
      batchOrLot: batchOrLot.trim() || undefined,
      expiryDate: expiryDate || undefined,
      minStock: Math.max(0, Number(minStock) || 0),
      logisticsTransport: logisticsTransport.trim() || undefined,
      mttNumber: mttNumber.trim() || undefined,
      remarks: remarks.trim() || undefined,
      createdAt: itemToEdit?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    try {
      await onSave(record);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-orange-500 focus:outline-none';
  const labelClass = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-8 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4 bg-orange-50/60 dark:bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-600 text-white shadow-sm">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {itemToEdit
                  ? language === 'id'
                    ? 'Edit Entri Material & Logistik'
                    : 'Edit Material Inventory Entry'
                  : language === 'id'
                  ? 'Entri Material / Logistik Baru'
                  : 'New Material Inventory Entry'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'id'
                  ? 'Catat penerimaan (RECEIVED) atau pengiriman (DELIVERED) material laboratorium.'
                  : 'Record inbound receiving or outbound dispatch of laboratory materials.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className={labelClass}>NO / Doc No *</label>
              <input
                type="text"
                required
                value={docNo}
                onChange={(e) => setDocNo(e.target.value)}
                className={`${inputClass} font-mono font-semibold`}
              />
            </div>
            <div>
              <label className={labelClass}>Status *</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as MaterialStatus)}
                className={inputClass}
              >
                <option value="RECEIVED">RECEIVED (Inbound)</option>
                <option value="DELIVERED">DELIVERED (Outbound)</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Tanggal *</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Kondisi *</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as MaterialCondition)}
                className={inputClass}
              >
                <option value="OK">OK</option>
                <option value="Damaged">Damaged</option>
                <option value="Leaking">Leaking</option>
                <option value="Expired">Expired</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className={labelClass}>Nama Material / Reagen *</label>
              <input
                type="text"
                required
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                placeholder="e.g. Toluene, Whatman 41, Cooler Box Biru"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Qty *</label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass}>Unit *</label>
              <input
                type="text"
                required
                list="inventory-unit-options"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className={inputClass}
              />
              <datalist id="inventory-unit-options">
                {COMMON_UNITS.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className={labelClass}>FROM (Asal) *</label>
              <input
                type="text"
                required
                value={fromLocation}
                onChange={(e) => setFromLocation(e.target.value)}
                placeholder="ORF / FPU"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>*ATN (Attention)</label>
              <input
                type="text"
                value={attention}
                onChange={(e) => setAttention(e.target.value)}
                placeholder="e.g. DENI/ASMI"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>GO TO (Tujuan) *</label>
              <input
                type="text"
                required
                value={goToLocation}
                onChange={(e) => setGoToLocation(e.target.value)}
                placeholder="FPU / ORF / Intertek"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>SIGN (Diterima/Kirim)</label>
              <input
                type="text"
                value={signBy}
                onChange={(e) => setSignBy(e.target.value)}
                placeholder="e.g. REVY/APLIK"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className={labelClass}>Kategori</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MaterialCategory)}
                className={inputClass}
              >
                <option value="Chemical">Chemical</option>
                <option value="Reagent">Reagent</option>
                <option value="Glassware">Glassware</option>
                <option value="Consumable">Consumable</option>
                <option value="Equipment">Equipment</option>
                <option value="Sample Container">Sample Container</option>
                <option value="PPE">PPE</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Lemari / Lokasi Simpan</label>
              <input
                type="text"
                list="inventory-cabinet-options"
                value={cabinet}
                onChange={(e) => setCabinet(e.target.value)}
                placeholder="e.g. Lemari 24, FPU Lab"
                className={inputClass}
              />
              <datalist id="inventory-cabinet-options">
                {COMMON_CABINETS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className={labelClass}>Klasifikasi Bahaya</label>
              <select
                value={hazardClass}
                onChange={(e) => setHazardClass(e.target.value as MaterialHazardClass)}
                className={inputClass}
              >
                <option value="Non-Hazardous">Non-Hazardous</option>
                <option value="Flammable">Flammable</option>
                <option value="Corrosive">Corrosive</option>
                <option value="Toxic">Toxic</option>
                <option value="Oxidizer">Oxidizer</option>
                <option value="Irritant">Irritant</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className={labelClass}>Batch / Lot No</label>
              <input
                type="text"
                value={batchOrLot}
                onChange={(e) => setBatchOrLot(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass}>Tanggal Kadaluarsa</label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Min Stock Alert</label>
              <input
                type="number"
                step="any"
                min="0"
                value={minStock}
                onChange={(e) => setMinStock(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass}>Transport / Kurir</label>
              <input
                type="text"
                value={logisticsTransport}
                onChange={(e) => setLogisticsTransport(e.target.value)}
                placeholder="Boat Suberco / JNE"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>No. MTT / Surat Jalan</label>
              <input
                type="text"
                value={mttNumber}
                onChange={(e) => setMttNumber(e.target.value)}
                placeholder="e.g. MTT-2026-001"
                className={`${inputClass} font-mono`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Remarks / Catatan Tambahan</label>
              <input
                type="text"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="e.g. Disimpan di Lemari 24, area lab kering"
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {language === 'id' ? 'Batal' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-orange-600 px-5 py-2 text-xs font-semibold text-white hover:bg-orange-500 disabled:opacity-50 shadow-sm"
            >
              {isSubmitting
                ? language === 'id'
                  ? 'Menyimpan...'
                  : 'Saving...'
                : itemToEdit
                ? language === 'id'
                  ? 'Simpan Perubahan'
                  : 'Save Changes'
                : language === 'id'
                ? 'Simpan Entri'
                : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
