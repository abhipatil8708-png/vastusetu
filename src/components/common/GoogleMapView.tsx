/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  LocateFixed,
  AlertCircle,
  Navigation,
  Loader2,
  RefreshCw,
  KeyRound,
} from 'lucide-react';
import {
  isGoogleMapsConfigured,
  loadGoogleMaps,
  resetGoogleMapsLoader,
  onGoogleMapsAuthFailure,
  calculateGoogleRoute,
  type RouteMetrics,
} from '../../lib/googleMaps';
import type { LatLngPoint } from '../../types';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  color?: string;
  radius?: number;
  scale?: number;
  label?: string;
  isHotspot?: boolean;
  isLiveGps?: boolean;
}

export interface MapRouteLine {
  from: [number, number];
  to: [number, number];
  color?: string;
  label?: string;
}

export interface MapPolylineOverlay {
  points: LatLngPoint[];
  color: string;
  dashed?: boolean;
  strokeWeight?: number;
}

interface GoogleMapViewProps {
  center: [number, number];
  zoom?: number;
  markers?: MapMarkerItem[];
  route?: MapRouteLine;
  polylines?: MapPolylineOverlay[];
  heightClass?: string;
  userPosition?: { lat: number; lng: number; accuracy?: number } | null;
  onLocateMe?: () => void;
  locating?: boolean;
  gpsError?: string;
  onRouteMetrics?: (metrics: RouteMetrics) => void;
  onMarkerClick?: (markerId: string) => void;
  onMapClick?: (lat: number, lng: number) => void;
}

export const GoogleMapView: React.FC<GoogleMapViewProps> = ({
  center,
  zoom = 14,
  markers = [],
  route,
  polylines = [],
  heightClass = 'h-80',
  userPosition,
  onLocateMe,
  locating = false,
  gpsError,
  onRouteMetrics,
  onMarkerClick,
  onMapClick,
}) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<any>(null);
  const overlaysRef = useRef<any[]>([]);
  const directionsRendererRef = useRef<any>(null);
  const onMapClickRef = useRef(onMapClick);
  const onMarkerClickRef = useRef(onMarkerClick);
  const onRouteMetricsRef = useRef(onRouteMetrics);
  onMapClickRef.current = onMapClick;
  onMarkerClickRef.current = onMarkerClick;
  onRouteMetricsRef.current = onRouteMetrics;

  const [loadState, setLoadState] = useState<'missing_key' | 'loading' | 'ready' | 'error'>(
    isGoogleMapsConfigured ? 'loading' : 'missing_key'
  );
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [routeMetrics, setRouteMetrics] = useState<RouteMetrics | null>(null);
  const [routeError, setRouteError] = useState('');

  const handleRetry = useCallback(() => {
    resetGoogleMapsLoader();
    setLoadError('');
    setAttempt((a) => a + 1);
  }, []);

  useEffect(() => {
    return onGoogleMapsAuthFailure((reason) => {
      setLoadError(reason);
      setLoadState('error');
    });
  }, []);

  // Load real Google Maps JavaScript API
  useEffect(() => {
    if (!isGoogleMapsConfigured) {
      setLoadState('missing_key');
      return;
    }
    if (!mapRef.current) return;

    let active = true;
    setLoadState('loading');

    loadGoogleMaps()
      .then((google) => {
        if (!active || !mapRef.current) return;
        const map = new google.maps.Map(mapRef.current, {
          center: { lat: center[0], lng: center[1] },
          zoom,
          zoomControl: true,
          mapTypeControl: true,
          streetViewControl: false,
          fullscreenControl: true,
          gestureHandling: 'greedy',
        });
        map.addListener('click', (ev: any) => {
          if (ev?.latLng && onMapClickRef.current) {
            onMapClickRef.current(ev.latLng.lat(), ev.latLng.lng());
          }
        });
        instanceRef.current = map;
        directionsRendererRef.current = new google.maps.DirectionsRenderer({
          map,
          suppressMarkers: true,
          polylineOptions: {
            strokeColor: '#183153',
            strokeWeight: 5,
            strokeOpacity: 0.92,
          },
        });
        setLoadState('ready');
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err?.message || 'Unable to initialize Google Maps JavaScript API.');
        setLoadState('error');
      });

    return () => {
      active = false;
      overlaysRef.current.forEach((ov) => ov.setMap(null));
      overlaysRef.current = [];
      if (directionsRendererRef.current) {
        directionsRendererRef.current.setMap(null);
        directionsRendererRef.current = null;
      }
      instanceRef.current = null;
    };
  }, [attempt]);

  // Keep Google Map properly sized inside responsive flex/grid containers
  useEffect(() => {
    if (loadState !== 'ready' || !mapRef.current || !instanceRef.current || !window.google?.maps) return;
    const map = instanceRef.current;
    const el = mapRef.current;
    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          window.google?.maps?.event?.trigger(map, 'resize');
        })
      : null;
    observer?.observe(el);
    window.google.maps.event.trigger(map, 'resize');
    return () => observer?.disconnect();
  }, [loadState]);

  // Recenter smoothly when center changes without active multi-marker bounds
  useEffect(() => {
    if (loadState !== 'ready' || !instanceRef.current) return;
    if (markers.length === 0 && !userPosition && !route) {
      instanceRef.current.setCenter({ lat: center[0], lng: center[1] });
    }
  }, [center[0], center[1], loadState, markers.length, userPosition, route]);

  // Update markers, polylines, passenger GPS dot & auto fitBounds on real Google Map
  useEffect(() => {
    if (loadState !== 'ready' || !instanceRef.current || !window.google?.maps) return;
    const google = window.google;
    const map = instanceRef.current;

    overlaysRef.current.forEach((ov) => ov.setMap(null));
    overlaysRef.current = [];

    const bounds = new google.maps.LatLngBounds();
    let count = 0;

    for (const pl of polylines) {
      if (pl.points.length < 2) continue;
      pl.points.forEach((pt) => {
        bounds.extend(pt);
        count++;
      });
      const poly = new google.maps.Polyline({
        map,
        path: pl.points,
        geodesic: true,
        strokeColor: pl.color,
        strokeOpacity: pl.dashed ? 0.6 : 0.95,
        strokeWeight: pl.strokeWeight ?? (pl.dashed ? 3 : 5),
        icons: pl.dashed
          ? [
              {
                icon: { path: 'M 0,-1 0,1', strokeOpacity: 1, scale: 3 },
                offset: '0',
                repeat: '14px',
              },
            ]
          : undefined,
      });
      overlaysRef.current.push(poly);
    }

    for (const m of markers) {
      const pos = { lat: m.lat, lng: m.lng };
      bounds.extend(pos);
      count++;

      if (m.isHotspot) {
        const circle = new google.maps.Circle({
          map,
          center: pos,
          radius: m.radius || 260,
          strokeColor: m.color || '#DC2626',
          strokeOpacity: 0.85,
          strokeWeight: 2,
          fillColor: m.color || '#F28C28',
          fillOpacity: 0.28,
        });
        const info = new google.maps.InfoWindow({
          content: `<div style="font-size:12px;color:#183153"><strong>${escapeHtml(m.title)}</strong>${
            m.subtitle ? `<br/><span style="color:#475569">${escapeHtml(m.subtitle)}</span>` : ''
          }</div>`,
        });
        circle.addListener('click', () => {
          info.setPosition(pos);
          info.open(map);
          onMarkerClickRef.current?.(m.id);
        });
        overlaysRef.current.push(circle);
      } else {
        const marker = new google.maps.Marker({
          map,
          position: pos,
          title: m.title,
          label: m.label
            ? { text: m.label, color: '#FFFFFF', fontWeight: 'bold', fontSize: '11px' }
            : undefined,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: m.scale ?? (m.label ? 12 : 8.5),
            fillColor: m.color || '#183153',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 2.5,
          },
        });
        const info = new google.maps.InfoWindow({
          content: `<div style="font-size:12px;color:#183153;min-width:140px"><strong>${escapeHtml(m.title)}</strong>${
            m.subtitle ? `<br/><span style="color:#475569">${escapeHtml(m.subtitle)}</span>` : ''
          }${m.isLiveGps ? '<br/><span style="color:#138808;font-weight:700">● Live GPS</span>' : ''}</div>`,
        });
        marker.addListener('click', () => {
          info.open({ anchor: marker, map });
          onMarkerClickRef.current?.(m.id);
        });
        overlaysRef.current.push(marker);
      }
    }

    if (userPosition) {
      const uPos = { lat: userPosition.lat, lng: userPosition.lng };
      bounds.extend(uPos);
      count++;
      overlaysRef.current.push(
        new google.maps.Marker({
          map,
          position: uPos,
          title: 'Your current GPS location',
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 9,
            fillColor: '#2563EB',
            fillOpacity: 1,
            strokeColor: '#FFFFFF',
            strokeWeight: 3,
          },
        })
      );
      if (userPosition.accuracy && userPosition.accuracy < 2000) {
        overlaysRef.current.push(
          new google.maps.Circle({
            map,
            center: uPos,
            radius: userPosition.accuracy,
            strokeColor: '#2563EB',
            strokeOpacity: 0.35,
            strokeWeight: 1,
            fillColor: '#2563EB',
            fillOpacity: 0.12,
          })
        );
      }
    }

    if (count >= 2) {
      map.fitBounds(bounds, 52);
    } else if (count === 1) {
      map.setCenter(bounds.getCenter());
    }
  }, [markers, polylines, userPosition, loadState]);

  useEffect(() => {
    if (!route) {
      setRouteMetrics(null);
      setRouteError('');
      if (directionsRendererRef.current) {
        directionsRendererRef.current.setDirections({ routes: [] });
      }
      return;
    }
    let active = true;
    setRouteError('');
    calculateGoogleRoute(
      { lat: route.from[0], lng: route.from[1] },
      { lat: route.to[0], lng: route.to[1] }
    )
      .then(({ metrics, result }) => {
        if (!active) return;
        setRouteMetrics(metrics);
        onRouteMetricsRef.current?.(metrics);
        if (result && directionsRendererRef.current && polylines.length === 0) {
          directionsRendererRef.current.setDirections(result);
        } else if (!result && isGoogleMapsConfigured) {
          setRouteError('Unable to fetch live Directions route; verify Directions API is enabled for this key.');
        }
      })
      .catch(() => {
        if (!active) return;
        setRouteError('Route calculation failed inside Google Maps.');
      });
    return () => {
      active = false;
    };
  }, [route?.from[0], route?.from[1], route?.to[0], route?.to[1], loadState, polylines.length]);

  return (
    <div className="space-y-2.5 w-full min-w-0">
      <div className={`relative w-full min-h-[220px] rounded-lg border border-slate-300 overflow-hidden bg-slate-100 ${heightClass}`}>
        {/* Real Google Maps DOM mount — always stays inside VahanaSetu */}
        {loadState !== 'missing_key' && loadState !== 'error' && (
          <div ref={mapRef} className="w-full h-full min-h-[220px]" aria-label="Embedded Google Maps interactive view" />
        )}

        {loadState === 'loading' && (
          <div className="absolute inset-0 bg-white/90 flex items-center justify-center gap-2 text-sm font-semibold text-navy z-10">
            <Loader2 className="h-5 w-5 animate-spin text-saffron" />
            Loading Google Maps JavaScript API...
          </div>
        )}

        {/* Honest Error / Missing Key Diagnostic Card — NO fake grid or pretend map! */}
        {(loadState === 'missing_key' || loadState === 'error') && (
          <div className="w-full h-full bg-white p-5 sm:p-6 flex flex-col items-center justify-center text-center overflow-y-auto">
            <div className="h-12 w-12 rounded-full bg-red-50 border border-red-200 text-red-700 flex items-center justify-center mb-3">
              <KeyRound className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-navy">
              {loadState === 'missing_key'
                ? 'Google Maps API Key Required (.env Not Found)'
                : 'Google Maps Could Not Load'}
            </h3>
            <p className="text-xs text-slate-600 max-w-lg mt-1.5 leading-relaxed">
              {loadState === 'missing_key'
                ? 'No .env file with VITE_GOOGLE_MAPS_API_KEY was found in the project root. VahanaSetu will not render a fake map placeholder in place of real Google Maps.'
                : loadError}
            </p>

            <div className="mt-4 w-full max-w-lg rounded-md bg-slate-50 border border-slate-200 p-3.5 text-left text-[11px] text-slate-700 space-y-1.5">
              <p className="font-bold text-navy">To enable real interactive Google Maps right now:</p>
              <ol className="list-decimal list-inside space-y-1">
                <li>In Google Cloud Console, enable <strong>Billing</strong> and these 3 APIs: <strong>Maps JavaScript API</strong>, <strong>Places API</strong>, and <strong>Directions API</strong>.</li>
                <li>Create a browser API key restricted to HTTP referrer <code>http://localhost:5173/*</code>.</li>
                <li>Create <code>vahanasetu\.env</code> and add: <code className="bg-white border px-1 rounded">VITE_GOOGLE_MAPS_API_KEY=AIza...</code></li>
                <li>Restart <code>npm run dev</code> and refresh this page.</li>
              </ol>
            </div>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {isGoogleMapsConfigured && (
                <button type="button" onClick={handleRetry} className="vs-btn-primary text-xs py-2">
                  <RefreshCw className="h-3.5 w-3.5" /> Retry Loading Map
                </button>
              )}
              <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] font-semibold text-slate-600">
                Stays inside VahanaSetu (external redirect disabled)
              </span>
            </div>
          </div>
        )}

        {/* Locate Me button */}
        {onLocateMe && (
          <button
            type="button"
            onClick={onLocateMe}
            disabled={locating}
            className="absolute bottom-3 left-3 z-20 inline-flex items-center gap-1.5 rounded-md bg-white border border-slate-300 px-3 py-2 text-xs font-bold text-navy shadow-md hover:bg-navy-50 disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-saffron-600" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5 text-blue-600" />
            )}
            {locating ? 'Locating...' : 'Locate Me'}
          </button>
        )}
      </div>

      {/* Bottom Meta Row — strictly in-app, zero external Google Maps redirect */}
      {(routeMetrics || routeError || gpsError || userPosition) && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {userPosition && (
            <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 font-semibold text-blue-900">
              ● Your GPS: {userPosition.lat.toFixed(4)}, {userPosition.lng.toFixed(4)}
            </span>
          )}
          {routeMetrics && (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-navy-50 border border-navy/15 px-2.5 py-1 font-semibold text-navy">
              <Navigation className="h-3.5 w-3.5 text-saffron-600" />
              {routeMetrics.distanceText} &bull; {routeMetrics.durationText}
            </span>
          )}
          {routeError && (
            <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {routeError}
            </span>
          )}
          {gpsError && (
            <span className="inline-flex items-center gap-1 text-red-700 font-medium">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {gpsError}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
