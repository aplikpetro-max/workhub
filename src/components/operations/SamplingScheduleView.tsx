import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Trash2,
  Edit3,
  FlaskConical,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import {
  SampleReceivingRecord,
  SampleType,
  SamplingFrequency,
  SamplingScheduleRecord,
  SamplingScheduleStatus,
} from '../../types';
import { getTodayDateStr } from '../../utils/operations';

const addDays = (dateStr: string, days: number): string => {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const computeNextDue = (dateStr: string, freq: SamplingFrequency): string => {
  if (freq === 'Daily') return addDays(dateStr, 1);
  if (freq === 'Weekly') return addDays(dateStr, 7);
  if (freq === 'Monthly') return addDays(dateStr, 30);
  return dateStr;
};

const normalizeSampleType = (raw: string): SampleType => {
  if (raw === 'Gas' || raw === 'Liquid' || raw === 'Chemical' || raw === 'Deposit') return raw;
  return 'Other';
};

const statusBadge = (status: SamplingScheduleStatus) => {
  switch (status) {
    case 'Collected':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800';
    case 'Missed':
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800';
    case 'Delayed':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800';
    default:
      return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-800';
  }
};

export const SamplingScheduleView: React.FC = () => {
  const {
    samplingSchedules,
    saveSamplingSchedule,
    deleteSamplingSchedule,
    samplingPoints,
    labTemplates,
    sampleReceivings,
    saveSampleReceiving,
    userProfile,
    language,
    appendLimsAuditLog,
    setCurrentModule,
  } = useApp();

  const [search, setSearch] = useState('');
  const [freqFilter, setFreqFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SamplingScheduleRecord | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string>('');
  const [formError, setFormError] = useState('');

  // Form states
  const [samplingPointName, setSamplingPointName] = useState('');
  const [linkedSamplingPointId, setLinkedSamplingPointId] = useState('');
  const [sampleType, setSampleType] = useState('Liquid');
  const [frequency, setFrequency] = useState<SamplingFrequency>('Weekly');
  const [scheduledDate, setScheduledDate] = useState(getTodayDateStr());
  const [scheduledTime, setScheduledTime] = useState('08:00');
  const [assignedSampler, setAssignedSampler] = useState('');
  const [requiredContainers, setRequiredContainers] = useState('');
  const [parametersSummary, setParametersSummary] = useState('');
  const [status, setStatus] = useState<SamplingScheduleStatus>('Scheduled');
  const [remarks, setRemarks] = useState('');

  const today = getTodayDateStr();

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return samplingSchedules.filter((s) => {
      if (freqFilter !== 'ALL' && s.frequency !== freqFilter) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.scheduleNo.toLowerCase().includes(q) ||
        s.samplingPointName.toLowerCase().includes(q) ||
        s.assignedSampler.toLowerCase().includes(q) ||
        s.parametersSummary.toLowerCase().includes(q)
      );
    });
  }, [samplingSchedules, search, freqFilter, statusFilter]);

  const kpis = useMemo(() => {
    const total = samplingSchedules.length;
    const collected = samplingSchedules.filter((s) => s.status === 'Collected').length;
    const missedOrDelayed = samplingSchedules.filter(
      (s) => s.status === 'Missed' || s.status === 'Delayed' || (s.status === 'Scheduled' && s.scheduledDate < today)
    ).length;
    const dueTodayOrUpcoming = samplingSchedules.filter((s) => s.status === 'Scheduled' && s.scheduledDate >= today).length;
    const rate = total > 0 ? Math.round((collected / total) * 100) : 0;
    return { total, collected, missedOrDelayed, dueTodayOrUpcoming, rate };
  }, [samplingSchedules, today]);

  const openCreate = () => {
    setEditing(null);
    setSamplingPointName('');
    setLinkedSamplingPointId('');
    setSampleType('Liquid');
    setFrequency('Weekly');
    setScheduledDate(getTodayDateStr());
    setScheduledTime('08:00');
    setAssignedSampler(userProfile.name || '');
    setRequiredContainers('');
    setParametersSummary('');
    setStatus('Scheduled');
    setRemarks('');
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (rec: SamplingScheduleRecord) => {
    setEditing(rec);
    setSamplingPointName(rec.samplingPointName);
    setLinkedSamplingPointId(rec.linkedSamplingPointId || '');
    setSampleType(rec.sampleType);
    setFrequency(rec.frequency);
    setScheduledDate(rec.scheduledDate);
    setScheduledTime(rec.scheduledTime);
    setAssignedSampler(rec.assignedSampler);
    setRequiredContainers(rec.requiredContainers);
    setParametersSummary(rec.parametersSummary);
    setStatus(rec.status);
    setRemarks(rec.remarks || '');
    setFormError('');
    setModalOpen(true);
  };

  const handleApplyTemplate = (templateId: string) => {
    const tpl = labTemplates.find((t) => t.id === templateId);
    if (!tpl) return;
    setSamplingPointName(tpl.samplingPoint);
    setSampleType(tpl.sampleType || 'Liquid');
    setParametersSummary(tpl.parameters.map((p) => p.name).join(', '));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!samplingPointName.trim()) {
      setFormError(language === 'id' ? 'Nama titik sampling wajib diisi.' : 'Sampling point name is required.');
      return;
    }

    const now = new Date().toISOString();
    const seq = String(samplingSchedules.length + 1).padStart(4, '0');
    const year = scheduledDate.slice(0, 4) || new Date().getFullYear().toString();
    const record: SamplingScheduleRecord = {
      id: editing?.id || `SCH-${Date.now()}`,
      scheduleNo: editing?.scheduleNo || `SSC-${year}-${seq}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: editing?.siteId || userProfile.facility || 'SITE-DEFAULT',
      samplingPointName: samplingPointName.trim(),
      linkedSamplingPointId: linkedSamplingPointId || undefined,
      sampleType: sampleType.trim() || 'Liquid',
      frequency,
      scheduledDate,
      scheduledTime: scheduledTime || '08:00',
      nextDueDate: computeNextDue(scheduledDate, frequency),
      assignedSampler: assignedSampler.trim() || userProfile.name || 'Sampler',
      requiredContainers: requiredContainers.trim(),
      parametersSummary: parametersSummary.trim(),
      status,
      collectedAt: editing?.collectedAt,
      createdSampleReceivingId: editing?.createdSampleReceivingId,
      remarks: remarks.trim() || undefined,
      createdBy: editing?.createdBy || userProfile.name || 'User',
      createdAt: editing?.createdAt || now,
      updatedAt: now,
    };

    await saveSamplingSchedule(record);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'sampling_schedule',
      entityId: record.id,
      entityLabel: `${record.scheduleNo} · ${record.samplingPointName}`,
      action: editing ? 'Updated Sampling Schedule' : 'Created Sampling Schedule',
      actor: userProfile.name || 'User',
      actorEmail: userProfile.email,
      previousState: editing?.status,
      newState: record.status,
      details: `${record.frequency} schedule on ${record.scheduledDate} ${record.scheduledTime} assigned to ${record.assignedSampler}.`,
    });
    setModalOpen(false);
  };

  const handleMarkCollectedAndCreateDraft = async (sched: SamplingScheduleRecord) => {
    const now = new Date().toISOString();
    const dateStr = getTodayDateStr();
    const timeStr = new Date().toTimeString().slice(0, 5);
    const seq = String(sampleReceivings.length + 1).padStart(4, '0');
    const year = dateStr.slice(0, 4);
    const draftId = `RCV-${Date.now()}`;
    const registerNo = `REG-${year}-${seq}`;
    const sampleTag = `SAMP-${year}-${seq}`;

    const draft: SampleReceivingRecord = {
      id: draftId,
      registerNo,
      sampleId: sampleTag,
      receivedDate: dateStr,
      receivedTime: timeStr,
      samplingDate: dateStr,
      samplingTime: timeStr,
      originFacility: sched.siteId || userProfile.facility || 'Facility',
      samplingPoint: sched.samplingPointName,
      sampleType: normalizeSampleType(sched.sampleType),
      containerType: sched.requiredContainers || 'Standard Sample Container',
      qty: 1,
      unit: 'Bottle',
      submittedBy: sched.assignedSampler,
      receivedBy: userProfile.name || 'Lab Receiver',
      condition: 'OK',
      requestedParameters: sched.parametersSummary
        ? sched.parametersSummary.split(',').map((p) => p.trim()).filter(Boolean)
        : [],
      priority: 'Routine',
      status: 'Pending Registration',
      remarks: `Auto-drafted from Sampling Schedule ${sched.scheduleNo}. ${sched.remarks || ''}`.trim(),
      linkedSamplingPointId: sched.linkedSamplingPointId,
      createdAt: now,
      updatedAt: now,
    };

    await saveSampleReceiving(draft);
    await saveSamplingSchedule({
      ...sched,
      status: 'Collected',
      collectedAt: now,
      createdSampleReceivingId: draftId,
      updatedAt: now,
    });
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'sampling_schedule',
      entityId: sched.id,
      entityLabel: `${sched.scheduleNo} · ${sched.samplingPointName}`,
      action: 'Collected & Drafted Sample Receiving',
      actor: userProfile.name || 'User',
      actorEmail: userProfile.email,
      previousState: sched.status,
      newState: 'Collected',
      details: `Created Pending Registration draft ${registerNo} (${sampleTag}) in Sample Management.`,
    });
    setFeedbackBanner(
      language === 'id'
        ? `Jadwal ${sched.scheduleNo} ditandai Collected dan draft sampel ${registerNo} telah dibuat di Sample Management.`
        : `Schedule ${sched.scheduleNo} marked Collected and sample draft ${registerNo} created in Sample Management.`
    );
  };

  const handleStatusChange = async (sched: SamplingScheduleRecord, nextStatus: SamplingScheduleStatus) => {
    const now = new Date().toISOString();
    await saveSamplingSchedule({ ...sched, status: nextStatus, updatedAt: now });
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'sampling_schedule',
      entityId: sched.id,
      entityLabel: `${sched.scheduleNo} · ${sched.samplingPointName}`,
      action: 'Updated Sampling Schedule Status',
      actor: userProfile.name || 'User',
      actorEmail: userProfile.email,
      previousState: sched.status,
      newState: nextStatus,
      details: `Status updated from ${sched.status} to ${nextStatus}.`,
    });
  };

  const handleDelete = async (sched: SamplingScheduleRecord) => {
    await deleteSamplingSchedule(sched.id);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'sampling_schedule',
      entityId: sched.id,
      entityLabel: `${sched.scheduleNo} · ${sched.samplingPointName}`,
      action: 'Deleted Sampling Schedule',
      actor: userProfile.name || 'User',
      actorEmail: userProfile.email,
      previousState: sched.status,
      details: `Removed schedule for ${sched.samplingPointName}.`,
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-lg bg-[#0F766E]/10 text-[#0F766E] dark:text-[#21C7B7] flex items-center justify-center">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#172033] dark:text-white tracking-tight">
              {language === 'id' ? 'Jadwal Sampling' : 'Sampling Schedule'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {language === 'id'
                ? 'Jadwal rutin harian/mingguan/bulanan, daftar kontainer, status kepatuhan, dan pembuatan draft sampel otomatis.'
                : 'Recurring daily/weekly/monthly sampling plans, container checklists, compliance tracking, and one-click sample draft creation.'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F766E] hover:bg-[#0D6660] text-white px-4 py-2 text-sm font-semibold shadow-xs"
        >
          <Plus className="h-4 w-4" />
          {language === 'id' ? 'Tambah Jadwal' : 'New Schedule'}
        </button>
      </div>

      {feedbackBanner && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-900/20 dark:border-emerald-800 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-200">
          <span>{feedbackBanner}</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCurrentModule('sample-receiving')}
              className="inline-flex items-center gap-1 font-semibold underline"
            >
              {language === 'id' ? 'Lihat Sample Management' : 'Open Sample Management'}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => setFeedbackBanner('')} aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{language === 'id' ? 'Terjadwal / Mendatang' : 'Upcoming Scheduled'}</span>
            <Clock className="h-4 w-4 text-sky-500" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#172033] dark:text-white font-mono tabular-nums">
            {kpis.dueTodayOrUpcoming}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{language === 'id' ? 'Terkumpul (Collected)' : 'Collected'}</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#172033] dark:text-white font-mono tabular-nums">
            {kpis.collected}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{language === 'id' ? 'Terlambat / Terlewat' : 'Missed / Overdue'}</span>
            <AlertTriangle className={`h-4 w-4 ${kpis.missedOrDelayed > 0 ? 'text-rose-500' : 'text-slate-400'}`} />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#172033] dark:text-white font-mono tabular-nums">
            {kpis.missedOrDelayed}
          </div>
        </div>
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="text-xs font-medium text-slate-500">
            {language === 'id' ? 'Tingkat Kepatuhan' : 'Compliance Rate'}
          </div>
          <div className="mt-1.5 text-2xl font-bold text-[#0F766E] dark:text-[#21C7B7] font-mono tabular-nums">
            {kpis.rate}%
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={language === 'id' ? 'Cari titik sampling, sampler, atau parameter...' : 'Search sampling point, sampler, or parameters...'}
            className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={freqFilter}
          onChange={(e) => setFreqFilter(e.target.value)}
          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-sm"
        >
          <option value="ALL">{language === 'id' ? 'Semua Frekuensi' : 'All Frequencies'}</option>
          <option value="Daily">Daily</option>
          <option value="Weekly">Weekly</option>
          <option value="Monthly">Monthly</option>
          <option value="Ad-hoc">Ad-hoc</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] px-3 py-2 text-sm"
        >
          <option value="ALL">{language === 'id' ? 'Semua Status' : 'All Statuses'}</option>
          <option value="Scheduled">Scheduled</option>
          <option value="Collected">Collected</option>
          <option value="Delayed">Delayed</option>
          <option value="Missed">Missed</option>
        </select>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11192C] p-10 text-center">
          <CalendarClock className="h-9 w-9 mx-auto text-slate-400 mb-3" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {language === 'id' ? 'Belum ada jadwal sampling terdaftar' : 'No sampling schedules created yet'}
          </p>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            {language === 'id'
              ? 'Buat jadwal rutin dari titik sampling eksisting atau Lab Template.'
              : 'Create recurring schedules linked to existing sampling points or Lab Templates.'}
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            {language === 'id' ? 'Buat Jadwal Pertama' : 'Create First Schedule'}
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C]">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-[#E5EAF0] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-left text-slate-500">
                <th className="px-4 py-3 font-semibold">Schedule</th>
                <th className="px-4 py-3 font-semibold">Sampling Point</th>
                <th className="px-4 py-3 font-semibold">Frequency / Due</th>
                <th className="px-4 py-3 font-semibold">Sampler & Containers</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((s) => {
                const isOverdue = s.status === 'Scheduled' && s.scheduledDate < today;
                return (
                  <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3 align-top">
                      <div className="font-mono font-bold text-[#0F766E] dark:text-[#21C7B7]">{s.scheduleNo}</div>
                      <div className="text-[11px] text-slate-500">{s.sampleType}</div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{s.samplingPointName}</div>
                      {s.parametersSummary && (
                        <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{s.parametersSummary}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top font-mono">
                      <div className="font-semibold text-slate-700 dark:text-slate-200">{s.frequency}</div>
                      <div className={isOverdue ? 'text-rose-600 font-semibold' : 'text-slate-500'}>
                        {s.scheduledDate} · {s.scheduledTime}
                      </div>
                      <div className="text-[10px] text-slate-400">Next: {s.nextDueDate}</div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="font-medium text-slate-700 dark:text-slate-200">{s.assignedSampler}</div>
                      <div className="text-[11px] text-slate-500">{s.requiredContainers || '—'}</div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${statusBadge(s.status)}`}>
                        {s.status}
                      </span>
                      {s.createdSampleReceivingId && (
                        <button
                          type="button"
                          onClick={() => setCurrentModule('sample-receiving')}
                          className="block mt-1 text-[10px] font-semibold text-[#0F766E] hover:underline"
                        >
                          View Sample Draft →
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {s.status !== 'Collected' && (
                          <button
                            type="button"
                            onClick={() => handleMarkCollectedAndCreateDraft(s)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#0F766E] hover:bg-[#0D6660] px-2.5 py-1 text-[11px] font-semibold text-white"
                            title={language === 'id' ? 'Tandai Collected & Buat Draft Sampel' : 'Mark Collected & Create Sample Draft'}
                          >
                            <FlaskConical className="h-3 w-3" />
                            {language === 'id' ? 'Collect + Draft' : 'Collect + Draft'}
                          </button>
                        )}
                        {s.status === 'Scheduled' && (
                          <select
                            aria-label="Quick status change"
                            value={s.status}
                            onChange={(e) => handleStatusChange(s, e.target.value as SamplingScheduleStatus)}
                            className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1629] px-1.5 py-1 text-[10px]"
                          >
                            <option value="Scheduled">Scheduled</option>
                            <option value="Delayed">Delayed</option>
                            <option value="Missed">Missed</option>
                          </select>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-white"
                          title="Edit"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(s)}
                          className="p-1 text-slate-400 hover:text-rose-500"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/60 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#11192C] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5">
              <h2 className="text-base font-bold text-[#172033] dark:text-white">
                {editing
                  ? `${language === 'id' ? 'Edit Jadwal' : 'Edit Schedule'} · ${editing.scheduleNo}`
                  : language === 'id'
                  ? 'Jadwal Sampling Baru'
                  : 'New Sampling Schedule'}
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

              {labTemplates.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {language === 'id' ? 'Ambil dari Lab Template (Opsional)' : 'Prefill from Lab Template (Optional)'}
                  </label>
                  <select
                    defaultValue=""
                    onChange={(e) => handleApplyTemplate(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    <option value="">{language === 'id' ? '-- Pilih template --' : '-- Choose template --'}</option>
                    {labTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.samplingPoint})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {language === 'id' ? 'Titik Sampling *' : 'Sampling Point Name *'}
                  </label>
                  <input
                    type="text"
                    value={samplingPointName}
                    onChange={(e) => setSamplingPointName(e.target.value)}
                    placeholder="e.g. Produced Water Outlet PW-02"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {language === 'id' ? 'Tautan Sampling Point Eksisting' : 'Link Existing Sampling Point'}
                  </label>
                  <select
                    value={linkedSamplingPointId}
                    onChange={(e) => setLinkedSamplingPointId(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    <option value="">None</option>
                    {samplingPoints.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.samplingPoint} ({sp.sampleDate})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Sample Type</label>
                  <select
                    value={sampleType}
                    onChange={(e) => setSampleType(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    <option value="Liquid">Liquid</option>
                    <option value="Gas">Gas</option>
                    <option value="Chemical">Chemical</option>
                    <option value="Deposit">Deposit</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Frequency</label>
                  <select
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as SamplingFrequency)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    <option value="Daily">Daily</option>
                    <option value="Weekly">Weekly</option>
                    <option value="Monthly">Monthly</option>
                    <option value="Ad-hoc">Ad-hoc</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Scheduled Date</label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Time</label>
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Assigned Sampler</label>
                  <input
                    type="text"
                    value={assignedSampler}
                    onChange={(e) => setAssignedSampler(e.target.value)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Required Containers</label>
                  <input
                    type="text"
                    value={requiredContainers}
                    onChange={(e) => setRequiredContainers(e.target.value)}
                    placeholder="e.g. 2x Amber Glass 1L, 1x HDPE 500mL"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  {language === 'id' ? 'Ringkasan Parameter Uji (pisahkan dengan koma)' : 'Parameters Summary (comma-separated)'}
                </label>
                <input
                  type="text"
                  value={parametersSummary}
                  onChange={(e) => setParametersSummary(e.target.value)}
                  placeholder="e.g. Oil in Water, pH, Salinity, BS&W"
                  className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as SamplingScheduleStatus)}
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="Collected">Collected</option>
                    <option value="Delayed">Delayed</option>
                    <option value="Missed">Missed</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Remarks</label>
                  <input
                    type="text"
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    placeholder="Optional handling or preservation notes"
                    className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-3 py-2 text-sm"
                  />
                </div>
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
                  {language === 'id' ? 'Simpan Jadwal' : 'Save Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
