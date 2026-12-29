import type { Complaint } from '../types';

export type DensityLevel = 'high' | 'moderate' | 'low' | 'none';

export interface HeatmapBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
  rows: number;
  cols: number;
}

/**
 * Uniform Shivamogga Pilot Grid:
 * 6 x 6 cells covering 13.885–13.975 N, 75.520–75.620 E (~1.67 km x 1.80 km per cell).
 * Deterministic density thresholds (documented in UI legend):
 *   - High (RED):      >= 3 recorded complaints in cell
 *   - Moderate (YELLOW):  2 recorded complaints in cell
 *   - Low (GREEN):        1 recorded complaint in cell
 *   - No Data (BLUE):     0 recorded complaints in cell (does NOT prove zero issues)
 */
export const SHIVAMOGGA_HEATMAP_BOUNDS: HeatmapBounds = {
  minLat: 13.885,
  maxLat: 13.975,
  minLng: 75.52,
  maxLng: 75.62,
  rows: 6,
  cols: 6,
};

export const DENSITY_STYLE: Record<
  DensityLevel,
  {
    color: string;
    fillColor: string;
    fillOpacity: number;
    label: string;
    thresholdText: string;
    badgeClass: string;
  }
> = {
  high: {
    color: '#991B1B',
    fillColor: '#DC2626',
    fillOpacity: 0.48,
    label: 'High Complaint Concentration',
    thresholdText: '3 or more complaints',
    badgeClass: 'bg-red-100 text-red-800 border-red-300',
  },
  moderate: {
    color: '#A16207',
    fillColor: '#EAB308',
    fillOpacity: 0.44,
    label: 'Moderate Complaint Concentration',
    thresholdText: '2 complaints',
    badgeClass: 'bg-yellow-100 text-yellow-900 border-yellow-300',
  },
  low: {
    color: '#166534',
    fillColor: '#16A34A',
    fillOpacity: 0.36,
    label: 'Low Complaint Concentration',
    thresholdText: '1 complaint',
    badgeClass: 'bg-green-100 text-green-800 border-green-300',
  },
  none: {
    color: '#1D4ED8',
    fillColor: '#2563EB',
    fillOpacity: 0.14,
    label: 'No Reported Complaints',
    thresholdText: '0 recorded complaints (no reported data)',
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
  },
};

export function classifyDensity(count: number): DensityLevel {
  if (count >= 3) return 'high';
  if (count === 2) return 'moderate';
  if (count === 1) return 'low';
  return 'none';
}

export interface HeatmapCategoryOption {
  id: string;
  label: string;
  group: 'civic' | 'transport';
  keywords?: string[];
}

export const HEATMAP_CATEGORY_FILTERS: HeatmapCategoryOption[] = [
  { id: 'all', label: 'All Categories', group: 'civic' },
  { id: 'road_damage', label: 'Road Damage', group: 'civic', keywords: ['road', 'pothole', 'damage', 'asphalt'] },
  { id: 'garbage', label: 'Garbage', group: 'civic', keywords: ['garbage', 'waste', 'trash', 'dump', 'litter'] },
  { id: 'drainage', label: 'Drainage', group: 'civic', keywords: ['drain', 'sewer', 'overflow', 'flood', 'clog'] },
  { id: 'streetlights', label: 'Streetlights', group: 'civic', keywords: ['streetlight', 'street light', 'lamp', 'dark', 'bulb'] },
  { id: 'water_leakage', label: 'Water Leakage', group: 'civic', keywords: ['water', 'leak', 'pipe', 'pipeline'] },
  { id: 'overcharging', label: 'Overcharging', group: 'transport' },
  { id: 'refusal_of_service', label: 'Refusal of Service', group: 'transport' },
  { id: 'unsafe_driving', label: 'Unsafe Driving', group: 'transport' },
  { id: 'harassment', label: 'Harassment', group: 'transport' },
  { id: 'lost_property', label: 'Lost Property', group: 'transport' },
  { id: 'other', label: 'Other', group: 'civic' },
];

export function matchesHeatmapCategory(complaint: Complaint, filterId: string): boolean {
  if (filterId === 'all') return true;
  if (complaint.category === filterId) return true;
  const opt = HEATMAP_CATEGORY_FILTERS.find((o) => o.id === filterId);
  if (!opt?.keywords?.length) return false;
  const haystack = `${complaint.category} ${complaint.description} ${complaint.address || ''} ${complaint.landmark || ''}`.toLowerCase();
  return opt.keywords.some((kw) => haystack.includes(kw));
}

export function getValidComplaintCoords(c: Complaint): { lat: number; lng: number } | null {
  const lat = typeof c.latitude === 'number' ? c.latitude : c.incidentLat;
  const lng = typeof c.longitude === 'number' ? c.longitude : c.incidentLng;
  if (typeof lat !== 'number' || typeof lng !== 'number') return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

export interface HeatmapCell {
  id: string;
  row: number;
  col: number;
  label: string;
  bounds: [[number, number], [number, number]]; // [[south, west], [north, east]]
  centerLat: number;
  centerLng: number;
  count: number;
  level: DensityLevel;
  categoryCounts: Record<string, number>;
  complaints: Complaint[];
}

export interface HeatmapAggregationResult {
  cells: HeatmapCell[];
  locatedCount: number;
  excludedMissingCoordsCount: number;
  outsideBoundsCount: number;
  highCount: number;
  moderateCount: number;
  lowCount: number;
  noDataCount: number;
}

export function aggregateComplaintHeatmap(
  complaints: Complaint[],
  bounds: HeatmapBounds = SHIVAMOGGA_HEATMAP_BOUNDS
): HeatmapAggregationResult {
  const latStep = (bounds.maxLat - bounds.minLat) / bounds.rows;
  const lngStep = (bounds.maxLng - bounds.minLng) / bounds.cols;

  const cells: HeatmapCell[] = [];
  for (let r = 0; r < bounds.rows; r++) {
    for (let c = 0; c < bounds.cols; c++) {
      const south = bounds.minLat + r * latStep;
      const north = south + latStep;
      const west = bounds.minLng + c * lngStep;
      const east = west + lngStep;
      cells.push({
        id: `cell-${r}-${c}`,
        row: r,
        col: c,
        label: `Zone ${String.fromCharCode(65 + (bounds.rows - 1 - r))}${c + 1}`,
        bounds: [
          [south, west],
          [north, east],
        ],
        centerLat: Number(((south + north) / 2).toFixed(5)),
        centerLng: Number(((west + east) / 2).toFixed(5)),
        count: 0,
        level: 'none',
        categoryCounts: {},
        complaints: [],
      });
    }
  }

  let locatedCount = 0;
  let excludedMissingCoordsCount = 0;
  let outsideBoundsCount = 0;

  for (const cmp of complaints) {
    const pt = getValidComplaintCoords(cmp);
    if (!pt) {
      excludedMissingCoordsCount += 1;
      continue;
    }
    locatedCount += 1;

    if (
      pt.lat < bounds.minLat ||
      pt.lat > bounds.maxLat ||
      pt.lng < bounds.minLng ||
      pt.lng > bounds.maxLng
    ) {
      outsideBoundsCount += 1;
      continue;
    }

    const row = Math.min(bounds.rows - 1, Math.floor((pt.lat - bounds.minLat) / latStep));
    const col = Math.min(bounds.cols - 1, Math.floor((pt.lng - bounds.minLng) / lngStep));
    const cell = cells[row * bounds.cols + col];
    if (!cell) continue;

    cell.count += 1;
    cell.complaints.push(cmp);
    const catKey = cmp.category.replace(/_/g, ' ');
    cell.categoryCounts[catKey] = (cell.categoryCounts[catKey] || 0) + 1;
  }

  let highCount = 0;
  let moderateCount = 0;
  let lowCount = 0;
  let noDataCount = 0;

  for (const cell of cells) {
    cell.level = classifyDensity(cell.count);
    if (cell.level === 'high') highCount += 1;
    else if (cell.level === 'moderate') moderateCount += 1;
    else if (cell.level === 'low') lowCount += 1;
    else noDataCount += 1;
  }

  return {
    cells,
    locatedCount,
    excludedMissingCoordsCount,
    outsideBoundsCount,
    highCount,
    moderateCount,
    lowCount,
    noDataCount,
  };
}
