import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from 'recharts';
import { FollowUpRecord, Language } from '../../types';

interface TaskStatusPieProps {
  followUps: FollowUpRecord[];
  language: Language;
}

export const TaskStatusPie: React.FC<TaskStatusPieProps> = ({ followUps, language }) => {
  const counts = {
    Completed: 0,
    'In Progress': 0,
    Open: 0,
    Pending: 0,
    Overdue: 0,
  };

  followUps.forEach((fu) => {
    if (fu.status === 'Completed') counts.Completed += 1;
    else if (fu.status === 'Overdue') counts.Overdue += 1;
    else if (fu.status === 'In Progress') counts['In Progress'] += 1;
    else if (fu.status === 'Pending') counts.Pending += 1;
    else if (fu.status === 'Open') counts.Open += 1;
  });

  const rawData = [
    { name: language === 'id' ? 'Selesai' : 'Completed', value: counts.Completed, color: '#10b981' },
    { name: language === 'id' ? 'Berjalan' : 'In Progress', value: counts['In Progress'], color: '#0d9488' },
    { name: language === 'id' ? 'Terbuka' : 'Open', value: counts.Open, color: '#64748b' },
    { name: language === 'id' ? 'Tertunda' : 'Pending', value: counts.Pending, color: '#f59e0b' },
    { name: language === 'id' ? 'Terlambat' : 'Overdue', value: counts.Overdue, color: '#ef4444' },
  ];

  const data = rawData.filter((d) => d.value > 0);

  if (data.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center text-xs text-slate-400">
        {language === 'id' ? 'Tidak ada data tindak lanjut.' : 'No follow-up records found.'}
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={75}
            paddingAngle={3}
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} stroke="transparent" />
            ))}
          </Pie>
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
            verticalAlign="bottom"
            align="center"
            wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};
