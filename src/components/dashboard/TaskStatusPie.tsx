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
import { getEffectiveFollowUpStatus } from '../../utils/operations';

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
    Cancelled: 0,
  };

  followUps.forEach((fu) => {
    const eff = getEffectiveFollowUpStatus(fu);
    counts[eff] = (counts[eff] || 0) + 1;
  });

  const rawData = [
    {
      name: language === 'id' ? 'Completed' : 'Completed',
      value: counts.Completed,
      color: '#16A085',
    },
    {
      name: language === 'id' ? 'In Progress' : 'In Progress',
      value: counts['In Progress'],
      color: '#3986D8',
    },
    {
      name: language === 'id' ? 'Not Started' : 'Not Started',
      value: counts.Open,
      color: '#64748B',
    },
    {
      name: language === 'id' ? 'Pending' : 'Pending',
      value: counts.Pending,
      color: '#E5A52B',
    },
    {
      name: language === 'id' ? 'Overdue' : 'Overdue',
      value: counts.Overdue,
      color: '#E05252',
    },
    {
      name: language === 'id' ? 'Cancelled' : 'Cancelled',
      value: counts.Cancelled,
      color: '#CBD5E1',
    },
  ];

  const data = rawData.filter((d) => d.value > 0);

  if (data.length === 0) {
    return (
      <div className="flex h-60 items-center justify-center text-xs text-[#718096] dark:text-slate-400">
        {language === 'id'
          ? 'Belum ada data Action Tracker.'
          : 'No Action Tracker records found.'}
      </div>
    );
  }

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="46%"
            innerRadius={52}
            outerRadius={76}
            paddingAngle={2}
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} stroke="transparent" />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: '#10172A',
              borderColor: '#172238',
              borderRadius: '8px',
              fontSize: '12px',
              color: '#F8FAFC',
            }}
          />
          <Legend
            verticalAlign="bottom"
            align="center"
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: '11px', paddingTop: '6px' }}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};
