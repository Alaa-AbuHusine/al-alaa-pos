import React from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  variant?: 'blue' | 'emerald' | 'amber' | 'purple' | 'slate';
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  variant = 'blue',
}) => {
  const variantStyles = {
    blue: 'bg-blue-50/50 border-blue-200 text-blue-900 icon-bg-blue-500',
    emerald: 'bg-emerald-50/50 border-emerald-200 text-emerald-900 icon-bg-emerald-500',
    amber: 'bg-amber-50/50 border-amber-200 text-amber-900 icon-bg-amber-500',
    purple: 'bg-purple-50/50 border-purple-200 text-purple-900 icon-bg-purple-500',
    slate: 'bg-slate-50 border-slate-200 text-slate-900 icon-bg-slate-500',
  };

  const iconBgStyles = {
    blue: 'bg-blue-600 text-white',
    emerald: 'bg-emerald-600 text-white',
    amber: 'bg-amber-500 text-white',
    purple: 'bg-purple-600 text-white',
    slate: 'bg-slate-700 text-white',
  };

  return (
    <div className={`p-5 rounded-2xl border bg-white shadow-xs flex items-center justify-between gap-4 transition-all hover:shadow-md ${variantStyles[variant]}`}>
      <div className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-slate-500">{title}</span>
        <span className="text-2xl font-black text-slate-900 tracking-tight">{value}</span>
        {subtitle && <span className="text-xs text-slate-400 font-medium">{subtitle}</span>}
      </div>
      <div className={`p-3.5 rounded-xl ${iconBgStyles[variant]} shadow-xs shrink-0`}>
        {icon}
      </div>
    </div>
  );
};
