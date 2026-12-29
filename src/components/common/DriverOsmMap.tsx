import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, Radio, AlertCircle } from 'lucide-react';
import type { LatLngPoint } from '../../types';

interface DriverOsmMapProps {
  center: [number, number];
  zoom?: number;
  driverPosition?: { lat: number; lng: number; accuracy?: number } | null;
  pickup?: LatLngPoint & { label?: string };
  destination?: LatLngPoint & { label?: string };
  plannedRoute?: LatLngPoint[];
  heightClass?: string;
  isSharingLive?: boolean;
  onLocateMe?: () => void;
  locating?: boolean;
  gpsError?: string;
  fetchOsrmRoute?: boolean;
}

/**
 * Leaflet + OpenStreetMap component dedicated to the Driver Dashboard & Driver active trips.
 * Respects OSM tile & public OSRM usage policies (single route lookup on coordinate change,
 * zero abusive polling, proper attribution).
 */
export const DriverOsmMap: React.FC<DriverOsmMapProps> = ({
  center,
  zoom = 14,
  driverPosition,
  pickup,
  destination,
  plannedRoute,
  heightClass = 'h-80',
  isSharingLive = false,
  onLocateMe,
  locating = false,
  gpsError,
  fetchOsrmRoute = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [osrmCoords, setOsrmCoords] = useState<[number, number][] | null>(null);
  const [osrmDistanceKm, setOsrmDistanceKm] = useState<number | null>(null);
  const [osrmDurationMin, setOsrmDurationMin] = useState<number | null>(null);
  const lastRouteKeyRef = useRef<string>('');

  // Initialize Leaflet map with OpenStreetMap tiles
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Optional respectful one-shot OSRM route lookup when pickup/destination change
  useEffect(() => {
    if (!fetchOsrmRoute || !pickup || !destination) {
      setOsrmCoords(null);
      setOsrmDistanceKm(null);
      setOsrmDurationMin(null);
      return;
    }

    const key = `${pickup.lat.toFixed(4)},${pickup.lng.toFixed(4)}->${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}`;
    if (key === lastRouteKeyRef.current) return;
    lastRouteKeyRef.current = key;

    const controller = new AbortController();
    const url = `https://router.project-osrm.org/route/v1/driving/${pickup.lng},${pickup.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;

    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const route = data?.routes?.[0];
        if (route?.geometry?.coordinates?.length) {
          const latLngs: [number, number][] = route.geometry.coordinates.map(
            (pair: [number, number]) => [pair[1], pair[0]]
          );
          setOsrmCoords(latLngs);
          setOsrmDistanceKm(Number((route.distance / 1000).toFixed(2)));
          setOsrmDurationMin(Math.max(1, Math.round(route.duration / 60)));
        }
      })
      .catch(() => {
        // Respectful fallback: rely on supplied plannedRoute or simple dashed corridor
        setOsrmCoords(null);
      });

    return () => controller.abort();
  }, [fetchOsrmRoute, pickup?.lat, pickup?.lng, destination?.lat, destination?.lng]);

  // Draw markers, GPS accuracy circle & route polyline
  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;

    group.clearLayers();
    const bounds: [number, number][] = [];

    if (pickup) {
      bounds.push([pickup.lat, pickup.lng]);
      L.circleMarker([pickup.lat, pickup.lng], {
        radius: 10,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: '#138808',
        fillOpacity: 0.95,
      })
        .bindPopup(`<strong>Pickup (P)</strong><br/>${escapeHtml(pickup.label || `${pickup.lat.toFixed(4)}, ${pickup.lng.toFixed(4)}`)}`)
        .addTo(group);
    }

    if (destination) {
      bounds.push([destination.lat, destination.lng]);
      L.circleMarker([destination.lat, destination.lng], {
        radius: 10,
        color: '#FFFFFF',
        weight: 2.5,
        fillColor: '#DC2626',
        fillOpacity: 0.95,
      })
        .bindPopup(`<strong>Destination (D)</strong><br/>${escapeHtml(destination.label || `${destination.lat.toFixed(4)}, ${destination.lng.toFixed(4)}`)}`)
        .addTo(group);
    }

    if (driverPosition) {
      bounds.push([driverPosition.lat, driverPosition.lng]);
      if (driverPosition.accuracy && driverPosition.accuracy > 0 && driverPosition.accuracy < 1500) {
        L.circle([driverPosition.lat, driverPosition.lng], {
          radius: driverPosition.accuracy,
          color: '#F28C28',
          fillColor: '#F28C28',
          fillOpacity: 0.14,
          weight: 1,
        }).addTo(group);
      }
      L.circleMarker([driverPosition.lat, driverPosition.lng], {
        radius: 11,
        color: '#183153',
        weight: 3,
        fillColor: '#F28C28',
        fillOpacity: 1,
      })
        .bindPopup(
          `<strong>Your Auto (Live GPS)</strong><br/>${driverPosition.lat.toFixed(5)}, ${driverPosition.lng.toFixed(5)}${
            driverPosition.accuracy ? `<br/>Accuracy: ±${Math.round(driverPosition.accuracy)} m` : ''
          }`
        )
        .addTo(group);
    }

    const linePts: [number, number][] = osrmCoords
      ? osrmCoords
      : plannedRoute && plannedRoute.length >= 2
        ? plannedRoute.map((p) => [p.lat, p.lng])
        : pickup && destination
          ? [
              [pickup.lat, pickup.lng],
              [destination.lat, destination.lng],
            ]
          : [];

    if (linePts.length >= 2) {
      L.polyline(linePts, {
        color: '#183153',
        weight: 4,
        dashArray: osrmCoords ? undefined : '7, 6',
        opacity: 0.9,
      }).addTo(group);
    }

    if (bounds.length >= 2) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 15 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], zoom);
    }
  }, [
    driverPosition?.lat,
    driverPosition?.lng,
    driverPosition?.accuracy,
    pickup?.lat,
    pickup?.lng,
    pickup?.label,
    destination?.lat,
    destination?.lng,
    destination?.label,
    plannedRoute,
    osrmCoords,
    zoom,
  ]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded bg-navy-50 border border-navy/15 px-2 py-0.5 font-bold text-navy">
            OpenStreetMap (Leaflet)
          </span>
          {isSharingLive && (
            <span className="inline-flex items-center gap-1 rounded-full bg-indiaGreen-50 border border-indiaGreen/30 px-2 py-0.5 font-bold text-indiaGreen-700">
              <Radio className="h-3 w-3" /> Broadcasting via Supabase Realtime
            </span>
          )}
          {osrmDistanceKm !== null && (
            <span className="text-slate-600 font-semibold">
              Route: {osrmDistanceKm} km (~{osrmDurationMin} min via OSRM)
            </span>
          )}
        </div>
        {onLocateMe && (
          <button
            type="button"
            onClick={onLocateMe}
            disabled={locating}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-navy hover:bg-navy-50"
          >
            <LocateFixed className="h-3.5 w-3.5 text-saffron-600" />
            {locating ? 'Locating...' : 'Locate My GPS'}
          </button>
        )}
      </div>

      {gpsError && (
        <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{gpsError}</span>
        </div>
      )}

      <div
        ref={containerRef}
        className={`w-full rounded-lg border border-slate-300 overflow-hidden bg-slate-100 z-0 ${heightClass}`}
        aria-label="Driver OpenStreetMap navigation view"
      />

      <div className="flex flex-wrap gap-4 text-[11px] font-semibold text-slate-600">
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-saffron ring-2 ring-navy" /> Your Auto (Live GPS)</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-indiaGreen" /> Pickup</span>
        <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-red-600" /> Destination</span>
        <span className="inline-flex items-center gap-1"><span className="h-1 w-4 bg-navy rounded" /> Route</span>
      </div>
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
