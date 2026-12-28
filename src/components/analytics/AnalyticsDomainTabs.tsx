import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
} from 'recharts';
import { AlertTriangle, Clock, Info, ShieldAlert } from 'lucide-react';
import type { AnalyticsTatDefinition, SampleReceivingRecord, SamplingPointGroup } from '../../types';
import { AnalyticsSnapshot, computeSampleTat } from '../../services/analytics/analyticsEngine';

const CHART_COLORS = ['#0F766E', '#0E1629', '#2563EB', '#F59E0B', '#DC2626', '#7C3AED', '#12B8A6', '#64748B'];

const StatTile: React.FC<{ label: string; value: string | number; sub?: string; tone?: 'default' | 'good' | 'warn' | 'bad' }> = ({
  label,
  value,
  sub,
  tone = 'default',
}) => {
  const color =
    tone === 'good'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tone === 'warn'
      ? 'text-amber-600 dark:text-amber-400'
      : tone === 'bad'
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-[#172033] dark:text-white';
  return (
    <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5">
      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</div>
      <div className={`mt-1 text-2xl font-bold font-mono tabular-nums ${color}`}>{value}</div>
      {sub && <div className="mt-0.5 text-[10px] text-slate-400">{sub}</div>}
    </div>
  );
};

// ============================================================
// 1. OPERATIONAL ANALYTICS TAB
// ============================================================
export const OperationalAnalyticsTab: React.FC<{ snapshot: AnalyticsSnapshot }> = ({ snapshot }) => {
  const op = snapshot.operational;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label="Total Activities" value={op.totalActivities} />
        <StatTile label="Completed" value={op.completedActivities} tone="good" />
        <StatTile label="In Progress" value={op.inProgressActivities} />
        <StatTile label="Overdue Activities" value={op.overdueActivities} tone={op.overdueActivities > 0 ? 'bad' : 'default'} />
        <StatTile label="Open Actions" value={op.actionStats.open} />
        <StatTile label="Completed Actions" value={op.actionStats.completed} tone="good" />
        <StatTile label="Overdue Actions" value={op.actionStats.overdue} tone={op.actionStats.overdue > 0 ? 'bad' : 'default'} />
        <StatTile
          label="Avg Action Closure"
          value={op.actionStats.avgClosureDays !== null ? `${op.actionStats.avgClosureDays}d` : '—'}
          sub="Start → completion date"
        />
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
        <Info className="h-4 w-4 text-[#0F766E] shrink-0 mt-0.5" />
        <span>
          Activity counts reflect logged entries per category/user — they are not a direct measure of employee productivity without an approved organizational workload baseline.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-3">Activities by Category</h3>
          {op.byCategory.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">No activities in period.</div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={op.byCategory.slice(0, 8)} layout="vertical" margin={{ left: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Activities" fill="#0F766E" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-3">Action Aging Distribution</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={op.actionStats.agingBuckets}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Open Actions" fill="#F59E0B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottlenecks & Department Action Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-3">Operational Bottlenecks</h3>
          {op.bottlenecks.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No active bottlenecks detected in selected period.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {op.bottlenecks.map((b) => (
                <div key={b.label} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-100">{b.label}</div>
                    <div className="text-slate-500">{b.detail}</div>
                  </div>
                  <span className="rounded-md bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 font-mono font-bold px-2 py-0.5">
                    {b.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-3">Workload by Department / PIC</h3>
          {op.byUser.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No logged entries in selected period.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                    <th className="py-1.5 font-semibold">Department / User</th>
                    <th className="py-1.5 text-right font-semibold">Completed</th>
                    <th className="py-1.5 text-right font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {op.byUser.slice(0, 10).map((u) => (
                    <tr key={u.name}>
                      <td className="py-1.5 font-medium text-slate-700 dark:text-slate-200">{u.name}</td>
                      <td className="py-1.5 text-right font-mono text-emerald-600">{u.completed}</td>
                      <td className="py-1.5 text-right font-mono">{u.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================
// 2. LABORATORY ANALYTICS TAB (WITH 5 STRICT TAT DEFINITIONS)
// ============================================================
export const LaboratoryAnalyticsTab: React.FC<{
  snapshot: AnalyticsSnapshot;
  sampleReceivings: SampleReceivingRecord[];
  samplingPoints: SamplingPointGroup[];
}> = ({ snapshot, sampleReceivings, samplingPoints }) => {
  const lab = snapshot.laboratory;
  const [tatDef, setTatDef] = useState<AnalyticsTatDefinition>('receipt_to_approval');
  const [slaHours, setSlaHours] = useState(48);

  const tat = useMemo(
    () => computeSampleTat(sampleReceivings, samplingPoints, tatDef, slaHours),
    [sampleReceivings, samplingPoints, tatDef, slaHours]
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatTile label="Samples Received" value={lab.totalSamples} sub={`${lab.pendingSamples} pending`} />
        <StatTile label="Total Lab Tests" value={lab.totalTests} sub={`${lab.routineCount} routine / ${lab.nonRoutineCount} non-routine`} />
        <StatTile
          label="OOS Rate"
          value={lab.oosRatePct !== null ? `${lab.oosRatePct}%` : '—'}
          sub={`${lab.oosCount} OOS findings`}
          tone={lab.oosCount > 0 ? 'bad' : 'good'}
        />
        <StatTile
          label="QC Pass Rate"
          value={lab.qcPassRatePct !== null ? `${lab.qcPassRatePct}%` : '—'}
          sub={`${lab.qcPass} pass / ${lab.qcFail} fail`}
          tone={lab.qcPassRatePct !== null && lab.qcPassRatePct < 90 ? 'warn' : 'good'}
        />
        <StatTile
          label="Sample Rejection"
          value={lab.rejectionRatePct !== null ? `${lab.rejectionRatePct}%` : '—'}
          sub={`${lab.rejectedSamples} rejected`}
        />
      </div>

      {/* Turnaround Time (TAT) Engine */}
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[#0F766E]" />
            <div>
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">Turnaround Time (TAT) Analytics</h3>
              <p className="text-[11px] text-slate-500">
                Strict timestamp provenance: <span className="font-mono">{tat.startTimestampName}</span> →{' '}
                <span className="font-mono">{tat.endTimestampName}</span>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={tatDef}
              onChange={(e) => setTatDef(e.target.value as AnalyticsTatDefinition)}
              className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2.5 py-1.5 text-xs"
            >
              <option value="collection_to_receipt">Collection → Receipt</option>
              <option value="receipt_to_analysis">Receipt → Analysis Start</option>
              <option value="analysis_to_approval">Analysis Start → Approval</option>
              <option value="receipt_to_approval">Receipt → Final Approval</option>
              <option value="end_to_end">End-to-End (Collection → Approval)</option>
            </select>
            <label className="text-xs text-slate-500 flex items-center gap-1">
              SLA (hrs):
              <input
                type="number"
                min={1}
                value={slaHours}
                onChange={(e) => setSlaHours(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-[#0E1629] px-2 py-1 text-xs font-mono"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <StatTile label="Evaluated" value={tat.sampleCount} sub={`${tat.excludedMissingTimestamps} missing TS`} />
          <StatTile label="Average" value={tat.avgHours !== null ? `${tat.avgHours}h` : '—'} />
          <StatTile label="Median" value={tat.medianHours !== null ? `${tat.medianHours}h` : '—'} />
          <StatTile label="Min" value={tat.minHours !== null ? `${tat.minHours}h` : '—'} />
          <StatTile label="Max" value={tat.maxHours !== null ? `${tat.maxHours}h` : '—'} />
          <StatTile
            label="SLA Compliance"
            value={tat.slaCompliancePct !== null ? `${tat.slaCompliancePct}%` : '—'}
            tone={tat.slaCompliancePct !== null && tat.slaCompliancePct < 90 ? 'warn' : 'good'}
          />
        </div>

        {tat.delayedSamples.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                  <th className="py-1.5 font-semibold">Sample ID</th>
                  <th className="py-1.5 font-semibold">Sampling Point</th>
                  <th className="py-1.5 font-semibold">Start</th>
                  <th className="py-1.5 font-semibold">End</th>
                  <th className="py-1.5 text-right font-semibold">TAT (hrs)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {tat.delayedSamples.slice(0, 8).map((d) => (
                  <tr key={d.sampleId}>
                    <td className="py-1.5 font-mono font-semibold text-rose-600">{d.sampleId}</td>
                    <td className="py-1.5">{d.samplingPoint}</td>
                    <td className="py-1.5 font-mono text-slate-500">{d.startTimestamp}</td>
                    <td className="py-1.5 font-mono text-slate-500">{d.endTimestamp}</td>
                    <td className="py-1.5 text-right font-mono font-bold text-rose-600">{d.hours}h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-3">Samples by Type</h3>
          {lab.byType.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">No samples in period.</div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={lab.byType} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={78} label>
                    {lab.byType.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-3">Parameter Testing Volume & OOS</h3>
          {lab.byParameter.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">No test parameters in period.</div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={lab.byParameter.slice(0, 8)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="count" name="Total Tests" fill="#0F766E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="oos" name="OOS" fill="#DC2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Review / Approval / Revision governance */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label="Pending Review" value={lab.pendingReview} />
        <StatTile label="Pending Approval" value={lab.pendingApproval} />
        <StatTile label="Result Revisions" value={lab.totalRevisions} />
        <StatTile
          label="Spec Compliance"
          value={lab.specCompliancePct !== null ? `${lab.specCompliancePct}%` : '—'}
          tone={lab.specCompliancePct !== null && lab.specCompliancePct >= 95 ? 'good' : 'warn'}
        />
      </div>
    </div>
  );
};

// ============================================================
// 3. ASSET & MAINTENANCE ANALYTICS TAB
// ============================================================
export const AssetAnalyticsTab: React.FC<{ snapshot: AnalyticsSnapshot }> = ({ snapshot }) => {
  const a = snapshot.asset;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatTile label="Total Equipment" value={a.totalEquipment} />
        <StatTile label="Operational" value={a.operational} tone="good" />
        <StatTile label="Under Maintenance" value={a.underMaintenance} tone={a.underMaintenance > 0 ? 'warn' : 'default'} />
        <StatTile
          label="Availability"
          value={a.availabilityPct !== null ? `${a.availabilityPct}%` : '—'}
          tone={a.availabilityPct !== null && a.availabilityPct >= 90 ? 'good' : 'warn'}
        />
        <StatTile label="Total Downtime" value={`${a.totalDowntimeHours}h`} />
        <StatTile label="Calibration Valid" value={a.calibrationValid} tone="good" />
        <StatTile label="Calibration Due Soon" value={a.calibrationDueSoon} tone={a.calibrationDueSoon > 0 ? 'warn' : 'default'} />
        <StatTile label="Calibration Overdue" value={a.calibrationOverdue} tone={a.calibrationOverdue > 0 ? 'bad' : 'default'} />
        <StatTile label="Preventive Jobs" value={a.preventiveCount} />
        <StatTile label="Corrective Jobs" value={a.correctiveCount} />
      </div>

      {/* Honest MTBF / MTTR eligibility notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <strong>Reliability Indicators (MTBF / MTTR):</strong>{' '}
          MTBF: <strong>{a.reliabilityMetrics.mtbfHours ?? 'Not Calculated'}</strong> · MTTR (avg downtime proxy):{' '}
          <strong>{a.reliabilityMetrics.mttrHours !== null ? `${a.reliabilityMetrics.mttrHours} hrs` : 'Not Calculated'}</strong>.{' '}
          {a.reliabilityMetrics.reason}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-3">Downtime by Area / Site (Hours)</h3>
          {a.byArea.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">No equipment records.</div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={a.byArea}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="downtimeHours" name="Downtime (hrs)" fill="#0E1629" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-3">Assets by Classification</h3>
          {a.byAssetClass.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">No equipment records.</div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={a.byAssetClass} dataKey="count" nameKey="name" cx="50%" cy="50%" outerRadius={78} label>
                    {a.byAssetClass.map((_, idx) => (
                      <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================
// 4. MATERIAL & CHEMICAL ANALYTICS TAB
// ============================================================
export const MaterialAnalyticsTab: React.FC<{ snapshot: AnalyticsSnapshot }> = ({ snapshot }) => {
  const m = snapshot.material;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatTile label="Movement Records" value={m.totalRecords} />
        <StatTile label="Stock Received" value={m.receivedQty} tone="good" />
        <StatTile label="Stock Issued / Delivered" value={m.deliveredQty} />
        <StatTile label="Logged Consumption" value={m.consumptionTotalQty} sub={`${m.consumptionTransactions} tx logs`} />
        <StatTile label="Expired Materials" value={m.expiredCount} tone={m.expiredCount > 0 ? 'bad' : 'good'} />
        <StatTile label="Near Expiry (30d)" value={m.nearExpiryCount} tone={m.nearExpiryCount > 0 ? 'warn' : 'default'} />
        <StatTile label="Low Stock Warnings" value={m.lowStockCount} tone={m.lowStockCount > 0 ? 'warn' : 'default'} />
        <StatTile label="Reorder Requested" value={m.reorderRequestedCount} />
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
        <Info className="h-4 w-4 text-[#0F766E] shrink-0 mt-0.5" />
        <span>
          Chemical consumption is computed strictly from explicit <code>consumptionLogs</code> transaction records — never inferred from stock balance differences.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-3">Inventory Movement Trend</h3>
          {snapshot.trends.material.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">No material movements in period.</div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={snapshot.trends.material}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="received" name="Received" stroke="#0F766E" strokeWidth={2} />
                  <Line type="monotone" dataKey="delivered" name="Delivered" stroke="#0E1629" strokeWidth={2} />
                  <Line type="monotone" dataKey="consumptionLogs" name="Logged Consumption" stroke="#7C3AED" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-3">Chemical-wise Consumption Logs</h3>
          {m.chemicalConsumptionByItem.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No explicit consumption logs recorded in period.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                    <th className="py-1.5 font-semibold">Material</th>
                    <th className="py-1.5 text-right font-semibold">Qty Used</th>
                    <th className="py-1.5 text-right font-semibold">Tx Logs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {m.chemicalConsumptionByItem.map((c) => (
                    <tr key={`${c.material}-${c.unit}`}>
                      <td className="py-1.5 font-medium">{c.material}</td>
                      <td className="py-1.5 text-right font-mono">{Number(c.qtyUsed.toFixed(2))} {c.unit}</td>
                      <td className="py-1.5 text-right font-mono text-slate-500">{c.txCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================
// 5. QUALITY & HSE ANALYTICS TAB
// ============================================================
export const QualityHseAnalyticsTab: React.FC<{ snapshot: AnalyticsSnapshot }> = ({ snapshot }) => {
  const qh = snapshot.qualityHse;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <StatTile label="QC Pass Rate" value={qh.qcPassRatePct !== null ? `${qh.qcPassRatePct}%` : '—'} tone="good" />
        <StatTile label="OOS Findings" value={qh.oosFindings} tone={qh.oosFindings > 0 ? 'bad' : 'good'} />
        <StatTile label="Open Deviations / CAPA" value={qh.openDeviations} sub={`${qh.overdueDeviations} overdue`} tone={qh.openDeviations > 0 ? 'warn' : 'good'} />
        <StatTile label="Audit Findings (Open)" value={qh.auditFindingsOpen} sub={`of ${qh.auditFindingsTotal} total`} />
        <StatTile label="Document Compliance" value={qh.docCompliancePct !== null ? `${qh.docCompliancePct}%` : '—'} sub={`${qh.controlledDocsReviewDue} review due`} />
        <StatTile label="HSE Observations" value={qh.hseTotal} />
        <StatTile label="Open HSE Items" value={qh.hseOpen} tone={qh.hseOpen > 0 ? 'warn' : 'good'} />
        <StatTile label="Closed HSE Items" value={qh.hseClosed} tone="good" />
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
        <ShieldAlert className="h-4 w-4 text-[#0F766E] shrink-0 mt-0.5" />
        <span>
          Sensitive personal identifiers (such as individual HSE reporter names) are gated by role permissions in Report Builder exports.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-3">HSE Findings by Type</h3>
          {qh.hseByType.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">No HSE observations in period.</div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={qh.hseByType}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Observations" fill="#0F766E" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <h3 className="text-sm font-bold text-[#172033] dark:text-white mb-3">HSE Monthly Trend</h3>
          {qh.hseTrend.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">No HSE trend data in period.</div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={qh.hseTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="count" name="Total Findings" stroke="#0E1629" strokeWidth={2} />
                  <Line type="monotone" dataKey="open" name="Still Open" stroke="#DC2626" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
