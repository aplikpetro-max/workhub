import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Gauge,
  Lock,
  Paperclip,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  EquipmentCalibrationEntry,
  EquipmentCalibrationStatus,
  EquipmentRecord,
  PlatformAttachment,
} from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getTodayDateStr } from '../../utils/operations';

function computeCalStatus(nextDue: string | undefined): EquipmentCalibrationStatus {
  if (!nextDue) return 'Not Required';
  const today = getTodayDateStr();
  if (nextDue < today) return 'Overdue';
  const diffDays = Math.ceil((new Date(nextDue).getTime() - new Date(today).getTime()) / 86400000);
  if (diffDays <= 30) return 'Due Soon';
  return 'Valid';
}

export const CalibrationManagementView: React.FC = () => {
  const { equipment, userProfile, saveEquipment, appendLimsAuditLog, setCurrentModule } = useApp();
  const actor = (userProfile?.name || 'WorkHub User').trim();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  // Add calibration entry form
  const [calType, setCalType] = useState<'Internal' | 'External'>('External');
  const [calDate, setCalDate] = useState(getTodayDateStr());
  const [intervalDays, setIntervalDays] = useState('365');
  const [vendorOrLab, setVendorOrLab] = useState('');
  const [certNo, setCertNo] = useState('');
  const [asFound, setAsFound] = useState('');
  const [asLeft, setAsLeft] = useState('');
  const [tolerance, setTolerance] = useState('');
  const [uncertainty, setUncertainty] = useState('');
  const [result, setResult] = useState<'Pass' | 'Fail' | 'Limited Use'>('Pass');
  const [remarks, setRemarks] = useState('');
  const [certFile, setCertFile] = useState<PlatformAttachment | undefined>();

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return equipment
      .map((e) => {
        const nextDue = e.nextCalibrationDue || e.calibrationHistory?.[0]?.nextDueDate;
        const derivedStatus = nextDue ? computeCalStatus(nextDue) : e.calibrationStatus || 'Not Required';
        return { eq: e, nextDue, derivedStatus };
      })
      .filter(({ eq, derivedStatus }) => {
        if (statusFilter !== 'ALL' && derivedStatus !== statusFilter) return false;
        if (q) {
          const hay = `${eq.tagNumber} ${eq.name} ${eq.area} ${eq.calibrationHistory?.[0]?.certificateNo || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [equipment, search, statusFilter]);

  const stats = useMemo(() => {
    const all = equipment.map((e) => {
      const nextDue = e.nextCalibrationDue || e.calibrationHistory?.[0]?.nextDueDate;
      return nextDue ? computeCalStatus(nextDue) : e.calibrationStatus || 'Not Required';
    });
    return {
      total: equipment.length,
      valid: all.filter((s) => s === 'Valid').length,
      dueSoon: all.filter((s) => s === 'Due Soon').length,
      overdue: all.filter((s) => s === 'Overdue').length,
      certs: equipment.reduce((sum, e) => sum + (e.calibrationHistory?.length || 0), 0),
    };
  }, [equipment]);

  const selected = equipment.find((e) => e.id === selectedId) || null;

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setBanner('Certificate attachment must be 1 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCertFile({
          id: `CALCERT-${Date.now().toString(36).toUpperCase()}`,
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

  const handleAddCalibration = async () => {
    if (!selected || !certNo.trim()) {
      setBanner('Certificate number is required.');
      return;
    }
    const days = Math.max(1, Number(intervalDays) || 365);
    const dueObj = new Date(calDate);
    dueObj.setDate(dueObj.getDate() + days);
    const nextDueDate = dueObj.toISOString().split('T')[0];

    const entry: EquipmentCalibrationEntry = {
      id: `CAL-${Date.now().toString(36).toUpperCase()}`,
      calibrationType: calType,
      calibrationDate: calDate,
      nextDueDate,
      vendorOrLab: vendorOrLab.trim() || (calType === 'Internal' ? 'Internal Lab' : '-'),
      certificateNo: certNo.trim(),
      asFound: asFound.trim() || undefined,
      asLeft: asLeft.trim() || undefined,
      tolerance: tolerance.trim() || undefined,
      uncertainty: uncertainty.trim() || undefined,
      result,
      performedBy: actor,
      attachment: certFile,
      remarks: remarks.trim() || undefined,
      createdAt: new Date().toISOString(),
    };

    const newStatus = computeCalStatus(nextDueDate);
    const nextFitness: EquipmentRecord['fitnessForUse'] =
      result === 'Fail'
        ? 'Out of Service'
        : result === 'Limited Use'
        ? 'Restricted'
        : newStatus === 'Overdue' && selected.lockoutOnOverdue
        ? 'Out of Service'
        : 'In Service';

    const updated: EquipmentRecord = {
      ...selected,
      calibrationDate: calDate,
      calibrationIntervalDays: days,
      nextCalibrationDue: nextDueDate,
      calibrationStatus: newStatus,
      fitnessForUse: nextFitness,
      calibrationHistory: [entry, ...(selected.calibrationHistory || [])],
      updatedAt: new Date().toISOString(),
    };

    await saveEquipment(updated);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'calibration',
      entityId: selected.id,
      entityLabel: `${selected.tagNumber} — Cert ${entry.certificateNo}`,
      action: 'ADD_CALIBRATION_RECORD',
      actor,
      details: `${entry.calibrationType} cal (${entry.result}) · Due ${nextDueDate} · Uncertainty ${entry.uncertainty || '-'}`,
    });

    setCertNo('');
    setVendorOrLab('');
    setAsFound('');
    setAsLeft('');
    setTolerance('');
    setUncertainty('');
    setRemarks('');
    setCertFile(undefined);
    setBanner(`Recorded calibration ${entry.certificateNo} for ${selected.tagNumber}. Next due: ${nextDueDate}.`);
  };

  const toggleLockout = async (eq: EquipmentRecord) => {
    const next = !eq.lockoutOnOverdue;
    const due = eq.nextCalibrationDue || eq.calibrationHistory?.[0]?.nextDueDate;
    const isOverdue = Boolean(due && computeCalStatus(due) === 'Overdue');
    await saveEquipment({
      ...eq,
      lockoutOnOverdue: next,
      fitnessForUse: next && isOverdue ? 'Out of Service' : eq.fitnessForUse,
      updatedAt: new Date().toISOString(),
    });
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'calibration',
      entityId: eq.id,
      entityLabel: eq.tagNumber,
      action: 'TOGGLE_CAL_LOCKOUT',
      actor,
      details: `Lockout on overdue calibration set to ${next}`,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-[#172033] dark:text-white">
              Calibration Management
            </h1>
            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3 w-3" /> Active · Shared Asset DB
            </span>
          </div>
          <p className="mt-1 text-xs text-[#718096]">
            Internal &amp; external calibration history, certificate uploads, automated due-date calculation, tolerance/uncertainty evaluation, and overdue lockout policy.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCurrentModule('equipment')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-xs font-semibold"
        >
          Open Equipment Maintenance <ExternalLink className="h-3.5 w-3.5 text-[#12B8A6]" />
        </button>
      </div>

      {banner && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 px-3.5 py-2 text-xs text-emerald-800 dark:text-emerald-200">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)} className="underline text-[11px]">Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {[
          { label: 'Total Instruments/Assets', value: stats.total, color: 'text-[#172033] dark:text-white' },
          { label: 'Valid Calibration', value: stats.valid, color: 'text-[#16A085]' },
          { label: 'Due Soon (≤30d)', value: stats.dueSoon, color: 'text-[#E5A52B]' },
          { label: 'Overdue', value: stats.overdue, color: 'text-[#E05252]' },
          { label: 'Certificates Logged', value: stats.certs, color: 'text-[#3986D8]' },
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
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tag, name, cert no..." className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA]/60 dark:bg-slate-900 pl-8 pr-3 py-1.5" />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
          <option value="ALL">All Statuses</option>
          <option value="Valid">Valid</option>
          <option value="Due Soon">Due Soon</option>
          <option value="Overdue">Overdue</option>
          <option value="Not Required">Not Required</option>
        </select>
      </div>

      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F5F7FA] dark:bg-slate-900/60 text-[11px] uppercase tracking-wider text-[#718096]">
              <tr>
                <th className="px-4 py-2.5">Tag</th>
                <th className="px-3 py-2.5">Asset</th>
                <th className="px-3 py-2.5">Last Cal</th>
                <th className="px-3 py-2.5">Next Due</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">History</th>
                <th className="px-3 py-2.5">Lockout</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[#718096]">
                    No matching equipment records found.
                  </td>
                </tr>
              ) : (
                rows.map(({ eq, nextDue, derivedStatus }) => (
                  <tr key={eq.id} className="hover:bg-[#F5F7FA]/60 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-mono font-bold">{eq.tagNumber}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold">{eq.name}</div>
                      <div className="text-[10px] text-[#718096]">{eq.area}</div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{eq.calibrationDate || '-'}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap font-mono">{nextDue || '-'}</td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${
                        derivedStatus === 'Valid'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : derivedStatus === 'Due Soon'
                          ? 'bg-amber-50 border-amber-200 text-amber-700'
                          : derivedStatus === 'Overdue'
                          ? 'bg-rose-50 border-rose-200 text-rose-700'
                          : 'bg-slate-100 border-slate-200 text-slate-600'
                      }`}>
                        {derivedStatus === 'Overdue' && <AlertTriangle className="h-3 w-3" />}
                        {derivedStatus}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-mono">{eq.calibrationHistory?.length || 0} cert(s)</td>
                    <td className="px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleLockout(eq)}
                        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold border ${
                          eq.lockoutOnOverdue
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        <Lock className="h-3 w-3" /> {eq.lockoutOnOverdue ? 'Locked if Overdue' : 'Off'}
                      </button>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button type="button" onClick={() => setSelectedId(eq.id)} className="rounded-lg bg-[#0F766E] px-2.5 py-1 text-[11px] font-semibold text-white">
                        Calibrate / Certs
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 p-4 backdrop-blur-[2px]">
          <div className="flex w-full max-w-4xl max-h-[92vh] flex-col rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden text-xs">
            <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Gauge className="h-5 w-5 text-[#12B8A6]" />
                <div>
                  <h2 className="text-sm font-bold text-[#172033] dark:text-white">Calibration History — {selected.tagNumber}</h2>
                  <p className="text-[11px] text-[#718096]">{selected.name}</p>
                </div>
              </div>
              <button type="button" onClick={() => setSelectedId(null)} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-4 space-y-3">
                <h3 className="font-bold text-[#172033] dark:text-white">Record New Calibration</h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <select value={calType} onChange={(e) => setCalType(e.target.value as 'Internal' | 'External')} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
                    <option value="External">External</option>
                    <option value="Internal">Internal</option>
                  </select>
                  <input type="date" value={calDate} onChange={(e) => setCalDate(e.target.value)} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <input type="number" min="1" value={intervalDays} onChange={(e) => setIntervalDays(e.target.value)} placeholder="Interval (days)" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <input value={certNo} onChange={(e) => setCertNo(e.target.value)} placeholder="Certificate No *" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <input value={vendorOrLab} onChange={(e) => setVendorOrLab(e.target.value)} placeholder="Vendor / Accredited Lab" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <input value={asFound} onChange={(e) => setAsFound(e.target.value)} placeholder="As-Found" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <input value={asLeft} onChange={(e) => setAsLeft(e.target.value)} placeholder="As-Left" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <input value={tolerance} onChange={(e) => setTolerance(e.target.value)} placeholder="Tolerance (±)" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <input value={uncertainty} onChange={(e) => setUncertainty(e.target.value)} placeholder="Uncertainty (±U, k=2)" className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
                  <select value={result} onChange={(e) => setResult(e.target.value as 'Pass' | 'Fail' | 'Limited Use')} className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5">
                    <option value="Pass">Pass</option>
                    <option value="Limited Use">Limited Use</option>
                    <option value="Fail">Fail</option>
                  </select>
                  <label className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-[#E5EAF0] dark:border-slate-700 px-2.5 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800">
                    <Paperclip className="h-3.5 w-3.5" /> {certFile ? certFile.name : 'Upload Cert PDF'}
                    <input type="file" className="hidden" accept=".pdf,image/*" onChange={handleUpload} />
                  </label>
                  <button type="button" onClick={handleAddCalibration} className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0F766E] px-3 py-1.5 font-semibold text-white">
                    <Plus className="h-3.5 w-3.5" /> Save Record
                  </button>
                </div>
                <input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Remarks (optional)" className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5" />
              </div>

              <div className="space-y-2">
                <h3 className="font-bold text-[#172033] dark:text-white">Logged Calibration Certificates ({selected.calibrationHistory?.length || 0})</h3>
                {(selected.calibrationHistory || []).map((c) => (
                  <div key={c.id} className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 p-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold font-mono text-[#172033] dark:text-white">
                        {c.certificateNo} <span className="text-[11px] font-normal text-[#718096]">· {c.calibrationType} · {c.vendorOrLab}</span>
                      </div>
                      <div className="text-[11px] text-[#718096]">
                        Cal: {c.calibrationDate} → Due: <strong>{c.nextDueDate}</strong> · Tol: {c.tolerance || '-'} · ±U: {c.uncertainty || '-'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {c.attachment && (
                        <a href={c.attachment.dataUrl} download={c.attachment.name} className="text-[#0F766E] underline">
                          {c.attachment.name}
                        </a>
                      )}
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                        c.result === 'Pass'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : c.result === 'Limited Use'
                          ? 'bg-amber-50 border-amber-200 text-amber-700'
                          : 'bg-rose-50 border-rose-200 text-rose-700'
                      }`}>
                        {c.result}
                      </span>
                    </div>
                  </div>
                ))}
                {!(selected.calibrationHistory?.length) && (
                  <p className="text-[#718096]">No calibration certificates logged for this asset yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
