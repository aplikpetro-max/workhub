import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { ActivityRecord, Language } from '../../types';

interface ActivityChartProps {
  activities: ActivityRecord[];
  language: Language;
}

export const ActivityChart: React.FC<ActivityChartProps> = ({ activities, language }) => {
  const categoryCounts: Record<string, { completed: number; ongoing: number; total: number }> = {};

  activities.forEach((act) => {
    const cat = act.category || 'Other';
    if (!categoryCounts[cat]) {
      categoryCounts[cat] = { completed: 0, ongoing: 0, total: 0 };
    }
    categoryCounts[cat].total += 1;
    if (act.status === 'Completed') {
      categoryCounts[cat].completed += 1;
    } else if (act.status === 'In Progress' || act.status === 'Scheduled') {
      categoryCounts[cat].ongoing += 1;
    }
  });

  const chartData = Object.keys(categoryCounts)
    .map((cat) => ({
      category: cat.length > 16 ? `${cat.substring(0, 14)}…` : cat,
      fullCategory: cat,
      completed: categoryCounts[cat].completed,
      ongoing: categoryCounts[cat].ongoing,
      total: categoryCounts[cat].total,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  if (chartData.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center text-xs text-[#718096] dark:text-slate-400">
        {language === 'id'
          ? 'Belum ada data aktivitas untuk rentang tanggal ini.'
          : 'No activity data for this date range.'}
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" opacity={0.18} vertical={false} />
          <XAxis
            dataKey="category"
            stroke="#718096"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: '#E5EAF0' }}
            interval={0}
            angle={-15}
            textAnchor="end"
          />
          <YAxis
            stroke="#718096"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#10172A',
              borderColor: '#172238',
              borderRadius: '8px',
              fontSize: '12px',
              color: '#F8FAFC',
            }}
            labelFormatter={(_, payload) =>
              payload?.[0]?.payload?.fullCategory || ''
            }
          />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }}
          />
          <Bar
            dataKey="completed"
            name={language === 'id' ? 'Completed' : 'Completed'}
            fill="#12B8A6"
            radius={[4, 4, 0, 0]}
            maxBarSize={32}
          />
          <Bar
            dataKey="ongoing"
            name={language === 'id' ? 'In Progress' : 'In Progress'}
            fill="#3986D8"
            radius={[4, 4, 0, 0]}
            maxBarSize={32}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
