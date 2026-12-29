import type {
  BookingState,
  Driver,
  FareTariff,
  LatLngPoint,
  Trip,
  TripReceipt,
} from '../types';
import { distanceKm, distanceMeters, estimateEtaMinutes } from './routeTracking';

export const ALLOWED_BOOKING_TRANSITIONS: Record<BookingState, BookingState[]> = {
  searching: [
    'driver_assigned',
    'no_drivers_available',
    'passenger_cancelled',
    'timed_out',
  ],
  driver_assigned: [
    'driver_accepted',
    'driver_rejected',
    'searching',
    'passenger_cancelled',
    'timed_out',
  ],
  driver_accepted: [
    'driver_approaching',
    'driver_arrived',
    'driver_cancelled',
    'passenger_cancelled',
    'interrupted',
  ],
  driver_approaching: [
    'driver_arrived',
    'driver_cancelled',
    'passenger_cancelled',
    'interrupted',
  ],
  driver_arrived: [
    'trip_started',
    'passenger_no_show',
    'driver_cancelled',
    'passenger_cancelled',
    'interrupted',
  ],
  trip_started: ['trip_completed', 'interrupted'],
  trip_completed: [],
  no_drivers_available: ['searching', 'passenger_cancelled'],
  driver_rejected: ['searching', 'no_drivers_available', 'passenger_cancelled'],
  driver_cancelled: ['searching', 'no_drivers_available', 'passenger_cancelled'],
  passenger_cancelled: [],
  timed_out: ['searching', 'passenger_cancelled'],
  passenger_no_show: ['searching'],
  interrupted: [],
};

export function canTransitionBooking(from: BookingState, to: BookingState): boolean {
  if (from === to) return true;
  return ALLOWED_BOOKING_TRANSITIONS[from]?.includes(to) ?? false;
}

export function mapTripStatusToBookingState(trip: Trip): BookingState {
  if (trip.bookingState) return trip.bookingState;
  switch (trip.status) {
    case 'requested':
      return trip.driverId ? 'driver_assigned' : 'searching';
    case 'accepted':
      return 'driver_accepted';
    case 'in_progress':
      return 'trip_started';
    case 'completed':
      return 'trip_completed';
    case 'cancelled':
      return trip.cancelledBy === 'driver' ? 'driver_cancelled' : 'passenger_cancelled';
    default:
      return 'searching';
  }
}

export function mapBookingStateToLegacyStatus(state: BookingState): Trip['status'] {
  switch (state) {
    case 'searching':
    case 'driver_assigned':
      return 'requested';
    case 'driver_accepted':
    case 'driver_approaching':
    case 'driver_arrived':
      return 'accepted';
    case 'trip_started':
      return 'in_progress';
    case 'trip_completed':
      return 'completed';
    default:
      return 'cancelled';
  }
}

export interface EligibleDriverMatch {
  driver: Driver;
  distanceToPickupKm: number;
  etaMinutes: number;
  isLiveGps: boolean;
}

export function findEligibleDrivers(params: {
  drivers: Driver[];
  pickup: LatLngPoint;
  excludedDriverIds?: string[];
  maxRadiusKm?: number;
  requireLiveGps?: boolean;
}): EligibleDriverMatch[] {
  const excluded = new Set(params.excludedDriverIds || []);
  const maxRadius = params.maxRadiusKm ?? 15;

  return params.drivers
    .filter((d) => {
      if (d.verificationStatus !== 'verified') return false;
      if (!d.isAvailable) return false;
      if (excluded.has(d.id)) return false;
      if (params.requireLiveGps && !d.vehicle.isLocationSharing) return false;
      return true;
    })
    .map((d) => {
      const dist = distanceKm(
        { lat: d.vehicle.lastLat, lng: d.vehicle.lastLng },
        params.pickup
      );
      return {
        driver: d,
        distanceToPickupKm: dist,
        etaMinutes: estimateEtaMinutes(dist, 20),
        isLiveGps: Boolean(d.vehicle.isLocationSharing),
      };
    })
    .filter((m) => m.distanceToPickupKm <= maxRadius)
    .sort((a, b) => a.distanceToPickupKm - b.distanceToPickupKm);
}

/**
 * Pickup geofence arrival guard:
 * Never marks a driver as ARRIVED when GPS accuracy is poor (> 80 m).
 */
export function checkPickupArrival(params: {
  driverPos: LatLngPoint;
  pickupPos: LatLngPoint;
  accuracyMeters: number;
  geofenceRadiusMeters?: number;
  maxAcceptableAccuracyMeters?: number;
}): {
  arrived: boolean;
  distanceMeters: number;
  reason: 'within_geofence' | 'poor_gps_accuracy' | 'too_far';
  message: string;
} {
  const radius = params.geofenceRadiusMeters ?? 65;
  const maxAcc = params.maxAcceptableAccuracyMeters ?? 80;
  const distM = Math.round(distanceMeters(params.driverPos, params.pickupPos));

  if (params.accuracyMeters > maxAcc) {
    return {
      arrived: false,
      distanceMeters: distM,
      reason: 'poor_gps_accuracy',
      message: `GPS accuracy too weak (±${Math.round(params.accuracyMeters)} m). Waiting for a clearer signal before confirming arrival.`,
    };
  }
  if (distM <= radius) {
    return {
      arrived: true,
      distanceMeters: distM,
      reason: 'within_geofence',
      message: `Driver arrived within ${distM} m of pickup location.`,
    };
  }
  return {
    arrived: false,
    distanceMeters: distM,
    reason: 'too_far',
    message: `Driver is still ${distM} m away from the pickup point.`,
  };
}

export type DelayState = 'on_time' | 'weak_gps' | 'stale_gps' | 'possible_traffic_delay' | 'significant_delay';

export function detectPickupDelay(params: {
  elapsedApproachingMinutes: number;
  lastUpdateAt?: string;
  accuracyMeters?: number;
  movementMetersLastWindow?: number;
  isOnline?: boolean;
}): { state: DelayState; message: string; offerCancel: boolean } {
  if (params.isOnline === false) {
    return {
      state: 'stale_gps',
      message: 'Connection interrupted. Waiting to refresh driver arrival ETA.',
      offerCancel: false,
    };
  }
  if (!params.lastUpdateAt) {
    return {
      state: 'stale_gps',
      message: "Waiting for driver's latest location.",
      offerCancel: params.elapsedApproachingMinutes >= 4,
    };
  }
  const ageSec = (Date.now() - new Date(params.lastUpdateAt).getTime()) / 1000;
  if (ageSec > 45) {
    return {
      state: 'stale_gps',
      message: "Waiting for driver's latest location.",
      offerCancel: params.elapsedApproachingMinutes >= 5,
    };
  }
  if ((params.accuracyMeters ?? 0) > 120) {
    return {
      state: 'weak_gps',
      message: `Driver GPS signal is weak (±${Math.round(params.accuracyMeters || 0)} m). ETA may fluctuate briefly.`,
      offerCancel: false,
    };
  }
  const movedM = params.movementMetersLastWindow ?? 999;
  if (params.elapsedApproachingMinutes >= 6 && movedM < 40) {
    return {
      state: 'significant_delay',
      message:
        'Significant arrival delay detected — driver has shown limited progress toward pickup. This may be due to heavy traffic or roadblock. You may wait or cancel per policy.',
      offerCancel: true,
    };
  }
  if (params.elapsedApproachingMinutes >= 3 && movedM < 50) {
    return {
      state: 'possible_traffic_delay',
      message: 'Possible traffic delay — driver is moving slowly toward pickup. Monitoring updated ETA.',
      offerCancel: false,
    };
  }
  return {
    state: 'on_time',
    message: 'Driver is progressing smoothly toward pickup.',
    offerCancel: false,
  };
}

export function buildTripReceipt(params: {
  trip: Trip;
  tariff: FareTariff;
  finalDistanceKm: number;
  durationMinutes: number;
  waitingMinutes?: number;
  finalFarePaid?: number;
}): TripReceipt {
  const waiting = params.waitingMinutes ?? params.trip.waitingMinutes ?? 0;
  const distKm = Math.max(0.5, Number(params.finalDistanceKm.toFixed(2)));
  const extraKm = Math.max(0, Number((distKm - params.tariff.includedDistanceKm).toFixed(2)));
  const extraDistanceCharge = Number((extraKm * params.tariff.perKmRate).toFixed(2));
  const billableWait = Math.max(0, waiting - 5);
  const waitCharge = billableWait > 0 ? Math.ceil(billableWait / 15) * params.tariff.waitingChargePer15Min : 0;
  const subtotal = Number((params.tariff.minimumFare + extraDistanceCharge + waitCharge).toFixed(2));
  const nightCharge = params.trip.isNightTrip
    ? Number(((subtotal * params.tariff.nightSurchargePercent) / 100).toFixed(2))
    : 0;
  const calculatedTotal = Math.round(subtotal + nightCharge);
  const finalFare = Math.round(params.finalFarePaid ?? params.trip.finalFarePaid ?? calculatedTotal);

  return {
    receiptNumber: params.trip.receiptNumber || `RCP-${params.trip.referenceCode.replace(/^TRP-/, '')}`,
    bookingReference: params.trip.referenceCode,
    issuedAt: params.trip.completedAt || new Date().toISOString(),
    pickupName: params.trip.pickupName,
    destinationName: params.trip.destinationName,
    driverName: params.trip.driverName || 'Assigned Driver',
    vehicleRegistration: params.trip.vehicleRegistration || '—',
    distanceKm: distKm,
    durationMinutes: Math.max(1, Math.round(params.durationMinutes)),
    waitingMinutes: waiting,
    baseFare: params.tariff.minimumFare,
    extraDistanceKm: extraKm,
    extraDistanceCharge,
    waitingCharge: waitCharge,
    nightCharge,
    estimatedFare: params.trip.estimatedFare,
    finalFare,
    tariffVersionCode: params.tariff.versionCode,
    isSampleTariff: params.tariff.isSampleDemo,
    disclaimer:
      'Estimated & recorded prototype receipt — NOT a legally binding tax invoice or guaranteed metered fare. Official payable fare depends on calibrated meter and District Transport Authority orders.',
  };
}

export function maskPhoneNumber(phone?: string): string {
  if (!phone) return 'Protected Contact';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 6) return 'Protected Contact';
  return `+91 ${digits.slice(0, 2)}•••-••${digits.slice(-3)}`;
}

export function checkVehiclePlateMatch(bookedPlate?: string, enteredPlate?: string): boolean {
  const clean = (s?: string) => (s || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (!bookedPlate || !enteredPlate) return false;
  return clean(bookedPlate) === clean(enteredPlate);
}
