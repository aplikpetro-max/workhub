import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Plus,
  Play,
  Trash2,
  Power,
  AlertTriangle,
  Save,
  X,
  CheckCircle2,
} from 'lucide-react';
import type {
  AnalyticsDatePreset,
  AnalyticsFilterState,
  CustomReportTemplate,
  ReportExecutionHistoryRecord,
  ReportExportFormat,
  ReportScheduleFrequency,
  ScheduledReportRecord,
} from '../../types';
import {
  AnalyticsDataset,
  runCustomReport,
} from '../../services/analytics/analyticsEngine';
import { ANALYTICS_SOURCE_SCHEMAS, getAuthorizedFieldsForSource } from '../../services/analytics/analyticsSchemas';
import { runAnalyticsExport } from '../../services/analytics/reportExporter';
import { computeNextRunIso, resolveDatePreset } from '../../services/analytics/dateUtils';
import {
  DEFAULT_ORGANIZATION_ID,
  getActivePreviewPermissions,
  loadLocalTenantNavProfile,
} from '../../config/navigationConfig';

interface Props {
  dataset: AnalyticsDataset;
  filters: AnalyticsFilterState;
  templates: CustomReportTemplate[];
  schedules: ScheduledReportRecord[];
  onSaveSchedule: (s: ScheduledReportRecord) => Promise<void>;
  onDeleteSchedule: (id: string) => Promise<void>;
  onSaveHistory: (h: ReportExecutionHistoryRecord) => Promise<void>;
  actorName: string;
  onAudit: (
    entityType: 'analytics_schedule' | 'analytics_export',
    entityId: string,
    entityLabel: string,
    action: string,
    details: string
  ) => Promise<void>;
}

const FREQUENCIES: ReportScheduleFrequency[] = [
  'daily',
  'weekly',
  'monthly',
  'quarterly',
  'annual',
  'custom',
];

export const ScheduledReportsTab: React.FC<Props> = ({
  dataset,
  filters,
  templates,
  schedules,
  onSaveSchedule,
  onDeleteSchedule,
  onSaveHistory,
  actorName,
  onAudit,
}) => {
  const [editing, setEditing] = useState<ScheduledReportRecord | null>(null);
  const [recipientsRaw, setRecipientsRaw] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const userPermissions = useMemo(
    () => getActivePreviewPermissions(loadLocalTenantNavProfile(DEFAULT_ORGANIZATION_ID)),
    []
  );

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const openNew = () => {
    const firstTpl = templates[0];
    const now = new Date().toISOString();
    setError(null);
    setRecipientsRaw('');
    setEditing({
      id: `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: filters.siteId !== 'ALL' ? filters.siteId : 'ALL',
      name: '',
      reportTemplateId: firstTpl?.id || '',
      reportTemplateName: firstTpl?.name || '',
      reportingPeriod: 'this_month',
      frequency: 'weekly',
      timezone: filters.timezone || 'Asia/Jakarta',
      recipients: [],
      format: 'PDF',
      deliveryMethod: 'Download Only (Local)',
      active: true,
      nextRunAt: computeNextRunIso('weekly'),
      lastStatus: 'Pending Infrastructure',
      createdBy: actorName,
      createdAt: now,
      updatedAt: now,
    });
  };

  const handleSave = async () => {
    if (!editing) return;
    if (!editing.name.trim()) {
      setError('Schedule name is required.');
      return;
    }
    if (!editing.reportTemplateId) {
      setError('Please select a saved report template (create one in Report Builder first).');
      return;
    }
    const tpl = templates.find((t) => t.id === editing.reportTemplateId);
    const recipients = recipientsRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const record: ScheduledReportRecord = {
      ...editing,
      name: editing.name.trim(),
      reportTemplateName: tpl?.name || editing.reportTemplateName,
      recipients,
      nextRunAt: computeNextRunIso(editing.frequency),
      updatedAt: new Date().toISOString(),
    };
    await onSaveSchedule(record);
    await onAudit(
      'analytics_schedule',
      record.id,
      record.name,
      'Schedule Saved',
      `Frequency: ${record.frequency}, Format: ${record.format}, Delivery: ${record.deliveryMethod}`
    );
    setEditing(null);
    showNotice(`Saved schedule "${record.name}".`);
  };

  const handleToggleActive = async (sch: ScheduledReportRecord) => {
    const next = { ...sch, active: !sch.active, updatedAt: new Date().toISOString() };
    await onSaveSchedule(next);
    await onAudit(
      'analytics_schedule',
      next.id,
      next.name,
      next.active ? 'Schedule Enabled' : 'Schedule Paused',
      `Toggled active state`
    );
  };

  const handleRunNow = async (sch: ScheduledReportRecord) => {
    const tpl = templates.find((t) => t.id === sch.reportTemplateId);
    if (!tpl) {
      showNotice(`Linked template "${sch.reportTemplateName}" was deleted or not found.`);
      return;
    }
    const runFilters: AnalyticsFilterState = {
      ...filters,
      datePreset: sch.reportingPeriod,
      timezone: sch.timezone || filters.timezone,
    };
    const windowObj = resolveDatePreset(
      runFilters.datePreset,
      runFilters.startDate,
      runFilters.endDate,
      runFilters.timezone
    );
    const allowedFields = getAuthorizedFieldsForSource(tpl.dataSource, userPermissions).map(
      (f) => f.key
    );
    const res = runCustomReport(tpl, dataset, runFilters, allowedFields);
    const filenameBase = `${sch.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${windowObj.startDate}`;
    const exportRes = runAnalyticsExport(sch.format, {
      filenameBase,
      headers: res.headers,
      rows: res.rows,
      branding: tpl.branding,
      reportingPeriod: windowObj.label,
      filterSummary: `Schedule: ${sch.name} | Period: ${windowObj.startDate} → ${windowObj.endDate}`,
      sourceSummary: ANALYTICS_SOURCE_SCHEMAS[tpl.dataSource].label,
    });

    const now = new Date().toISOString();
    const deliveryStatus: ReportExecutionHistoryRecord['deliveryStatus'] =
      sch.deliveryMethod === 'Email (Requires Backend SMTP)'
        ? 'Skipped (No SMTP Backend)'
        : 'Downloaded Locally';

    const hist: ReportExecutionHistoryRecord = {
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      siteId: sch.siteId !== 'ALL' ? sch.siteId : undefined,
      reportName: sch.name,
      templateId: tpl.id,
      scheduleId: sch.id,
      dataSource: tpl.dataSource,
      format: sch.format,
      rowCount: exportRes.rowCount,
      trigger: 'Schedule Run (Manual)',
      status: 'Completed',
      deliveryStatus,
      retryCount: 0,
      filterSummary: `Period: ${windowObj.startDate} → ${windowObj.endDate}`,
      sourceSummary: ANALYTICS_SOURCE_SCHEMAS[tpl.dataSource].label,
      checksum: exportRes.checksum,
      executedBy: actorName,
      executedAt: now,
    };
    await onSaveHistory(hist);
    await onSaveSchedule({
      ...sch,
      lastRunAt: now,
      nextRunAt: computeNextRunIso(sch.frequency),
      lastStatus: 'Completed',
      updatedAt: now,
    });
    await onAudit(
      'analytics_export',
      hist.id,
      sch.name,
      `Manual Schedule Export (${sch.format})`,
      `Rows: ${exportRes.rowCount}, Checksum: ${exportRes.checksum}`
    );
    showNotice(`Executed "${sch.name}" (${sch.format}, ${exportRes.rowCount} rows).`);
  };

  return (
    <div className="space-y-4">
      {/* Honest infrastructure notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <span className="font-bold">Local Storage Mode — Infrastructure Disclosure:</span>{' '}
          Schedule configurations are persisted in WorkHub IndexedDB and can be executed manually right now via{' '}
          <span className="font-semibold">Run Now &amp; Export</span>. Automated background cron execution, SMTP email delivery, and server-side webhook dispatch require a backend worker service (not yet connected in this browser-only runtime).
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
        <div>
          <h2 className="text-base font-bold text-[#172033] dark:text-white flex items-center gap-2">
            <CalendarClock className="h-4.5 w-4.5 text-[#0F766E] dark:text-[#21C7B7]" />
            Scheduled Reports ({schedules.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Define recurring reporting cadences linked to saved Custom Report Builder templates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {toast && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" /> {toast}
            </span>
          )}
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D625C] text-white px-3.5 py-2 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            New Schedule
          </button>
        </div>
      </div>

      {editing && (
        <div className="rounded-xl border-2 border-[#0F766E]/40 bg-white dark:bg-[#11192C] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#172033] dark:text-white">Configure Schedule</h3>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Schedule Name *
              </label>
              <input
                type="text"
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="e.g., Weekly Lab Quality Summary"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Linked Report Template *
              </label>
              <select
                value={editing.reportTemplateId}
                onChange={(e) => setEditing({ ...editing, reportTemplateId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              >
                <option value="">Select saved template...</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.dataSource})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Frequency
              </label>
              <select
                value={editing.frequency}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    frequency: e.target.value as ReportScheduleFrequency,
                  })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              >
                {FREQUENCIES.map((f) => (
                  <option key={f} value={f}>
                    {f.charAt(0).toUpperCase() + f.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Reporting Period
              </label>
              <select
                value={editing.reportingPeriod}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    reportingPeriod: e.target.value as AnalyticsDatePreset,
                  })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              >
                <option value="yesterday">Yesterday</option>
                <option value="last_week">Last Week</option>
                <option value="this_week">This Week</option>
                <option value="this_month">This Month</option>
                <option value="last_month">Last Month</option>
                <option value="this_quarter">This Quarter</option>
                <option value="this_year">This Year</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Export Format
              </label>
              <select
                value={editing.format}
                onChange={(e) =>
                  setEditing({ ...editing, format: e.target.value as ReportExportFormat })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              >
                <option value="PDF">PDF</option>
                <option value="Excel">Excel</option>
                <option value="CSV">CSV</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Delivery Method
              </label>
              <select
                value={editing.deliveryMethod}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    deliveryMethod: e.target.value as ScheduledReportRecord['deliveryMethod'],
                  })
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              >
                <option value="Download Only (Local)">Download Only (Local)</option>
                <option value="Email (Requires Backend SMTP)">Email (Requires Backend SMTP)</option>
                <option value="Webhook (Requires Backend)">Webhook (Requires Backend)</option>
              </select>
            </div>

            <div className="md:col-span-2 lg:col-span-3">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Recipient Emails (comma-separated, used once backend SMTP is enabled)
              </label>
              <input
                type="text"
                value={recipientsRaw}
                onChange={(e) => setRecipientsRaw(e.target.value)}
                placeholder="manager@company.com, qa@company.com"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] text-white px-4 py-1.5 text-xs font-semibold"
            >
              <Save className="h-3.5 w-3.5" /> Save Schedule
            </button>
          </div>
        </div>
      )}

      {/* Schedules Table */}
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] overflow-hidden">
        {schedules.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            No scheduled reports configured yet. Save a template in Report Builder, then add a schedule here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Schedule</th>
                  <th className="px-4 py-2.5 font-semibold">Template</th>
                  <th className="px-4 py-2.5 font-semibold">Cadence</th>
                  <th className="px-4 py-2.5 font-semibold">Format</th>
                  <th className="px-4 py-2.5 font-semibold">Delivery</th>
                  <th className="px-4 py-2.5 font-semibold">Next / Last Run</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {schedules.map((sch) => (
                  <tr key={sch.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-[#172033] dark:text-white">{sch.name}</div>
                      <div className="text-[10px] text-slate-400">
                        {sch.recipients.length > 0
                          ? sch.recipients.join(', ')
                          : 'No recipients listed'}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                      {sch.reportTemplateName}
                    </td>
                    <td className="px-4 py-2.5 capitalize">{sch.frequency}</td>
                    <td className="px-4 py-2.5 font-mono">{sch.format}</td>
                    <td className="px-4 py-2.5 text-[11px] text-slate-500">{sch.deliveryMethod}</td>
                    <td className="px-4 py-2.5 text-[11px] font-mono text-slate-500">
                      <div>Next: {sch.nextRunAt.slice(0, 10)}</div>
                      {sch.lastRunAt && (
                        <div className="text-[10px] text-slate-400">
                          Last: {sch.lastRunAt.slice(0, 16).replace('T', ' ')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                          sch.active
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900'
                            : 'border-slate-200 bg-slate-100 text-slate-500 dark:bg-slate-800 dark:border-slate-700'
                        }`}
                      >
                        {sch.active ? 'Active' : 'Paused'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleRunNow(sch)}
                          className="inline-flex items-center gap-1 rounded-md bg-[#0F766E] hover:bg-[#0D625C] text-white px-2.5 py-1 text-[11px] font-semibold"
                        >
                          <Play className="h-3 w-3" /> Run Now
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(sch)}
                          className="rounded-md p-1.5 text-slate-400 hover:text-[#0F766E] hover:bg-slate-100 dark:hover:bg-slate-800"
                          title={sch.active ? 'Pause' : 'Enable'}
                        >
                          <Power className="h-3.5 w-3.5" />
                        </button>
                        {confirmDeleteId === sch.id ? (
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteSchedule(sch.id);
                              await onAudit(
                                'analytics_schedule',
                                sch.id,
                                sch.name,
                                'Schedule Deleted',
                                'Removed scheduled report'
                              );
                              setConfirmDeleteId(null);
                            }}
                            className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(sch.id)}
                            className="rounded-md p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
