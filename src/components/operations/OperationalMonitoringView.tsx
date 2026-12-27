import React, { useMemo, useState } from 'react';
import {
  Gauge,
  Plus,
  Search,
  AlertTriangle,
  CheckCircle2,
  ArrowRightLeft,
  Trash2,
  Edit3,
  Clock,
  Activity,
  FlaskConical,
  X,
  ClipboardCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { OperationalLogsheetRecord, OperationalReading } from '../../types';
import { getTodayDateStr } from '../../utils/operations';

const evaluateAlarm = (
  value: number | null,
  minLimit?: number,
  maxLimit?: number
): OperationalReading['alarmStatus'] => {
  if (value === null || Number.isNaN(value)) return 'Not Recorded';
  if (minLimit !== undefined && value < minLimit) return 'Low Alarm';
  if (maxLimit !== undefined && value > maxLimit) return 'High Alarm';
  return 'Normal';
};

const alarmBadge = (status: OperationalReading['alarmStatus']) => {
  switch (status) {
    case 'Normal':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800';
    case 'Low Alarm':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800';
    case 'High Alarm':
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
};

const statusBadge = (status: OperationalLogsheetRecord['status']) => {
  switch (status) {
    case 'Handed Over':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800';
    case 'Submitted':
      return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-800';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
  }
};

const emptyReading = (): OperationalReading => ({
  id: `rd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  parameter: '',
  unit: '',
  value: null,
  minLimit: undefined,
  maxLimit: undefined,
  alarmStatus: 'Not Recorded',
  remarks: '',
});

export const OperationalMonitoringView: React.FC = () => {
  const {
    operationalLogsheets,
    saveOperationalLogsheet,
    deleteOperationalLogsheet,
    activities,
    samplingPoints,
    userProfile,
    language,
    appendLimsAuditLog,
    setCurrentModule,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'logsheets' | 'compare' | 'live'>('logsheets');
  const [search, setSearch] = useState('');
  const [shiftFilter, setShiftFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OperationalLogsheetRecord | null>(null);
  const [compareLeftId, setCompareLeftId] = useState('');
  const [compareRightId, setCompareRightId] = useState('');
  const [formError, setFormError] = useState('');

  // Form states
  const [unitName, setUnitName] = useState('');
  const [logDate, setLogDate] = useState(getTodayDateStr());
  const [shift, setShift] = useState<OperationalLogsheetRecord['shift']>('Day');
  const [operatorName, setOperatorName] = useState(userProfile.name || '');
  const [incomingOperator, setIncomingOperator] = useState('');
  const [handoverNotes, setHandoverNotes] = useState('');
  const [status, setStatus] = useState<OperationalLogsheetRecord['status']>('Draft');
  const [readings, setReadings] = useState<OperationalReading[]>([emptyReading()]);

  const productionActivities = useMemo(
    () =>
      activities
        .filter((a) => a.category === 'Production Monitoring' || a.category === 'Chemical Injection Monitoring')
        .slice(0, 12),
    [activities]
  );

  const recentLabPoints = useMemo(() => samplingPoints.slice(0, 10), [samplingPoints]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return operationalLogsheets.filter((log) => {
      if (shiftFilter !== 'ALL' && log.shift !== shiftFilter) return false;
      if (statusFilter !== 'ALL' && log.status !== statusFilter) return false;
      if (!q) return true;
      return (
        log.logNo.toLowerCase().includes(q) ||
        log.unitName.toLowerCase().includes(q) ||
        log.operatorName.toLowerCase().includes(q) ||
        log.handoverNotes.toLowerCase().includes(q) ||
        log.readings.some((r) => r.parameter.toLowerCase().includes(q))
      );
    });
  }, [operationalLogsheets, search, shiftFilter, statusFilter]);

  const kpis = useMemo(() => {
    const total = operationalLogsheets.length;
    const alarms = operationalLogsheets.reduce(
      (sum, log) =>
        sum +
        log.readings.filter((r) => r.alarmStatus === 'Low Alarm' || r.alarmStatus === 'High Alarm').length,
      0
    );
    const handedOver = operationalLogsheets.filter((l) => l.status === 'Handed Over').length;
    const drafts = operationalLogsheets.filter((l) => l.status === 'Draft').length;
    return { total, alarms, handedOver, drafts };
  }, [operationalLogsheets]);

  const openCreate = () => {
    setEditing(null);
    setUnitName('');
    setLogDate(getTodayDateStr());
    setShift('Day');
    setOperatorName(userProfile.name || '');
    setIncomingOperator('');
    setHandoverNotes('');
    setStatus('Draft');
    setReadings([emptyReading()]);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (rec: OperationalLogsheetRecord) => {
    setEditing(rec);
    setUnitName(rec.unitName);
    setLogDate(rec.logDate);
    setShift(rec.shift);
    setOperatorName(rec.operatorName);
    setIncomingOperator(rec.incomingOperator || '');
    setHandoverNotes(rec.handoverNotes);
    setStatus(rec.status);
    setReadings(rec.readings.length > 0 ? rec.readings.map((r) => ({ ...r })) : [emptyReading()]);
    setFormError('');
    setModalOpen(true);
  };

  const updateReading = (idx: number, patch: Partial<OperationalReading>) => {
    setReadings((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        next.alarmStatus = evaluateAlarm(next.value, next.minLimit, next.maxLimit);
        return next;
      })
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitName.trim()) {
      setFormError(language === 'id' ? 'Nama unit/area wajib diisi.' : 'Unit name is required.');
      return;
    }
    const cleanReadings = readings
      .filter((r) => r.parameter.trim())
      .map((r) => ({
        ...r,
        parameter: r.parameter.trim(),
        unit: r.unit.trim(),
        alarmStatus: evaluateAlarm(r.value, r.minLimit, r.maxLimit),
      }));

    const now = new Date().toISOString();
    const seq = String(operationalLogsheets.length + 1).padStart(4, '0');
    const year = logDate.slice(0, 4) || new Date().getFullYear().toString();
    const record: OperationalLogsheetRecord = {
      id: editing?.id || `OPL-${Date.now()}`,
      logNo: editing?.logNo || `OPS-${year}-${seq}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: editing?.siteId || userProfile.facility || 'SITE-DEFAULT',
      unitName: unitName.trim(),
      logDate,
      shift,
      operatorName: operatorName.trim() || userProfile.name || 'Operator',
      incomingOperator: incomingOperator.trim() || undefined,
      handoverNotes: handoverNotes.trim(),
      readings: cleanReadings,
      status,
      createdBy: editing?.createdBy || userProfile.name || 'Operator',
      createdAt: editing?.createdAt || now,
      updatedAt: now,
    };

    await saveOperationalLogsheet(record);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'operational_logsheet',
      entityId: record.id,
      entityLabel: `${record.logNo} · ${record.unitName}`,
      action: editing ? 'Updated Operational Logsheet' : 'Created Operational Logsheet',
      actor: userProfile.name || 'Operator',
      actorEmail: userProfile.email,
      previousState: editing?.status,
      newState: record.status,
      details: `${cleanReadings.length} parameter readings (${cleanReadings.filter((r) => r.alarmStatus === 'Low Alarm' || r.alarmStatus === 'High Alarm').length} alarms). Shift: ${record.shift}.`,
    });
    setModalOpen(false);
  };

  const handleDelete = async (rec: OperationalLogsheetRecord) => {
    await deleteOperationalLogsheet(rec.id);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'operational_logsheet',
      entityId: rec.id,
      entityLabel: `${rec.logNo} · ${rec.unitName}`,
      action: 'Deleted Operational Logsheet',
      actor: userProfile.name || 'Operator',
      actorEmail: userProfile.email,
      previousState: rec.status,
      details: `Removed operational logsheet dated ${rec.logDate} (${rec.shift}).`,
    });
  };

  const leftLog = operationalLogsheets.find((l) => l.id === compareLeftId) || operationalLogsheets[1] || null;
  const rightLog = operationalLogsheets.find((l) => l.id === compareRightId) || operationalLogsheets[0] || null;

  const comparedParameters = useMemo(() => {
    if (!leftLog && !rightLog) return [];
    const map = new Map<string, { param: string; unit: string; left?: OperationalReading; right?: OperationalReading }>();
    (leftLog?.readings || []).forEach((r) => {
      const k = r.parameter.toLowerCase();
      map.set(k, { param: r.parameter, unit: r.unit, left: r });
    });
    (rightLog?.readings || []).forEach((r) => {
      const k = r.parameter.toLowerCase();
      const existing = map.get(k);
      if (existing) {
        existing.right = r;
        if (!existing.unit) existing.unit = r.unit;
      } else {
        map.set(k, { param: r.parameter, unit: r.unit, right: r });
      }
    });
    return Array.from(map.values());
  }, [leftLog, rightLog]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-[#0F766E]/10 text-[#0F766E] dark:text-[#21C7B7] flex items-center justify-center">
              <Gauge className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#172033] dark:text-white tracking-tight">
                {language === 'id' ? 'Monitoring Operasional' : 'Operational Monitoring'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'id'
                  ? 'Logsheet unit & shift, batas alarm min/max, serah terima shift, dan pembacaan langsung produksi.'
                  : 'Structured unit/shift logsheets, min/max alarm limits, shift handover, and live production readouts.'}
              </p>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] hover:bg-[#0D6660] text-white px-4 py-2 text-sm font-semibold shadow-xs transition-colors"
        >
          <Plus className="h-4 w-4" />
          {language === 'id' ? 'Buat Logsheet Shift' : 'New Shift Logsheet'}
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {language === 'id' ? 'Total Logsheet' : 'Total Logsheets'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#172033] dark:text-white font-mono tabular-nums">
            {kpis.total}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{language === 'id' ? 'Alarm Aktif' : 'Parameter Alarms'}</span>
            <AlertTriangle className={`h-4 w-4 ${kpis.alarms > 0 ? 'text-rose-500' : 'text-slate-400'}`} />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#172033] dark:text-white font-mono tabular-nums">
            {kpis.alarms}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{language === 'id' ? 'Sudah Handover' : 'Handed Over'}</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#172033] dark:text-white font-mono tabular-nums">
            {kpis.handedOver}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{language === 'id' ? 'Draft Terbuka' : 'Open Drafts'}</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#172033] dark:text-white font-mono tabular-nums">
            {kpis.drafts}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[#E5EAF0] dark:border-slate-800">
        {[
          { id: 'logsheets', label: language === 'id' ? 'Logsheet Unit & Shift' : 'Unit & Shift Logsheets', icon: ClipboardCheck },
          { id: 'compare', label: language === 'id' ? 'Perbandingan Shift' : 'Shift Comparison', icon: ArrowRightLeft },
          { id: 'live', label: language === 'id' ? 'Pembacaan Langsung Eksisting' : 'Live Production & Lab Feed', icon: Activity },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                active
                  ? 'border-[#0F766E] text-[#0F766E] dark:text-[#21C7B7]'
                  : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'logsheets' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={language === 'id' ? 'Cari no. log, unit, operator, atau parameter...' : 'Search log no, unit, operator, or parameter...'}
                className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]/30"
              />
            </div>
            <select
              value={shiftFilter}
              onChange={(e) => setShiftFilter(e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-sm"
            >
              <option value="ALL">{language === 'id' ? 'Semua Shift' : 'All Shifts'}</option>
              <option value="Day">Day</option>
              <option value="Morning">Morning</option>
              <option value="Afternoon">Afternoon</option>
              <option value="Night">Night</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-sm"
            >
              <option value="ALL">{language === 'id' ? 'Semua Status' : 'All Statuses'}</option>
              <option value="Draft">Draft</option>
              <option value="Submitted">Submitted</option>
              <option value="Handed Over">Handed Over</option>
            </select>
          </div>

          {/* Logsheets list */}
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11192C] p-10 text-center">
              <Gauge className="h-9 w-9 mx-auto text-slate-400 mb-3" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {language === 'id' ? 'Belum ada logsheet operasional tercatat' : 'No operational logsheets recorded yet'}
              </p>
              <p className="text-xs text-slate-500 mt-1 mb-4">
                {language === 'id'
                  ? 'Tambahkan pembacaan unit per shift lengkap dengan batas alarm min/max dan catatan serah terima.'
                  : 'Create your first shift logsheet with min/max alarm limits and operator handover notes.'}
              </p>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0D6660]"
              >
                <Plus className="h-3.5 w-3.5" />
                {language === 'id' ? 'Buat Logsheet Pertama' : 'Create First Logsheet'}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filtered.map((log) => {
                const alarms = log.readings.filter((r) => r.alarmStatus === 'Low Alarm' || r.alarmStatus === 'High Alarm');
                return (
                  <div
                    key={log.id}
                    className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#0F766E] dark:text-[#21C7B7]">
                          {log.logNo}
                        </span>
                        <span className="text-sm font-bold text-[#172033] dark:text-white">{log.unitName}</span>
                        <span className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-semibold ${statusBadge(log.status)}`}>
                          {log.status}
                        </span>
                        {alarms.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800">
                            <AlertTriangle className="h-3 w-3" />
                            {alarms.length} Alarm
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-500 mr-2 font-mono">
                          {log.logDate} · {log.shift}
                        </span>
                        <button
                          type="button"
                          onClick={() => openEdit(log)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
                          title="Edit"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(log)}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-900/30"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-4 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        <strong className="text-slate-700 dark:text-slate-200">Operator:</strong> {log.operatorName}
                      </span>
                      {log.incomingOperator && (
                        <span>
                          <strong className="text-slate-700 dark:text-slate-200">Incoming:</strong> {log.incomingOperator}
                        </span>
                      )}
                      <span>
                        <strong className="text-slate-700 dark:text-slate-200">Parameters:</strong> {log.readings.length}
                      </span>
                    </div>

                    {log.readings.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-slate-100 dark:border-slate-800 text-left text-slate-500">
                              <th className="py-1.5 pr-3 font-medium">Parameter</th>
                              <th className="py-1.5 pr-3 font-medium">Value</th>
                              <th className="py-1.5 pr-3 font-medium">Limits (Min–Max)</th>
                              <th className="py-1.5 pr-3 font-medium">Alarm</th>
                              <th className="py-1.5 font-medium">Remarks</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                            {log.readings.map((r) => (
                              <tr key={r.id}>
                                <td className="py-1.5 pr-3 font-medium text-slate-800 dark:text-slate-100">{r.parameter}</td>
                                <td className="py-1.5 pr-3 font-mono tabular-nums">
                                  {r.value !== null ? `${r.value} ${r.unit}` : '—'}
                                </td>
                                <td className="py-1.5 pr-3 font-mono text-slate-500">
                                  {r.minLimit !== undefined ? r.minLimit : '—'} – {r.maxLimit !== undefined ? r.maxLimit : '—'} {r.unit}
                                </td>
                                <td className="py-1.5 pr-3">
                                  <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold ${alarmBadge(r.alarmStatus)}`}>
                                    {r.alarmStatus}
                                  </span>
                                </td>
                                <td className="py-1.5 text-slate-500">{r.remarks || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {log.handoverNotes && (
                      <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 px-3 py-2 text-xs text-slate-600 dark:text-slate-300">
                        <span className="font-semibold text-slate-700 dark:text-slate-200">
                          {language === 'id' ? 'Catatan Serah Terima: ' : 'Handover Notes: '}
                        </span>
                        {log.handoverNotes}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'compare' && (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-4">
          {operationalLogsheets.length < 2 ? (
            <div className="text-center py-8 text-sm text-slate-500">
              {language === 'id'
                ? 'Minimal diperlukan 2 logsheet untuk membandingkan antar shift.'
                : 'At least 2 shift logsheets are required for shift-to-shift comparison.'}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    {language === 'id' ? 'Shift Sebelumnya / Baseline' : 'Previous / Baseline Shift'}
                  </label>
                  <select
                    value={leftLog?.id || ''}
                    onChange={(e) => setCompareLeftId(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    {operationalLogsheets.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.logNo} — {l.unitName} ({l.logDate} {l.shift})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    {language === 'id' ? 'Shift Saat Ini / Pembanding' : 'Current / Compared Shift'}
                  </label>
                  <select
                    value={rightLog?.id || ''}
                    onChange={(e) => setCompareRightId(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    {operationalLogsheets.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.logNo} — {l.unitName} ({l.logDate} {l.shift})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-left text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Parameter</th>
                      <th className="py-2 pr-3 font-semibold">{leftLog?.logNo} ({leftLog?.shift})</th>
                      <th className="py-2 pr-3 font-semibold">{rightLog?.logNo} ({rightLog?.shift})</th>
                      <th className="py-2 pr-3 font-semibold">Delta</th>
                      <th className="py-2 font-semibold">Status Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {comparedParameters.map((row) => {
                      const lv = row.left?.value ?? null;
                      const rv = row.right?.value ?? null;
                      const delta = lv !== null && rv !== null ? rv - lv : null;
                      return (
                        <tr key={row.param}>
                          <td className="py-2 pr-3 font-medium text-slate-800 dark:text-slate-100">{row.param}</td>
                          <td className="py-2 pr-3 font-mono tabular-nums">
                            {lv !== null ? `${lv} ${row.unit}` : '—'}
                          </td>
                          <td className="py-2 pr-3 font-mono tabular-nums">
                            {rv !== null ? `${rv} ${row.unit}` : '—'}
                          </td>
                          <td className="py-2 pr-3 font-mono tabular-nums">
                            {delta !== null ? `${delta > 0 ? '+' : ''}${Number(delta.toFixed(3))} ${row.unit}` : '—'}
                          </td>
                          <td className="py-2">
                            {row.right ? (
                              <span className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-semibold ${alarmBadge(row.right.alarmStatus)}`}>
                                {row.right.alarmStatus}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'live' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Existing Daily Work Log Production Monitoring */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#0F766E] dark:text-[#21C7B7]" />
                <h2 className="text-sm font-bold text-[#172033] dark:text-white">
                  {language === 'id' ? 'Aktivitas Production Monitoring (Eksisting)' : 'Existing Production Monitoring Logs'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCurrentModule('daily-log')}
                className="text-xs font-semibold text-[#0F766E] hover:underline"
              >
                {language === 'id' ? 'Buka Daily Log →' : 'Open Daily Log →'}
              </button>
            </div>
            {productionActivities.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                {language === 'id'
                  ? 'Belum ada aktivitas kategori Production Monitoring atau Chemical Injection Monitoring.'
                  : 'No activities logged under Production Monitoring or Chemical Injection Monitoring yet.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {productionActivities.map((act) => (
                  <div key={act.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">{act.title}</div>
                      <div className="text-slate-500 mt-0.5">{act.activityDate} · {act.location}</div>
                    </div>
                    <span className="shrink-0 rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
                      {act.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Existing Lab Monitoring Sampling Points */}
          <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FlaskConical className="h-4 w-4 text-[#0F766E] dark:text-[#21C7B7]" />
                <h2 className="text-sm font-bold text-[#172033] dark:text-white">
                  {language === 'id' ? 'Sampling Points Terkini (Eksisting)' : 'Recent Sampling Points Feed'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCurrentModule('lab-monitoring')}
                className="text-xs font-semibold text-[#0F766E] hover:underline"
              >
                {language === 'id' ? 'Buka Testing & Analysis →' : 'Open Testing & Analysis →'}
              </button>
            </div>
            {recentLabPoints.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                {language === 'id' ? 'Belum ada catatan titik sampling.' : 'No sampling point records available yet.'}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentLabPoints.map((sp) => (
                  <div key={sp.id} className="py-2.5 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {sp.samplingPoint} <span className="font-normal text-slate-500">({sp.wellOrUnit})</span>
                      </div>
                      <div className="text-slate-500 mt-0.5">
                        {sp.sampleDate} · {sp.parameters.length} parameters · {sp.testedBy}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold ${
                        sp.overallStatus === 'Out of Spec'
                          ? 'bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                          : sp.overallStatus === 'Warning'
                          ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                      }`}
                    >
                      {sp.overallStatus}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/60 p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5">
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                {editing
                  ? `${language === 'id' ? 'Edit Logsheet' : 'Edit Logsheet'} · ${editing.logNo}`
                  : language === 'id'
                  ? 'Logsheet Operasional Baru'
                  : 'New Operational Logsheet'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {language === 'id' ? 'Unit / Fasilitas *' : 'Unit / Facility *'}
                  </label>
                  <input
                    type="text"
                    value={unitName}
                    onChange={(e) => setUnitName(e.target.value)}
                    placeholder="e.g. Separator Train A / Gas Compression"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as OperationalLogsheetRecord['status'])}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    <option value="Draft">Draft</option>
                    <option value="Submitted">Submitted</option>
                    <option value="Handed Over">Handed Over</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {language === 'id' ? 'Tanggal' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Shift</label>
                  <select
                    value={shift}
                    onChange={(e) => setShift(e.target.value as OperationalLogsheetRecord['shift'])}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    <option value="Day">Day</option>
                    <option value="Morning">Morning</option>
                    <option value="Afternoon">Afternoon</option>
                    <option value="Night">Night</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Operator</label>
                  <input
                    type="text"
                    value={operatorName}
                    onChange={(e) => setOperatorName(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {language === 'id' ? 'Operator Penerima' : 'Incoming Operator'}
                  </label>
                  <input
                    type="text"
                    value={incomingOperator}
                    onChange={(e) => setIncomingOperator(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              {/* Readings builder */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {language === 'id' ? 'Pembacaan Parameter & Batas Alarm' : 'Parameter Readings & Alarm Limits'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setReadings((prev) => [...prev, emptyReading()])}
                    className="inline-flex items-center gap-1 rounded border border-[#0F766E]/40 px-2.5 py-1 text-xs font-semibold text-[#0F766E] hover:bg-[#0F766E]/5"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {language === 'id' ? 'Tambah Baris' : 'Add Row'}
                  </button>
                </div>

                <div className="space-y-2">
                  {readings.map((row, idx) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-12 gap-2 items-center rounded-lg border border-slate-200 dark:border-slate-700 p-2"
                    >
                      <input
                        type="text"
                        placeholder="Parameter"
                        value={row.parameter}
                        onChange={(e) => updateReading(idx, { parameter: e.target.value })}
                        className="col-span-3 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        step="any"
                        placeholder="Value"
                        value={row.value ?? ''}
                        onChange={(e) =>
                          updateReading(idx, {
                            value: e.target.value === '' ? null : Number(e.target.value),
                          })
                        }
                        className="col-span-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2 py-1.5 text-xs font-mono"
                      />
                      <input
                        type="text"
                        placeholder="Unit"
                        value={row.unit}
                        onChange={(e) => updateReading(idx, { unit: e.target.value })}
                        className="col-span-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        step="any"
                        placeholder="Min"
                        value={row.minLimit ?? ''}
                        onChange={(e) =>
                          updateReading(idx, {
                            minLimit: e.target.value === '' ? undefined : Number(e.target.value),
                          })
                        }
                        className="col-span-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2 py-1.5 text-xs font-mono"
                      />
                      <input
                        type="number"
                        step="any"
                        placeholder="Max"
                        value={row.maxLimit ?? ''}
                        onChange={(e) =>
                          updateReading(idx, {
                            maxLimit: e.target.value === '' ? undefined : Number(e.target.value),
                          })
                        }
                        className="col-span-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2 py-1.5 text-xs font-mono"
                      />
                      <div className="col-span-3 flex items-center gap-1.5">
                        <span className={`flex-1 text-center rounded border px-1.5 py-1 text-[10px] font-semibold ${alarmBadge(row.alarmStatus)}`}>
                          {row.alarmStatus}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setReadings((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev))
                          }
                          className="p-1 text-slate-400 hover:text-rose-500"
                          aria-label="Remove reading"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {language === 'id' ? 'Catatan Serah Terima Shift' : 'Shift Handover Notes'}
                </label>
                <textarea
                  rows={3}
                  value={handoverNotes}
                  onChange={(e) => setHandoverNotes(e.target.value)}
                  placeholder={language === 'id' ? 'Catat kondisi abnormal, tindakan sementara, dan tindak lanjut untuk shift berikutnya...' : 'Document abnormal readings, temporary actions, and notes for the incoming shift...'}
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300"
                >
                  {language === 'id' ? 'Batal' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#0F766E] hover:bg-[#0D6660] px-4 py-2 text-sm font-semibold text-white"
                >
                  {language === 'id' ? 'Simpan Logsheet' : 'Save Logsheet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
