import React from 'react';

interface KPICardProps {
  title: string;
  value: number | string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'neutral' | 'teal' | 'emerald' | 'info' | 'amber' | 'rose';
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
  const iconClasses = {
    neutral: 'text-[#718096] bg-[#F5F7FA] dark:bg-slate-800 dark:text-slate-300',
    teal: 'text-[#12B8A6] bg-[#12B8A6]/10',
    emerald: 'text-[#16A085] bg-[#16A085]/10',
    info: 'text-[#3986D8] bg-[#3986D8]/10',
    amber: 'text-[#E5A52B] bg-[#E5A52B]/12',
    rose: 'text-[#E05252] bg-[#E05252]/10',
  };

  const valueClasses = {
    neutral: 'text-[#172033] dark:text-white',
    teal: 'text-[#172033] dark:text-white',
    emerald: 'text-[#16A085] dark:text-emerald-400',
    info: 'text-[#3986D8] dark:text-sky-400',
    amber: 'text-[#b7791f] dark:text-amber-400',
    rose: 'text-[#E05252] dark:text-rose-400',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full text-left rounded-xl border border-[#E5EAF0] dark:border-slate-800 bg-white dark:bg-[#11192C] p-4 transition-colors ${
        onClick
          ? 'cursor-pointer hover:border-[#12B8A6]/50 dark:hover:border-[#12B8A6]/40'
          : 'cursor-default'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-[#718096] dark:text-slate-400 leading-snug">
          {title}
        </span>
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${iconClasses[tone]}`}
        >
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-2.5 flex items-baseline gap-2">
        <span
          className={`text-[26px] font-bold leading-none tracking-tight font-mono tabular-nums ${valueClasses[tone]}`}
        >
          {value}
        </span>
      </div>
      {subtitle && (
        <p className="mt-1.5 text-[11px] text-[#718096] dark:text-slate-400 truncate">
          {subtitle}
        </p>
      )}
    </button>
  );
};
