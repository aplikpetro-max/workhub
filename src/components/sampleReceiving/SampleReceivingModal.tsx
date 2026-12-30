import React, { useState, useEffect } from 'react';
import { X, PackageCheck, Plus } from 'lucide-react';
import {
  SampleClassification,
  SampleReceivingCondition,
  SampleReceivingPriority,
  SampleReceivingRecord,
  SampleReceivingStatus,
  SampleType,
  TestRequestCategory,
  TestRequestRecord,
} from '../../types';
import { useApp } from '../../context/AppContext';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getNextRegisterNo, toLocalYMD } from '../inventory/inventoryHelpers';
import { generateNextRequestNo, generateRequestId } from '../testRequests/testRequestHelpers';

interface SampleReceivingModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemToEdit?: SampleReceivingRecord | null;
  existingItems: SampleReceivingRecord[];
  onSave: (record: SampleReceivingRecord) => Promise<void>;
}

const QUICK_PARAMETERS = [
  'Water Cut (BS&W)',
  'Salinitas NaCl',
  'pH',
  'Oil in Water (OIW)',
  'H2S',
  'CO2',
  'TSS',
  'SG / API',
  'Viscosity',
  'Chloride',
  'Iron (Fe)',
  'Scale / Deposit XRD',
];

const COMMON_CONTAINERS = [
  'Glass Bottle 1L',
  'Glass Bottle 500mL',
  'Plastic Jerrycan 5L',
  'HDPE Bottle 1L',
  'Gas Cylinder',
  'Sample Bomb',
  'Centrifuge Tube',
  'Ziplock Bag',
];

const COMMON_STORAGE = [
  'Cooler Box Biru',
  'Chiller Lab (4°C)',
  'Lemari 24',
  'Lemari 20',
  'Staging Rack',
  'Flammable Cabinet',
  'FPU Lab Bench',
];

export const SampleReceivingModal: React.FC<SampleReceivingModalProps> = ({
  isOpen,
  onClose,
  itemToEdit,
  existingItems,
  onSave,
}) => {
  const { language, userProfile, testRequests, saveTestRequest } = useApp();

  const [registerNo, setRegisterNo] = useState('');
  const [sampleId, setSampleId] = useState('');
  const [receivedDate, setReceivedDate] = useState(toLocalYMD());
  const [receivedTime, setReceivedTime] = useState('08:00');
  const [samplingDate, setSamplingDate] = useState(toLocalYMD());
  const [samplingTime, setSamplingTime] = useState('');
  const [originFacility, setOriginFacility] = useState('FPU Jangkrik');
  const [samplingPoint, setSamplingPoint] = useState('');
  const [sampleType, setSampleType] = useState<SampleType>('Liquid');
  const [otherSampleType, setOtherSampleType] = useState('');
  const [containerType, setContainerType] = useState('Glass Bottle 1L');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState('Bottle');
  const [submittedBy, setSubmittedBy] = useState('');
  const [transportRef, setTransportRef] = useState('');
  const [receivedBy, setReceivedBy] = useState('');
  const [condition, setCondition] = useState<SampleReceivingCondition>('OK');
  const [storageLocation, setStorageLocation] = useState('Cooler Box Biru');
  const [requestedParameters, setRequestedParameters] = useState<string[]>([]);
  const [customParam, setCustomParam] = useState('');
  const [priority, setPriority] = useState<SampleReceivingPriority>('Routine');
  const [classification, setClassification] = useState<SampleClassification>('Routine');
  const [status, setStatus] = useState<SampleReceivingStatus>('Registered');
  const [remarks, setRemarks] = useState('');
  const [autoCreateRequest, setAutoCreateRequest] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (itemToEdit) {
      setRegisterNo(itemToEdit.registerNo);
      setSampleId(itemToEdit.sampleId);
      setReceivedDate(itemToEdit.receivedDate);
      setReceivedTime(itemToEdit.receivedTime || '08:00');
      setSamplingDate(itemToEdit.samplingDate || '');
      setSamplingTime(itemToEdit.samplingTime || '');
      setOriginFacility(itemToEdit.originFacility);
      setSamplingPoint(itemToEdit.samplingPoint);
      setSampleType(itemToEdit.sampleType);
      setOtherSampleType(itemToEdit.otherSampleType || '');
      setContainerType(itemToEdit.containerType);
      setQty(String(itemToEdit.qty));
      setUnit(itemToEdit.unit);
      setSubmittedBy(itemToEdit.submittedBy);
      setTransportRef(itemToEdit.transportRef || '');
      setReceivedBy(itemToEdit.receivedBy);
      setCondition(itemToEdit.condition);
      setStorageLocation(itemToEdit.storageLocation || '');
      setRequestedParameters(itemToEdit.requestedParameters || []);
      setPriority(itemToEdit.priority);
      setClassification(itemToEdit.classification || (itemToEdit.priority === 'Routine' ? 'Routine' : 'Non-Routine'));
      setStatus(itemToEdit.status);
      setRemarks(itemToEdit.remarks || '');
      setCustomParam('');
    } else {
      const now = new Date();
      const nowTime = now.toTimeString().slice(0, 5);
      const nextReg = getNextRegisterNo(existingItems);
      setRegisterNo(nextReg);
      setSampleId('');
      setReceivedDate(toLocalYMD(now));
      setReceivedTime(nowTime);
      setSamplingDate(toLocalYMD(now));
      setSamplingTime('');
      setOriginFacility('FPU Jangkrik');
      setSamplingPoint('');
      setSampleType('Liquid');
      setOtherSampleType('');
      setContainerType('Glass Bottle 1L');
      setQty('1');
      setUnit('Bottle');
      setSubmittedBy('');
      setTransportRef('');
      setReceivedBy(userProfile?.name || '');
      setCondition('OK');
      setStorageLocation('Cooler Box Biru');
      setRequestedParameters([]);
      setPriority('Routine');
      setClassification('Routine');
      setStatus('Registered');
      setRemarks('');
      setCustomParam('');
      setAutoCreateRequest(true);
    }
  }, [itemToEdit, isOpen, existingItems, userProfile]);

  if (!isOpen) return null;

  const toggleParam = (param: string) => {
    setRequestedParameters((prev) =>
      prev.includes(param) ? prev.filter((p) => p !== param) : [...prev, param]
    );
  };

  const addCustomParam = () => {
    const clean = customParam.trim();
    if (!clean) return;
    if (!requestedParameters.includes(clean)) {
      setRequestedParameters((prev) => [...prev, clean]);
    }
    setCustomParam('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!samplingPoint.trim() || !registerNo.trim()) return;
    setIsSubmitting(true);
    const nowIso = new Date().toISOString();

    const record: SampleReceivingRecord = {
      id: itemToEdit?.id || `SR-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      registerNo: registerNo.trim(),
      sampleId: sampleId.trim() || registerNo.trim(),
      receivedDate,
      receivedTime,
      samplingDate: samplingDate || undefined,
      samplingTime: samplingTime || undefined,
      originFacility: originFacility.trim() || 'FPU Jangkrik',
      samplingPoint: samplingPoint.trim(),
      sampleType,
      otherSampleType: sampleType === 'Other' ? otherSampleType.trim() || undefined : undefined,
      containerType: containerType.trim() || 'Glass Bottle 1L',
      qty: Math.max(1, Number(qty) || 1),
      unit: unit.trim() || 'Bottle',
      submittedBy: submittedBy.trim() || '-',
      transportRef: transportRef.trim() || undefined,
      receivedBy: receivedBy.trim() || userProfile?.name || '-',
      condition,
      storageLocation: storageLocation.trim() || undefined,
      requestedParameters,
      priority,
      classification,
      status,
      remarks: remarks.trim() || undefined,
      linkedSamplingPointId: itemToEdit?.linkedSamplingPointId,
      createdAt: itemToEdit?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    try {
      await onSave(record);

      if (!itemToEdit && autoCreateRequest) {
        const requestNo = generateNextRequestNo(testRequests);
        const category: TestRequestCategory =
          record.sampleType === 'Gas'
            ? 'Gas'
            : record.sampleType === 'Chemical'
            ? 'Chemical'
            : record.sampleType === 'Deposit'
            ? 'Physical'
            : record.sampleType === 'Other'
            ? 'Other'
            : /produced\s*water|water\s*outlet|pwtp|effluent|water\s*tank/i.test(record.samplingPoint)
            ? 'Water'
            : 'Oil & Condensate';
        const due = new Date();
        due.setDate(due.getDate() + 3);
        const trStatus =
          record.status === 'Pending Registration'
            ? 'Draft'
            : record.status === 'In Analysis'
            ? 'In Progress'
            : record.status === 'Completed'
            ? 'Completed'
            : 'Submitted';

        const linkedRequest: TestRequestRecord = {
          id: generateRequestId(requestNo),
          requestNo,
          organizationId: DEFAULT_ORGANIZATION_ID,
          siteId: record.originFacility || 'DEFAULT',
          sampleReceivingId: record.id,
          sampleId: record.sampleId,
          sampleRegisterNo: record.registerNo,
          samplingPoint: record.samplingPoint,
          originFacility: record.originFacility,
          sampleType: record.sampleType,
          requesterName:
            record.submittedBy && record.submittedBy !== '-'
              ? record.submittedBy
              : userProfile?.name || 'Lab Operations',
          requesterDepartment: record.originFacility || userProfile?.facility || undefined,
          requesterEmail: userProfile?.email || undefined,
          category,
          priority: record.priority,
          dueDate: toLocalYMD(due),
          assignedLab: 'Internal Lab',
          parameters: record.requestedParameters.map((name) => ({
            name,
            unit: '-',
            category,
          })),
          remarks: record.remarks,
          attachments: [],
          status: trStatus,
          history: [
            {
              id: `TRH-${Date.now().toString(36)}`,
              previousStatus: null,
              newStatus: trStatus,
              user: userProfile?.name || record.receivedBy || 'System',
              userEmail: userProfile?.email,
              timestamp: nowIso,
              remarks: `Dibuat otomatis saat registrasi sampel ${record.registerNo} di Sample Management.`,
            },
          ],
          createdBy: userProfile?.name || record.receivedBy || 'System',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await saveTestRequest(linkedRequest);
      }

      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-teal-500 focus:outline-none';
  const labelClass = 'block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
      <div className="relative w-full max-w-3xl rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-8 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4 bg-teal-50/50 dark:bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white shadow-sm">
              <PackageCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {itemToEdit
                  ? language === 'id'
                    ? 'Edit Registrasi Penerimaan Sampel'
                    : 'Edit Sample Registration'
                  : language === 'id'
                  ? 'Penerimaan & Registrasi Sampel Baru'
                  : 'New Sample Receiving & Registration'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'id'
                  ? 'Catat identitas sampel yang diterima untuk mendapatkan nomor register unik dan label QR.'
                  : 'Log incoming sample details to assign a unique register number and printable QR label.'}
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
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3.5">
            <div>
              <label className={labelClass}>No. Register Lab *</label>
              <input
                type="text"
                required
                value={registerNo}
                onChange={(e) => setRegisterNo(e.target.value)}
                className={`${inputClass} font-mono font-bold text-teal-600 dark:text-teal-400`}
              />
            </div>
            <div>
              <label className={labelClass}>Sample ID / Tag Lapangan</label>
              <input
                type="text"
                value={sampleId}
                onChange={(e) => setSampleId(e.target.value)}
                placeholder="e.g. SAMP-2026-001"
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass}>Klasifikasi *</label>
              <select
                value={classification}
                onChange={(e) => setClassification(e.target.value as SampleClassification)}
                className={inputClass}
              >
                <option value="Routine">Routine</option>
                <option value="Non-Routine">Non-Routine</option>
                <option value="Additional">Additional</option>
                <option value="Customer">Customer</option>
                <option value="Internal">Internal</option>
                <option value="QC">QC</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Status *</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as SampleReceivingStatus)}
                className={inputClass}
              >
                <option value="Pending Registration">Pending Registration</option>
                <option value="Registered">Registered</option>
                <option value="Received">Received</option>
                <option value="Accepted">Accepted</option>
                <option value="Awaiting Testing">Awaiting Testing</option>
                <option value="In Analysis">In Analysis</option>
                <option value="Partially Tested">Partially Tested</option>
                <option value="Testing Completed">Testing Completed</option>
                <option value="Completed">Completed</option>
                <option value="Selected for Reporting">Selected for Reporting</option>
                <option value="Reported">Reported</option>
                <option value="Dispatched">Dispatched</option>
                <option value="Delivered">Delivered</option>
                <option value="Archived">Archived</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Prioritas</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as SampleReceivingPriority)}
                className={inputClass}
              >
                <option value="Routine">Routine</option>
                <option value="Urgent">Urgent</option>
                <option value="Critical">Critical</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className={labelClass}>Tanggal Terima *</label>
              <input
                type="date"
                required
                value={receivedDate}
                onChange={(e) => setReceivedDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Jam Terima *</label>
              <input
                type="time"
                required
                value={receivedTime}
                onChange={(e) => setReceivedTime(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Tanggal Sampling</label>
              <input
                type="date"
                value={samplingDate}
                onChange={(e) => setSamplingDate(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Jam Sampling</label>
              <input
                type="time"
                value={samplingTime}
                onChange={(e) => setSamplingTime(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Fasilitas Asal *</label>
              <input
                type="text"
                required
                value={originFacility}
                onChange={(e) => setOriginFacility(e.target.value)}
                placeholder="FPU Jangkrik / ORF / Wellhead"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Sampling Point / Titik Pengambilan *</label>
              <input
                type="text"
                required
                value={samplingPoint}
                onChange={(e) => setSamplingPoint(e.target.value)}
                placeholder="e.g. Separator V-101 Oil Outlet / Wellhead TB-04"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className={labelClass}>Jenis Sampel *</label>
              <select
                value={sampleType}
                onChange={(e) => setSampleType(e.target.value as SampleType)}
                className={inputClass}
              >
                <option value="Liquid">Liquid</option>
                <option value="Gas">Gas</option>
                <option value="Chemical">Chemical</option>
                <option value="Deposit">Deposit</option>
                <option value="Other">Other</option>
              </select>
            </div>
            {sampleType === 'Other' ? (
              <div>
                <label className={labelClass}>Jenis Lainnya *</label>
                <input
                  type="text"
                  required
                  value={otherSampleType}
                  onChange={(e) => setOtherSampleType(e.target.value)}
                  className={inputClass}
                />
              </div>
            ) : (
              <div>
                <label className={labelClass}>Jenis Wadah</label>
                <input
                  type="text"
                  list="sr-container-options"
                  value={containerType}
                  onChange={(e) => setContainerType(e.target.value)}
                  className={inputClass}
                />
                <datalist id="sr-container-options">
                  {COMMON_CONTAINERS.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </div>
            )}
            <div>
              <label className={labelClass}>Jumlah (Qty) *</label>
              <input
                type="number"
                min="1"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
            <div>
              <label className={labelClass}>Satuan</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="Bottle / Can / Cylinder"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <label className={labelClass}>Pengirim / Diserahkan Oleh</label>
              <input
                type="text"
                value={submittedBy}
                onChange={(e) => setSubmittedBy(e.target.value)}
                placeholder="Nama pengirim / crew"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Ref Transport / No. MTT</label>
              <input
                type="text"
                value={transportRef}
                onChange={(e) => setTransportRef(e.target.value)}
                placeholder="Boat Suberco / MTT-2026-001"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Diterima / Diregister Oleh</label>
              <input
                type="text"
                value={receivedBy}
                onChange={(e) => setReceivedBy(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Kondisi Sampel Saat Diterima *</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as SampleReceivingCondition)}
                className={inputClass}
              >
                <option value="OK">OK (Good Condition)</option>
                <option value="Intact Seal">Intact Seal (Segel Utuh)</option>
                <option value="Insufficient Volume">Insufficient Volume (Volume Kurang)</option>
                <option value="Leaking">Leaking (Bocor)</option>
                <option value="Damaged">Damaged (Wadah Rusak)</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Lokasi Penyimpanan / Preservation</label>
              <input
                type="text"
                list="sr-storage-options"
                value={storageLocation}
                onChange={(e) => setStorageLocation(e.target.value)}
                placeholder="Cooler Box Biru / Chiller Lab"
                className={inputClass}
              />
              <datalist id="sr-storage-options">
                {COMMON_STORAGE.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Requested parameters */}
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className={labelClass}>Parameter Uji yang Diminta</label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PARAMETERS.map((p) => {
                const active = requestedParameters.includes(p);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => toggleParam(p)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-teal-500 bg-teal-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-400'
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={customParam}
                onChange={(e) => setCustomParam(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addCustomParam();
                  }
                }}
                placeholder="Tambah parameter lainnya lalu tekan Tambah..."
                className={`${inputClass} flex-1`}
              />
              <button
                type="button"
                onClick={addCustomParam}
                className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/10 px-3 py-2 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:bg-teal-500/20"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah
              </button>
            </div>
            {requestedParameters.filter((p) => !QUICK_PARAMETERS.includes(p)).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {requestedParameters
                  .filter((p) => !QUICK_PARAMETERS.includes(p))
                  .map((p) => (
                    <span
                      key={p}
                      className="inline-flex items-center gap-1 rounded-md bg-teal-500/15 text-teal-700 dark:text-teal-300 px-2 py-0.5 text-[11px] font-medium"
                    >
                      {p}
                      <button
                        type="button"
                        onClick={() => toggleParam(p)}
                        className="hover:text-rose-500"
                      >
                        ×
                      </button>
                    </span>
                  ))}
              </div>
            )}
          </div>

          <div>
            <label className={labelClass}>Catatan / Remarks</label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Catatan kondisi fisik sampel, label lapangan, atau instruksi khusus..."
              className={inputClass}
            />
          </div>

          {!itemToEdit && (
            <label className="flex items-start gap-2.5 rounded-lg border border-teal-200 dark:border-teal-800/60 bg-teal-50/60 dark:bg-teal-950/25 px-3.5 py-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={autoCreateRequest}
                onChange={(e) => setAutoCreateRequest(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 accent-teal-600 rounded"
              />
              <span className="text-xs leading-snug text-slate-700 dark:text-slate-200">
                <strong className="font-semibold text-teal-800 dark:text-teal-300">
                  {language === 'id'
                    ? 'Otomatis buat Test Request terhubung'
                    : 'Automatically create linked Test Request'}
                </strong>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                  {language === 'id'
                    ? 'Permintaan uji (TR-YYYY-XXXX) langsung terdaftar menggunakan parameter & prioritas sampel ini.'
                    : 'Creates a linked TR-YYYY-XXXX work order using this sample’s parameters and priority.'}
                </span>
              </span>
            </label>
          )}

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
              className="rounded-lg bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50 shadow-sm"
            >
              {isSubmitting
                ? language === 'id'
                  ? 'Menyimpan...'
                  : 'Saving...'
                : itemToEdit
                ? language === 'id'
                  ? 'Simpan Perubahan'
                  : 'Save Changes'
                : status === 'Pending Registration'
                ? language === 'id'
                  ? 'Simpan sebagai Draft'
                  : 'Save Pending Sample'
                : language === 'id'
                ? 'Register Sampel'
                : 'Register Sample'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
