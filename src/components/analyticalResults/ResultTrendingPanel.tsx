import React, { useMemo, useState } from 'react';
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
import { TrendingUp } from 'lucide-react';
import { FlattenedAnalyticalResult } from './analyticalHelpers';

interface ResultTrendingPanelProps {
  results: readonly FlattenedAnalyticalResult[];
}

export const ResultTrendingPanel: React.FC<ResultTrendingPanelProps> = ({ results }) => {
  const numericParams = useMemo(() => {
    const set = new Set<string>();
    for (const r of results) {
      if (r.numericValue !== null) set.add(r.parameterName);
    }
    return Array.from(set).sort();
  }, [results]);

  const [selectedParam, setSelectedParam] = useState<string>(() => numericParams[0] || '');
  const [sampleTypeFilter, setSampleTypeFilter] = useState('ALL');
  const [pointFilter, setPointFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const activeParam = numericParams.includes(selectedParam)
    ? selectedParam
    : numericParams[0] || '';

  const sampleTypes = useMemo(() => {
    const set = new Set<string>();
    results.forEach((r) => set.add(String(r.sampleType)));
    return Array.from(set).sort();
  }, [results]);

  const samplingPoints = useMemo(() => {
    const set = new Set<string>();
    results
      .filter((r) => !activeParam || r.parameterName === activeParam)
      .forEach((r) => set.add(r.samplingPoint));
    return Array.from(set).sort();
  }, [results, activeParam]);

  const trendSeries = useMemo(() => {
    return results
      .filter((r) => {
        if (r.numericValue === null) return false;
        if (r.parameterName !== activeParam) return false;
        if (sampleTypeFilter !== 'ALL' && String(r.sampleType) !== sampleTypeFilter) return false;
        if (pointFilter !== 'ALL' && r.samplingPoint !== pointFilter) return false;
        if (startDate && r.testDate < startDate) return false;
        if (endDate && r.testDate > endDate) return false;
        return true;
      })
      .sort((a, b) =>
        `${a.testDate}T${a.testTime}`.localeCompare(`${b.testDate}T${b.testTime}`)
      )
      .map((r) => ({
        dateLabel: r.testDate,
        value: r.numericValue as number,
        unit: r.unit,
        sampleId: r.sampleId,
        samplingPoint: r.samplingPoint,
        evaluation: r.evaluation,
        minLimit: r.matchedRule?.minLimit ?? r.param.minSpec,
        maxLimit: r.matchedRule?.maxLimit ?? r.param.maxSpec,
      }));
  }, [results, activeParam, sampleTypeFilter, pointFilter, startDate, endDate]);

  const refLimits = useMemo(() => {
    const firstWithMin = trendSeries.find((d) => d.minLimit !== undefined)?.minLimit;
    const firstWithMax = trendSeries.find((d) => d.maxLimit !== undefined)?.maxLimit;
    return { min: firstWithMin, max: firstWithMax };
  }, [trendSeries]);

  const stats = useMemo(() => {
    if (trendSeries.length === 0) return null;
    const vals = trendSeries.map((d) => d.value);
    const sum = vals.reduce((a, b) => a + b, 0);
    const oos = trendSeries.filter((d) => d.evaluation === 'FAIL').length;
    const warn = trendSeries.filter((d) => d.evaluation === 'WARNING').length;
    return {
      count: vals.length,
      min: Math.min(...vals),
      max: Math.max(...vals),
      avg: sum / vals.length,
      latest: vals[vals.length - 1],
      oos,
      warn,
    };
  }, [trendSeries]);

  const unit = trendSeries[0]?.unit || '';

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-3.5 flex flex-wrap items-center gap-2.5">
        <select
          value={activeParam}
          onChange={(e) => setSelectedParam(e.target.value)}
          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-[#172033] dark:text-white"
        >
          {numericParams.length === 0 ? (
            <option value="">No numeric parameters</option>
          ) : (
            numericParams.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))
          )}
        </select>

        <select
          value={sampleTypeFilter}
          onChange={(e) => setSampleTypeFilter(e.target.value)}
          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1.5 text-xs"
        >
          <option value="ALL">All Sample Types</option>
          {sampleTypes.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={pointFilter}
          onChange={(e) => setPointFilter(e.target.value)}
          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1.5 text-xs max-w-[200px]"
        >
          <option value="ALL">All Sampling Points</option>
          {samplingPoints.map((pt) => (
            <option key={pt} value={pt}>
              {pt}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1.5 text-xs"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="rounded-lg border border-[#E5EAF0] dark:border-slate-700 bg-[#F5F7FA] dark:bg-slate-900 px-2.5 py-1.5 text-xs"
        />
      </div>

      <div className="rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#12B8A6]" />
            <h3 className="text-sm font-bold text-[#172033] dark:text-white">
              {activeParam || 'Parameter Trend'} {unit ? `(${unit})` : ''}
            </h3>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[#718096]">
            {refLimits.min !== undefined && <span>Min Limit: {refLimits.min}</span>}
            {refLimits.max !== undefined && <span>Max Limit: {refLimits.max}</span>}
            <span>{trendSeries.length} live data point(s)</span>
          </div>
        </div>

        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mb-4">
            <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-900/50 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase text-[#718096]">Latest</div>
              <div className="font-mono text-sm font-bold text-[#172033] dark:text-white">
                {stats.latest.toFixed(2)} {unit}
              </div>
            </div>
            <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-900/50 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase text-[#718096]">Average</div>
              <div className="font-mono text-sm font-bold text-[#172033] dark:text-white">
                {stats.avg.toFixed(2)} {unit}
              </div>
            </div>
            <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-900/50 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase text-[#718096]">Min / Max</div>
              <div className="font-mono text-sm font-bold text-[#172033] dark:text-white">
                {stats.min.toFixed(2)} / {stats.max.toFixed(2)}
              </div>
            </div>
            <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-900/50 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase text-[#718096]">Out of Spec</div>
              <div className="font-mono text-sm font-bold text-[#E05252]">{stats.oos}</div>
            </div>
            <div className="rounded-lg border border-[#E5EAF0] dark:border-slate-800 bg-[#F5F7FA]/70 dark:bg-slate-900/50 px-3 py-2">
              <div className="text-[10px] font-semibold uppercase text-[#718096]">Warnings</div>
              <div className="font-mono text-sm font-bold text-[#E5A52B]">{stats.warn}</div>
            </div>
          </div>
        )}

        {trendSeries.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-xs text-[#718096]">
            No actual numeric results match the selected filters.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendSeries} margin={{ top: 12, right: 20, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" />
                <XAxis dataKey="dateLabel" tick={{ fontSize: 11, fill: '#718096' }} />
                <YAxis tick={{ fontSize: 11, fill: '#718096' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E5EAF0',
                    fontSize: '12px',
                  }}
                />
                {refLimits.min !== undefined && (
                  <ReferenceLine
                    y={refLimits.min}
                    stroke="#E5A52B"
                    strokeDasharray="4 4"
                    label={{ value: `Min ${refLimits.min}`, fill: '#E5A52B', fontSize: 10 }}
                  />
                )}
                {refLimits.max !== undefined && (
                  <ReferenceLine
                    y={refLimits.max}
                    stroke="#E05252"
                    strokeDasharray="4 4"
                    label={{ value: `Max ${refLimits.max}`, fill: '#E05252', fontSize: 10 }}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="value"
                  stroke="#12B8A6"
                  strokeWidth={2}
                  dot={(props) => {
                    const { cx, cy, payload, index } = props;
                    if (cx === undefined || cy === undefined) return <g key={index} />;
                    const isFail = payload?.evaluation === 'FAIL';
                    const isWarn = payload?.evaluation === 'WARNING';
                    return (
                      <circle
                        key={index}
                        cx={cx}
                        cy={cy}
                        r={isFail ? 5.5 : 4}
                        fill={isFail ? '#E05252' : isWarn ? '#E5A52B' : '#12B8A6'}
                        stroke="#ffffff"
                        strokeWidth={1.5}
                      />
                    );
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
