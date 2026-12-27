import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  Cell,
} from 'recharts';
import { ActivityRecord, FollowUpRecord, Language } from '../../types';

interface TrendProps {
  activities: ActivityRecord[];
  language: Language;
}

export const ActivityTrendChart: React.FC<TrendProps> = ({ activities, language }) => {
  const byDate: Record<string, { date: string; total: number; completed: number }> = {};

  activities.forEach((act) => {
    const key = act.activityDate;
    if (!key) return;
    if (!byDate[key]) {
      byDate[key] = { date: key, total: 0, completed: 0 };
    }
    byDate[key].total += 1;
    if (act.status === 'Completed') byDate[key].completed += 1;
  });

  const data = Object.values(byDate)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      ...d,
      label: d.date.slice(5), // MM-DD
    }));

  if (data.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center text-xs text-[#718096] dark:text-slate-400">
        {language === 'id'
          ? 'Belum ada data tren aktivitas pada periode ini.'
          : 'No activity trend data in this period.'}
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -20, bottom: 4 }}>
          <defs>
            <linearGradient id="whTotalGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#12B8A6" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#12B8A6" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" opacity={0.18} vertical={false} />
          <XAxis
            dataKey="label"
            stroke="#718096"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: '#E5EAF0' }}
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
            labelFormatter={(_, payload) => payload?.[0]?.payload?.date || ''}
          />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }}
          />
          <Area
            type="monotone"
            dataKey="total"
            name={language === 'id' ? 'Total Aktivitas' : 'Total Activities'}
            stroke="#12B8A6"
            strokeWidth={2}
            fill="url(#whTotalGrad)"
          />
          <Area
            type="monotone"
            dataKey="completed"
            name={language === 'id' ? 'Selesai' : 'Completed'}
            stroke="#3986D8"
            strokeWidth={2}
            fill="transparent"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

interface PriorityProps {
  activities: ActivityRecord[];
  followUps: FollowUpRecord[];
  language: Language;
}

export const PriorityDistributionChart: React.FC<PriorityProps> = ({
  activities,
  followUps,
  language,
}) => {
  const counts: Record<'Critical' | 'High' | 'Medium' | 'Low', number> = {
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };

  activities.forEach((a) => {
    counts[a.priority] = (counts[a.priority] || 0) + 1;
  });
  followUps
    .filter((f) => f.status !== 'Completed' && f.status !== 'Cancelled')
    .forEach((f) => {
      counts[f.priority] = (counts[f.priority] || 0) + 1;
    });

  const data = [
    { name: 'Critical', value: counts.Critical, color: '#E05252' },
    { name: 'High', value: counts.High, color: '#E5A52B' },
    { name: 'Medium', value: counts.Medium, color: '#3986D8' },
    { name: 'Low', value: counts.Low, color: '#16A085' },
  ];

  const hasData = data.some((d) => d.value > 0);
  if (!hasData) {
    return (
      <div className="flex h-56 items-center justify-center text-xs text-[#718096] dark:text-slate-400">
        {language === 'id'
          ? 'Belum ada data distribusi prioritas.'
          : 'No priority distribution data yet.'}
      </div>
    );
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -20, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" opacity={0.18} vertical={false} />
          <XAxis
            dataKey="name"
            stroke="#718096"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: '#E5EAF0' }}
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
          />
          <Bar dataKey="value" name={language === 'id' ? 'Jumlah Item' : 'Items'} radius={[4, 4, 0, 0]} maxBarSize={42}>
            {data.map((entry, idx) => (
              <Cell key={idx} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

interface DeptProps {
  activities: ActivityRecord[];
  followUps: FollowUpRecord[];
  language: Language;
}

export const DepartmentPerformanceChart: React.FC<DeptProps> = ({
  activities,
  followUps,
  language,
}) => {
  const buckets: Record<string, { name: string; completed: number; active: number; total: number }> = {};

  const add = (rawName: string | undefined, completed: boolean) => {
    const clean = (rawName || '').trim() || (language === 'id' ? 'Lainnya' : 'Unassigned');
    if (!buckets[clean]) {
      buckets[clean] = { name: clean, completed: 0, active: 0, total: 0 };
    }
    buckets[clean].total += 1;
    if (completed) buckets[clean].completed += 1;
    else buckets[clean].active += 1;
  };

  activities.forEach((a) => {
    if (a.status === 'Cancelled') return;
    add(a.relatedPersonOrDept || a.location, a.status === 'Completed');
  });

  followUps.forEach((f) => {
    if (f.status === 'Cancelled') return;
    add(f.department || f.pic, f.status === 'Completed');
  });

  const data = Object.values(buckets)
    .sort((a, b) => b.total - a.total)
    .slice(0, 6)
    .map((b) => ({
      ...b,
      shortName: b.name.length > 16 ? `${b.name.slice(0, 14)}…` : b.name,
      rate: b.total > 0 ? Math.round((b.completed / b.total) * 100) : 0,
    }));

  if (data.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center text-xs text-[#718096] dark:text-slate-400">
        {language === 'id'
          ? 'Belum ada data departemen/area untuk dianalisis.'
          : 'No department or area data available yet.'}
      </div>
    );
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 10, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" opacity={0.18} horizontal={false} />
          <XAxis
            type="number"
            stroke="#718096"
            fontSize={11}
            tickLine={false}
            axisLine={{ stroke: '#E5EAF0' }}
            allowDecimals={false}
          />
          <YAxis
            type="category"
            dataKey="shortName"
            width={108}
            stroke="#718096"
            fontSize={11}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#10172A',
              borderColor: '#172238',
              borderRadius: '8px',
              fontSize: '12px',
              color: '#F8FAFC',
            }}
            labelFormatter={(_, payload) => {
              const p = payload?.[0]?.payload;
              return p ? `${p.name} (${p.rate}%)` : '';
            }}
          />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: '11px', paddingBottom: '6px' }}
          />
          <Bar
            dataKey="completed"
            stackId="a"
            name={language === 'id' ? 'Completed' : 'Completed'}
            fill="#16A085"
            maxBarSize={20}
          />
          <Bar
            dataKey="active"
            stackId="a"
            name={language === 'id' ? 'Open / Active' : 'Open / Active'}
            fill="#3986D8"
            radius={[0, 4, 4, 0]}
            maxBarSize={20}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
