import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Phone,
  MessageSquare,
  Share2,
  LocateFixed,
  Play,
  Square,
  ExternalLink,
  Navigation,
  WifiOff,
  Radio,
  FlaskConical,
  RotateCcw,
  Star,
  Printer,
  Clock,
  XCircle,
  Loader2,
  MapPin,
  PackageSearch,
} from 'lucide-react';
import { PassengerMapLibreView, type MapMarkerItem, type MapPolylineOverlay } from '../../components/common/PassengerMapLibreView';
import { DriverOsmMap } from '../../components/common/DriverOsmMap';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { TripChatModal } from '../../components/common/TripChatModal';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useApp } from '../../store/AppContext';
import {
  buildInterpolatedRoute,
  computeJourneyProgress,
  distanceKm as calcDistanceKm,
  estimateEtaMinutes,
  getDeviationCopy,
  getGpsHealth,
} from '../../lib/routeTracking';
import {
  buildTripReceipt,
  detectPickupDelay,
  mapTripStatusToBookingState,
  maskPhoneNumber,
} from '../../lib/bookingEngine';
import { subscribeTrackingEvents } from '../../lib/liveTrackingChannel';
import { buildGoogleMapsDirectionsUrl } from '../../lib/googleMaps';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export const LiveTripTrackingPage: React.FC = () => {
  const { tripId } = useParams<{ tripId: string }>();
  const navigate = useNavigate();
  const {
    currentUser,
    isOffline,
    trips,
    drivers,
    activeTariff,
    liveTripStates,
    tripMessages,
    acceptRideRequest,
    reassignNextDriver,
    transitionBookingState,
    confirmDriverArrived,
    confirmPickupVehicle,
    verifyPrepaidPin,
    startActiveTrip,
    pushLiveDriverPoint,
    completeActiveTrip,
    cancelBooking,
    submitTripFeedback,
    mergeRemoteLiveTripState,
    mergeRemoteTripMessage,
    createTripShare,
  } = useApp();
  const gps = useGeolocation();

  const [confirmComplete, setConfirmComplete] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [messageModal, setMessageModal] = useState(false);
  const [plateInput, setPlateInput] = useState('');
  const [plateCheckResult, setPlateCheckResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinCheckResult, setPinCheckResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [timeoutSeconds, setTimeoutSeconds] = useState<number>(45);
  const [rating, setRating] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [simStep, setSimStep] = useState(0);
  const [createdShareToken, setCreatedShareToken] = useState<string | null>(null);
  const lastBroadcastRef = useRef<number>(0);

  const trip = trips.find((t) => t.id === tripId);
  const assignedDriver = trip?.driverId ? drivers.find((d) => d.id === trip.driverId) : undefined;
  const selfDriver = drivers.find((d) => d.profileId === currentUser?.id);
  const liveState = tripId ? liveTripStates[tripId] : undefined;

  const isTripPassenger = Boolean(currentUser?.id && trip?.passengerId === currentUser.id);
  const isTripDriver = Boolean(selfDriver && trip?.driverId === selfDriver.id);
  const isAdmin = currentUser?.role === 'admin';
  const authorized = Boolean(trip && (isTripPassenger || isTripDriver || isAdmin));
  const tripChatCount = tripId ? tripMessages.filter((m) => m.tripId === tripId).length : 0;

  useEffect(() => {
    if (!tripId || !authorized) return;
    return subscribeTrackingEvents(tripId, (event) => {
      if (event.type === 'STATE_UPDATE') {
        mergeRemoteLiveTripState(tripId, event.state);
      } else if (event.type === 'CHAT_MESSAGE') {
        mergeRemoteTripMessage(event.message);
      }
    });
  }, [tripId, authorized, mergeRemoteLiveTripState, mergeRemoteTripMessage]);

  useEffect(() => {
    if ((trip?.status === 'completed' || trip?.status === 'cancelled') && gps.isWatching) {
      gps.stopWatching();
    }
  }, [trip?.status, gps]);

  // Active 45-second timeout countdown for driver_assigned bookings (auto-rematches next driver)
  const assignedState = trip ? mapTripStatusToBookingState(trip) : null;
  useEffect(() => {
    if (!trip || assignedState !== 'driver_assigned' || !trip.driverAssignedAt || !trip.driverId) {
      return;
    }
    const tick = () => {
      const elapsedSec = Math.floor((Date.now() - new Date(trip.driverAssignedAt!).getTime()) / 1000);
      const remaining = Math.max(0, 45 - elapsedSec);
      setTimeoutSeconds(remaining);
      if (remaining === 0) {
        reassignNextDriver(trip.id, trip.driverId!, 'Booking request timed out after 45s');
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [trip?.id, trip?.driverAssignedAt, trip?.driverId, assignedState]);

  if (!trip) {
    return (
      <div className="vs-card p-8 text-center space-y-3">
        <h2 className="text-xl font-bold text-navy">Booking / Trip Not Found</h2>
        <button type="button" onClick={() => navigate(-1)} className="vs-btn-outline text-xs">Go Back</button>
      </div>
    );
  }

  if (!authorized) {
    return (
      <div className="vs-card p-8 text-center space-y-3 border-l-4 border-l-red-600">
        <h2 className="text-xl font-bold text-red-700">Unauthorized Access</h2>
        <p className="text-sm text-slate-600">
          Only the booking passenger, assigned driver, or authorized Traffic Police / Admin can view this trip.
        </p>
      </div>
    );
  }

  const bookingState = mapTripStatusToBookingState(trip);
  const pickupPt = { lat: trip.pickupLat, lng: trip.pickupLng };
  const destPt = { lat: trip.destinationLat, lng: trip.destinationLng };

  const plannedRoute = liveState?.plannedRoute || buildInterpolatedRoute(pickupPt, destPt, 12);
  const activeRoute = liveState?.activeRoute || plannedRoute;
  const deviationCopy = getDeviationCopy(liveState?.deviationStatus || 'on_route');
  const gpsHealth = getGpsHealth({
    isOnline: !isOffline,
    lastUpdatedAt: liveState?.lastDriverUpdateAt,
    accuracyMeters: liveState?.driverAccuracyM,
  });

  // Approaching pickup metrics
  const driverPos = liveState?.driverLocation;
  const distanceToPickupKm = driverPos ? calcDistanceKm(driverPos, pickupPt) : null;
  const etaToPickupMins = distanceToPickupKm !== null ? estimateEtaMinutes(distanceToPickupKm, 20) : null;
  const elapsedApproachingMin = trip.driverAcceptedAt
    ? Math.max(0, (Date.now() - new Date(trip.driverAcceptedAt).getTime()) / 60000)
    : 0;
  const delayStatus = detectPickupDelay({
    elapsedApproachingMinutes: elapsedApproachingMin,
    lastUpdateAt: liveState?.lastDriverUpdateAt,
    accuracyMeters: liveState?.driverAccuracyM,
    isOnline: !isOffline,
  });

  // Active journey metrics
  const totalKm = liveState?.totalPlannedKm ?? trip.distanceKm;
  const travelledKm = liveState?.distanceTravelledKm ?? 0;
  const remainingKm = liveState?.remainingKm ?? trip.distanceKm;
  const etaMins = liveState?.etaMinutes ?? estimateEtaMinutes(remainingKm);
  const progressPct = bookingState === 'trip_completed'
    ? 100
    : bookingState === 'trip_started'
      ? computeJourneyProgress({ totalPlannedKm: totalKm, distanceTravelledKm: travelledKm, remainingKm })
      : bookingState === 'driver_arrived'
        ? 10
        : 0;

  // Determine map route lines based on lifecycle stage
  const polylines: MapPolylineOverlay[] = useMemo(() => {
    if (bookingState === 'driver_approaching' && driverPos) {
      return [
        { points: buildInterpolatedRoute(driverPos, pickupPt, 8), color: '#138808', strokeWeight: 4 },
        { points: plannedRoute, color: '#183153', dashed: true, strokeWeight: 3 },
      ];
    }
    const list: MapPolylineOverlay[] = [
      { points: plannedRoute, color: '#183153', dashed: liveState?.deviationStatus === 'deviated', strokeWeight: 4 },
    ];
    if (liveState?.rerouteCount && liveState.rerouteCount > 0) {
      list.push({
        points: activeRoute,
        color: liveState.deviationStatus === 'deviated' ? '#DC2626' : '#F28C28',
        strokeWeight: 5,
      });
    }
    return list;
  }, [bookingState, driverPos, pickupPt.lat, pickupPt.lng, plannedRoute, activeRoute, liveState?.deviationStatus, liveState?.rerouteCount]);

  const markers: MapMarkerItem[] = [
    { id: 'pickup', lat: pickupPt.lat, lng: pickupPt.lng, title: `Pickup: ${trip.pickupName}`, color: '#138808', label: 'P' },
    { id: 'dest', lat: destPt.lat, lng: destPt.lng, title: `Destination: ${trip.destinationName}`, color: '#DC2626', label: 'D' },
  ];
  if (driverPos && bookingState !== 'trip_completed') {
    markers.push({
      id: 'driver',
      lat: driverPos.lat,
      lng: driverPos.lng,
      title: `${trip.vehicleRegistration || 'Auto'} — ${trip.driverName || 'Driver'}`,
      subtitle: liveState?.locationSource === 'live_gps' ? 'Live GPS Shared' : 'DEMO Simulation Point',
      color: liveState?.deviationStatus === 'deviated' ? '#DC2626' : '#F28C28',
      label: 'A',
      scale: 13,
      isLiveGps: liveState?.locationSource === 'live_gps',
    });
  }

  const startDeviceGpsStream = () => {
    gps.startWatching((pos) => {
      const now = Date.now();
      if (now - lastBroadcastRef.current >= 2000) {
        lastBroadcastRef.current = now;
        pushLiveDriverPoint(trip.id, { lat: pos.lat, lng: pos.lng }, pos.accuracy, 'live_gps');
      }
    });
  };

  const handleStartTrip = async () => {
    if (!selfDriver) return;
    await startActiveTrip(trip.id, selfDriver.id);
    startDeviceGpsStream();
  };

  const handleShareTrip = () => {
    const share = createTripShare(
      trip.id,
      currentUser?.emergencyContactName || 'Family Contact',
      currentUser?.emergencyContactPhone || '98450-99881',
      'link'
    );
    setCreatedShareToken(share.shareToken);
  };

  // DEMO simulation helpers (strictly labelled DEMO)
  const simApproachDriver = async () => {
    if (bookingState === 'driver_accepted') {
      transitionBookingState(trip.id, 'driver_approaching', 'Driver started moving toward pickup (DEMO).');
    }
    const approachingPt = { lat: pickupPt.lat + 0.0045, lng: pickupPt.lng + 0.003 };
    await pushLiveDriverPoint(trip.id, approachingPt, 18, 'demo_simulation', plannedRoute);
  };

  const simArrivedWeakGps = () => {
    // Must refuse marking arrived when GPS accuracy > 80m!
    confirmDriverArrived(trip.id, pickupPt, 140);
  };

  const simArrivedGoodGps = () => {
    confirmDriverArrived(trip.id, { lat: pickupPt.lat + 0.0002, lng: pickupPt.lng + 0.0002 }, 15);
  };

  const simFollowRoute = async () => {
    const idx = Math.min(plannedRoute.length - 1, simStep);
    await pushLiveDriverPoint(trip.id, plannedRoute[idx], 15, 'demo_simulation', plannedRoute);
    setSimStep((s) => Math.min(plannedRoute.length - 1, s + 2));
  };

  const simOffRoute = async () => {
    const idx = Math.min(plannedRoute.length - 2, Math.max(2, simStep));
    const base = plannedRoute[idx];
    const next = plannedRoute[idx + 1] || destPt;
    const dx = next.lng - base.lng;
    const dy = next.lat - base.lat;
    const len = Math.hypot(dx, dy) || 1;
    const shift = 0.0033;
    await pushLiveDriverPoint(
      trip.id,
      { lat: base.lat + (dx / len) * shift, lng: base.lng + (-dy / len) * shift },
      14,
      'demo_simulation',
      plannedRoute
    );
  };

  const backPath = isAdmin ? '/admin/active-bookings' : isTripDriver ? '/driver/trips' : '/passenger/trips';
  const durationMins = trip.startedAt && trip.completedAt
    ? Math.max(1, Math.round((new Date(trip.completedAt).getTime() - new Date(trip.startedAt).getTime()) / 60000))
    : Math.max(4, Math.round((trip.distanceKm / 22) * 60));

  const receipt = bookingState === 'trip_completed'
    ? buildTripReceipt({
        trip,
        tariff: activeTariff,
        finalDistanceKm: trip.distanceTravelledKm || trip.distanceKm,
        durationMinutes: durationMins,
        finalFarePaid: trip.finalFarePaid,
      })
    : null;

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Header Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-3">
          <Link to={backPath} className="vs-btn-outline text-xs py-2 px-3">
            <ArrowLeft className="h-4 w-4" /> Back
          </Link>
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-navy leading-tight">
              Booking <span className="font-mono text-sm text-slate-500">{trip.referenceCode}</span>
            </h2>
            <p className="text-xs text-slate-600">{trip.pickupName} → {trip.destinationName}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={bookingState} />
          {bookingState !== 'trip_completed' && bookingState !== 'passenger_cancelled' && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                gpsHealth.state === 'live'
                  ? 'bg-indiaGreen-50 text-indiaGreen-700 border border-indiaGreen/30'
                  : gpsHealth.state === 'offline'
                    ? 'bg-red-50 text-red-700 border border-red-200'
                    : 'bg-saffron-50 text-saffron-700 border border-saffron/40'
              }`}
            >
              {gpsHealth.state === 'offline' ? <WifiOff className="h-3 w-3" /> : <Radio className="h-3 w-3" />}
              {gpsHealth.label}
            </span>
          )}
        </div>
      </div>

      {/* 6-Stage Booking Progress Sequence */}
      <div className="vs-card px-4 py-3 overflow-x-auto no-print">
        <div className="flex items-center gap-2 min-w-[640px] text-[10px] font-bold uppercase tracking-wide">
          {[
            { label: 'Booking Confirmed', keys: ['searching', 'driver_assigned', 'driver_accepted', 'driver_approaching', 'driver_arrived', 'trip_started', 'trip_completed'] },
            { label: 'Driver Assigned', keys: ['driver_assigned', 'driver_accepted', 'driver_approaching', 'driver_arrived', 'trip_started', 'trip_completed'] },
            { label: 'Approaching', keys: ['driver_approaching', 'driver_arrived', 'trip_started', 'trip_completed'] },
            { label: 'Arrived', keys: ['driver_arrived', 'trip_started', 'trip_completed'] },
            { label: 'Trip Started', keys: ['trip_started', 'trip_completed'] },
            { label: 'Completed', keys: ['trip_completed'] },
          ].map((st, idx) => {
            const done = st.keys.includes(bookingState);
            return (
              <React.Fragment key={st.label}>
                {idx > 0 && <div className={`h-0.5 flex-1 rounded ${done ? 'bg-indiaGreen' : 'bg-slate-200'}`} />}
                <span
                  className={`px-2.5 py-1 rounded-full whitespace-nowrap ${
                    done ? 'bg-indiaGreen text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {st.label}
                </span>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* STAGE 1: COMPLETED — Printable Digital Receipt & Safe Trip Completion */}
      {receipt && (
        <div className="vs-card p-6 border-t-4 border-t-indiaGreen space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-9 w-9 text-indiaGreen shrink-0" />
              <div>
                <h3 className="text-xl font-bold text-navy">Safe Trip Completed — Digital Receipt</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Receipt <strong className="font-mono">{receipt.receiptNumber}</strong> &bull; Live GPS sharing has been stopped.
                </p>
              </div>
            </div>
            <button type="button" onClick={() => window.print()} className="vs-btn-outline text-xs no-print">
              <Printer className="h-4 w-4" /> Print Receipt
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm bg-slate-50 border border-slate-200 rounded-lg p-4">
            <div className="space-y-1">
              <p><span className="text-slate-500">From:</span> <strong>{receipt.pickupName}</strong></p>
              <p><span className="text-slate-500">To:</span> <strong>{receipt.destinationName}</strong></p>
              <p><span className="text-slate-500">Driver:</span> <strong>{receipt.driverName}</strong> (<span className="font-mono">{receipt.vehicleRegistration}</span>)</p>
              <p><span className="text-slate-500">Distance / Time:</span> <strong>{receipt.distanceKm} km &bull; {receipt.durationMinutes} min</strong></p>
            </div>
            <div className="space-y-1 text-xs md:text-right">
              <p>Base Fare: <strong>{formatCurrency(receipt.baseFare)}</strong></p>
              <p>Extra Distance ({receipt.extraDistanceKm} km): <strong>{formatCurrency(receipt.extraDistanceCharge)}</strong></p>
              {receipt.waitingCharge > 0 && <p>Waiting Charge: <strong>{formatCurrency(receipt.waitingCharge)}</strong></p>}
              {receipt.nightCharge > 0 && <p>Night Surcharge: <strong>{formatCurrency(receipt.nightCharge)}</strong></p>}
              <p className="text-base font-extrabold text-indiaGreen-700 pt-1 border-t">
                Recorded Fare: {formatCurrency(receipt.finalFare)}
              </p>
            </div>
          </div>

          <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded p-2.5">
            {receipt.disclaimer} ({receipt.tariffVersionCode})
          </p>

          {isTripPassenger && !trip.passengerRating && (
            <div className="border-t pt-4 space-y-2.5 no-print">
              <p className="text-sm font-bold text-navy">Rate Your Trip</p>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    className={`p-2 rounded border ${rating >= n ? 'bg-saffron-50 border-saffron text-saffron-700' : 'bg-white border-slate-200 text-slate-400'}`}
                  >
                    <Star className="h-5 w-5" />
                  </button>
                ))}
              </div>
              <input
                className="vs-input text-xs"
                placeholder="Share optional feedback about safety or fare fairness..."
                value={feedback}
                onChange={(e) => setFeedback(e.target.value)}
              />
              <button
                type="button"
                onClick={() => submitTripFeedback(trip.id, rating, feedback)}
                className="vs-btn-primary text-xs py-2"
              >
                Submit Feedback
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-2 no-print">
            <Link to="/passenger/complaints" className="vs-btn-outline text-xs">
              <AlertTriangle className="h-3.5 w-3.5 text-saffron-600" /> Report Fare Dispute
            </Link>
            <Link to="/passenger/lost-found" className="vs-btn-outline text-xs">
              <PackageSearch className="h-3.5 w-3.5 text-navy" /> Report Lost Item
            </Link>
          </div>
        </div>
      )}

      {/* STAGE 2: SEARCHING / AWAITING DRIVER ACCEPTANCE */}
      {(bookingState === 'searching' || bookingState === 'driver_assigned') && (
        <div className="vs-card p-6 border-l-4 border-l-saffron flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Loader2 className="h-8 w-8 text-saffron-600 animate-spin shrink-0" />
            <div>
              <h3 className="text-base font-bold text-navy">
                {bookingState === 'driver_assigned'
                  ? `Waiting for ${trip.driverName} (${trip.vehicleRegistration}) to accept...`
                  : 'Searching for nearby verified autos...'}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                A driver is not confirmed until they explicitly accept your booking request.
                {bookingState === 'driver_assigned' && (
                  <span className="ml-2 inline-flex items-center rounded bg-saffron-50 border border-saffron/40 px-1.5 py-0.5 font-mono font-bold text-saffron-800">
                    Auto-rematch in {timeoutSeconds}s
                  </span>
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {isTripDriver && bookingState === 'driver_assigned' && selfDriver && (
              <>
                <button type="button" onClick={() => acceptRideRequest(trip.id, selfDriver.id)} className="vs-btn-green text-xs py-2">
                  Accept Booking
                </button>
                <button
                  type="button"
                  onClick={() => reassignNextDriver(trip.id, selfDriver.id, 'Driver rejected')}
                  className="vs-btn-danger text-xs py-2"
                >
                  Reject &amp; Re-match
                </button>
              </>
            )}
            {isTripPassenger && (
              <button type="button" onClick={() => setConfirmCancel(true)} className="vs-btn-outline text-xs py-2">
                Cancel Request
              </button>
            )}
          </div>
        </div>
      )}

      {/* STAGE 3: DRIVER APPROACHING BANNER ("YOUR AUTO IS ON THE WAY") */}
      {bookingState === 'driver_approaching' && (
        <div className="vs-card p-4 border-l-4 border-l-indiaGreen bg-indiaGreen-50/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase text-indiaGreen-700">Your Auto Is On The Way</p>
            <p className="text-sm font-bold text-navy mt-0.5">
              {trip.driverName} &bull; <span className="font-mono">{trip.vehicleRegistration}</span>
            </p>
            <p className="text-xs text-slate-700 mt-0.5">
              {distanceToPickupKm !== null
                ? `Distance away: ${distanceToPickupKm} km • Expected arrival: ~${etaToPickupMins} min`
                : "Waiting for driver's latest location."}
            </p>
          </div>
          <div className="text-right text-xs">
            <span className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-bold ${
              delayStatus.state === 'on_time' ? 'bg-indiaGreen text-white' : 'bg-amber-100 text-amber-900 border border-amber-300'
            }`}>
              <Clock className="h-3 w-3" /> {delayStatus.message}
            </span>
          </div>
        </div>
      )}

      {/* STAGE 4: DRIVER ARRIVED + PICKUP CONFIDENCE CHECK */}
      {bookingState === 'driver_arrived' && (
        <div className="vs-card p-5 border-2 border-indiaGreen bg-indiaGreen-50 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase text-indiaGreen-700">Driver Arrived at Pickup</p>
              <h3 className="text-lg font-bold text-navy">
                Look for <span className="font-mono bg-white px-2 py-0.5 rounded border">{trip.vehicleRegistration}</span>
              </h3>
              <p className="text-xs text-slate-700 mt-0.5">
                <MapPin className="inline h-3.5 w-3.5 mr-1 text-indiaGreen" />
                {trip.pickupName}{trip.pickupLandmark ? ` — ${trip.pickupLandmark}` : ''}
              </p>
            </div>
            {trip.vehicleConfirmedByPassenger && (
              <span className="inline-flex items-center gap-1 rounded-full bg-indiaGreen text-white px-3 py-1 text-xs font-bold">
                <CheckCircle2 className="h-3.5 w-3.5" /> Vehicle Confirmed
              </span>
            )}
          </div>

          {trip.isPrepaid && isTripPassenger && trip.prepaidPin && (
            <div className="rounded-md border-2 border-navy bg-navy-50 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-navy">
                Prepaid Slip ({trip.prepaidCounterName || 'Counter'}) — Share PIN ONLY after boarding:
              </span>
              <span className="font-mono text-xl font-black tracking-[0.2em] text-navy bg-white border border-navy/30 rounded px-3 py-0.5">
                {trip.prepaidPin}
              </span>
            </div>
          )}

          {isTripPassenger && !trip.vehicleConfirmedByPassenger && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPlateCheckResult(confirmPickupVehicle(trip.id, plateInput));
              }}
              className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-indiaGreen/20"
            >
              <input
                className="vs-input bg-white uppercase text-xs flex-1"
                placeholder={`Confirm plate you see (e.g. ${trip.vehicleRegistration})`}
                value={plateInput}
                onChange={(e) => setPlateInput(e.target.value)}
              />
              <button type="submit" className="vs-btn-green text-xs py-2 shrink-0">
                Verify Auto Matches
              </button>
            </form>
          )}
          {plateCheckResult && (
            <p className={`text-xs font-bold ${plateCheckResult.ok ? 'text-indiaGreen-800' : 'text-red-700'}`}>
              {plateCheckResult.message}
            </p>
          )}
        </div>
      )}

      {/* STAGE 5: ROUTE DEVIATION STATUS BANNER DURING ACTIVE TRIP */}
      {bookingState === 'trip_started' && (
        <div className={`rounded-lg border-2 p-3.5 flex flex-wrap items-start justify-between gap-3 ${deviationCopy.bannerClass}`}>
          <div className="flex items-start gap-2.5">
            {liveState?.deviationStatus === 'on_route' ? (
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5 text-indiaGreen" />
            ) : (
              <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            )}
            <div>
              <p className="font-bold text-sm">{deviationCopy.message}</p>
              <p className="text-xs opacity-90 mt-0.5">
                {deviationCopy.note}
                {liveState?.distanceOffRouteM ? ` (Offset: ${liveState.distanceOffRouteM} m)` : ''}
              </p>
            </div>
          </div>
          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${deviationCopy.badgeClass}`}>
            {deviationCopy.title}
          </span>
        </div>
      )}

      {/* MAIN LIVE MAP — Hybrid: Driver uses OpenStreetMap (Leaflet); Passenger uses Google Maps */}
      {!receipt && (
        <div className="vs-card p-3 sm:p-4 space-y-2">
          {isTripDriver ? (
            <DriverOsmMap
              center={driverPos ? [driverPos.lat, driverPos.lng] : [pickupPt.lat, pickupPt.lng]}
              zoom={14}
              driverPosition={gps.position || (driverPos ? { lat: driverPos.lat, lng: driverPos.lng, accuracy: liveState?.driverAccuracyM } : null)}
              pickup={{ ...pickupPt, label: trip.pickupName }}
              destination={{ ...destPt, label: trip.destinationName }}
              plannedRoute={bookingState === 'trip_started' ? activeRoute : plannedRoute}
              isSharingLive={Boolean(gps.isWatching || liveState?.isSharingActive)}
              onLocateMe={gps.locateOnce}
              locating={gps.status === 'locating'}
              gpsError={gps.errorMessage}
              heightClass="h-[46vh] min-h-[310px]"
            />
          ) : (
            <>
              <PassengerMapLibreView
                center={driverPos ? [driverPos.lat, driverPos.lng] : [pickupPt.lat, pickupPt.lng]}
                zoom={14}
                markers={markers}
                polylines={polylines}
                userPosition={isTripPassenger ? gps.position : undefined}
                onLocateMe={gps.locateOnce}
                locating={gps.status === 'locating'}
                gpsError={gps.errorMessage}
                heightClass="h-[46vh] min-h-[310px]"
              />
              <div className="flex flex-wrap gap-4 text-[11px] font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-indiaGreen" /> P: Pickup</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-saffron" /> A: Driver Auto</span>
                <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-red-600" /> D: Destination</span>
                <span className="inline-flex items-center gap-1"><span className="h-1 w-4 bg-navy rounded" /> Planned</span>
                {Boolean(liveState?.rerouteCount) && (
                  <span className="inline-flex items-center gap-1"><span className="h-1 w-4 bg-red-600 rounded" /> Rerouted</span>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* DRIVER ASSIGNED / LIVE NAVIGATION INFO PANEL */}
      {!receipt && (
        <div className="vs-card p-5 border-t-4 border-t-navy space-y-4">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center sm:text-left">
            <div className="rounded-md bg-navy-50 border border-navy/15 p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                {bookingState === 'driver_approaching' ? 'Driver Distance' : 'Remaining Dist'}
              </p>
              <p className="text-2xl font-extrabold text-navy tabular-nums">
                {bookingState === 'driver_approaching' && distanceToPickupKm !== null
                  ? `${distanceToPickupKm} km`
                  : `${remainingKm} km`}
              </p>
            </div>
            <div className="rounded-md bg-saffron-50 border border-saffron/30 p-3">
              <p className="text-[11px] font-semibold uppercase text-saffron-700">Estimated ETA</p>
              <p className="text-2xl font-extrabold text-navy tabular-nums">
                {bookingState === 'driver_approaching' && etaToPickupMins !== null
                  ? `${etaToPickupMins} min`
                  : `${etaMins} min`}
              </p>
            </div>
            <div className="rounded-md bg-slate-50 border border-slate-200 p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-500">Travelled / Total</p>
              <p className="text-lg font-bold text-navy tabular-nums mt-0.5">{travelledKm} / {totalKm} km</p>
            </div>
            <div className="rounded-md bg-indiaGreen-50 border border-indiaGreen/25 p-3">
              <p className="text-[11px] font-semibold uppercase text-indiaGreen-700">Est. Fare</p>
              <p className="text-2xl font-extrabold text-indiaGreen-700 tabular-nums">{formatCurrency(trip.estimatedFare)}</p>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
            <div className="h-full rounded-full bg-indiaGreen transition-all duration-300" style={{ width: `${progressPct}%` }} />
          </div>

          {/* Ride Confirmation Details (Prominent Plate + Real Call tel: + Real-Time Chat) */}
          {trip.driverId && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-200">
              <div className="flex items-center gap-3.5">
                <div className="h-14 w-14 rounded-full bg-navy text-white font-extrabold flex items-center justify-center text-lg shrink-0 ring-2 ring-saffron">
                  {(trip.driverName || 'D').split(' ').map((n) => n[0]).join('').slice(0, 2)}
                </div>
                <div className="text-xs space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-base font-extrabold tracking-wider bg-amber-100 border border-amber-400 text-navy px-2.5 py-0.5 rounded">
                      {trip.vehicleRegistration}
                    </span>
                    {assignedDriver?.verificationStatus === 'verified' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indiaGreen-50 border border-indiaGreen/30 text-indiaGreen-700 px-2 py-0.5 font-bold text-[10px] uppercase">
                        <ShieldCheck className="h-3 w-3" /> Verified
                      </span>
                    )}
                  </div>
                  <p className="font-bold text-navy text-sm">
                    {trip.driverName} &bull; {assignedDriver?.vehicle.makeModel || 'Auto-Rickshaw'}
                    {assignedDriver?.ratingSummary.count ? ` • ${assignedDriver.ratingSummary.avg} ★` : ''}
                  </p>
                  <p className="text-slate-500">
                    Booking: <code className="font-mono">{trip.referenceCode}</code> &bull; Contact:{' '}
                    {isTripPassenger ? maskPhoneNumber(assignedDriver?.phone) : 'Protected'}
                    {liveState?.lastDriverUpdateAt ? ` • Last GPS: ${formatDateTime(liveState.lastDriverUpdateAt)}` : " • Waiting for driver's live location."}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 no-print">
                {isTripPassenger && (
                  <>
                    {assignedDriver?.phone ? (
                      <a
                        href={`tel:${assignedDriver.phone.replace(/[^+\d]/g, '')}`}
                        className="vs-btn-green text-xs py-2"
                      >
                        <Phone className="h-3.5 w-3.5" /> Call Driver
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-500">
                        Driver Phone Unavailable
                      </span>
                    )}
                    <button type="button" onClick={() => setMessageModal(true)} className="vs-btn-primary text-xs py-2 relative">
                      <MessageSquare className="h-3.5 w-3.5" /> Message Driver
                      {tripChatCount > 0 && (
                        <span className="ml-1 rounded-full bg-saffron px-1.5 text-[10px] font-bold text-white">
                          {tripChatCount}
                        </span>
                      )}
                    </button>
                    <button type="button" onClick={handleShareTrip} className="vs-btn-saffron text-xs py-2">
                      <Share2 className="h-3.5 w-3.5" /> Share Trip
                    </button>
                    {bookingState !== 'trip_started' && (
                      <button type="button" onClick={() => setConfirmCancel(true)} className="vs-btn-outline text-xs py-2 text-red-700 border-red-200 hover:bg-red-50">
                        <XCircle className="h-3.5 w-3.5" /> Cancel
                      </button>
                    )}
                    <a href="tel:112" className="vs-btn-danger text-xs py-2">
                      <Phone className="h-3.5 w-3.5" /> 112
                    </a>
                  </>
                )}
                {isTripDriver && (
                  <>
                    <button type="button" onClick={() => setMessageModal(true)} className="vs-btn-primary text-xs py-2">
                      <MessageSquare className="h-3.5 w-3.5" /> Message Passenger
                      {tripChatCount > 0 && (
                        <span className="ml-1 rounded-full bg-saffron px-1.5 text-[10px] font-bold text-white">
                          {tripChatCount}
                        </span>
                      )}
                    </button>
                    <a
                      href={buildGoogleMapsDirectionsUrl({ origin: driverPos || pickupPt, destination: bookingState === 'driver_approaching' ? pickupPt : destPt })}
                      target="_blank"
                      rel="noreferrer"
                      className="vs-btn-outline text-xs py-2"
                    >
                      <Navigation className="h-3.5 w-3.5" /> External Nav <ExternalLink className="h-3 w-3" />
                    </a>
                  </>
                )}
              </div>
            </div>
          )}

          {createdShareToken && (
            <div className="rounded-md bg-indiaGreen-50 border border-indiaGreen/30 p-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-indiaGreen-800">
                Family Live Watch link created (expires in 4 hrs):{' '}
                <Link to={`/watch/${createdShareToken}`} className="underline font-mono text-navy">
                  /watch/{createdShareToken}
                </Link>
              </span>
              <Link to={`/watch/${createdShareToken}`} className="vs-btn-green text-[11px] py-1 px-2.5">
                Preview Family View
              </Link>
            </div>
          )}

          {/* Explicit Driver Lifecycle Controls */}
          {isTripDriver && (
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-700">
                <p className="font-bold text-navy text-sm">Driver Workflow Controls</p>
                <p>Live GPS sharing starts explicitly when heading to pickup/trip and stops on completion or cancellation.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {bookingState === 'driver_accepted' && (
                  <button
                    type="button"
                    onClick={() => {
                      transitionBookingState(trip.id, 'driver_approaching', 'Driver began heading to pickup.');
                      startDeviceGpsStream();
                    }}
                    className="vs-btn-primary text-xs py-2"
                  >
                    <Navigation className="h-4 w-4" /> Head to Pickup (Share GPS)
                  </button>
                )}
                {bookingState === 'driver_approaching' && (
                  <button
                    type="button"
                    onClick={() =>
                      confirmDriverArrived(
                        trip.id,
                        gps.position || pickupPt,
                        gps.position?.accuracy ?? 120
                      )
                    }
                    className="vs-btn-saffron text-xs py-2"
                  >
                    Confirm Arrival at Pickup
                  </button>
                )}
                {bookingState === 'driver_arrived' && (
                  <>
                    {trip.isPrepaid && !trip.prepaidPinVerified ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          setPinCheckResult(verifyPrepaidPin(trip.id, pinInput));
                        }}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <input
                          className="vs-input w-32 bg-white font-mono text-center tracking-widest text-sm py-1.5"
                          maxLength={4}
                          placeholder="4-digit PIN"
                          value={pinInput}
                          onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                        />
                        <button type="submit" className="vs-btn-saffron text-xs py-2">
                          Verify Prepaid PIN
                        </button>
                        {pinCheckResult && !pinCheckResult.ok && (
                          <span className="text-[11px] font-bold text-red-700">{pinCheckResult.message}</span>
                        )}
                      </form>
                    ) : (
                      <button type="button" onClick={handleStartTrip} className="vs-btn-green text-xs py-2.5 px-4">
                        <Play className="h-4 w-4" /> Start Trip
                      </button>
                    )}
                  </>
                )}
                {bookingState === 'trip_started' && (
                  <>
                    <button
                      type="button"
                      onClick={gps.isWatching ? gps.stopWatching : startDeviceGpsStream}
                      className={gps.isWatching ? 'vs-btn-outline text-xs py-2' : 'vs-btn-primary text-xs py-2'}
                    >
                      <LocateFixed className="h-4 w-4" /> {gps.isWatching ? 'Pause Device GPS' : 'Resume GPS'}
                    </button>
                    <button type="button" onClick={() => setConfirmComplete(true)} className="vs-btn-danger text-xs py-2">
                      <Square className="h-4 w-4" /> Complete Trip
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Clearly Labelled DEMO Simulation Controls */}
      {!receipt && (isTripDriver || isAdmin) && bookingState !== 'searching' && (
        <div className="vs-card p-4 border-l-4 border-l-amber-500 bg-amber-50/50 space-y-2.5 no-print">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase text-amber-900 flex items-center gap-1.5">
              <FlaskConical className="h-4 w-4" />
              DEMO Simulation Controls — NOT Live GPS (For Testing Without 2 Phones)
            </p>
            <button type="button" onClick={() => setSimStep(0)} className="text-[11px] font-semibold text-navy underline inline-flex items-center gap-1">
              <RotateCcw className="h-3 w-3" /> Reset Step
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {(bookingState === 'driver_accepted' || bookingState === 'driver_approaching') && (
              <>
                <button type="button" onClick={simApproachDriver} className="vs-btn-primary text-xs py-1.5 px-3">
                  Simulate Approaching Pickup
                </button>
                <button type="button" onClick={simArrivedWeakGps} className="vs-btn-outline text-xs py-1.5 px-3">
                  Test Arrival w/ Weak GPS (Blocked!)
                </button>
                <button type="button" onClick={simArrivedGoodGps} className="vs-btn-green text-xs py-1.5 px-3">
                  Simulate Arrived (Good GPS)
                </button>
              </>
            )}
            {bookingState === 'trip_started' && (
              <>
                <button type="button" onClick={simFollowRoute} className="vs-btn-green text-xs py-1.5 px-3">
                  Step Along Route (GREEN)
                </button>
                <button type="button" onClick={simOffRoute} className="vs-btn-saffron text-xs py-1.5 px-3">
                  Simulate Off-Route (ORANGE → RED + Reroute)
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Booking Status & Route Event History */}
      {trip.bookingHistory && trip.bookingHistory.length > 0 && (
        <div className="vs-card p-4 space-y-2 no-print">
          <h3 className="text-xs font-bold uppercase text-navy">Booking Status History</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {trip.bookingHistory.slice(0, 6).map((h) => (
              <div key={h.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <StatusBadge status={h.toState} className="mr-2" />
                  <span className="text-slate-700">{h.note}</span>
                </span>
                <span className="text-slate-400">{formatDateTime(h.timestamp)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <TripChatModal
        open={messageModal}
        tripId={trip.id}
        counterpartyLabel={isTripDriver ? trip.passengerName : `${trip.driverName || 'Driver'} (${trip.vehicleRegistration || ''})`}
        onClose={() => setMessageModal(false)}
      />

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel Booking?"
        message="This will cancel your booking immediately and stop any active GPS location sharing."
        confirmLabel="Yes, Cancel"
        variant="danger"
        onConfirm={() => cancelBooking(trip.id, isTripDriver ? 'driver' : 'passenger', 'Cancelled via live tracking screen.')}
        onCancel={() => setConfirmCancel(false)}
      />

      <ConfirmDialog
        open={confirmComplete}
        title="Complete Trip & Generate Receipt?"
        message={`This marks ${trip.referenceCode} complete, saves end location & fare receipt, and stops live GPS sharing immediately.`}
        confirmLabel="Complete Trip"
        variant="green"
        onConfirm={() => {
          gps.stopWatching();
          completeActiveTrip(trip.id, trip.estimatedFare);
        }}
        onCancel={() => setConfirmComplete(false)}
      />
    </div>
  );
};
