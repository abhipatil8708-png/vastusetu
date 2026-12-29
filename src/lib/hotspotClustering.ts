import type { Complaint } from '../types';
import { distanceMeters } from './routeTracking';

export interface ComplaintCluster {
  id: string;
  label: string;
  ward?: string;
  centerLat: number;
  centerLng: number;
  count: number;
  pendingCount: number;
  investigatingCount: number;
  resolvedCount: number;
  severity: 'isolated' | 'emerging' | 'hotspot';
  complaints: Complaint[];
}

export function getComplaintCoords(c: Complaint): { lat: number; lng: number } | null {
  const lat = c.latitude ?? c.incidentLat;
  const lng = c.longitude ?? c.incidentLng;
  if (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  ) {
    return { lat, lng };
  }
  return null;
}

/**
 * Deterministic single-pass geographic clustering for Shivamogga complaints.
 * Transparent rule:
 *   - 1 complaint  => 'isolated' (NOT labelled a hotspot!)
 *   - 2 complaints => 'emerging'
 *   - 3+ complaints => 'hotspot'
 */
export function clusterComplaints(
  complaints: Complaint[],
  radiusMeters = 450
): ComplaintCluster[] {
  const clusters: ComplaintCluster[] = [];

  for (const c of complaints) {
    const coords = getComplaintCoords(c);
    if (!coords) continue;

    let matched: ComplaintCluster | undefined;
    for (const cl of clusters) {
      if (
        distanceMeters(coords, { lat: cl.centerLat, lng: cl.centerLng }) <= radiusMeters
      ) {
        matched = cl;
        break;
      }
    }

    const isPending = c.status === 'submitted';
    const isInvestigating = c.status === 'under_review' || c.status === 'investigating';
    const isResolved = c.status === 'resolved';

    if (matched) {
      const n = matched.count;
      matched.centerLat = (matched.centerLat * n + coords.lat) / (n + 1);
      matched.centerLng = (matched.centerLng * n + coords.lng) / (n + 1);
      matched.count += 1;
      if (isPending) matched.pendingCount += 1;
      if (isInvestigating) matched.investigatingCount += 1;
      if (isResolved) matched.resolvedCount += 1;
      matched.complaints.push(c);
      matched.severity =
        matched.count >= 3 ? 'hotspot' : matched.count === 2 ? 'emerging' : 'isolated';
    } else {
      clusters.push({
        id: `cl-${clusters.length + 1}`,
        label: c.landmark || c.ward || c.pickupLocation || c.address || 'Reported Zone',
        ward: c.ward,
        centerLat: coords.lat,
        centerLng: coords.lng,
        count: 1,
        pendingCount: isPending ? 1 : 0,
        investigatingCount: isInvestigating ? 1 : 0,
        resolvedCount: isResolved ? 1 : 0,
        severity: 'isolated',
        complaints: [c],
      });
    }
  }

  return clusters.sort((a, b) => b.count - a.count);
}

export function getComplaintMarkerColor(status: Complaint['status']): string {
  if (status === 'submitted') return '#DC2626'; // Red: Pending
  if (status === 'under_review' || status === 'investigating') return '#F28C28'; // Orange: Under Investigation
  if (status === 'resolved') return '#138808'; // Green: Resolved
  return '#2563EB'; // Blue: Other configured statuses
}

export function summarizeByArea(complaints: Complaint[]): { area: string; count: number }[] {
  const counts: Record<string, number> = {};
  for (const c of complaints) {
    const area = (c.ward || c.landmark || c.pickupLocation || 'Location unavailable').trim();
    counts[area] = (counts[area] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([area, count]) => ({ area, count }))
    .sort((a, b) => b.count - a.count);
}
