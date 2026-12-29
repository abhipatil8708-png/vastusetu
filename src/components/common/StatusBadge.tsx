import React from 'react';

const STATUS_STYLES: Record<string, string> = {
  verified: 'bg-indiaGreen-50 text-indiaGreen-700 border-indiaGreen/30',
  approved: 'bg-indiaGreen-50 text-indiaGreen-700 border-indiaGreen/30',
  resolved: 'bg-indiaGreen-50 text-indiaGreen-700 border-indiaGreen/30',
  completed: 'bg-indiaGreen-50 text-indiaGreen-700 border-indiaGreen/30',
  active: 'bg-indiaGreen-50 text-indiaGreen-700 border-indiaGreen/30',
  assisted: 'bg-indiaGreen-50 text-indiaGreen-700 border-indiaGreen/30',
  returned: 'bg-indiaGreen-50 text-indiaGreen-700 border-indiaGreen/30',
  pending: 'bg-saffron-50 text-saffron-700 border-saffron/40',
  submitted: 'bg-navy-50 text-navy border-navy/20',
  under_review: 'bg-saffron-50 text-saffron-700 border-saffron/40',
  investigating: 'bg-amber-50 text-amber-800 border-amber-300',
  driver_responded: 'bg-blue-50 text-blue-800 border-blue-200',
  in_progress: 'bg-blue-50 text-blue-800 border-blue-200',
  accepted: 'bg-saffron-50 text-saffron-700 border-saffron/40',
  searching: 'bg-blue-50 text-blue-800 border-blue-200',
  driver_assigned: 'bg-saffron-50 text-saffron-700 border-saffron/40',
  driver_accepted: 'bg-saffron-50 text-saffron-700 border-saffron/40',
  driver_approaching: 'bg-blue-50 text-blue-800 border-blue-300',
  driver_arrived: 'bg-indiaGreen-50 text-indiaGreen-700 border-indiaGreen/40',
  trip_started: 'bg-blue-50 text-blue-900 border-blue-300',
  trip_completed: 'bg-indiaGreen-50 text-indiaGreen-700 border-indiaGreen/30',
  no_drivers_available: 'bg-slate-100 text-slate-700 border-slate-300',
  driver_rejected: 'bg-red-50 text-red-700 border-red-200',
  driver_cancelled: 'bg-red-50 text-red-700 border-red-200',
  passenger_cancelled: 'bg-slate-100 text-slate-700 border-slate-300',
  timed_out: 'bg-amber-50 text-amber-800 border-amber-300',
  passenger_no_show: 'bg-amber-50 text-amber-800 border-amber-300',
  interrupted: 'bg-red-50 text-red-800 border-red-300',
  waiting: 'bg-saffron-50 text-saffron-700 border-saffron/40',
  called: 'bg-indiaGreen-50 text-indiaGreen-700 border-indiaGreen/30',
  flagged_for_review: 'bg-amber-50 text-amber-800 border-amber-300',
  escalated_to_authority: 'bg-red-50 text-red-700 border-red-200',
  mismatch_flagged: 'bg-red-50 text-red-700 border-red-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  suspended: 'bg-red-50 text-red-700 border-red-200',
  urgent: 'bg-red-50 text-red-700 border-red-300',
  high: 'bg-orange-50 text-orange-800 border-orange-300',
  medium: 'bg-saffron-50 text-saffron-700 border-saffron/30',
  low: 'bg-slate-100 text-slate-700 border-slate-300',
  archived: 'bg-slate-100 text-slate-600 border-slate-300',
  draft: 'bg-slate-100 text-slate-700 border-slate-300',
  dismissed: 'bg-slate-100 text-slate-600 border-slate-300',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-300',
  open: 'bg-navy-50 text-navy border-navy/20',
  matched: 'bg-blue-50 text-blue-800 border-blue-200',
  closed: 'bg-slate-100 text-slate-600 border-slate-300',
  revoked: 'bg-red-100 text-red-800 border-red-300',
  expired: 'bg-amber-100 text-amber-900 border-amber-300',
  passed: 'bg-indiaGreen-50 text-indiaGreen-700 border-indiaGreen/30',
  warning: 'bg-amber-50 text-amber-800 border-amber-300',
  failed: 'bg-red-50 text-red-700 border-red-300',
  notice: 'bg-orange-50 text-orange-800 border-orange-300',
  appealed: 'bg-blue-50 text-blue-800 border-blue-300',
  critical: 'bg-red-100 text-red-900 border-red-400',
};

export const StatusBadge: React.FC<{ status: string; label?: string; className?: string }> = ({
  status,
  label,
  className = '',
}) => {
  const key = status.toLowerCase();
  const styles = STATUS_STYLES[key] || 'bg-slate-100 text-slate-700 border-slate-200';
  const display = label || status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${styles} ${className}`}
    >
      {display}
    </span>
  );
};
