import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle?: string;
  color?: string;
  radius?: number;
  isHotspot?: boolean;
}

export interface MapRouteLine {
  from: [number, number];
  to: [number, number];
  color?: string;
}

interface LeafletMapProps {
  center: [number, number];
  zoom?: number;
  markers?: MapMarkerItem[];
  route?: MapRouteLine;
  heightClass?: string;
  onMapClick?: (lat: number, lng: number) => void;
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  center,
  zoom = 13,
  markers = [],
  route,
  heightClass = 'h-80',
  onMapClick,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    if (onMapClick) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onMapClick(e.latlng.lat, e.latlng.lng);
      });
    }

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView(center, zoom);
  }, [center[0], center[1], zoom]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group || !mapRef.current) return;
    group.clearLayers();

    const boundsPoints: [number, number][] = [];

    for (const m of markers) {
      boundsPoints.push([m.lat, m.lng]);
      if (m.isHotspot) {
        L.circle([m.lat, m.lng], {
          radius: m.radius || 280,
          color: m.color || '#DC2626',
          fillColor: m.color || '#F28C28',
          fillOpacity: 0.32,
          weight: 2,
        })
          .bindPopup(
            `<div style="min-width:160px"><strong>${escapeHtml(m.title)}</strong>${
              m.subtitle ? `<br/><span style="color:#475569;font-size:12px">${escapeHtml(m.subtitle)}</span>` : ''
            }</div>`
          )
          .addTo(group);
      } else {
        L.circleMarker([m.lat, m.lng], {
          radius: 9,
          color: '#FFFFFF',
          weight: 2.5,
          fillColor: m.color || '#183153',
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<div style="min-width:160px"><strong>${escapeHtml(m.title)}</strong>${
              m.subtitle ? `<br/><span style="color:#475569;font-size:12px">${escapeHtml(m.subtitle)}</span>` : ''
            }</div>`
          )
          .addTo(group);
      }
    }

    if (route) {
      L.polyline([route.from, route.to], {
        color: route.color || '#183153',
        weight: 4,
        dashArray: '8, 6',
      }).addTo(group);
      boundsPoints.push(route.from, route.to);
    }

    if (boundsPoints.length >= 2) {
      const bounds = L.latLngBounds(boundsPoints);
      mapRef.current.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
    }
  }, [markers, route]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-lg border border-slate-200 overflow-hidden bg-slate-100 ${heightClass}`}
      aria-label="Interactive OpenStreetMap view"
    />
  );
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
