export interface OsmPlaceSuggestion {
  id: string;
  name: string;
  displayName: string;
  secondaryText: string;
  lat: number;
  lng: number;
  source: 'nominatim';
}

export interface OsrmRouteResult {
  ok: true;
  distanceKm: number;
  durationMinutes: number;
  distanceText: string;
  durationText: string;
  coordinates: [number, number][]; // [lng, lat] GeoJSON order for MapLibre
  source: 'osrm';
}

export interface OsrmRouteError {
  ok: false;
  error: string;
}

export type OsrmRouteResponse = OsrmRouteResult | OsrmRouteError;

const searchCache = new Map<string, OsmPlaceSuggestion[]>();
const reverseCache = new Map<string, { address: string; landmark?: string; ward?: string }>();
const routeCache = new Map<string, OsrmRouteResult>();

// Respect Nominatim public usage policy (max ~1 request/second)
let lastNominatimCallMs = 0;
const NOMINATIM_MIN_GAP_MS = 1100;

async function waitForNominatimSlot(): Promise<void> {
  const now = Date.now();
  const waitMs = NOMINATIM_MIN_GAP_MS - (now - lastNominatimCallMs);
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastNominatimCallMs = Date.now();
}

/**
 * Throttled & cached Nominatim destination search biased around Shivamogga, Karnataka.
 * Keeps all lookups strictly inside VahanaSetu without Google APIs or billing.
 */
export async function searchNominatimPlaces(
  query: string,
  signal?: AbortSignal
): Promise<{ ok: boolean; items: OsmPlaceSuggestion[]; error?: string }> {
  const clean = query.trim();
  if (clean.length < 3) return { ok: true, items: [] };

  const cacheKey = clean.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached) return { ok: true, items: cached };

  await waitForNominatimSlot();
  if (signal?.aborted) return { ok: true, items: [] };

  const params = new URLSearchParams({
    q: clean,
    format: 'json',
    addressdetails: '1',
    limit: '6',
    countrycodes: 'in',
    // Bias results around Shivamogga district (still allows wider Karnataka hits)
    viewbox: '75.35,14.12,75.80,13.72',
    bounded: '0',
  });

  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
      signal,
      headers: {
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      return {
        ok: false,
        items: [],
        error: `Location search service returned HTTP ${res.status}. Please retry in a moment.`,
      };
    }
    const data = (await res.json()) as Array<{
      place_id: number | string;
      display_name: string;
      name?: string;
      lat: string;
      lon: string;
    }>;

    const items: OsmPlaceSuggestion[] = (data || []).map((row) => {
      const parts = row.display_name.split(',').map((s) => s.trim());
      const primary = row.name?.trim() || parts[0] || row.display_name;
      const secondary = parts.slice(1, 4).join(', ');
      return {
        id: String(row.place_id),
        name: primary,
        displayName: row.display_name,
        secondaryText: secondary,
        lat: Number(row.lat),
        lng: Number(row.lon),
        source: 'nominatim' as const,
      };
    });

    searchCache.set(cacheKey, items);
    return { ok: true, items };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: true, items: [] };
    }
    return {
      ok: false,
      items: [],
      error: 'Unable to reach OpenStreetMap Nominatim search. Check internet connection.',
    };
  }
}

export async function reverseGeocodeNominatim(
  lat: number,
  lng: number
): Promise<{ address: string; landmark?: string; ward?: string; source: 'nominatim' | 'coordinates_only' }> {
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  const cached = reverseCache.get(key);
  if (cached) return { ...cached, source: 'nominatim' };

  await waitForNominatimSlot();
  try {
    const params = new URLSearchParams({
      lat: String(lat),
      lon: String(lng),
      format: 'json',
      addressdetails: '1',
    });
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        display_name?: string;
        address?: {
          neighbourhood?: string;
          suburb?: string;
          road?: string;
          city_district?: string;
          county?: string;
        };
      };
      if (data.display_name) {
        const result = {
          address: data.display_name,
          landmark: data.address?.neighbourhood || data.address?.road,
          ward: data.address?.suburb || data.address?.city_district || data.address?.county,
        };
        reverseCache.set(key, result);
        return { ...result, source: 'nominatim' };
      }
    }
  } catch {
    // fall through honestly
  }

  return {
    address: `Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)}`,
    source: 'coordinates_only',
  };
}

/**
 * Calculates an actual driving route via OSRM.
 * Never fabricates fake distances or durations when OSRM is unavailable.
 */
export async function calculateOsrmRoute(
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number },
  signal?: AbortSignal
): Promise<OsrmRouteResponse> {
  const cacheKey = `${origin.lat.toFixed(4)},${origin.lng.toFixed(4)}->${destination.lat.toFixed(4)},${destination.lng.toFixed(4)}`;
  const cached = routeCache.get(cacheKey);
  if (cached) return cached;

  const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`;

  try {
    const res = await fetch(url, { signal });
    if (!res.ok) {
      return {
        ok: false,
        error: `Routing service returned HTTP ${res.status}. Route unavailable right now.`,
      };
    }
    const data = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance: number;
        duration: number;
        geometry?: { coordinates: [number, number][] };
      }>;
    };

    const route = data?.routes?.[0];
    if (!route || !route.geometry?.coordinates?.length) {
      return {
        ok: false,
        error: 'No drivable route found between pickup and destination.',
      };
    }

    const distanceKm = Number((route.distance / 1000).toFixed(2));
    const durationMinutes = Math.max(1, Math.round(route.duration / 60));

    const result: OsrmRouteResult = {
      ok: true,
      distanceKm,
      durationMinutes,
      distanceText: `${distanceKm} km`,
      durationText: `${durationMinutes} min`,
      coordinates: route.geometry.coordinates,
      source: 'osrm',
    };
    routeCache.set(cacheKey, result);
    return result;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, error: 'Route lookup cancelled.' };
    }
    return {
      ok: false,
      error: 'Unable to reach OSRM routing service. No fake distance/time is shown.',
    };
  }
}
