import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { QcControlChartConfig, QcControlChartType } from '../../types';
import { DEFAULT_ORGANIZATION_ID } from '../../config/navigationConfig';
import { getTodayDateStr } from '../../utils/operations';
import {
  computeSampleMeanAndSd,
  evaluateControlChartSeries,
  extractChartMetricValue,
  getDefaultQcSettings,
  QcPermissions,
  roundNum,
} from './qcHelpers';

interface QcControlChartsPanelProps {
  permissions: QcPermissions;
}

export const QcControlChartsPanel: React.FC<QcControlChartsPanelProps> = ({ permissions }) => {
  const {
    qcControlChartConfigs,
    qcSamples,
    qcSettings,
    equipment,
    userProfile,
    saveQcControlChartConfig,
    deleteQcControlChartConfig,
    appendLimsAuditLog,
  } = useApp();

  const settings = qcSettings ?? getDefaultQcSettings(DEFAULT_ORGANIZATION_ID);
  const actor = (userProfile?.name || 'WorkHub User').trim();

  const [selectedChartId, setSelectedChartId] = useState<string>('');
  const [modalOpen, setModalOpen] = useState(false);

  // Form state for new chart config
  const [title, setTitle] = useState('');
  const [chartType, setChartType] = useState<QcControlChartType>('Levey-Jennings');
  const [parameterName, setParameterName] = useState('');
  const [qcType, setQcType] = useState('Control Sample');
  const [method, setMethod] = useState('');
  const [instrumentId, setInstrumentId] = useState('');
  const [unit, setUnit] = useState('ppm');
  const [metricMode, setMetricMode] = useState<QcControlChartConfig['metricMode']>('measured');
  const [baselineStartDate, setBaselineStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 90);
    return d.toISOString().split('T')[0];
  });
  const [baselineEndDate, setBaselineEndDate] = useState(getTodayDateStr());
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedChart =
    qcControlChartConfigs.find((c) => c.id === selectedChartId) || qcControlChartConfigs[0];

  const matchingSeries = useMemo(() => {
    if (!selectedChart) return [];
    return qcSamples.filter((s) => {
      if (s.parameterName.trim().toLowerCase() !== selectedChart.parameterName.trim().toLowerCase()) {
        return false;
      }
      if (s.qcType.trim().toLowerCase() !== selectedChart.qcType.trim().toLowerCase()) {
        return false;
      }
      if (selectedChart.method && s.method && s.method.trim().toLowerCase() !== selectedChart.method.trim().toLowerCase()) {
        return false;
      }
      if (selectedChart.instrumentId && s.instrumentId !== selectedChart.instrumentId) {
        return false;
      }
      return true;
    });
  }, [selectedChart, qcSamples]);

  const evaluated = useMemo(() => {
    if (!selectedChart) return null;
    return evaluateControlChartSeries(
      matchingSeries,
      selectedChart,
      selectedChart.approvalStatus === 'Approved'
    );
  }, [selectedChart, matchingSeries]);

  const handleCreateChart = async () => {
    if (!title.trim() || !parameterName.trim()) {
      setErrorMsg('Chart title and parameter name are required.');
      return;
    }
    const baselineSamples = qcSamples.filter(
      (s) =>
        s.parameterName.trim().toLowerCase() === parameterName.trim().toLowerCase() &&
        s.qcType.trim().toLowerCase() === qcType.trim().toLowerCase() &&
        (!instrumentId || s.instrumentId === instrumentId) &&
        s.analysisDate >= baselineStartDate &&
        s.analysisDate <= baselineEndDate
    );
    const vals = baselineSamples
      .map((s) => extractChartMetricValue(s, metricMode))
      .filter((v): v is number => v !== null);
    const stats = computeSampleMeanAndSd(vals);
    const minPts = settings.defaultChartRules.minBaselinePoints || 5;
    const eq = equipment.find((e) => e.id === instrumentId);
    const now = new Date().toISOString();

    const wMult = settings.defaultChartRules.warningSdMultiplier || 2;
    const aMult = settings.defaultChartRules.actionSdMultiplier || 3;
    const hasStats = stats.count >= minPts && stats.mean !== null && stats.sd !== null;

    const cfg: QcControlChartConfig = {
      id: `QCCC-${Date.now().toString(36).toUpperCase()}`,
      organizationId: DEFAULT_ORGANIZATION_ID,
      title: title.trim(),
      chartType,
      parameterName: parameterName.trim(),
      qcType,
      method: method.trim() || undefined,
      instrumentId: eq?.id,
      instrumentTag: eq?.tagNumber,
      unit: unit.trim() || (metricMode === 'measured' ? 'ppm' : '%'),
      metricMode,
      baselineStartDate,
      baselineEndDate,
      baselineQcSampleIds: baselineSamples.map((s) => s.id),
      baselineCount: stats.count,
      mean: hasStats ? roundNum(stats.mean!, 4) : undefined,
      sd: hasStats ? roundNum(stats.sd!, 4) : undefined,
      warningUpper: hasStats ? roundNum(stats.mean! + wMult * stats.sd!, 4) : undefined,
      warningLower: hasStats ? roundNum(stats.mean! - wMult * stats.sd!, 4) : undefined,
      actionUpper: hasStats ? roundNum(stats.mean! + aMult * stats.sd!, 4) : undefined,
      actionLower: hasStats ? roundNum(stats.mean! - aMult * stats.sd!, 4) : undefined,
      revision: 'Rev 1.0',
      approvalStatus: 'Draft',
      rules: { ...settings.defaultChartRules },
      notes: notes.trim() || undefined,
      createdBy: actor,
      createdAt: now,
      updatedBy: actor,
      updatedAt: now,
    };

    await saveQcControlChartConfig(cfg);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'qc_control_chart',
      entityId: cfg.id,
      entityLabel: `${cfg.title} (${cfg.chartType})`,
      action: 'CREATE_CONTROL_CHART',
      actor,
      newState: `Draft · n=${cfg.baselineCount}`,
      details: hasStats
        ? `Baseline Mean=${cfg.mean}, SD=${cfg.sd} from ${baselineStartDate} to ${baselineEndDate}`
        : `Insufficient baseline data (${stats.count}/${minPts}). Limits left unset.`,
    });
    setSelectedChartId(cfg.id);
    setModalOpen(false);
    setTitle('');
    setNotes('');
    setErrorMsg(null);
  };

  const handleApproveChart = async (cfg: QcControlChartConfig) => {
    if (!permissions.canApprove) return;
    if (cfg.mean === undefined || cfg.sd === undefined) return;
    const updated: QcControlChartConfig = {
      ...cfg,
      approvalStatus: 'Approved',
      approvedBy: actor,
      approvedAt: new Date().toISOString(),
      updatedBy: actor,
      updatedAt: new Date().toISOString(),
    };
    await saveQcControlChartConfig(updated);
    await appendLimsAuditLog({
      organizationId: DEFAULT_ORGANIZATION_ID,
      entityType: 'qc_control_chart',
      entityId: updated.id,
      entityLabel: updated.title,
      action: 'APPROVE_CONTROL_CHART',
      actor,
      previousState: cfg.approvalStatus,
      newState: 'Approved',
      details: `Approved limits Mean=${updated.mean}, SD=${updated.sd} (n=${updated.baselineCount}).`,
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-[#172033] dark:text-white">
            Statistical Control Charts (Levey-Jennings / Shewhart)
          </h3>
          <p className="text-xs text-[#718096]">
            Limits are established strictly from approved real QC datasets with configurable statistical rules. No synthetic values are generated.
          </p>
        </div>
        {permissions.canManageCriteria && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0d645d]"
          >
            <Plus className="h-3.5 w-3.5" /> New Control Chart
          </button>
        )}
      </div>

      {qcControlChartConfigs.length === 0 ? (
        <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-10 text-center space-y-2">
          <BarChart3 className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-semibold text-[#172033] dark:text-white">
            No Control Chart Configurations Yet
          </p>
          <p className="text-xs text-[#718096] max-w-md mx-auto">
            Create a Levey-Jennings or Shewhart chart linked to a real QC parameter and baseline period. If fewer than {settings.defaultChartRules.minBaselinePoints} data points exist, the chart will honestly display an insufficient-data notice.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
          {/* Chart Selector */}
          <div className="space-y-2">
            {qcControlChartConfigs.map((cfg) => {
              const active = selectedChart?.id === cfg.id;
              return (
                <button
                  key={cfg.id}
                  type="button"
                  onClick={() => setSelectedChartId(cfg.id)}
                  className={`w-full text-left rounded-xl border p-3 transition-colors ${
                    active
                      ? 'border-[#12B8A6] bg-[#12B8A6]/10'
                      : 'border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#172033] dark:text-white truncate">{cfg.title}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${cfg.approvalStatus === 'Approved' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                      {cfg.approvalStatus}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#718096] mt-0.5 truncate">
                    {cfg.chartType} · {cfg.parameterName} ({cfg.qcType})
                  </div>
                  <div className="text-[10px] font-mono text-[#718096] mt-1">
                    n={cfg.baselineCount} · Mean={cfg.mean ?? '-'} · SD={cfg.sd ?? '-'}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Chart Canvas & Rules */}
          {selectedChart && evaluated && (
            <div className="lg:col-span-3 rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h4 className="text-base font-bold text-[#172033] dark:text-white">
                    {selectedChart.title}
                  </h4>
                  <p className="text-[11px] text-[#718096]">
                    {selectedChart.chartType} · {selectedChart.parameterName} ({selectedChart.qcType}) · Metric: {selectedChart.metricMode} · Baseline: {selectedChart.baselineStartDate} to {selectedChart.baselineEndDate} (n={selectedChart.baselineCount}) · {selectedChart.revision}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {selectedChart.approvalStatus === 'Draft' && permissions.canApprove && selectedChart.mean !== undefined && (
                    <button
                      type="button"
                      onClick={() => handleApproveChart(selectedChart)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Approve Limits
                    </button>
                  )}
                  {permissions.canManageCriteria && (
                    <button
                      type="button"
                      onClick={() => deleteQcControlChartConfig(selectedChart.id)}
                      className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      title="Delete chart config"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Stat Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-[#E5EAF0] dark:border-slate-800 p-2.5">
                  <div className="text-[10px] text-[#718096]">Mean (CL)</div>
                  <div className="font-mono font-bold text-[#172033] dark:text-white">{evaluated.mean ?? '-'}</div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-slate-900/50 border border-[#E5EAF0] dark:border-slate-800 p-2.5">
                  <div className="text-[10px] text-[#718096]">Std Dev (SD)</div>
                  <div className="font-mono font-bold text-[#172033] dark:text-white">{evaluated.sd ?? '-'}</div>
                </div>
                <div className="rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 p-2.5">
                  <div className="text-[10px] text-amber-700 dark:text-amber-300">Warnings / Shifts</div>
                  <div className="font-mono font-bold text-amber-800 dark:text-amber-200">
                    {evaluated.warningCount} / {evaluated.shiftCount}
                  </div>
                </div>
                <div className="rounded-lg bg-sky-50/70 dark:bg-sky-950/20 border border-sky-200 dark:border-sky-800 p-2.5">
                  <div className="text-[10px] text-sky-700 dark:text-sky-300">Trends</div>
                  <div className="font-mono font-bold text-sky-800 dark:text-sky-200">{evaluated.trendCount}</div>
                </div>
                <div className="rounded-lg bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800 p-2.5">
                  <div className="text-[10px] text-rose-700 dark:text-rose-300">Out of Control</div>
                  <div className="font-mono font-bold text-rose-800 dark:text-rose-200">{evaluated.outOfControlCount}</div>
                </div>
              </div>

              {evaluated.insufficientData ? (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-6 text-center space-y-1.5">
                  <AlertTriangle className="mx-auto h-6 w-6 text-amber-600" />
                  <p className="text-xs font-bold text-amber-800 dark:text-amber-200">Insufficient Historical QC Data</p>
                  <p className="text-xs text-amber-700 dark:text-amber-300">{evaluated.message}</p>
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={evaluated.points} margin={{ top: 12, right: 20, bottom: 8, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                      <XAxis dataKey="analysisDate" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 10 }} domain={['auto', 'auto']} />
                      <Tooltip />
                      {evaluated.mean !== null && (
                        <ReferenceLine y={evaluated.mean} stroke="#0F766E" strokeWidth={1.5} label={{ value: 'Mean', fontSize: 10, fill: '#0F766E' }} />
                      )}
                      {evaluated.warningUpper !== null && (
                        <ReferenceLine y={evaluated.warningUpper} stroke="#E5A52B" strokeDasharray="4 4" label={{ value: '+2SD', fontSize: 9, fill: '#B45309' }} />
                      )}
                      {evaluated.warningLower !== null && (
                        <ReferenceLine y={evaluated.warningLower} stroke="#E5A52B" strokeDasharray="4 4" label={{ value: '-2SD', fontSize: 9, fill: '#B45309' }} />
                      )}
                      {evaluated.actionUpper !== null && (
                        <ReferenceLine y={evaluated.actionUpper} stroke="#E05252" strokeDasharray="2 2" label={{ value: '+3SD UCL', fontSize: 9, fill: '#DC2626' }} />
                      )}
                      {evaluated.actionLower !== null && (
                        <ReferenceLine y={evaluated.actionLower} stroke="#E05252" strokeDasharray="2 2" label={{ value: '-3SD LCL', fontSize: 9, fill: '#DC2626' }} />
                      )}
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke="#0F766E"
                        strokeWidth={2}
                        dot={(props: any) => {
                          const { cx, cy, payload } = props;
                          const color =
                            payload.severity === 'action'
                              ? '#E05252'
                              : payload.severity === 'warning' || payload.severity === 'shift' || payload.severity === 'trend'
                              ? '#E5A52B'
                              : '#0F766E';
                          return <circle key={payload.qcSampleId} cx={cx} cy={cy} r={4.5} fill={color} stroke="#fff" strokeWidth={1.5} />;
                        }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Flagged Points Table */}
              {evaluated.points.some((p) => p.flags.length > 0) && (
                <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 text-[#718096]">
                      <tr>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">QC ID</th>
                        <th className="px-3 py-2">Value</th>
                        <th className="px-3 py-2">Z-Score</th>
                        <th className="px-3 py-2">Rule Flags</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5EAF0] dark:divide-slate-800">
                      {evaluated.points
                        .filter((p) => p.flags.length > 0)
                        .map((p) => (
                          <tr key={p.qcSampleId}>
                            <td className="px-3 py-1.5 font-mono">{p.analysisDate}</td>
                            <td className="px-3 py-1.5 font-mono font-bold">{p.qcId}</td>
                            <td className="px-3 py-1.5 font-mono">{p.value}</td>
                            <td className="px-3 py-1.5 font-mono">{p.zScore ?? '-'}</td>
                            <td className="px-3 py-1.5 text-rose-700 dark:text-rose-300 font-medium">{p.flags.join(' · ')}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#718096]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0F766E]" />
                <span>
                  Enabled Rules:
                  {selectedChart.rules.enable2SdWarning ? ` ±${selectedChart.rules.warningSdMultiplier}SD Warn` : ''}
                  {selectedChart.rules.enable3SdAction ? ` · ±${selectedChart.rules.actionSdMultiplier}SD Action` : ''}
                  {selectedChart.rules.enableShiftRule ? ` · Shift(${selectedChart.rules.shiftConsecutiveCount})` : ''}
                  {selectedChart.rules.enableTrendRule ? ` · Trend(${selectedChart.rules.trendConsecutiveCount})` : ''}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Chart Config Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1629]/65 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E5EAF0] dark:border-slate-800 px-5 py-3.5">
              <h3 className="text-sm font-bold text-[#172033] dark:text-white">Configure Statistical Control Chart</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="rounded p-1 text-[#718096] hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              {errorMsg && (
                <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-rose-700">{errorMsg}</div>
              )}
              <div>
                <label className="block text-[11px] font-semibold text-[#718096] mb-1">Chart Title *</label>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. OIW Control Standard — LJ Chart" className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Chart Type</label>
                  <select value={chartType} onChange={(e) => setChartType(e.target.value as QcControlChartType)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                    <option value="Levey-Jennings">Levey-Jennings</option>
                    <option value="Shewhart">Shewhart</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Metric Tracked</label>
                  <select value={metricMode} onChange={(e) => setMetricMode(e.target.value as QcControlChartConfig['metricMode'])} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                    <option value="measured">Measured Value</option>
                    <option value="recovery">Recovery (%)</option>
                    <option value="rpd">Duplicate RPD (%)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Parameter Name *</label>
                  <input value={parameterName} onChange={(e) => setParameterName(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">QC Type</label>
                  <select value={qcType} onChange={(e) => setQcType(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                    {settings.qcTypes.map((t) => (
                      <option key={t.code} value={t.code}>{t.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Method (optional)</label>
                  <input value={method} onChange={(e) => setMethod(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Instrument (optional)</label>
                  <select value={instrumentId} onChange={(e) => setInstrumentId(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5">
                    <option value="">Any Instrument</option>
                    {equipment.map((eq) => (
                      <option key={eq.id} value={eq.id}>{eq.tagNumber} — {eq.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Baseline Start</label>
                  <input type="date" value={baselineStartDate} onChange={(e) => setBaselineStartDate(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#718096] mb-1">Baseline End</label>
                  <input type="date" value={baselineEndDate} onChange={(e) => setBaselineEndDate(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#718096] mb-1">Notes</label>
                <input value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5" />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#E5EAF0] dark:border-slate-800 px-5 py-3 text-xs">
              <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-[#E5EAF0] px-4 py-1.5 font-semibold">Cancel</button>
              <button type="button" onClick={handleCreateChart} className="rounded-lg bg-[#0F766E] px-4 py-1.5 font-semibold text-white hover:bg-[#0d645d]">Calculate &amp; Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
