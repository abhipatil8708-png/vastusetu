import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export const PageHeader: React.FC<{
  title: string;
  description?: string;
  badge?: string;
  breadcrumbs?: BreadcrumbItem[];
  actions?: React.ReactNode;
}> = ({ title, description, badge, breadcrumbs, actions }) => (
  <div className="bg-white rounded-lg border border-slate-200/90 shadow-card p-5 border-l-4 border-l-navy animate-fade-in">
    {breadcrumbs && breadcrumbs.length > 0 && (
      <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1 text-xs text-slate-500">
        {breadcrumbs.map((bc, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
            {bc.to ? (
              <Link to={bc.to} className="hover:text-navy font-medium hover:underline">
                {bc.label}
              </Link>
            ) : (
              <span className="font-semibold text-navy">{bc.label}</span>
            )}
          </React.Fragment>
        ))}
      </nav>
    )}
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl sm:text-2xl font-bold text-navy tracking-tight">{title}</h2>
          {badge && (
            <span className="rounded-full bg-saffron-50 border border-saffron/40 px-2.5 py-0.5 text-[11px] font-bold text-saffron-700">
              {badge}
            </span>
          )}
        </div>
        {description && <p className="text-sm text-slate-600 mt-1">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  </div>
);
