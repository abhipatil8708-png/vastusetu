import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  DENSITY_STYLE,
  SHIVAMOGGA_HEATMAP_BOUNDS,
  getValidComplaintCoords,
  type HeatmapCell,
} from '../../lib/complaintHeatmap';
import type { Complaint } from '../../types';

interface ComplaintHeatmapViewProps {
  cells: HeatmapCell[];
  complaints: Complaint[];
  selectedCellId?: string | null;
  onSelectCell?: (cell: HeatmapCell) => void;
  onSelectComplaint?: (complaint: Complaint) => void;
  heightClass?: string;
  showMarkers?: boolean;
}

/**
 * Leaflet-powered Shivamogga Complaint Density Heatmap for the Traffic Police Dashboard.
 * Strict colour semantics:
 *   RED    -> High complaint concentration (>= 3)
 *   YELLOW -> Moderate complaint concentration (2)
 *   GREEN  -> Low complaint concentration (1)
 *   BLUE   -> No reported complaints in cell (0 — explicitly labelled "no reported data")
 */
export const ComplaintHeatmapView: React.FC<ComplaintHeatmapViewProps> = ({
  cells,
  complaints,
  selectedCellId,
  onSelectCell,
  onSelectComplaint,
  heightClass = 'h-[480px]',
  showMarkers = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const bounds = L.latLngBounds(
      [SHIVAMOGGA_HEATMAP_BOUNDS.minLat, SHIVAMOGGA_HEATMAP_BOUNDS.minLng],
      [SHIVAMOGGA_HEATMAP_BOUNDS.maxLat, SHIVAMOGGA_HEATMAP_BOUNDS.maxLng]
    );

    const map = L.map(containerRef.current, {
      center: bounds.getCenter(),
      zoom: 12,
      minZoom: 11,
      maxZoom: 18,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    map.fitBounds(bounds, { padding: [16, 16] });
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group || !mapRef.current) return;
    group.clearLayers();

    // 1. Draw uniform geographic density grid cells
    for (const cell of cells) {
      const style = DENSITY_STYLE[cell.level];
      const isSelected = cell.id === selectedCellId;

      const rect = L.rectangle(cell.bounds, {
        color: isSelected ? '#183153' : style.color,
        weight: isSelected ? 3 : cell.level === 'none' ? 1 : 2,
        fillColor: style.fillColor,
        fillOpacity: isSelected ? Math.min(0.68, style.fillOpacity + 0.16) : style.fillOpacity,
        dashArray: cell.level === 'none' ? '3, 3' : undefined,
      });

      const catLine =
        Object.keys(cell.categoryCounts).length > 0
          ? Object.entries(cell.categoryCounts)
              .map(([k, v]) => `${escapeHtml(k)}: ${v}`)
              .join(' • ')
          : 'No reported data in this zone';

      rect.bindTooltip(
        `<div style="font-size:11px;line-height:1.35">
          <strong>${escapeHtml(cell.label)} — ${cell.count} complaint${cell.count === 1 ? '' : 's'}</strong><br/>
          <span>${escapeHtml(style.label)}</span><br/>
          <span style="color:#475569">${catLine}</span>
        </div>`,
        { sticky: true }
      );

      rect.on('click', () => {
        onSelectCell?.(cell);
      });

      rect.addTo(group);

      // Clean compact count badge inside cells that have complaints
      if (cell.count > 0) {
        L.marker([cell.centerLat, cell.centerLng], {
          interactive: false,
          icon: L.divIcon({
            className: 'vs-heatmap-count',
            html: `<div style="background:${style.fillColor};color:#fff;border:2px solid #fff;border-radius:9999px;width:24px;height:24px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:11px;box-shadow:0 1px 4px rgba(0,0,0,0.35)">${cell.count}</div>`,
            iconSize: [24, 24],
            iconAnchor: [12, 12],
          }),
        }).addTo(group);
      }
    }

    // 2. Plot exact individual complaint coordinates
    if (showMarkers) {
      for (const cmp of complaints) {
        const pt = getValidComplaintCoords(cmp);
        if (!pt) continue;
        const markerColor =
          cmp.status === 'submitted'
            ? '#991B1B'
            : cmp.status === 'resolved'
              ? '#166534'
              : '#A16207';

        const dot = L.circleMarker([pt.lat, pt.lng], {
          radius: 5.5,
          color: '#FFFFFF',
          weight: 1.5,
          fillColor: markerColor,
          fillOpacity: 0.95,
        });

        dot.bindPopup(
          `<div style="font-size:11px;min-width:160px;line-height:1.4">
            <strong>${escapeHtml(cmp.referenceNumber)}</strong><br/>
            <span style="text-transform:capitalize">${escapeHtml(cmp.category.replace(/_/g, ' '))}</span><br/>
            <span>${escapeHtml(cmp.address || cmp.landmark || cmp.pickupLocation || 'Shivamogga')}</span><br/>
            <span style="color:#475569">Status: ${escapeHtml(cmp.status.replace(/_/g, ' '))}</span>
          </div>`
        );

        dot.on('click', () => {
          onSelectComplaint?.(cmp);
        });

        dot.addTo(group);
      }
    }
  }, [cells, complaints, selectedCellId, showMarkers, onSelectCell, onSelectComplaint]);

  return (
    <div className="space-y-3">
      <div
        ref={containerRef}
        className={`w-full rounded-lg border border-slate-300 overflow-hidden bg-slate-100 z-0 ${heightClass}`}
        aria-label="Shivamogga complaint density heatmap"
      />

      {/* Explicit Colour Legend */}
      <div className="rounded-md bg-slate-50 border border-slate-200 p-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
        <span className="font-bold text-navy uppercase text-[11px] tracking-wide">Density Legend:</span>
        {(['high', 'moderate', 'low', 'none'] as const).map((level) => {
          const st = DENSITY_STYLE[level];
          return (
            <span key={level} className="inline-flex items-center gap-1.5 text-slate-700">
              <span
                className="h-3.5 w-3.5 rounded border shrink-0"
                style={{ backgroundColor: st.fillColor, borderColor: st.color, opacity: level === 'none' ? 0.55 : 0.9 }}
                aria-hidden="true"
              />
              <strong className="capitalize">{level === 'none' ? 'Blue' : level === 'high' ? 'Red' : level === 'moderate' ? 'Yellow' : 'Green'}:</strong>
              <span>{st.label} ({st.thresholdText})</span>
            </span>
          );
        })}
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
