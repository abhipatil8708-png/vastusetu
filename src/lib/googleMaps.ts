/* eslint-disable @typescript-eslint/no-explicit-any */

export const GOOGLE_MAPS_API_KEY =
  ((import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || '').trim();

export const isGoogleMapsConfigured = Boolean(
  GOOGLE_MAPS_API_KEY && GOOGLE_MAPS_API_KEY.length > 15 && !GOOGLE_MAPS_API_KEY.includes('YOUR_')
);

declare global {
  interface Window {
    google?: any;
    __vsGoogleMapsPromise?: Promise<any>;
    gm_authFailure?: () => void;
  }
}

const authFailureListeners = new Set<(reason: string) => void>();

export function onGoogleMapsAuthFailure(cb: (reason: string) => void): () => void {
  authFailureListeners.add(cb);
  return () => authFailureListeners.delete(cb);
}

export function resetGoogleMapsLoader(): void {
  window.__vsGoogleMapsPromise = undefined;
  const existing = document.getElementById('vs-google-maps-script');
  if (existing) existing.remove();
}

export function loadGoogleMaps(): Promise<any> {
  if (!isGoogleMapsConfigured) {
    return Promise.reject(
      new Error(
        'Missing .env file or VITE_GOOGLE_MAPS_API_KEY. Create a Google Maps Platform browser key (NOT a Gemini API key), add it to vahanasetu/.env, and restart npm run dev.'
      )
    );
  }
  if (window.google?.maps) {
    return Promise.resolve(window.google);
  }
  if (window.__vsGoogleMapsPromise) {
    return window.__vsGoogleMapsPromise;
  }

  // Catch Google Cloud billing / referrer / unauthorized-API rejections immediately
  window.gm_authFailure = () => {
    const msg =
      'Google Maps rejected this API key (gm_authFailure). Confirm: (1) It is a Google Maps Platform key (not a Gemini key), (2) Billing is enabled, (3) Maps JavaScript API is enabled, (4) HTTP referrer allows http://localhost:5173/* and your production Vercel domain.';
    authFailureListeners.forEach((cb) => cb(msg));
  };

  window.__vsGoogleMapsPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById('vs-google-maps-script');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.google));
      existing.addEventListener('error', () =>
        reject(new Error('Failed to load Google Maps JavaScript API script.'))
      );
      return;
    }

    const script = document.createElement('script');
    script.id = 'vs-google-maps-script';
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      GOOGLE_MAPS_API_KEY
    )}&libraries=places,geometry&v=weekly`;
    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google);
      } else {
        reject(new Error('Google Maps script loaded without the maps namespace.'));
      }
    };
    script.onerror = () => {
      window.__vsGoogleMapsPromise = undefined;
      reject(
        new Error(
          'Network error loading Google Maps JavaScript API. Verify internet connectivity and API key restrictions.'
        )
      );
    };
    document.head.appendChild(script);
  });

  return window.__vsGoogleMapsPromise;
}

export interface RouteMetrics {
  distanceKm: number;
  durationMinutes: number;
  distanceText: string;
  durationText: string;
  source: 'google_directions' | 'estimate';
}

export async function calculateGoogleRoute(
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number }
): Promise<{ metrics: RouteMetrics; result?: any }> {
  if (isGoogleMapsConfigured) {
    try {
      const google = await loadGoogleMaps();
      const service = new google.maps.DirectionsService();
      const response = await service.route({
        origin,
        destination,
        travelMode: google.maps.TravelMode.DRIVING,
        drivingOptions: {
          departureTime: new Date(),
        },
      });
      const leg = response?.routes?.[0]?.legs?.[0];
      if (leg?.distance?.value && leg?.duration?.value) {
        const dur = leg.duration_in_traffic || leg.duration;
        return {
          result: response,
          metrics: {
            distanceKm: Number((leg.distance.value / 1000).toFixed(2)),
            durationMinutes: Math.max(1, Math.round(dur.value / 60)),
            distanceText: leg.distance.text,
            durationText: dur.text,
            source: 'google_directions',
          },
        };
      }
    } catch {
      // Fallback below
    }
  }

  const R = 6371;
  const dLat = ((destination.lat - origin.lat) * Math.PI) / 180;
  const dLng = ((destination.lng - origin.lng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((origin.lat * Math.PI) / 180) *
      Math.cos((destination.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const km = Math.max(0.5, Number((R * c * 1.28).toFixed(2)));
  const mins = Math.max(3, Math.round((km / 22) * 60));
  return {
    metrics: {
      distanceKm: km,
      durationMinutes: mins,
      distanceText: `${km} km (est.)`,
      durationText: `~${mins} min (est.)`,
      source: 'estimate',
    },
  };
}

export interface PlaceSuggestion {
  id: string;
  description: string;
  mainText: string;
  secondaryText?: string;
  lat?: number;
  lng?: number;
  source: 'google_places' | 'landmark';
}

export async function searchGooglePlaces(query: string): Promise<PlaceSuggestion[]> {
  if (!isGoogleMapsConfigured || query.trim().length < 2) return [];
  try {
    const google = await loadGoogleMaps();
    const service = new google.maps.places.AutocompleteService();
    return await new Promise<PlaceSuggestion[]>((resolve) => {
      service.getPlacePredictions(
        {
          input: query,
          componentRestrictions: { country: 'in' },
          locationBias: {
            center: { lat: 13.9299, lng: 75.5681 },
            radius: 40000,
          },
        },
        (predictions: any[], status: string) => {
          if (status !== google.maps.places.PlacesServiceStatus.OK || !predictions) {
            resolve([]);
            return;
          }
          resolve(
            predictions.slice(0, 6).map((p) => ({
              id: p.place_id,
              description: p.description,
              mainText: p.structured_formatting?.main_text || p.description,
              secondaryText: p.structured_formatting?.secondary_text || '',
              source: 'google_places' as const,
            }))
          );
        }
      );
    });
  } catch {
    return [];
  }
}

export async function resolveGooglePlaceLatLng(
  placeId: string
): Promise<{ lat: number; lng: number; name: string } | null> {
  if (!isGoogleMapsConfigured) return null;
  try {
    const google = await loadGoogleMaps();
    const mapDiv = document.createElement('div');
    const service = new google.maps.places.PlacesService(mapDiv);
    return await new Promise((resolve) => {
      service.getDetails(
        { placeId, fields: ['geometry', 'name', 'formatted_address'] },
        (place: any, status: string) => {
          if (status !== google.maps.places.PlacesServiceStatus.OK || !place?.geometry?.location) {
            resolve(null);
            return;
          }
          resolve({
            lat: place.geometry.location.lat(),
            lng: place.geometry.location.lng(),
            name: place.name || place.formatted_address || 'Selected Place',
          });
        }
      );
    });
  } catch {
    return null;
  }
}

export function buildGoogleMapsDirectionsUrl(params: {
  origin?: { lat: number; lng: number };
  destination: { lat: number; lng: number } | string;
}): string {
  const base = 'https://www.google.com/maps/dir/?api=1&travelmode=driving';
  const dest =
    typeof params.destination === 'string'
      ? encodeURIComponent(params.destination)
      : `${params.destination.lat},${params.destination.lng}`;
  const orig = params.origin ? `&origin=${params.origin.lat},${params.origin.lng}` : '';
  return `${base}${orig}&destination=${dest}`;
}

export interface ReverseGeocodeResult {
  address: string;
  landmark?: string;
  ward?: string;
  source: 'google_geocoding' | 'coordinates_only';
}

export async function reverseGeocodeLatLng(
  lat: number,
  lng: number
): Promise<ReverseGeocodeResult> {
  if (isGoogleMapsConfigured) {
    try {
      const google = await loadGoogleMaps();
      const geocoder = new google.maps.Geocoder();
      const res = await geocoder.geocode({ location: { lat, lng } });
      const top = res?.results?.[0];
      if (top) {
        const comps: any[] = top.address_components || [];
        const findComp = (type: string) =>
          comps.find((c) => Array.isArray(c.types) && c.types.includes(type))?.long_name;
        return {
          address: top.formatted_address || `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
          landmark: findComp('sublocality_level_1') || findComp('neighborhood') || findComp('premise'),
          ward: findComp('sublocality_level_2') || findComp('administrative_area_level_3') || findComp('locality'),
          source: 'google_geocoding',
        };
      }
    } catch {
      // fall through cleanly
    }
  }
  return {
    address: `Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)} (enable Geocoding API for street address)`,
    source: 'coordinates_only',
  };
}

export interface NearbyPlaceItem {
  id: string;
  name: string;
  vicinity: string;
  typeLabel: string;
  lat: number;
  lng: number;
}

/**
 * Fetches real nearby transit/medical places via Google Places API when configured.
 * Returns [] if Google Maps API key is missing — never invents fake places!
 */
export async function fetchNearbyPlaces(lat: number, lng: number): Promise<NearbyPlaceItem[]> {
  if (!isGoogleMapsConfigured) return [];
  try {
    const google = await loadGoogleMaps();
    const mapDiv = document.createElement('div');
    const service = new google.maps.places.PlacesService(mapDiv);
    return await new Promise((resolve) => {
      service.nearbySearch(
        {
          location: { lat, lng },
          radius: 1800,
          type: ['transit_station', 'bus_station', 'train_station', 'hospital'],
        },
        (results: any[], status: string) => {
          if (status !== google.maps.places.PlacesServiceStatus.OK || !results) {
            resolve([]);
            return;
          }
          resolve(
            results.slice(0, 6).map((r) => ({
              id: r.place_id,
              name: r.name,
              vicinity: r.vicinity || '',
              typeLabel: (r.types?.[0] || 'place').replace(/_/g, ' '),
              lat: r.geometry.location.lat(),
              lng: r.geometry.location.lng(),
            }))
          );
        }
      );
    });
  } catch {
    return [];
  }
}
