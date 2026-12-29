import React, { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShieldCheck, ShieldAlert, Phone, MapPin } from 'lucide-react';
import { GovHeader } from '../../components/layout/GovHeader';
import { GovFooter } from '../../components/layout/GovFooter';
import { PassengerMapLibreView } from '../../components/common/PassengerMapLibreView';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { subscribeTrackingEvents } from '../../lib/liveTrackingChannel';
import { formatDateTime } from '../../lib/exportUtils';

/**
 * Expiring, revocable Family Live Watch viewer for a single shared trip token.
 */
export const FamilyWatchPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const { tripShares, trips, liveTripStates, mergeRemoteLiveTripState } = useApp();

  const share = tripShares.find((s) => s.shareToken === token);
  const trip = share ? trips.find((t) => t.id === share.tripId) : undefined;
  const live = trip ? liveTripStates[trip.id] : undefined;

  const isExpired = share ? new Date(share.expiresAt).getTime() < Date.now() : true;
  const isValid = Boolean(share && share.isActive && !share.revokedAt && !isExpired && trip);

  useEffect(() => {
    if (!trip || !isValid) return;
    return subscribeTrackingEvents(trip.id, (ev) => {
      if (ev.type === 'STATE_UPDATE') mergeRemoteLiveTripState(trip.id, ev.state);
    });
  }, [trip?.id, isValid, mergeRemoteLiveTripState]);

  return (
    <div className="min-h-screen flex flex-col bg-portalBg">
      <GovHeader />
      <main id="main-content" className="flex-1 mx-auto max-w-4xl w-full px-4 py-8 space-y-5">
        {!isValid ? (
          <div className="vs-card p-8 text-center space-y-3 border-l-4 border-l-red-600">
            <ShieldAlert className="h-10 w-10 text-red-700 mx-auto" />
            <h2 className="text-xl font-bold text-navy">Share Link Unavailable</h2>
            <p className="text-sm text-slate-600">
              {share?.revokedAt
                ? 'This Family Live Watch link has been revoked by the passenger.'
                : isExpired
                  ? 'This sharing link has expired.'
                  : 'No active shared trip was found for this link.'}
            </p>
            <Link to="/" className="vs-btn-outline text-xs">Return Home</Link>
          </div>
        ) : (
          <>
            <div className="vs-card p-5 border-t-4 border-t-indiaGreen flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase text-indiaGreen-700 inline-flex items-center gap-1">
                  <ShieldCheck className="h-4 w-4" /> Family Live Watch — Shared with {share!.recipientName}
                </p>
                <h2 className="text-xl font-bold text-navy mt-1">
                  {trip!.pickupName} → {trip!.destinationName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Driver: <strong>{trip!.driverName || 'Assigned'}</strong> &bull; Vehicle:{' '}
                  <strong className="font-mono">{trip!.vehicleRegistration || 'Pending'}</strong> &bull; Expires:{' '}
                  {formatDateTime(share!.expiresAt)}
                </p>
              </div>
              <StatusBadge status={trip!.bookingState || trip!.status} />
            </div>

            <div className="vs-card p-4">
              <PassengerMapLibreView
                center={
                  live?.driverLocation
                    ? [live.driverLocation.lat, live.driverLocation.lng]
                    : [trip!.pickupLat, trip!.pickupLng]
                }
                markers={[
                  { id: 'p', lat: trip!.pickupLat, lng: trip!.pickupLng, title: `Pickup: ${trip!.pickupName}`, color: '#138808', label: 'P' },
                  { id: 'd', lat: trip!.destinationLat, lng: trip!.destinationLng, title: `Destination: ${trip!.destinationName}`, color: '#DC2626', label: 'D' },
                  ...(live?.driverLocation && trip!.status !== 'completed'
                    ? [
                        {
                          id: 'drv',
                          lat: live.driverLocation.lat,
                          lng: live.driverLocation.lng,
                          title: `${trip!.vehicleRegistration || 'Auto'}`,
                          color: '#F28C28',
                          label: 'A',
                        },
                      ]
                    : []),
                ]}
                polylines={
                  live?.activeRoute
                    ? [{ points: live.activeRoute, color: '#183153', strokeWeight: 4 }]
                    : []
                }
                heightClass="h-80"
              />
            </div>

            <div className="vs-card p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">Remaining / ETA</p>
                <p className="font-bold text-navy mt-0.5">
                  {trip!.status === 'completed'
                    ? 'Trip Completed (GPS Stopped)'
                    : live
                      ? `${live.remainingKm} km • ${live.etaMinutes} min`
                      : "Waiting for driver's latest location"}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-semibold">Route Status</p>
                <p className="font-bold text-navy capitalize mt-0.5">
                  {live?.deviationStatus.replace(/_/g, ' ') || 'Monitoring'}
                </p>
              </div>
              <div className="flex sm:justify-end items-center">
                <a href="tel:112" className="vs-btn-danger text-xs py-2">
                  <Phone className="h-3.5 w-3.5" /> Emergency 112
                </a>
              </div>
            </div>

            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" /> Location sharing automatically stops when the trip ends or when the passenger revokes this link.
            </p>
          </>
        )}
      </main>
      <GovFooter />
    </div>
  );
};
