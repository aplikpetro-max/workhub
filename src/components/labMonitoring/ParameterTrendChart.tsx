import React from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { LabMonitoringRecord, Language } from '../../types';

interface ParameterTrendChartProps {
  records: LabMonitoringRecord[];
  parameterName: string;
  language: Language;
}

export const ParameterTrendChart: React.FC<ParameterTrendChartProps> = ({
  records,
  parameterName,
  language,
}) => {
  // Filter for the selected parameter and sort chronologically
  const parameterRecords = records
    .filter((r) => r.parameterName === parameterName)
    .sort((a, b) => `${a.sampleDate}T${a.sampleTime}`.localeCompare(`${b.sampleDate}T${b.sampleTime}`));

  if (parameterRecords.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-xs text-slate-400">
        {language === 'id'
          ? `Belum ada tren data untuk parameter "${parameterName}".`
          : `No data points for parameter "${parameterName}".`}
      </div>
    );
  }

  const chartData = parameterRecords.map((r) => ({
    label: `${r.sampleDate.slice(5)} ${r.sampleTime}`,
    unitOrWell: r.wellOrUnit,
    value: r.value,
    unit: r.unit,
    status: r.status,
    minSpec: r.minSpec,
    maxSpec: r.maxSpec,
  }));

  const maxSpec = parameterRecords[0]?.maxSpec;
  const unit = parameterRecords[0]?.unit || '';

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={chartData} margin={{ top: 10, right: 15, left: -20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} vertical={false} />
          <XAxis
            dataKey="label"
            stroke="#94a3b8"
            fontSize={10}
            tickLine={false}
          />
          <YAxis
            stroke="#94a3b8"
            fontSize={10}
            tickLine={false}
            unit={unit ? ` ${unit}` : ''}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#0f172a',
              borderColor: '#334155',
              borderRadius: '8px',
              fontSize: '11px',
              color: '#f8fafc',
            }}
          />
          {maxSpec !== undefined && (
            <ReferenceLine
              y={maxSpec}
              stroke="#ef4444"
              strokeDasharray="4 4"
              label={{
                value: `Max Spec (${maxSpec} ${unit})`,
                fill: '#ef4444',
                fontSize: 10,
                position: 'top',
              }}
            />
          )}
          <Line
            type="monotone"
            dataKey="value"
            name={parameterName}
            stroke="#14b8a6"
            strokeWidth={2.5}
            dot={{ r: 4, fill: '#14b8a6' }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
