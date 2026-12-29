import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  AlertTriangle,
  Wallet,
  Navigation,
  QrCode,
  FileWarning,
  Star,
  Clock,
  CheckCircle2,
  XCircle,
  Ban,
  ArrowRight,
  ToggleRight,
  ToggleLeft,
  LocateFixed,
  ExternalLink,
} from 'lucide-react';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { DriverOsmMap } from '../../components/common/DriverOsmMap';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useApp } from '../../store/AppContext';
import { buildGoogleMapsDirectionsUrl } from '../../lib/googleMaps';
import { daysUntil, formatCurrency, formatDate, formatDateTime } from '../../lib/exportUtils';

export const DriverDashboard: React.FC = () => {
  const {
    currentUser,
    drivers,
    trips,
    complaints,
    toggleDriverAvailability,
    updateDriverLiveLocation,
    acceptRideRequest,
    rejectRideRequest,
  } = useApp();
  const gps = useGeolocation();
  const driver = drivers.find((d) => d.profileId === currentUser?.id);

  if (!driver) {
    return (
      <div className="vs-card p-8 text-center space-y-4">
        <h2 className="text-2xl font-bold text-navy">Complete Your Driver Onboarding</h2>
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          Submit your driving licence, vehicle registration, permit, and insurance details so an
          authorized Traffic Police / Transport Authority administrator can review your profile.
        </p>
        <Link to="/driver/vehicle" className="vs-btn-saffron">Start Vehicle Registration</Link>
      </div>
    );
  }

  const incomingRequests = trips.filter(
    (t) =>
      t.status === 'requested' &&
      (!t.driverId || t.driverId === driver.id)
  );
  const myTrips = trips.filter((t) => t.driverId === driver.id);
  const activeTrip = myTrips.find((t) => t.status === 'in_progress');
  const completedTrips = myTrips.filter((t) => t.status === 'completed');
  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysTrips = myTrips.filter((t) => t.createdAt.slice(0, 10) === todayStr);
  const totalEarnings = completedTrips.reduce(
    (sum, t) => sum + (t.finalFarePaid ?? t.estimatedFare),
    0
  );
  const myComplaints = complaints.filter((c) => c.driverId === driver.id);
  const feedbackTrips = completedTrips.filter((t) => t.passengerFeedback);

  const permitDays = daysUntil(driver.vehicle.permitExpiry) ?? 999;
  const insDays = daysUntil(driver.vehicle.insuranceExpiry) ?? 999;
  const dlDays = daysUntil(driver.licenseExpiry) ?? 999;
  const hasExpiryAlert = permitDays <= 30 || insDays <= 30 || dlDays <= 30;

  const handleToggleGpsSharing = () => {
    if (gps.isWatching) {
      gps.stopWatching();
      updateDriverLiveLocation(driver.id, driver.vehicle.lastLat, driver.vehicle.lastLng, false);
    } else {
      gps.startWatching((pos) => {
        updateDriverLiveLocation(driver.id, pos.lat, pos.lng, true);
      });
    }
  };

  const statusMeta = {
    verified: {
      border: 'border-indiaGreen',
      bg: 'bg-indiaGreen-50',
      text: 'text-indiaGreen-700',
      icon: CheckCircle2,
      title: 'Verified Auto & Driver Identity',
      desc: `Approved by ${driver.verifiedBy || 'Authority'} • Badge ${driver.badgeNumber || 'Issued'}.`,
    },
    pending: {
      border: 'border-saffron',
      bg: 'bg-saffron-50',
      text: 'text-saffron-700',
      icon: Clock,
      title: 'Verification Pending Review',
      desc: 'Your profile and documents are awaiting manual review by an authorized administrator.',
    },
    rejected: {
      border: 'border-red-600',
      bg: 'bg-red-50',
      text: 'text-red-700',
      icon: XCircle,
      title: 'Application Rejected',
      desc: driver.rejectionReason || 'Please re-upload valid documents and resubmit.',
    },
    suspended: {
      border: 'border-red-700',
      bg: 'bg-red-50',
      text: 'text-red-800',
      icon: Ban,
      title: 'Vehicle / Account Suspended',
      desc: driver.rejectionReason || 'Contact the Transport Authority office for clarification.',
    },
  }[driver.verificationStatus];

  const StatusIcon = statusMeta.icon;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="vs-card bg-navy text-white p-6 border-b-4 border-indiaGreen flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-saffron-200">
            Driver Services Portal
          </p>
          <div className="flex flex-wrap items-center gap-2.5 mt-1">
            <h2 className="text-2xl font-bold">{driver.fullName}</h2>
            <StatusBadge status={driver.verificationStatus} />
          </div>
          <p className="text-sm text-slate-200 font-mono mt-0.5">
            {driver.vehicle.registrationNumber} &bull; {driver.vehicle.makeModel}
            {driver.badgeNumber ? ` • ${driver.badgeNumber}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {driver.verificationStatus === 'verified' && (
            <>
              <button
                type="button"
                onClick={() => toggleDriverAvailability(driver.id, !driver.isAvailable)}
                className={driver.isAvailable ? 'vs-btn-green' : 'vs-btn-saffron'}
              >
                {driver.isAvailable ? (
                  <><ToggleRight className="h-5 w-5" /> On Duty</>
                ) : (
                  <><ToggleLeft className="h-5 w-5" /> Go Online</>
                )}
              </button>
              <button
                type="button"
                onClick={handleToggleGpsSharing}
                className={gps.isWatching ? 'vs-btn-green text-xs' : 'vs-btn-outline bg-white text-navy text-xs'}
              >
                <LocateFixed className="h-4 w-4" />
                {gps.isWatching ? 'Sharing Live GPS' : 'Share Live GPS'}
              </button>
            </>
          )}
          <Link to="/driver/qr-card" className="vs-btn-outline bg-white text-navy text-xs">
            <QrCode className="h-4 w-4" /> QR Identity
          </Link>
        </div>
      </div>

      {gps.errorMessage && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-red-700 font-medium">
          {gps.errorMessage}
        </div>
      )}

      {/* Driver Live Navigation Map (Leaflet + OpenStreetMap) */}
      <div className="vs-card p-5 space-y-3 border-t-4 border-t-navy">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-navy text-sm">Driver Live Map — OpenStreetMap &amp; Realtime GPS</h3>
            <p className="text-xs text-slate-500">
              {activeTrip
                ? `Active trip route: ${activeTrip.pickupName} → ${activeTrip.destinationName}`
                : incomingRequests[0]
                  ? `Next request preview: ${incomingRequests[0].pickupName} → ${incomingRequests[0].destinationName}`
                  : 'Share your live GPS so authorized passengers & Traffic Police can view your position.'}
            </p>
          </div>
        </div>
        <DriverOsmMap
          center={
            gps.position
              ? [gps.position.lat, gps.position.lng]
              : [driver.vehicle.lastLat || 13.9299, driver.vehicle.lastLng || 75.5681]
          }
          driverPosition={gps.position}
          pickup={
            activeTrip
              ? { lat: activeTrip.pickupLat, lng: activeTrip.pickupLng, label: activeTrip.pickupName }
              : incomingRequests[0]
                ? { lat: incomingRequests[0].pickupLat, lng: incomingRequests[0].pickupLng, label: incomingRequests[0].pickupName }
                : undefined
          }
          destination={
            activeTrip
              ? { lat: activeTrip.destinationLat, lng: activeTrip.destinationLng, label: activeTrip.destinationName }
              : incomingRequests[0]
                ? { lat: incomingRequests[0].destinationLat, lng: incomingRequests[0].destinationLng, label: incomingRequests[0].destinationName }
                : undefined
          }
          isSharingLive={gps.isWatching}
          onLocateMe={gps.locateOnce}
          locating={gps.status === 'locating'}
          gpsError={gps.errorMessage}
          heightClass="h-72"
        />
      </div>

      {/* Active Trip Navigation Bar */}
      {activeTrip && (
        <div className="vs-card border-l-4 border-l-indiaGreen bg-indiaGreen-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase text-indiaGreen-700">Active Trip in Progress</p>
            <p className="font-bold text-navy text-sm mt-0.5">
              {activeTrip.pickupName} → {activeTrip.destinationName} ({activeTrip.passengerName})
            </p>
            <p className="text-xs text-slate-600">Est. Fare: <strong>{formatCurrency(activeTrip.estimatedFare)}</strong> &bull; {activeTrip.distanceKm} km</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/driver/active-trip/${activeTrip.id}`} className="vs-btn-primary text-xs py-2">
              Open Live Tracking &amp; GPS
            </Link>
            <a
              href={buildGoogleMapsDirectionsUrl({
                origin: gps.position ? { lat: gps.position.lat, lng: gps.position.lng } : undefined,
                destination: { lat: activeTrip.destinationLat, lng: activeTrip.destinationLng },
              })}
              target="_blank"
              rel="noreferrer"
              className="vs-btn-green text-xs py-2"
            >
              Navigate in Google Maps <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* Incoming Ride Requests Panel */}
      {driver.verificationStatus === 'verified' && incomingRequests.length > 0 && (
        <div className="vs-card border-2 border-saffron overflow-hidden">
          <div className="bg-saffron text-white px-5 py-2.5 flex items-center justify-between">
            <h3 className="font-bold text-sm">Incoming Ride Requests ({incomingRequests.length})</h3>
            <span className="text-[11px] font-semibold uppercase">Action Required</span>
          </div>
          <div className="divide-y divide-slate-200">
            {incomingRequests.map((req) => (
              <div key={req.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-navy text-sm">
                    {req.pickupName} → {req.destinationName}
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Passenger: <strong>{req.passengerName}</strong> &bull; {req.distanceKm} km &bull; Est. Fare: <strong>{formatCurrency(req.estimatedFare)}</strong>
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => acceptRideRequest(req.id, driver.id)}
                    className="vs-btn-green text-xs py-2 px-3.5"
                  >
                    Accept Ride
                  </button>
                  <button
                    type="button"
                    onClick={() => rejectRideRequest(req.id)}
                    className="vs-btn-outline text-xs py-2 px-3"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Explicit Status Card */}
      <div className={`vs-card border-l-4 ${statusMeta.border} ${statusMeta.bg} p-4 flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex items-start gap-3">
          <StatusIcon className={`h-6 w-6 shrink-0 mt-0.5 ${statusMeta.text}`} />
          <div>
            <h3 className={`font-bold text-sm ${statusMeta.text}`}>{statusMeta.title}</h3>
            <p className="text-xs text-slate-700 mt-0.5">{statusMeta.desc}</p>
          </div>
        </div>
        <Link to="/driver/verification" className="text-xs font-bold text-navy underline hover:text-saffron-700">
          View Verification Timeline
        </Link>
      </div>

      {/* Document Expiry Alert */}
      {hasExpiryAlert && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900">
              <p className="font-bold">Document Expiry Alert</p>
              <p className="text-xs mt-0.5">
                {insDays <= 30 && `Insurance expires ${formatDate(driver.vehicle.insuranceExpiry)} (${insDays} days). `}
                {permitDays <= 30 && `Permit expires ${formatDate(driver.vehicle.permitExpiry)} (${permitDays} days). `}
                {dlDays <= 30 && `Driving Licence expires ${formatDate(driver.licenseExpiry)} (${dlDays} days).`}
              </p>
            </div>
          </div>
          <Link to="/driver/documents" className="vs-btn-saffron text-xs py-1.5 px-3">
            Update Documents
          </Link>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Today's Trips"
          value={todaysTrips.length}
          icon={Navigation}
          subtext={`${completedTrips.length} completed total`}
          accent="navy"
        />
        <StatCard
          label="Total Earnings"
          value={formatCurrency(totalEarnings)}
          icon={Wallet}
          subtext="Verified completed trips"
          accent="green"
        />
        <StatCard
          label="Passenger Rating"
          value={driver.ratingSummary.count > 0 ? `${driver.ratingSummary.avg} ★` : '—'}
          icon={Star}
          subtext={`${driver.ratingSummary.count} verified reviews`}
          accent="saffron"
        />
        <StatCard
          label="Complaints Linked"
          value={myComplaints.length}
          icon={FileWarning}
          subtext="Right to respond & appeal"
          accent={myComplaints.some((c) => c.status !== 'resolved') ? 'red' : 'navy'}
        />
      </div>

      {/* Recent Activity + Passenger Feedback */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 vs-card overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-navy">Recent Trip Activity</h3>
            <Link to="/driver/trips" className="text-xs font-semibold text-navy hover:text-saffron-700 inline-flex items-center gap-1">
              Manage Trips <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-200">
            {myTrips.slice(0, 4).map((t) => (
              <div key={t.id} className="p-4 flex items-center justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-navy">{t.pickupName} → {t.destinationName}</p>
                  <p className="text-xs text-slate-500">{formatDateTime(t.createdAt)} &bull; {t.distanceKm} km</p>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="font-bold text-navy tabular-nums">{formatCurrency(t.finalFarePaid ?? t.estimatedFare)}</span>
                  <StatusBadge status={t.status} />
                </div>
              </div>
            ))}
            {myTrips.length === 0 && (
              <p className="p-5 text-sm text-slate-500">No trips assigned yet.</p>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 vs-card overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-navy">Passenger Feedback</h3>
            <Link to="/driver/earnings" className="text-xs font-semibold text-navy hover:text-saffron-700">
              All Reviews
            </Link>
          </div>
          <div className="divide-y divide-slate-200">
            {feedbackTrips.slice(0, 3).map((t) => (
              <div key={t.id} className="p-4 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-navy">{t.passengerName}</span>
                  <span className="font-bold text-saffron-700">{t.passengerRating} ★</span>
                </div>
                <p className="text-slate-700 italic">&ldquo;{t.passengerFeedback}&rdquo;</p>
              </div>
            ))}
            {feedbackTrips.length === 0 && (
              <p className="p-5 text-sm text-slate-500">No passenger reviews recorded yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Document Validity Strip */}
      <div className="vs-card p-5 space-y-3">
        <h3 className="font-bold text-navy flex items-center gap-2 text-sm">
          <ShieldCheck className="h-4 w-4 text-indiaGreen" /> Compliance &amp; Document Validity Summary
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
          <div className={`rounded-md border p-3 ${dlDays <= 30 ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'}`}>
            <p className="text-xs font-semibold uppercase text-slate-500">Driving Licence</p>
            <p className="font-bold text-navy mt-0.5">{driver.licenseNumber}</p>
            <p className="text-xs text-slate-600 mt-0.5">Expires: {formatDate(driver.licenseExpiry)}</p>
          </div>
          <div className={`rounded-md border p-3 ${permitDays <= 30 ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'}`}>
            <p className="text-xs font-semibold uppercase text-slate-500">Auto Permit</p>
            <p className="font-bold text-navy mt-0.5">{driver.vehicle.permitNumber}</p>
            <p className="text-xs text-slate-600 mt-0.5">Expires: {formatDate(driver.vehicle.permitExpiry)}</p>
          </div>
          <div className={`rounded-md border p-3 ${insDays <= 30 ? 'bg-amber-50 border-amber-300' : 'bg-slate-50 border-slate-200'}`}>
            <p className="text-xs font-semibold uppercase text-slate-500">Motor Insurance</p>
            <p className="font-bold text-navy mt-0.5">{driver.vehicle.insurancePolicyNumber}</p>
            <p className="text-xs text-slate-700 mt-0.5">Expires: {formatDate(driver.vehicle.insuranceExpiry)}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
