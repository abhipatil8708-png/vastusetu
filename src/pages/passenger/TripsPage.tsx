import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Navigation, Share2, Copy, CheckCircle2, Radio } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { useApp } from '../../store/AppContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';
import type { Trip } from '../../types';

export const TripsPage: React.FC = () => {
  const { currentUser, trips, tripShares, createTripShare, updateTripStatus, pushToast } = useApp();
  const [shareTrip, setShareTrip] = useState<Trip | null>(null);
  const [recipientName, setRecipientName] = useState(currentUser?.emergencyContactName || 'Family Member');
  const [recipientPhone, setRecipientPhone] = useState(currentUser?.emergencyContactPhone || '');

  const myTrips = trips.filter((t) => t.passengerId === currentUser?.id);

  const handleShare = (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareTrip) return;
    createTripShare(shareTrip.id, recipientName, recipientPhone, 'link');
    setShareTrip(null);
  };

  const copyShareSummary = (trip: Trip, token: string) => {
    const text = `VahanaSetu Family Trip Watch (Demo)\nRef: ${trip.referenceCode}\nFrom: ${trip.pickupName}\nTo: ${trip.destinationName}\nVehicle: ${trip.vehicleRegistration || 'Pending'}\nEst Fare: ${formatCurrency(trip.estimatedFare)}\nToken: ${token}`;
    navigator.clipboard?.writeText(text).then(() => pushToast('success', 'Trip summary copied to clipboard.'));
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
          <Navigation className="h-6 w-6 text-saffron-600" />
          <span>Trip History &amp; Family Trip Watch</span>
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Share active trip summaries with trusted family members. (No fake SMS gateway claims — copy/share directly.)
        </p>
      </div>

      {myTrips.length === 0 ? (
        <EmptyState
          icon={Navigation}
          title="No trips yet"
          description="Use the Fare Estimator to record a trip and enable Family Trip Watch."
        />
      ) : (
        <div className="space-y-4">
          {myTrips.map((trip) => {
            const activeShares = tripShares.filter((s) => s.tripId === trip.id && s.isActive);
            return (
              <div key={trip.id} className="vs-card p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-mono text-slate-500">{trip.referenceCode} • {formatDateTime(trip.createdAt)}</p>
                    <h3 className="text-base font-bold text-navy mt-0.5">
                      {trip.pickupName} → {trip.destinationName}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Driver: {trip.driverName || 'Unassigned'} • Plate: <span className="font-mono">{trip.vehicleRegistration || '—'}</span> • {trip.distanceKm} km
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-bold text-navy">{formatCurrency(trip.finalFarePaid ?? trip.estimatedFare)}</span>
                    <StatusBadge status={trip.status} />
                  </div>
                </div>

                {activeShares.length > 0 && (
                  <div className="rounded-md bg-indiaGreen-50 border border-indiaGreen/25 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-indiaGreen-700 font-semibold">
                      <CheckCircle2 className="h-4 w-4" />
                      Shared with {activeShares[0].recipientName} ({activeShares[0].recipientPhone}) • Token: <code>{activeShares[0].shareToken}</code>
                    </span>
                    <button
                      type="button"
                      onClick={() => copyShareSummary(trip, activeShares[0].shareToken)}
                      className="vs-btn-outline text-[11px] py-1 px-2.5"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy Summary
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {(trip.status === 'accepted' || trip.status === 'in_progress' || trip.status === 'requested') && (
                    <Link
                      to={`/passenger/tracking/${trip.id}`}
                      className="vs-btn-green text-xs py-2"
                    >
                      <Radio className="h-3.5 w-3.5" /> Open Live Tracking
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setShareTrip(trip)}
                    className="vs-btn-saffron text-xs py-2"
                  >
                    <Share2 className="h-3.5 w-3.5" /> Share Trip with Family
                  </button>
                  {trip.status === 'requested' && (
                    <button
                      type="button"
                      onClick={() => updateTripStatus(trip.id, 'completed', { finalFarePaid: trip.estimatedFare })}
                      className="vs-btn-outline text-xs py-2"
                    >
                      Mark Completed
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={Boolean(shareTrip)} title="Family Trip Watch — Share Details" onClose={() => setShareTrip(null)}>
        <form onSubmit={handleShare} className="space-y-4">
          <p className="text-sm text-slate-600">
            Generate a share token for <strong>{shareTrip?.referenceCode}</strong> ({shareTrip?.pickupName} → {shareTrip?.destinationName}).
          </p>
          <div>
            <label className="vs-label" htmlFor="share-name">Recipient Name</label>
            <input id="share-name" required className="vs-input" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="share-phone">Recipient Phone</label>
            <input id="share-phone" required className="vs-input" placeholder="98450-XXXXX" value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} />
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShareTrip(null)} className="vs-btn-outline">Cancel</button>
            <button type="submit" className="vs-btn-primary">Create Share Link</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
