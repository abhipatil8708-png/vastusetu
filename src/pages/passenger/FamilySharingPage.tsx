import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Share2, Copy, CheckCircle2, ShieldAlert, Navigation, Ban, ExternalLink } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { useApp } from '../../store/AppContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export const FamilySharingPage: React.FC = () => {
  const { currentUser, trips, tripShares, createTripShare, revokeTripShare, pushToast } = useApp();
  const myTrips = trips.filter((t) => t.passengerId === currentUser?.id);
  const myShares = tripShares.filter((s) => s.sharedBy === currentUser?.id);

  const [tripId, setTripId] = useState(myTrips[0]?.id || '');
  const [recipientName, setRecipientName] = useState(currentUser?.emergencyContactName || '');
  const [recipientPhone, setRecipientPhone] = useState(currentUser?.emergencyContactPhone || '');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tripId) return;
    createTripShare(tripId, recipientName, recipientPhone, 'link');
  };

  const copyDetails = (tripRef: string, token: string, pickup: string, dest: string, plate?: string) => {
    const text = `VahanaSetu Family Trip Watch (Demo)\nRef: ${tripRef}\nRoute: ${pickup} → ${dest}\nVehicle: ${plate || 'Pending'}\nToken: ${token}`;
    navigator.clipboard?.writeText(text).then(() => pushToast('success', 'Shareable trip summary copied.'));
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Family Trip Sharing"
        description="Share active trip details, route, vehicle plate, and reference tokens with trusted family contacts."
        breadcrumbs={[{ label: 'Passenger', to: '/passenger' }, { label: 'Family Trip Sharing' }]}
      />

      <div className="rounded-md border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
        <span>
          Prototype notice: VahanaSetu generates a shareable summary token you can copy and send via your own SMS or messaging app — no fake live SMS gateway is claimed.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreate} className="lg:col-span-5 vs-card p-5 space-y-4">
          <h3 className="font-bold text-navy flex items-center gap-2">
            <Share2 className="h-4 w-4 text-saffron-600" /> Create Family Share Token
          </h3>
          <div>
            <label className="vs-label" htmlFor="fs-trip">Select Trip</label>
            <select id="fs-trip" required className="vs-input" value={tripId} onChange={(e) => setTripId(e.target.value)}>
              <option value="">Choose a trip...</option>
              {myTrips.map((tr) => (
                <option key={tr.id} value={tr.id}>
                  {tr.referenceCode} — {tr.pickupName} → {tr.destinationName}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="vs-label" htmlFor="fs-name">Trusted Contact Name</label>
            <input id="fs-name" required className="vs-input" placeholder="e.g. Shankarappa (Son)" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="fs-phone">Contact Phone</label>
            <input id="fs-phone" required className="vs-input" placeholder="98450-XXXXX" value={recipientPhone} onChange={(e) => setRecipientPhone(e.target.value)} />
          </div>
          <button type="submit" disabled={!tripId} className="vs-btn-saffron w-full">
            <Share2 className="h-4 w-4" /> Generate Share Token
          </button>
        </form>

        <div className="lg:col-span-7 space-y-3">
          <h3 className="font-bold text-navy text-sm uppercase tracking-wide">
            Active Shared Trips ({myShares.length})
          </h3>
          {myShares.length === 0 ? (
            <EmptyState
              icon={Navigation}
              title="No active trip shares"
              description="Choose a trip on the left to share route and vehicle information with a family member."
            />
          ) : (
            myShares.map((s) => {
              const trip = trips.find((t) => t.id === s.tripId);
              return (
                <div key={s.id} className="vs-card p-4 border-l-4 border-l-indiaGreen space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-indiaGreen-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />{' '}
                        {s.revokedAt ? 'Revoked' : s.isActive ? `Shared with ${s.recipientName}` : 'Expired'} ({s.recipientPhone})
                      </span>
                      <p className="font-bold text-navy text-sm mt-1">
                        {trip ? `${trip.pickupName} → ${trip.destinationName}` : s.tripId}
                      </p>
                      <p className="text-xs text-slate-500">
                        Token: <code className="font-mono font-bold text-navy">{s.shareToken}</code> &bull; Expires: {formatDateTime(s.expiresAt)}
                      </p>
                    </div>
                    {trip && <StatusBadge status={trip.status} />}
                  </div>
                  {trip && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
                      <span className="text-slate-600">
                        Vehicle: <strong className="font-mono">{trip.vehicleRegistration || 'Pending'}</strong> &bull; Est: <strong>{formatCurrency(trip.estimatedFare)}</strong>
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {s.isActive && !s.revokedAt && (
                          <>
                            <Link to={`/watch/${s.shareToken}`} className="vs-btn-green text-xs py-1.5 px-2.5">
                              <ExternalLink className="h-3.5 w-3.5" /> Live Watch
                            </Link>
                            <button
                              type="button"
                              onClick={() => revokeTripShare(s.id)}
                              className="vs-btn-outline text-xs py-1.5 px-2.5 text-red-700 border-red-200 hover:bg-red-50"
                            >
                              <Ban className="h-3.5 w-3.5" /> Revoke
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            copyDetails(trip.referenceCode, s.shareToken, trip.pickupName, trip.destinationName, trip.vehicleRegistration)
                          }
                          className="vs-btn-outline text-xs py-1.5 px-3"
                        >
                          <Copy className="h-3.5 w-3.5" /> Copy Summary
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
