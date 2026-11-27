import React from 'react';

interface KPICardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'neutral' | 'teal' | 'emerald' | 'amber' | 'rose';
  onClick?: () => void;
}

export const KPICard: React.FC<KPICardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'neutral',
  onClick,
}) => {
  const toneClasses = {
    neutral: 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900',
    teal: 'border-teal-500/20 bg-teal-50/20 dark:bg-teal-950/20',
    emerald: 'border-emerald-500/20 bg-emerald-50/20 dark:bg-emerald-950/20',
    amber: 'border-amber-500/20 bg-amber-50/20 dark:bg-amber-950/20',
    rose: 'border-rose-500/20 bg-rose-50/20 dark:bg-rose-950/20',
  };

  const iconClasses = {
    neutral: 'text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800',
    teal: 'text-teal-600 dark:text-teal-400 bg-teal-100/50 dark:bg-teal-900/40',
    emerald: 'text-emerald-600 dark:text-emerald-400 bg-emerald-100/50 dark:bg-emerald-900/40',
    amber: 'text-amber-600 dark:text-amber-400 bg-amber-100/50 dark:bg-amber-900/40',
    rose: 'text-rose-600 dark:text-rose-400 bg-rose-100/50 dark:bg-rose-900/40',
  };

  return (
    <div
      onClick={onClick}
      className={`rounded-xl border p-4.5 transition-all ${toneClasses[tone]} ${
        onClick ? 'cursor-pointer hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-sm' : ''
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
          {title}
        </span>
        <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconClasses[tone]}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white font-mono tabular-nums">
          {value}
        </span>
      </div>
      {subtitle && (
        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
          {subtitle}
        </p>
      )}
    </div>
  );
};
