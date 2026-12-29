import React from 'react';
import { Link } from 'react-router-dom';
import { Navigation, Ticket, Radio, Play } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export const DriverTripsPage: React.FC = () => {
  const { currentUser, drivers, trips, autoStands, queueTokens, acceptRideRequest, completeActiveTrip, issueQueueToken, updateQueueTokenStatus } = useApp();
  const driver = drivers.find((d) => d.profileId === currentUser?.id);
  const myTrips = driver ? trips.filter((t) => t.driverId === driver.id) : [];
  const myTokens = driver ? queueTokens.filter((t) => t.driverId === driver.id) : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
          <Navigation className="h-6 w-6 text-saffron-600" />
          <span>Trip Management &amp; Auto Stand Queue</span>
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">Manage active trips and take digital stand queue tokens.</p>
      </div>

      {driver && driver.verificationStatus === 'verified' && (
        <div className="vs-card p-5 space-y-3">
          <h3 className="font-bold text-navy text-sm">Join Participating Stand Queue</h3>
          <div className="flex flex-wrap gap-2">
            {autoStands.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() =>
                  issueQueueToken({
                    standId: st.id,
                    queueType: 'driver_stand',
                    driverId: driver.id,
                  })
                }
                className="vs-btn-outline text-xs"
              >
                <Ticket className="h-3.5 w-3.5 text-saffron-600" /> Token: {st.nameEn}
              </button>
            ))}
          </div>
          {myTokens.length > 0 && (
            <div className="pt-2 space-y-2">
              {myTokens.map((tk) => (
                <div key={tk.id} className="rounded bg-slate-50 border p-3 flex items-center justify-between text-xs">
                  <span>
                    <strong className="font-mono text-navy">{tk.tokenNumber}</strong> — {tk.standName} ({formatDateTime(tk.issuedAt)})
                  </span>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={tk.status} />
                    {tk.status === 'waiting' && (
                      <button type="button" onClick={() => updateQueueTokenStatus(tk.id, 'completed')} className="underline text-indiaGreen-700 font-semibold">
                        Complete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="vs-card overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 font-bold text-navy">
          Assigned &amp; Past Trips ({myTrips.length})
        </div>
        <div className="divide-y divide-slate-200">
          {myTrips.map((tr) => (
            <div key={tr.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-navy">{tr.pickupName} → {tr.destinationName}</p>
                <p className="text-xs text-slate-500">
                  {tr.referenceCode} • Passenger: {tr.passengerName} • {tr.distanceKm} km
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="font-bold text-navy">{formatCurrency(tr.finalFarePaid ?? tr.estimatedFare)}</span>
                <StatusBadge status={tr.status} />
                {tr.status === 'requested' && driver && (
                  <button
                    type="button"
                    onClick={() => acceptRideRequest(tr.id, driver.id)}
                    className="vs-btn-saffron text-xs py-1.5 px-3"
                  >
                    Accept Booking
                  </button>
                )}
                {tr.status === 'accepted' && (
                  <Link to={`/driver/active-trip/${tr.id}`} className="vs-btn-green text-xs py-1.5 px-3">
                    <Play className="h-3.5 w-3.5" /> Start Trip (GPS)
                  </Link>
                )}
                {tr.status === 'in_progress' && (
                  <>
                    <Link to={`/driver/active-trip/${tr.id}`} className="vs-btn-primary text-xs py-1.5 px-3">
                      <Radio className="h-3.5 w-3.5" /> Live Navigation
                    </Link>
                    <button
                      type="button"
                      onClick={() => completeActiveTrip(tr.id, tr.estimatedFare)}
                      className="vs-btn-green text-xs py-1.5 px-3"
                    >
                      Complete Trip
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
          {myTrips.length === 0 && (
            <p className="p-5 text-sm text-slate-500">No trips assigned to your profile yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};
