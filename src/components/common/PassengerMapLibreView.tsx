import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { LocateFixed, Loader2, Navigation, AlertCircle } from 'lucide-react';
import { calculateOsrmRoute } from '../../lib/osmGeoService';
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

export interface MapRouteMetrics {
  distanceKm: number;
  durationMinutes: number;
  distanceText: string;
  durationText: string;
  source: 'osrm';
}

interface PassengerMapLibreViewProps {
  center: [number, number]; // [lat, lng]
  zoom?: number;
  markers?: MapMarkerItem[];
  route?: MapRouteLine;
  polylines?: MapPolylineOverlay[];
  heightClass?: string;
  userPosition?: { lat: number; lng: number; accuracy?: number } | null;
  focusPoint?: { lat: number; lng: number; zoom?: number } | null;
  onLocateMe?: () => void;
  locating?: boolean;
  gpsError?: string;
  onRouteMetrics?: (metrics: MapRouteMetrics) => void;
  onMarkerClick?: (markerId: string) => void;
  onMapClick?: (lat: number, lng: number) => void;
}

const OSM_RASTER_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      maxzoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

/**
 * Embedded MapLibre GL JS map for the VahanaSetu Passenger Dashboard & public passenger views.
 * - Zero Google Maps APIs / zero billing / zero external redirects.
 * - Real OpenStreetMap tiles, real OSRM routing, real browser GPS marker.
 */
export const PassengerMapLibreView: React.FC<PassengerMapLibreViewProps> = ({
  center,
  zoom = 13,
  markers = [],
  route,
  polylines = [],
  heightClass = 'h-72',
  userPosition,
  focusPoint,
  onLocateMe,
  locating = false,
  gpsError,
  onRouteMetrics,
  onMarkerClick,
  onMapClick,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerObjsRef = useRef<maplibregl.Marker[]>([]);
  const onMapClickRef = useRef(onMapClick);
  const onMarkerClickRef = useRef(onMarkerClick);
  const onRouteMetricsRef = useRef(onRouteMetrics);
  onMapClickRef.current = onMapClick;
  onMarkerClickRef.current = onMarkerClick;
  onRouteMetricsRef.current = onRouteMetrics;

  const [mapReady, setMapReady] = useState(false);
  const [tileError, setTileError] = useState('');
  const [routeMetrics, setRouteMetrics] = useState<MapRouteMetrics | null>(null);
  const [routeCoords, setRouteCoords] = useState<[number, number][] | null>(null);
  const [routeError, setRouteError] = useState('');

  // Initialize MapLibre GL JS map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: OSM_RASTER_STYLE,
      center: [center[1], center[0]], // MapLibre uses [lng, lat]
      zoom,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    map.on('load', () => {
      setMapReady(true);
      setTileError('');
    });

    map.on('error', (ev: maplibregl.ErrorEvent) => {
      if (ev?.error && !map.loaded()) {
        setTileError('Map tiles are slow or temporarily unreachable. Check internet connection.');
      }
    });

    map.on('click', (ev: maplibregl.MapMouseEvent) => {
      onMapClickRef.current?.(ev.lngLat.lat, ev.lngLat.lng);
    });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => map.resize())
        : null;
    resizeObserver?.observe(containerRef.current);

    mapRef.current = map;

    return () => {
      resizeObserver?.disconnect();
      markerObjsRef.current.forEach((mk) => mk.remove());
      markerObjsRef.current = [];
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Fly smoothly to newly selected destination
  useEffect(() => {
    if (!mapReady || !mapRef.current || !focusPoint) return;
    mapRef.current.flyTo({
      center: [focusPoint.lng, focusPoint.lat],
      zoom: focusPoint.zoom ?? 15,
      essential: true,
    });
  }, [focusPoint?.lat, focusPoint?.lng, focusPoint?.zoom, mapReady]);

  // Fetch real OSRM driving route whenever pickup/destination change
  useEffect(() => {
    if (!route) {
      setRouteMetrics(null);
      setRouteCoords(null);
      setRouteError('');
      return;
    }

    const controller = new AbortController();
    setRouteError('');

    calculateOsrmRoute(
      { lat: route.from[0], lng: route.from[1] },
      { lat: route.to[0], lng: route.to[1] },
      controller.signal
    ).then((res) => {
      if (controller.signal.aborted) return;
      if (res.ok) {
        const metrics: MapRouteMetrics = {
          distanceKm: res.distanceKm,
          durationMinutes: res.durationMinutes,
          distanceText: res.distanceText,
          durationText: res.durationText,
          source: 'osrm',
        };
        setRouteMetrics(metrics);
        setRouteCoords(res.coordinates);
        setRouteError('');
        onRouteMetricsRef.current?.(metrics);
      } else {
        setRouteMetrics(null);
        setRouteCoords(null);
        setRouteError(res.error);
      }
    });

    return () => controller.abort();
  }, [route?.from[0], route?.from[1], route?.to[0], route?.to[1]]);

  // Render markers + route GeoJSON + custom polylines
  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    // Clear previous markers
    markerObjsRef.current.forEach((mk) => mk.remove());
    markerObjsRef.current = [];

    const bounds = new maplibregl.LngLatBounds();
    let boundsCount = 0;

    // 1. Add markers
    for (const m of markers) {
      const el = createMarkerElement(m.color || '#183153', m.label, Boolean(m.isLiveGps));
      const popup = new maplibregl.Popup({ offset: 16 }).setHTML(
        `<div style="font-size:12px;color:#183153;min-width:130px;line-height:1.35">
          <strong>${escapeHtml(m.title)}</strong>
          ${m.subtitle ? `<br/><span style="color:#475569;font-size:11px">${escapeHtml(m.subtitle)}</span>` : ''}
          ${m.isLiveGps ? '<br/><span style="color:#138808;font-weight:700">● Live GPS</span>' : ''}
        </div>`
      );
      const mk = new maplibregl.Marker({ element: el })
        .setLngLat([m.lng, m.lat])
        .setPopup(popup)
        .addTo(map);
      el.addEventListener('click', () => onMarkerClickRef.current?.(m.id));
      markerObjsRef.current.push(mk);
      bounds.extend([m.lng, m.lat]);
      boundsCount += 1;
    }

    // 2. Add passenger live GPS dot
    if (userPosition) {
      const gpsEl = document.createElement('div');
      gpsEl.title = 'Your current GPS location';
      gpsEl.style.width = '18px';
      gpsEl.style.height = '18px';
      gpsEl.style.borderRadius = '9999px';
      gpsEl.style.backgroundColor = '#2563EB';
      gpsEl.style.border = '3px solid #FFFFFF';
      gpsEl.style.boxShadow = '0 0 0 6px rgba(37, 99, 235, 0.25)';

      const gpsMk = new maplibregl.Marker({ element: gpsEl })
        .setLngLat([userPosition.lng, userPosition.lat])
        .setPopup(
          new maplibregl.Popup({ offset: 12 }).setHTML(
            `<div style="font-size:12px;color:#183153">
              <strong>Your Current GPS Location</strong><br/>
              <span style="color:#475569">${userPosition.lat.toFixed(5)}, ${userPosition.lng.toFixed(5)}</span>
              ${userPosition.accuracy ? `<br/><span style="color:#2563EB">Accuracy: ±${Math.round(userPosition.accuracy)} m</span>` : ''}
            </div>`
          )
        )
        .addTo(map);
      markerObjsRef.current.push(gpsMk);
      bounds.extend([userPosition.lng, userPosition.lat]);
      boundsCount += 1;
    }

    // 3. Draw GeoJSON routes & polylines
    const features: GeoJSON.Feature<GeoJSON.LineString>[] = [];

    if (routeCoords && routeCoords.length >= 2) {
      features.push({
        type: 'Feature',
        properties: { color: '#183153', dashed: false, weight: 6 },
        geometry: { type: 'LineString', coordinates: routeCoords },
      });
      features.push({
        type: 'Feature',
        properties: { color: '#F28C28', dashed: false, weight: 3 },
        geometry: { type: 'LineString', coordinates: routeCoords },
      });
      for (const coord of routeCoords) {
        bounds.extend(coord);
        boundsCount += 1;
      }
    }

    for (const pl of polylines) {
      if (pl.points.length < 2) continue;
      const coords: [number, number][] = pl.points.map((p) => [p.lng, p.lat]);
      features.push({
        type: 'Feature',
        properties: {
          color: pl.color,
          dashed: Boolean(pl.dashed),
          weight: pl.strokeWeight ?? 4,
        },
        geometry: { type: 'LineString', coordinates: coords },
      });
      for (const c of coords) {
        bounds.extend(c);
        boundsCount += 1;
      }
    }

    const fc: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
      type: 'FeatureCollection',
      features,
    };

    const existingSrc = map.getSource('vs-routes') as maplibregl.GeoJSONSource | undefined;
    if (existingSrc) {
      existingSrc.setData(fc);
    } else {
      map.addSource('vs-routes', { type: 'geojson', data: fc });
      map.addLayer({
        id: 'vs-routes-solid',
        type: 'line',
        source: 'vs-routes',
        filter: ['==', ['get', 'dashed'], false],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['get', 'weight'],
          'line-opacity': 0.92,
        },
      });
      map.addLayer({
        id: 'vs-routes-dashed',
        type: 'line',
        source: 'vs-routes',
        filter: ['==', ['get', 'dashed'], true],
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': ['get', 'weight'],
          'line-dasharray': [2, 2],
          'line-opacity': 0.8,
        },
      });
    }

    if (boundsCount >= 2 && !focusPoint) {
      map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 500 });
    } else if (boundsCount === 1 && !focusPoint) {
      map.setCenter(bounds.getCenter());
    }
  }, [mapReady, markers, userPosition, routeCoords, polylines, focusPoint]);

  return (
    <div className="space-y-2 w-full min-w-0">
      <div className={`relative w-full min-h-[220px] rounded-lg border border-slate-300 overflow-hidden bg-slate-100 ${heightClass}`}>
        <div
          ref={containerRef}
          className="w-full h-full min-h-[220px]"
          aria-label="Interactive MapLibre passenger map"
        />

        {!mapReady && (
          <div className="absolute inset-0 bg-white/85 flex items-center justify-center gap-2 text-xs font-semibold text-navy z-10">
            <Loader2 className="h-4 w-4 animate-spin text-saffron" />
            Loading MapLibre map (OpenStreetMap tiles)...
          </div>
        )}

        {/* Current Location Button */}
        {onLocateMe && (
          <button
            type="button"
            onClick={onLocateMe}
            disabled={locating}
            className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-md bg-white border border-slate-300 px-3 py-1.5 text-xs font-bold text-navy shadow-md hover:bg-navy-50 disabled:opacity-60"
          >
            {locating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-saffron-600" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5 text-blue-600" />
            )}
            {locating ? 'Locating...' : 'Locate Me'}
          </button>
        )}

        <span className="absolute top-2.5 left-2.5 z-10 rounded bg-white/95 border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-navy shadow-sm">
          MapLibre &bull; OpenStreetMap
        </span>
      </div>

      {/* Live Metadata Row — zero external redirects */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {userPosition && (
          <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 font-semibold text-blue-900">
            ● GPS: {userPosition.lat.toFixed(4)}, {userPosition.lng.toFixed(4)}
          </span>
        )}
        {routeMetrics && (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-navy-50 border border-navy/15 px-2.5 py-1 font-semibold text-navy">
            <Navigation className="h-3.5 w-3.5 text-saffron-600" />
            {routeMetrics.distanceText} &bull; ~{routeMetrics.durationText} (OSRM)
          </span>
        )}
        {routeError && (
          <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {routeError}
          </span>
        )}
        {tileError && (
          <span className="inline-flex items-center gap-1 text-amber-800 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {tileError}
          </span>
        )}
        {gpsError && (
          <span className="inline-flex items-center gap-1 text-red-700 font-medium">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            {gpsError}
          </span>
        )}
      </div>
    </div>
  );
};

function createMarkerElement(color: string, label?: string, isLiveGps = false): HTMLDivElement {
  const el = document.createElement('div');
  el.style.width = label ? '26px' : '18px';
  el.style.height = label ? '26px' : '18px';
  el.style.borderRadius = '9999px';
  el.style.backgroundColor = color;
  el.style.border = '2.5px solid #FFFFFF';
  el.style.color = '#FFFFFF';
  el.style.fontWeight = '800';
  el.style.fontSize = '11px';
  el.style.display = 'flex';
  el.style.alignItems = 'center';
  el.style.justifyContent = 'center';
  el.style.cursor = 'pointer';
  el.style.boxShadow = isLiveGps
    ? '0 0 0 5px rgba(19, 136, 8, 0.28), 0 2px 6px rgba(0,0,0,0.35)'
    : '0 2px 6px rgba(0,0,0,0.35)';
  if (label) el.textContent = label;
  return el;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
