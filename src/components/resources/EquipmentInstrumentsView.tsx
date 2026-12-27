import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Microscope,
  Paperclip,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  EquipmentQualificationRecord,
  EquipmentRecord,
  EquipmentVerificationLog,
  PlatformAttachment,
} from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getTodayDateStr } from '../../utils/operations';

export const EquipmentInstrumentsView: React.FC = () => {
  const { equipment, userProfile, saveEquipment, appendLimsAuditLog, setCurrentModule } = useApp();
  const actor = (userProfile?.name || 'WorkHub User').trim();

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('ALL');
  const [fitnessFilter, setFitnessFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Verification form
  const [verParam, setVerParam] = useState('');
  const [verRef, setVerRef] = useState('');
  const [verMeasured, setVerMeasured] = useState('');
  const [verResult, setVerResult] = useState<'PASS' | 'FAIL'>('PASS');
  const [verRemarks, setVerRemarks] = useState('');

  // Qualification form (IQ/OQ/PQ)
  const [qualType, setQualType] = useState<'IQ' | 'OQ' | 'PQ'>('OQ');
  const [qualDate, setQualDate] = useState(getTodayDateStr());
  const [qualNextDue, setQualNextDue] = useState('');
  const [qualVendor, setQualVendor] = useState('');
  const [qualCertRef, setQualCertRef] = useState('');
  const [qualStatus, setQualStatus] = useState<'Passed' | 'Failed' | 'Conditional'>('Passed');
  const [qualFile, setQualFile] = useState<PlatformAttachment | undefined>();

  // Methods input
  const [newMethod, setNewMethod] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return equipment.filter((e) => {
      const cls = e.assetClass || 'Process Equipment';
      const fit = e.fitnessForUse || 'In Service';
      if (classFilter !== 'ALL' && cls !== classFilter) return false;
      if (fitnessFilter !== 'ALL' && fit !== fitnessFilter) return false;
      if (q) {
        const hay = `${e.tagNumber} ${e.name} ${e.area} ${e.serialNumber || ''} ${e.manufacturer || ''} ${(e.linkedTestMethods || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [equipment, search, classFilter, fitnessFilter]);

  const selected = equipment.find((e) => e.id === selectedId) || null;

  const stats = useMemo(() => {
    const labCount = equipment.filter((e) => e.assetClass === 'Lab Instrument').length;
    const inService = equipment.filter((e) => (e.fitnessForUse || 'In Service') === 'In Service').length;
    const restricted = equipment.filter((e) => e.fitnessForUse === 'Restricted' || e.fitnessForUse === 'Out of Service').length;
    const qualified = equipment.filter((e) => (e.qualifications?.length || 0) > 0).length;
    return { total: equipment.length, labCount, inService, restricted, qualified };
  }, [equipment]);

  const flash = (msg: string) => {
    setBanner(msg);
    window.setTimeout(() => setBanner(null), 3500);
  };

  const updateAsset = async (eq: EquipmentRecord, action: string, details: string) => {
    const updated: EquipmentRecord = { ...eq, updatedAt: new Date().toISOString() };
    await saveEquipment(updated);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'equipment_instrument',
      entityId: eq.id,
      entityLabel: `${eq.tagNumber} — ${eq.name}`,
      action,
      actor,
      details,
    });
    flash(`Saved update for ${eq.tagNumber}.`);
  };

  const handleAddMethod = async () => {
    if (!selected || !newMethod.trim()) return;
    const nextMethods = Array.from(new Set([...(selected.linkedTestMethods || []), newMethod.trim()]));
    await updateAsset(
      { ...selected, linkedTestMethods: nextMethods },
      'LINK_TEST_METHOD',
      `Linked method ${newMethod.trim()}`
    );
    setNewMethod('');
  };

  const handleAddVerification = async () => {
    if (!selected || !verParam.trim() || !verMeasured.trim()) return;
    const entry: EquipmentVerificationLog = {
      id: `VER-${Date.now().toString(36).toUpperCase()}`,
      date: getTodayDateStr(),
      checkedBy: actor,
      parameterChecked: verParam.trim(),
      referenceValue: verRef.trim() || '-',
      measuredValue: verMeasured.trim(),
      result: verResult,
      remarks: verRemarks.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    await updateAsset(
      { ...selected, dailyVerifications: [entry, ...(selected.dailyVerifications || [])] },
      'ADD_VERIFICATION_LOG',
      `${entry.parameterChecked}: ${entry.measuredValue} (${entry.result})`
    );
    setVerParam('');
    setVerRef('');
    setVerMeasured('');
    setVerRemarks('');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      flash('Attachment must be 1 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setQualFile({
          id: `QDOC-${Date.now().toString(36).toUpperCase()}`,
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl: reader.result,
          uploadedBy: actor,
          uploadedAt: new Date().toISOString(),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddQualification = async () => {
    if (!selected) return;
    const entry: EquipmentQualificationRecord = {
      id: `QUAL-${Date.now().toString(36).toUpperCase()}`,
      type: qualType,
      performedDate: qualDate,
      nextDueDate: qualNextDue || undefined,
      performedBy: actor,
      vendor: qualVendor.trim() || undefined,
      certificateRef: qualCertRef.trim() || undefined,
      status: qualStatus,
      attachment: qualFile,
      createdAt: new Date().toISOString(),
    };
    await updateAsset(
      { ...selected, qualifications: [entry, ...(selected.qualifications || [])] },
      'ADD_QUALIFICATION',
      `${entry.type} qualification (${entry.status}) ref ${entry.certificateRef || '-'}`
    );
    setQualVendor('');
    setQualCertRef('');
    setQualNextDue('');
    setQualFile(undefined);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#172033] dark:text-white">
              Equipment &amp; Instruments
            </h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 dark:border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Active · Shared Registry
            </span>
          </div>
          <p className="mt-1 text-xs text-[#718096]">
            Laboratory instrument classification, linked test methods, fitness-for-use status, daily verification, and IQ/OQ/PQ qualification — extending existing Equipment Maintenance records.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCurrentModule('equipment')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-xs font-semibold hover:bg-[#F5F7FA] dark:hover:bg-slate-800"
        >
          Open Equipment Maintenance <ExternalLink className="h-3.5 w-3.5 text-[#12B8A6]" />
        </button>
      </div>

      {banner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          {banner}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Shared Assets', value: stats.total, color: 'text-[#172033] dark:text-white' },
          { label: 'Lab Instruments', value: stats.labCount, color: 'text-[#0F766E]' },
          { label: 'In Service', value: stats.inService, color: 'text-[#16A085]' },
          { label: 'Restricted / Out', value: stats.restricted, color: 'text-[#E05252]' },
          { label: 'With IQ/OQ/PQ', value: stats.qualified, color: 'text-[#3986D8]' },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
            <div className="text-[11px] text-[#718096]">{k.label}</div>
            <div className={`mt-1 text-xl font-bold font-mono ${k.color}`}>{k.value}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3 text-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-[#718096]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tag, name, serial, method..."
            className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA]/60 dark:bg-slate-900 pl-8 pr-3 py-1.5"
          />
        </div>
        <select value={classFilter} onChange={(e) => setClassFilter(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
          <option value="ALL">All Asset Classes</option>
          <option value="Lab Instrument">Lab Instrument</option>
          <option value="Process Equipment">Process Equipment</option>
          <option value="Utility Equipment">Utility Equipment</option>
        </select>
        <select value={fitnessFilter} onChange={(e) => setFitnessFilter(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
          <option value="ALL">All Fitness Status</option>
          <option value="In Service">In Service</option>
          <option value="Restricted">Restricted</option>
          <option value="Out of Service">Out of Service</option>
        </select>
      </div>

      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
              <tr>
                <th className="px-4 py-2.5">Tag</th>
                <th className="px-3 py-2.5">Instrument / Asset</th>
                <th className="px-3 py-2.5">Class</th>
                <th className="px-3 py-2.5">Linked Methods</th>
                <th className="px-3 py-2.5">Fitness Status</th>
                <th className="px-3 py-2.5">Calibration</th>
                <th className="px-3 py-2.5">Verif. / IQ-OQ-PQ</th>
                <th className="px-4 py-2.5 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#718096]">
                    No equipment records match. Add base assets in Equipment Maintenance first.
                  </td>
                </tr>
              ) : (
                filtered.map((e) => {
                  const fit = e.fitnessForUse || 'In Service';
                  return (
                    <tr key={e.id} className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono font-bold text-[#172033] dark:text-white">{e.tagNumber}</td>
                      <td className="px-3 py-2.5">
                        <div className="font-semibold">{e.name}</div>
                        <div className="text-[10px] text-[#718096]">{e.area} {e.serialNumber ? `· SN: ${e.serialNumber}` : ''}</div>
                      </td>
                      <td className="px-3 py-2.5">{e.assetClass || 'Process Equipment'}</td>
                      <td className="px-3 py-2.5 text-[11px]">{(e.linkedTestMethods || []).join(', ') || '-'}</td>
                      <td className="px-3 py-2.5">
                        <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                          fit === 'In Service'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : fit === 'Restricted'
                            ? 'bg-amber-50 border-amber-200 text-amber-700'
                            : 'bg-rose-50 border-rose-200 text-rose-700'
                        }`}>
                          {fit}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[11px]">{e.calibrationStatus || 'Not Required'}</td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">
                        {(e.dailyVerifications?.length || 0)} / {(e.qualifications?.length || 0)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedId(e.id)}
                          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-[#0F766E] hover:bg-teal-50 dark:hover:bg-teal-950/30"
                        >
                          Configure
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Instrument Detail & Logs Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 p-4 backdrop-blur-[2px]">
          <div className="flex w-full max-w-4xl max-h-[92vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden text-xs">
            <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Microscope className="h-5 w-5 text-[#12B8A6]" />
                <div>
                  <h2 className="text-sm font-bold text-[#172033] dark:text-white">
                    {selected.tagNumber} — {selected.name}
                  </h2>
                  <p className="text-[11px] text-[#718096]">{selected.area} · {selected.system}</p>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedId(null)} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Classification & Fitness */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4">
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Asset Class</label>
                  <select
                    value={selected.assetClass || 'Process Equipment'}
                    onChange={(e) =>
                      updateAsset(
                        { ...selected, assetClass: e.target.value as EquipmentRecord['assetClass'] },
                        'UPDATE_CLASS',
                        `Set assetClass=${e.target.value}`
                      )
                    }
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                  >
                    <option value="Lab Instrument">Lab Instrument</option>
                    <option value="Process Equipment">Process Equipment</option>
                    <option value="Utility Equipment">Utility Equipment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Fitness for Use</label>
                  <select
                    value={selected.fitnessForUse || 'In Service'}
                    onChange={(e) =>
                      updateAsset(
                        { ...selected, fitnessForUse: e.target.value as EquipmentRecord['fitnessForUse'] },
                        'UPDATE_FITNESS',
                        `Set fitnessForUse=${e.target.value}`
                      )
                    }
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                  >
                    <option value="In Service">In Service</option>
                    <option value="Restricted">Restricted</option>
                    <option value="Out of Service">Out of Service</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Serial Number</label>
                  <input
                    defaultValue={selected.serialNumber || ''}
                    onBlur={(e) => {
                      if (e.target.value !== (selected.serialNumber || '')) {
                        updateAsset({ ...selected, serialNumber: e.target.value }, 'UPDATE_METADATA', `Updated SN=${e.target.value}`);
                      }
                    }}
                    placeholder="e.g. SN-2026-01"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#718096] mb-1">Manufacturer / Model</label>
                  <input
                    defaultValue={selected.manufacturer || ''}
                    onBlur={(e) => {
                      if (e.target.value !== (selected.manufacturer || '')) {
                        updateAsset({ ...selected, manufacturer: e.target.value }, 'UPDATE_METADATA', `Updated manufacturer=${e.target.value}`);
                      }
                    }}
                    placeholder="e.g. Agilent / GC-8890"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                  />
                </div>
              </div>

              {/* Linked Test Methods */}
              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4 space-y-2.5">
                <h3 className="font-bold text-[#172033] dark:text-white">Linked Test Methods</h3>
                <div className="flex flex-wrap gap-1.5">
                  {(selected.linkedTestMethods || []).map((m) => (
                    <span key={m} className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 dark:bg-teal-950/30 px-2 py-0.5 text-[11px] font-semibold text-teal-800 dark:text-teal-200">
                      {m}
                      <button
                        type="button"
                        onClick={() =>
                          updateAsset(
                            { ...selected, linkedTestMethods: (selected.linkedTestMethods || []).filter((x) => x !== m) },
                            'UNLINK_TEST_METHOD',
                            `Unlinked method ${m}`
                          )
                        }
                      >
                        <Trash2 className="h-3 w-3 text-rose-500" />
                      </button>
                    </span>
                  ))}
                  {!(selected.linkedTestMethods?.length) && (
                    <span className="text-[#718096]">No test methods linked yet.</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    value={newMethod}
                    onChange={(e) => setNewMethod(e.target.value)}
                    placeholder="e.g. ASTM D4007, SMWW 2540"
                    className="flex-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5"
                  />
                  <button type="button" onClick={handleAddMethod} className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 font-semibold text-white">
                    <Plus className="h-3.5 w-3.5" /> Link
                  </button>
                </div>
              </div>

              {/* Daily Verification Logs */}
              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center gap-2 font-bold text-[#172033] dark:text-white">
                  <ClipboardCheck className="h-4 w-4 text-[#12B8A6]" /> Daily Verification Log
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <input value={verParam} onChange={(e) => setVerParam(e.target.value)} placeholder="Parameter (e.g. pH 7.00 Buffer)" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <input value={verRef} onChange={(e) => setVerRef(e.target.value)} placeholder="Ref Value" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <input value={verMeasured} onChange={(e) => setVerMeasured(e.target.value)} placeholder="Measured" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <select value={verResult} onChange={(e) => setVerResult(e.target.value as 'PASS' | 'FAIL')} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
                    <option value="PASS">PASS</option>
                    <option value="FAIL">FAIL</option>
                  </select>
                  <button type="button" onClick={handleAddVerification} className="rounded-lg bg-[#0E1629] dark:bg-[#0F766E] px-3 py-1.5 font-semibold text-white">
                    Log Check
                  </button>
                </div>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {(selected.dailyVerifications || []).map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F5F7FA] dark:bg-slate-900 px-3 py-1.5">
                      <span>
                        <strong className="font-mono">{v.date}</strong> · {v.parameterChecked}: Ref {v.referenceValue} / Meas <strong>{v.measuredValue}</strong> ({v.checkedBy})
                      </span>
                      <span className={`font-bold ${v.result === 'PASS' ? 'text-emerald-600' : 'text-rose-600'}`}>{v.result}</span>
                    </div>
                  ))}
                  {!(selected.dailyVerifications?.length) && (
                    <p className="text-[#718096]">No daily verification checks recorded.</p>
                  )}
                </div>
              </div>

              {/* IQ/OQ/PQ Qualification */}
              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center gap-2 font-bold text-[#172033] dark:text-white">
                  <ShieldCheck className="h-4 w-4 text-[#3986D8]" /> IQ / OQ / PQ Qualification Certificates
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  <select value={qualType} onChange={(e) => setQualType(e.target.value as 'IQ' | 'OQ' | 'PQ')} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5">
                    <option value="IQ">IQ</option>
                    <option value="OQ">OQ</option>
                    <option value="PQ">PQ</option>
                  </select>
                  <input type="date" value={qualDate} onChange={(e) => setQualDate(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5" />
                  <input value={qualVendor} onChange={(e) => setQualVendor(e.target.value)} placeholder="Vendor" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5" />
                  <input value={qualCertRef} onChange={(e) => setQualCertRef(e.target.value)} placeholder="Cert Ref" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5" />
                  <select value={qualStatus} onChange={(e) => setQualStatus(e.target.value as 'Passed' | 'Failed' | 'Conditional')} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5">
                    <option value="Passed">Passed</option>
                    <option value="Conditional">Conditional</option>
                    <option value="Failed">Failed</option>
                  </select>
                  <label className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Paperclip className="h-3.5 w-3.5" /> {qualFile ? 'Attached' : 'PDF'}
                    <input type="file" className="hidden" accept=".pdf,image/*" onChange={handleFileUpload} />
                  </label>
                </div>
                <button type="button" onClick={handleAddQualification} className="rounded-lg bg-[#0F766E] px-3 py-1.5 font-semibold text-white">
                  Add Qualification Record
                </button>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {(selected.qualifications || []).map((q) => (
                    <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#F5F7FA] dark:bg-slate-900 px-3 py-1.5">
                      <span>
                        <strong>{q.type}</strong> · {q.performedDate} · Vendor: {q.vendor || '-'} · Ref: <span className="font-mono">{q.certificateRef || '-'}</span>
                      </span>
                      <div className="flex items-center gap-2">
                        {q.attachment && (
                          <a href={q.attachment.dataUrl} download={q.attachment.name} className="text-[#0F766E] underline">
                            {q.attachment.name}
                          </a>
                        )}
                        <span className={`font-bold ${q.status === 'Passed' ? 'text-emerald-600' : q.status === 'Failed' ? 'text-rose-600' : 'text-amber-600'}`}>
                          {q.status}
                        </span>
                      </div>
                    </div>
                  ))}
                  {!(selected.qualifications?.length) && (
                    <p className="text-[#718096]">No IQ/OQ/PQ qualification records yet.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
