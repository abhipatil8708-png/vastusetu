import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  subtext?: string;
  accent?: 'navy' | 'saffron' | 'green' | 'red';
}

const ACCENT_MAP = {
  navy: { border: 'border-l-navy', iconBg: 'bg-navy-50 text-navy' },
  saffron: { border: 'border-l-saffron', iconBg: 'bg-saffron-50 text-saffron-700' },
  green: { border: 'border-l-indiaGreen', iconBg: 'bg-indiaGreen-50 text-indiaGreen-700' },
  red: { border: 'border-l-red-600', iconBg: 'bg-red-50 text-red-700' },
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  icon: Icon,
  subtext,
  accent = 'navy',
}) => {
  const a = ACCENT_MAP[accent];
  return (
    <div className={`vs-card border-l-4 ${a.border} p-4 flex items-start justify-between gap-3`}>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <p className="mt-1 text-2xl font-bold text-navy tabular-nums">{value}</p>
        {subtext && <p className="mt-1 text-xs text-slate-500">{subtext}</p>}
      </div>
      <div className={`rounded-md p-2.5 shrink-0 ${a.iconBg}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
    </div>
  );
};
