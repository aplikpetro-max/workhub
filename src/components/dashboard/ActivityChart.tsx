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
  // Aggregate activities by category
  const categoryCounts: Record<string, { completed: number; ongoing: number; total: number }> = {};

  activities.forEach((act) => {
    const cat = act.category;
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
      category: cat.length > 18 ? `${cat.substring(0, 16)}…` : cat,
      fullCategory: cat,
      completed: categoryCounts[cat].completed,
      ongoing: categoryCounts[cat].ongoing,
      total: categoryCounts[cat].total,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  if (chartData.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-400">
        {language === 'id' ? 'Belum ada data aktivitas untuk rentang tanggal ini.' : 'No activity data for this date range.'}
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} vertical={false} />
          <XAxis
            dataKey="category"
            stroke="#94a3b8"
            fontSize={11}
            tickLine={false}
            interval={0}
            angle={-15}
            textAnchor="end"
          />
          <YAxis
            stroke="#94a3b8"
            fontSize={11}
            tickLine={false}
            allowDecimals={false}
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
          <Legend
            verticalAlign="top"
            align="right"
            wrapperStyle={{ fontSize: '11px', paddingBottom: '10px' }}
          />
          <Bar
            dataKey="completed"
            name={language === 'id' ? 'Selesai (Completed)' : 'Completed'}
            fill="#0d9488"
            radius={[4, 4, 0, 0]}
          />
          <Bar
            dataKey="ongoing"
            name={language === 'id' ? 'Berjalan (In Progress)' : 'In Progress'}
            fill="#3b82f6"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
