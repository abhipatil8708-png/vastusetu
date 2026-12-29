import React from 'react';
import { Link } from 'react-router-dom';
import { Navigation, AlertTriangle, XCircle, Radio } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export const AdminActiveBookingsPage: React.FC = () => {
  const { trips, liveTripStates } = useApp();

  const active = trips.filter((t) =>
    ['requested', 'accepted', 'in_progress'].includes(t.status)
  );
  const deviations = trips.filter(
    (t) =>
      t.routeDeviationDetected ||
      liveTripStates[t.id]?.deviationStatus === 'deviated' ||
      (liveTripStates[t.id]?.rerouteCount ?? 0) > 0
  );
  const cancelled = trips.filter((t) => t.status === 'cancelled');

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Active Bookings, Delays & Route Events"
        description="Monitor authorized active trips, objective route deviation logs, and cancellation analytics."
        breadcrumbs={[{ label: 'Authority', to: '/admin' }, { label: 'Active Bookings' }]}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Active Bookings" value={active.length} icon={Navigation} accent="navy" />
        <StatCard label="Route Deviation Events" value={deviations.length} icon={AlertTriangle} accent="saffron" />
        <StatCard label="Cancellations / Timeouts" value={cancelled.length} icon={XCircle} accent="red" />
      </div>

      <div className="vs-card overflow-x-auto">
        <div className="px-5 py-3 bg-slate-50 border-b font-bold text-navy text-sm">
          Booking &amp; Trip Ledger ({trips.length})
        </div>
        <table className="vs-table">
          <thead>
            <tr>
              <th>Ref #</th>
              <th>Passenger / Route</th>
              <th>Driver / Plate</th>
              <th>Fare (Est / Final)</th>
              <th>Lifecycle State</th>
              <th>Deviation</th>
              <th>Created</th>
              <th className="text-right">Monitor</th>
            </tr>
          </thead>
          <tbody>
            {trips.map((tr) => {
              const live = liveTripStates[tr.id];
              const hasDev = tr.routeDeviationDetected || live?.deviationStatus === 'deviated';
              return (
                <tr key={tr.id}>
                  <td className="font-mono font-bold text-navy">{tr.referenceCode}</td>
                  <td>
                    <p className="font-semibold text-navy text-xs">{tr.passengerName}</p>
                    <p className="text-[11px] text-slate-500">{tr.pickupName} → {tr.destinationName}</p>
                  </td>
                  <td className="text-xs">
                    {tr.driverName || '—'}
                    <br />
                    <span className="font-mono text-slate-500">{tr.vehicleRegistration || ''}</span>
                  </td>
                  <td className="text-xs font-semibold tabular-nums">
                    {formatCurrency(tr.estimatedFare)} / {tr.finalFarePaid ? formatCurrency(tr.finalFarePaid) : '—'}
                  </td>
                  <td><StatusBadge status={tr.bookingState || tr.status} /></td>
                  <td>
                    {hasDev ? (
                      <span className="rounded bg-red-50 border border-red-200 px-2 py-0.5 text-[10px] font-bold text-red-700">
                        Review Flag
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">Normal</span>
                    )}
                  </td>
                  <td className="text-xs text-slate-500 whitespace-nowrap">{formatDateTime(tr.createdAt)}</td>
                  <td className="text-right">
                    <Link to={`/admin/tracking/${tr.id}`} className="vs-btn-outline text-xs py-1 px-2.5">
                      <Radio className="h-3.5 w-3.5" /> View
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
