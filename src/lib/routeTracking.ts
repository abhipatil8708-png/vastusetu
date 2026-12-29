import type { LatLngPoint, RouteDeviationStatus } from '../types';

const EARTH_RADIUS_M = 6371000;

export function distanceMeters(a: LatLngPoint, b: LatLngPoint): number {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function distanceKm(a: LatLngPoint, b: LatLngPoint): number {
  return Number((distanceMeters(a, b) / 1000).toFixed(2));
}

/**
 * Perpendicular distance in meters from point P to line segment A-B
 * using local equirectangular projection (accurate to <0.1% at city scale).
 */
export function pointToSegmentDistanceMeters(p: LatLngPoint, a: LatLngPoint, b: LatLngPoint): number {
  const refLatRad = (((a.lat + b.lat) / 2) * Math.PI) / 180;
  const cosLat = Math.cos(refLatRad);

  const toXY = (pt: LatLngPoint) => ({
    x: (pt.lng - a.lng) * (Math.PI / 180) * EARTH_RADIUS_M * cosLat,
    y: (pt.lat - a.lat) * (Math.PI / 180) * EARTH_RADIUS_M,
  });

  const pXY = toXY(p);
  const bXY = toXY(b);
  const segLenSq = bXY.x * bXY.x + bXY.y * bXY.y;

  if (segLenSq === 0) return Math.hypot(pXY.x, pXY.y);

  const t = Math.max(0, Math.min(1, (pXY.x * bXY.x + pXY.y * bXY.y) / segLenSq));
  const projX = t * bXY.x;
  const projY = t * bXY.y;
  return Math.hypot(pXY.x - projX, pXY.y - projY);
}

export function distanceFromPolylineMeters(point: LatLngPoint, polyline: LatLngPoint[]): number {
  if (polyline.length === 0) return 0;
  if (polyline.length === 1) return distanceMeters(point, polyline[0]);

  let minDist = Infinity;
  for (let i = 0; i < polyline.length - 1; i++) {
    const d = pointToSegmentDistanceMeters(point, polyline[i], polyline[i + 1]);
    if (d < minDist) minDist = d;
  }
  return Math.round(minDist);
}

export function polylineLengthKm(polyline: LatLngPoint[]): number {
  let totalM = 0;
  for (let i = 0; i < polyline.length - 1; i++) {
    totalM += distanceMeters(polyline[i], polyline[i + 1]);
  }
  return Number((totalM / 1000).toFixed(2));
}

/**
 * Clean fallback route corridor generator when Google Directions API key is not configured.
 * Clearly labelled as an interpolated corridor (NOT a real turn-by-turn road polyline).
 */
export function buildInterpolatedRoute(
  from: LatLngPoint,
  to: LatLngPoint,
  segments = 12
): LatLngPoint[] {
  const pts: LatLngPoint[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    // Slight smooth road-like curve offset on middle segments
    const curve = Math.sin(t * Math.PI) * 0.0008;
    pts.push({
      lat: Number((from.lat + (to.lat - from.lat) * t + curve).toFixed(6)),
      lng: Number((from.lng + (to.lng - from.lng) * t - curve * 0.6).toFixed(6)),
    });
  }
  return pts;
}

export function evaluateDeviation(params: {
  driverPos: LatLngPoint;
  accuracyMeters?: number;
  plannedRoute: LatLngPoint[];
  previousOffRouteCount: number;
  toleranceMeters?: number;
  severeMeters?: number;
}): {
  distanceOffRouteM: number;
  consecutiveOffRouteCount: number;
  status: RouteDeviationStatus;
  shouldReroute: boolean;
  skippedDueToWeakGps: boolean;
} {
  const tolerance = params.toleranceMeters ?? 120;
  const severe = params.severeMeters ?? 200;
  const accuracy = params.accuracyMeters ?? 20;

  // Guard against false positives caused by weak GPS signal (> 150 m accuracy)
  if (accuracy > 150) {
    return {
      distanceOffRouteM: distanceFromPolylineMeters(params.driverPos, params.plannedRoute),
      consecutiveOffRouteCount: params.previousOffRouteCount,
      status: params.previousOffRouteCount >= 3 ? 'deviated' : params.previousOffRouteCount >= 1 ? 'checking' : 'on_route',
      shouldReroute: false,
      skippedDueToWeakGps: true,
    };
  }

  const distM = distanceFromPolylineMeters(params.driverPos, params.plannedRoute);

  if (distM <= tolerance) {
    return {
      distanceOffRouteM: distM,
      consecutiveOffRouteCount: 0,
      status: 'on_route',
      shouldReroute: false,
      skippedDueToWeakGps: false,
    };
  }

  const nextCount = params.previousOffRouteCount + 1;
  if (nextCount >= 3 && distM >= severe) {
    return {
      distanceOffRouteM: distM,
      consecutiveOffRouteCount: nextCount,
      status: 'deviated',
      shouldReroute: true,
      skippedDueToWeakGps: false,
    };
  }

  return {
    distanceOffRouteM: distM,
    consecutiveOffRouteCount: nextCount,
    status: 'checking',
    shouldReroute: nextCount === 2,
    skippedDueToWeakGps: false,
  };
}

export function getDeviationCopy(status: RouteDeviationStatus): {
  title: string;
  message: string;
  note: string;
  badgeClass: string;
  bannerClass: string;
} {
  if (status === 'deviated') {
    return {
      title: 'Route Deviation Detected',
      message: 'Route deviation detected. Please check your journey.',
      note: 'A deviation can happen for valid reasons (traffic, roadwork, or passenger request). Never assume wrongdoing automatically.',
      badgeClass: 'bg-red-600 text-white',
      bannerClass: 'bg-red-50 border-red-300 text-red-900',
    };
  }
  if (status === 'checking') {
    return {
      title: 'Checking Alternative Route',
      message: 'Driver has moved away from the planned route. Checking an alternative route.',
      note: 'Waiting for consecutive accurate GPS updates before raising a deviation alert to avoid false alarms.',
      badgeClass: 'bg-saffron text-white',
      bannerClass: 'bg-amber-50 border-amber-300 text-amber-900',
    };
  }
  return {
    title: 'On Planned Route',
    message: 'Driver is following the planned route.',
    note: 'Live GPS points match the recommended corridor within safe tolerance.',
    badgeClass: 'bg-indiaGreen text-white',
    bannerClass: 'bg-indiaGreen-50 border-indiaGreen/30 text-indiaGreen-800',
  };
}

export function computeJourneyProgress(params: {
  totalPlannedKm: number;
  distanceTravelledKm: number;
  remainingKm: number;
}): number {
  const denom = Math.max(0.2, params.totalPlannedKm, params.distanceTravelledKm + params.remainingKm);
  const ratio = params.distanceTravelledKm / denom;
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

export function estimateEtaMinutes(remainingKm: number, avgSpeedKmh = 22): number {
  if (remainingKm <= 0.1) return 1;
  return Math.max(1, Math.round((remainingKm / avgSpeedKmh) * 60));
}

export type GpsHealthState = 'waiting' | 'live' | 'weak_signal' | 'stale' | 'offline';

export function getGpsHealth(params: {
  isOnline: boolean;
  lastUpdatedAt?: string;
  accuracyMeters?: number;
}): { state: GpsHealthState; label: string } {
  if (!params.isOnline) {
    return { state: 'offline', label: 'Internet disconnected' };
  }
  if (!params.lastUpdatedAt) {
    return { state: 'waiting', label: "Waiting for driver's GPS location" };
  }
  const ageSec = (Date.now() - new Date(params.lastUpdatedAt).getTime()) / 1000;
  if (ageSec > 45) {
    return { state: 'stale', label: 'Signal paused — waiting for next GPS update' };
  }
  if ((params.accuracyMeters ?? 0) > 120) {
    return { state: 'weak_signal', label: `Weak GPS signal (±${Math.round(params.accuracyMeters || 0)}m)` };
  }
  return { state: 'live', label: 'Live GPS Signal Active' };
}
