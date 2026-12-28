import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  ArrowUpRight,
  Database,
} from 'lucide-react';
import type { AnalyticsSnapshot, ExecutiveKpiCard } from '../../services/analytics/analyticsEngine';
import type { NavModule } from '../../context/AppContext';

interface Props {
  snapshot: AnalyticsSnapshot;
  onDrilldown: (route: NavModule) => void;
}

const formatVal = (val: number | null, unit: string) => {
  if (val === null) return '—';
  if (unit === '%') return `${val}%`;
  return val.toLocaleString();
};

const KpiTrendBadge: React.FC<{ kpi: ExecutiveKpiCard }> = ({ kpi }) => {
  if (!kpi.previousPeriodHasData || kpi.previousValue === null) {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] text-slate-400">
        No prior period data
      </span>
    );
  }
  const color =
    kpi.trend === 'up'
      ? 'text-emerald-600 dark:text-emerald-400'
      : kpi.trend === 'down'
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-slate-500';

  const Icon =
    kpi.absDiff !== null && kpi.absDiff > 0
      ? TrendingUp
      : kpi.absDiff !== null && kpi.absDiff < 0
      ? TrendingDown
      : Minus;

  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold font-mono ${color}`}>
      <Icon className="h-3 w-3" />
      {kpi.absDiff !== null ? (kpi.absDiff > 0 ? `+${kpi.absDiff}` : kpi.absDiff) : '0'}
      {kpi.pctChange !== null ? ` (${kpi.pctChange > 0 ? '+' : ''}${kpi.pctChange}%)` : ''}
    </span>
  );
};

export const AnalyticsOverviewTab: React.FC<Props> = ({ snapshot, onDrilldown }) => {
  const { executiveKpis, trends, coverage } = snapshot;

  return (
    <div className="space-y-5">
      {/* 14 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {executiveKpis.map((kpi) => (
          <button
            key={kpi.id}
            type="button"
            onClick={() => onDrilldown(kpi.drilldownRoute as NavModule)}
            className="group text-left rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5 hover:border-[#0F766E]/60 transition-colors"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 leading-tight">
                {kpi.label}
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-[#0F766E] shrink-0 transition-colors" />
            </div>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-[#172033] dark:text-white">
                {formatVal(kpi.currentValue, kpi.unit)}
              </span>
              {kpi.currentValue !== null && kpi.unit !== '%' && (
                <span className="text-[10px] text-slate-400">{kpi.unit}</span>
              )}
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-1">
              <KpiTrendBadge kpi={kpi} />
            </div>
            <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-400">
              <span className="truncate">{kpi.dataSource}</span>
              {kpi.note && <span className="truncate ml-1 italic">{kpi.note}</span>}
            </div>
          </button>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Operational Performance Trend */}
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#172033] dark:text-white">Operational & Action Completion Trend</h3>
            <p className="text-[11px] text-slate-500">Monthly logged activities, completed tasks, and closed actions</p>
          </div>
          {trends.operational.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No operational records in selected period.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trends.operational}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area type="monotone" dataKey="activities" name="Activities" stroke="#0E1629" fill="#0E1629" fillOpacity={0.12} />
                  <Area type="monotone" dataKey="completed" name="Completed" stroke="#0F766E" fill="#12B8A6" fillOpacity={0.22} />
                  <Area type="monotone" dataKey="actionsClosed" name="Actions Closed" stroke="#2563EB" fill="#2563EB" fillOpacity={0.1} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Laboratory Volume & OOS Trend */}
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#172033] dark:text-white">Laboratory Volume & OOS Trend</h3>
            <p className="text-[11px] text-slate-500">Samples received, tests performed, and out-of-spec findings</p>
          </div>
          {trends.laboratory.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No laboratory records in selected period.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trends.laboratory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="samples" name="Samples" fill="#0F766E" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="tests" name="Tests" fill="#0E1629" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="oos" name="OOS" fill="#DC2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Department Performance Comparison */}
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#172033] dark:text-white">Department / PIC Comparison</h3>
            <p className="text-[11px] text-slate-500">Logged activities vs open and overdue action items</p>
          </div>
          {trends.departments.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No department activity or action records in selected period.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trends.departments.slice(0, 8)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                  <XAxis dataKey="department" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="activities" name="Activities" fill="#12B8A6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="openActions" name="Open Actions" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="overdueActions" name="Overdue" fill="#E11D48" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Material Movement & Consumption Trend */}
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#172033] dark:text-white">Material Movement & Consumption Logs</h3>
            <p className="text-[11px] text-slate-500">Actual received, delivered, and logged chemical consumption</p>
          </div>
          {trends.material.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No material transactions in selected period.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trends.material}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="received" name="Received Qty" stroke="#0F766E" strokeWidth={2} />
                  <Line type="monotone" dataKey="delivered" name="Delivered Qty" stroke="#0E1629" strokeWidth={2} />
                  <Line type="monotone" dataKey="consumptionLogs" name="Logged Consumption" stroke="#7C3AED" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Data Coverage & Completeness Table */}
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4">
        <div className="flex items-center gap-2 mb-3">
          <Database className="h-4 w-4 text-[#0F766E]" />
          <div>
            <h3 className="text-sm font-bold text-[#172033] dark:text-white">Data Coverage & Source Completeness</h3>
            <p className="text-[11px] text-slate-500">
              Aggregated directly from local IndexedDB collections ({snapshot.storageMode}). Empty stores display “—” instead of fabricated numbers.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-left text-slate-500">
                <th className="py-2 pr-3 font-semibold">Source Module</th>
                <th className="py-2 pr-3 font-semibold text-right">Total Records</th>
                <th className="py-2 pr-3 font-semibold text-right">In Selected Period</th>
                <th className="py-2 pr-3 font-semibold">Earliest Date</th>
                <th className="py-2 font-semibold">Latest Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {coverage.map((c) => (
                <tr key={c.source}>
                  <td className="py-1.5 pr-3 font-medium text-slate-700 dark:text-slate-200">{c.label}</td>
                  <td className="py-1.5 pr-3 text-right font-mono tabular-nums">{c.totalRecords}</td>
                  <td className="py-1.5 pr-3 text-right font-mono tabular-nums font-semibold text-[#0F766E] dark:text-[#21C7B7]">
                    {c.inPeriodRecords}
                  </td>
                  <td className="py-1.5 pr-3 font-mono text-slate-500">{c.earliestDate || '—'}</td>
                  <td className="py-1.5 font-mono text-slate-500">{c.latestDate || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
