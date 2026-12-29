import React from 'react';
import type { LucideIcon } from 'lucide-react';

export const EmptyState: React.FC<{
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon: Icon, title, description, action }) => (
  <div className="vs-card flex flex-col items-center justify-center px-6 py-12 text-center">
    <div className="rounded-full bg-slate-100 p-3 text-slate-500 mb-3">
      <Icon className="h-6 w-6" aria-hidden="true" />
    </div>
    <h3 className="text-base font-semibold text-navy">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-slate-600">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
