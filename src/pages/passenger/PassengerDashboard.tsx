import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CarFront,
  Calculator,
  HandHelping,
  ShieldCheck,
  Phone,
  ArrowRight,
  MapPin,
  Clock,
  CheckCircle2,
  Megaphone,
  Users,
  CheckSquare,
  LocateFixed,
  Loader2,
} from 'lucide-react';
import { PassengerMapLibreView, type MapMarkerItem } from '../../components/common/PassengerMapLibreView';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  searchNominatimPlaces,
  reverseGeocodeNominatim,
  type OsmPlaceSuggestion,
} from '../../lib/osmGeoService';
import { SHIVAMOGGA_LANDMARKS } from '../../data/locations';
import { Search, X } from 'lucide-react';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export const PassengerDashboard: React.FC = () => {
  const { currentUser, drivers, trips, fareMitraLocations, complaints, pushToast } = useApp();
  const { lang } = useLanguage();
  const gps = useGeolocation();

  const askedOnceRef = useRef(false);
  const [resolvedAddress, setResolvedAddress] = useState<string>('');
  const [manualPickup, setManualPickup] = useState<{ lat: number; lng: number } | null>(null);
  const [pickupConfirmed, setPickupConfirmed] = useState(false);
  const [destQuery, setDestQuery] = useState('');
  const [destSuggestions, setDestSuggestions] = useState<OsmPlaceSuggestion[]>([]);
  const [searchingDest, setSearchingDest] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [selectedDest, setSelectedDest] = useState<{ name: string; lat: number; lng: number } | null>(null);
  const [focusPoint, setFocusPoint] = useState<{ lat: number; lng: number; zoom?: number } | null>(null);
  const searchDebounceRef = useRef<number | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);

  // Request GPS automatically ONCE when Passenger Dashboard opens
  useEffect(() => {
    if (askedOnceRef.current) return;
    askedOnceRef.current = true;
    gps.startWatching();
    return () => gps.stopWatching();
  }, []);

  const activeCoords = manualPickup || (gps.position ? { lat: gps.position.lat, lng: gps.position.lng } : null);

  // Reverse geocode via Nominatim (throttled & cached) when coordinates change meaningfully
  useEffect(() => {
    if (!activeCoords) return;
    let cancelled = false;
    reverseGeocodeNominatim(activeCoords.lat, activeCoords.lng).then((res) => {
      if (!cancelled) setResolvedAddress(res.address);
    });
    return () => {
      cancelled = true;
    };
  }, [activeCoords?.lat?.toFixed(3), activeCoords?.lng?.toFixed(3)]);

  const myTrips = trips.filter((tr) => tr.passengerId === currentUser?.id);
  const verifiedDrivers = drivers.filter((d) => d.verificationStatus === 'verified');
  const verifiedAvailable = verifiedDrivers.filter((d) => d.isAvailable);
  const resolvedCount = complaints.filter((c) => c.status === 'resolved').length;

  const mapMarkers = useMemo<MapMarkerItem[]>(() => {
    const list: MapMarkerItem[] = verifiedAvailable
      .filter((d) => d.vehicle.isLocationSharing)
      .map((d) => ({
        id: d.id,
        lat: d.vehicle.lastLat,
        lng: d.vehicle.lastLng,
        title: `${d.vehicle.registrationNumber} — ${d.fullName}`,
        subtitle: 'Live GPS Shared',
        color: '#138808',
        isLiveGps: true,
      }));
    if (manualPickup) {
      list.push({
        id: 'manual-pickup',
        lat: manualPickup.lat,
        lng: manualPickup.lng,
        title: 'Selected Pickup Point',
        subtitle: resolvedAddress || 'Adjusted manually',
        color: '#F28C28',
        isLiveGps: false,
      });
    }
    if (selectedDest) {
      list.push({
        id: 'selected-destination',
        lat: selectedDest.lat,
        lng: selectedDest.lng,
        title: `Destination: ${selectedDest.name}`,
        color: '#DC2626',
        label: 'D',
        isLiveGps: false,
      });
    }
    return list;
  }, [verifiedAvailable, manualPickup, resolvedAddress, selectedDest]);

  const handleDestInput = (val: string) => {
    setDestQuery(val);
    setSearchError('');
    if (searchDebounceRef.current) window.clearTimeout(searchDebounceRef.current);
    searchAbortRef.current?.abort();

    const trimmed = val.trim();
    if (trimmed.length < 3) {
      setDestSuggestions([]);
      setSearchingDest(false);
      return;
    }

    setSearchingDest(true);
    searchDebounceRef.current = window.setTimeout(async () => {
      const controller = new AbortController();
      searchAbortRef.current = controller;
      const res = await searchNominatimPlaces(trimmed, controller.signal);
      if (controller.signal.aborted) return;
      setSearchingDest(false);
      if (res.ok && res.items.length > 0) {
        setDestSuggestions(res.items);
      } else {
        if (!res.ok && res.error) setSearchError(res.error);
        // Helpful quick Shivamogga landmark fallback if Nominatim returns empty
        const q = trimmed.toLowerCase();
        setDestSuggestions(
          SHIVAMOGGA_LANDMARKS.filter(
            (l) => l.nameEn.toLowerCase().includes(q) || l.area.toLowerCase().includes(q)
          )
            .slice(0, 4)
            .map((l) => ({
              id: l.id,
              name: l.nameEn,
              displayName: `${l.nameEn}, ${l.area}, Shivamogga`,
              secondaryText: `${l.area}, Shivamogga`,
              lat: l.lat,
              lng: l.lng,
              source: 'nominatim' as const,
            }))
        );
      }
    }, 450);
  };

  const handlePickSuggestion = (s: OsmPlaceSuggestion) => {
    setDestSuggestions([]);
    setSearchError('');
    setDestQuery(s.name);
    setSelectedDest({ name: s.name, lat: s.lat, lng: s.lng });
    setFocusPoint({ lat: s.lat, lng: s.lng, zoom: 14 });
  };

  const actionTiles = [
    {
      to: '/passenger/book-auto',
      label: lang === 'kn' ? 'ಆಟೋ ಹುಡುಕಿ' : 'Find an Auto',
      icon: CarFront,
      bg: 'bg-navy text-white hover:bg-navy-700',
      arrowBg: 'bg-white text-navy',
    },
    {
      to: '/passenger/fare-estimator',
      label: lang === 'kn' ? 'ದರ ಪರಿಶೀಲಿಸಿ' : 'Check Fare',
      icon: Calculator,
      bg: 'bg-indiaGreen text-white hover:bg-indiaGreen-700',
      arrowBg: 'bg-white text-indiaGreen-700',
    },
    {
      to: '/passenger/fare-mitra',
      label: lang === 'kn' ? 'ಫೇರ್ ಮಿತ್ರ (ಹಿರಿಯರಿಗೆ)' : 'Fare Mitra (For Elderly)',
      icon: HandHelping,
      bg: 'bg-saffron text-white hover:bg-saffron-600',
      arrowBg: 'bg-white text-saffron-700',
    },
    {
      to: '/passenger/verify-scan',
      label: lang === 'kn' ? 'ವಾಹನ ಪರಿಶೀಲಿಸಿ' : 'Verify Vehicle',
      icon: ShieldCheck,
      bg: 'bg-[#DCE8F8] text-navy hover:bg-[#C8DCF5] border border-navy/15',
      arrowBg: 'bg-navy text-white',
    },
    {
      to: '/passenger/safety',
      label: lang === 'kn' ? 'ಸಹಾಯ ಪಡೆಯಿರಿ' : 'Get Help',
      icon: Phone,
      bg: 'bg-[#FBE0E6] text-[#6B1F33] hover:bg-[#F5CAD4] border border-[#E5BAC5]',
      arrowBg: 'bg-[#6B1F33] text-white',
    },
  ];

  return (
    <div className="space-y-5 animate-fade-in">
      {/* Hero Banner */}
      <section className="relative rounded-xl overflow-hidden shadow-card border border-slate-200 min-h-[210px] sm:min-h-[240px] flex items-center bg-[#D8E6F2]">
        <img
          src="/assets/passenger-hero.jpg"
          alt="Travel Smart in Karnataka — Heritage palace and green-yellow auto-rickshaw"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-white/80 to-white/10" />

        <div className="relative z-10 w-full p-5 sm:p-8 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-lg space-y-2.5">
            <h2 className="text-2xl sm:text-4xl font-extrabold text-navy tracking-tight leading-tight">
              {lang === 'kn' ? 'ಕರ್ನಾಟಕದಲ್ಲಿ ಸ್ಮಾರ್ಟ್ ಪ್ರಯಾಣ' : 'Travel Smart in Karnataka'}
            </h2>
            <p className="text-sm sm:text-base font-semibold text-navy-700">
              {lang === 'kn'
                ? 'ಸುರಕ್ಷಿತ • ಪಾರದರ್ಶಕ • ನಿರಾತಂಕ ಪ್ರಯಾಣ'
                : 'Safe • Transparent • Hassle-Free'}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <Link to="/passenger/book-auto" className="inline-flex items-center gap-2 rounded-lg bg-navy text-white px-4 py-2 text-xs sm:text-sm font-bold shadow hover:bg-navy-700 transition">
                <ShieldCheck className="h-4 w-4 text-indiaGreen-100" />
                {lang === 'kn' ? 'ಆಟೋ ಬುಕ್ ಮಾಡಿ' : 'Book Verified Auto'}
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 border border-slate-300 px-3 py-2 text-xs font-semibold text-navy shadow-sm">
                <MapPin className="h-3.5 w-3.5 text-saffron-600" />
                {activeCoords
                  ? `${activeCoords.lat.toFixed(4)}, ${activeCoords.lng.toFixed(4)}`
                  : gps.status === 'locating'
                    ? 'Detecting GPS...'
                    : 'GPS permission needed'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setManualPickup(null);
              setPickupConfirmed(false);
              gps.locateOnce();
            }}
            disabled={gps.status === 'locating'}
            className="self-start inline-flex items-center gap-1.5 rounded-lg bg-white/95 border border-slate-300 px-3.5 py-2 text-xs font-bold text-navy shadow hover:bg-navy-50 transition"
          >
            {gps.status === 'locating' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-saffron-600" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5 text-blue-600" />
            )}
            Locate Me
          </button>
        </div>
      </section>

      {/* Five Quick Action Tiles */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5" aria-label="Passenger quick actions">
        {actionTiles.map((tile) => {
          const Icon = tile.icon;
          return (
            <Link
              key={tile.to}
              to={tile.to}
              className={`rounded-xl p-4 flex flex-col justify-between min-h-[112px] shadow-card transition-all duration-150 hover:shadow-card-hover hover:-translate-y-0.5 ${tile.bg}`}
            >
              <div className="flex flex-col items-center text-center gap-1.5">
                <Icon className="h-7 w-7" aria-hidden="true" />
                <span className="text-sm font-bold leading-tight">{tile.label}</span>
              </div>
              <div className="flex justify-end mt-2">
                <span className={`h-6 w-6 rounded-full flex items-center justify-center ${tile.arrowBg}`}>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          );
        })}
      </section>

      {/* Middle 3-Column Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Card A: REAL Your Current Location (Embedded Google Maps + In-App Destination Search & Route) */}
        <div className="lg:col-span-5 vs-card p-4 flex flex-col gap-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-navy flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-blue-600" />
              {lang === 'kn' ? 'ನಿಮ್ಮ ಪ್ರಸ್ತುತ ಸ್ಥಳ' : 'Your Current Location'}
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                gps.position
                  ? 'bg-blue-600 text-white'
                  : gps.status === 'denied'
                    ? 'bg-red-100 text-red-700'
                    : 'bg-saffron-50 text-saffron-700 border border-saffron/40'
              }`}
            >
              {gps.position ? `Live GPS (±${gps.position.accuracy}m)` : gps.status === 'denied' ? 'GPS Denied' : 'No GPS Yet'}
            </span>
          </div>

          {/* In-App Destination Search (Stays Inside VahanaSetu) */}
          <div className="relative">
            <div className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 focus-within:border-navy">
              <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                value={destQuery}
                onChange={(e) => handleDestInput(e.target.value)}
                placeholder={lang === 'kn' ? 'ಗಮ್ಯಸ್ಥಾನ ಹುಡುಕಿ (ಆಸ್ಪತ್ರೆ, ಬಸ್ ನಿಲ್ದಾಣ...)' : 'Search destination inside map...'}
                className="w-full text-xs bg-transparent outline-none text-portalText"
                aria-label="Search destination"
              />
              {(destQuery || selectedDest) && (
                <button
                  type="button"
                  onClick={() => {
                    setDestQuery('');
                    setSelectedDest(null);
                    setDestSuggestions([]);
                  }}
                  className="text-slate-400 hover:text-navy"
                  aria-label="Clear destination"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {searchingDest && (
              <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1">
                <Loader2 className="h-3 w-3 animate-spin" /> Searching OpenStreetMap (Nominatim)...
              </p>
            )}
            {searchError && (
              <p className="mt-1 text-[11px] text-amber-800">{searchError}</p>
            )}
            {destSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 z-30 rounded-md border border-slate-200 bg-white shadow-lg max-h-48 overflow-y-auto divide-y divide-slate-100">
                {destSuggestions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handlePickSuggestion(s)}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-navy-50"
                  >
                    <p className="font-semibold text-navy">{s.name}</p>
                    {s.secondaryText && <p className="text-[11px] text-slate-500">{s.secondaryText}</p>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <PassengerMapLibreView
            center={activeCoords ? [activeCoords.lat, activeCoords.lng] : [13.9299, 75.5681]}
            markers={mapMarkers}
            route={
              activeCoords && selectedDest
                ? {
                    from: [activeCoords.lat, activeCoords.lng],
                    to: [selectedDest.lat, selectedDest.lng],
                  }
                : undefined
            }
            userPosition={gps.position}
            focusPoint={focusPoint}
            onLocateMe={() => {
              setManualPickup(null);
              setFocusPoint(null);
              gps.locateOnce();
            }}
            onMapClick={(lat, lng) => {
              setManualPickup({ lat, lng });
              setPickupConfirmed(false);
            }}
            locating={gps.status === 'locating'}
            gpsError={gps.errorMessage}
            heightClass="h-64 sm:h-72"
          />

          {/* Detected Address & Last Update */}
          <div className="rounded-md bg-slate-50 border border-slate-200 p-2.5 text-xs space-y-1">
            <p className="font-semibold text-navy truncate">
              {resolvedAddress ||
                (gps.status === 'denied'
                  ? 'GPS denied — click on the map or choose a manual pickup in Book Auto.'
                  : 'Waiting for real GPS coordinates...')}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>
                {gps.position
                  ? `Updated: ${new Date(gps.position.timestamp).toLocaleTimeString('en-IN')}`
                  : 'Manual pickup adjustment supported'}
              </span>
              {activeCoords && (
                <button
                  type="button"
                  onClick={() => {
                    setPickupConfirmed(true);
                    pushToast('success', 'Pickup point confirmed.');
                  }}
                  className="font-bold text-indiaGreen-700 underline"
                >
                  {pickupConfirmed ? '✓ Pickup Confirmed' : 'Confirm Pickup'}
                </button>
              )}
            </div>
          </div>

          <Link
            to="/passenger/nearby-autos"
            className="mt-auto flex items-center justify-between rounded-lg bg-navy-50 border border-navy/15 px-3.5 py-2.5 text-xs font-bold text-navy hover:bg-navy hover:text-white transition"
          >
            <span className="inline-flex items-center gap-2">
              <CarFront className="h-4 w-4 text-saffron-600" />
              Nearby Verified Autos: {verifiedAvailable.length} available
            </span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Card B: Recent Trips */}
        <div className="lg:col-span-3 vs-card p-4 flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-sm font-bold text-navy flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-navy" />
              {lang === 'kn' ? 'ಇತ್ತೀಚಿನ ಪ್ರಯಾಣ' : 'Recent Trips'}
            </h3>
            <Link to="/passenger/trips" className="text-xs font-bold text-navy hover:text-saffron-700 inline-flex items-center gap-0.5">
              View All <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 flex-1 mt-1">
            {myTrips.slice(0, 4).map((trip) => (
              <Link
                key={trip.id}
                to="/passenger/trips"
                className="py-3 flex items-center justify-between gap-2 hover:bg-slate-50 rounded px-1.5 -mx-1.5 transition"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-navy truncate">{trip.destinationName}</p>
                  <p className="text-[11px] text-slate-500 truncate">{formatDateTime(trip.createdAt)}</p>
                </div>
                <span className="text-sm font-extrabold text-indiaGreen-700 tabular-nums shrink-0">
                  {formatCurrency(trip.finalFarePaid ?? trip.estimatedFare)}
                </span>
              </Link>
            ))}
            {myTrips.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-500">
                No trips yet. Tap <Link to="/passenger/book-auto" className="underline text-navy font-semibold">Find an Auto</Link>.
              </div>
            )}
          </div>
        </div>

        {/* Card C: Safety Tips + Ajji */}
        <div className="lg:col-span-4 rounded-xl border border-saffron/30 bg-[#FEF6E4] shadow-card p-4 flex flex-col justify-between overflow-hidden relative">
          <div className="flex items-start justify-between gap-2 relative z-10">
            <h3 className="text-sm font-bold text-navy flex items-center gap-1.5">
              <Megaphone className="h-4 w-4 text-saffron-700" />
              {lang === 'kn' ? 'ಸುರಕ್ಷತಾ ಸಲಹೆಗಳು' : 'Safety Tips'}
            </h3>
            <span className="rounded-xl bg-white border border-slate-200 shadow-sm px-2.5 py-1 text-[10px] font-bold text-navy leading-tight text-center">
              ನಿಮ್ಮ ಸುರಕ್ಷತೆ<br />ನಮ್ಮ ಜವಾಬ್ದಾರಿ ❤
            </span>
          </div>
          <div className="flex items-end justify-between gap-2 mt-2 relative z-10">
            <ul className="space-y-2 text-xs font-medium text-slate-800 flex-1 pb-2">
              <li className="flex items-start gap-1.5"><CheckCircle2 className="h-4 w-4 text-indiaGreen shrink-0 mt-0.5" /><Link to="/passenger/verify-scan" className="hover:underline">Always verify the auto number</Link></li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="h-4 w-4 text-indiaGreen shrink-0 mt-0.5" /><Link to="/passenger/fare-estimator" className="hover:underline">Check the fare before boarding</Link></li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="h-4 w-4 text-indiaGreen shrink-0 mt-0.5" /><Link to="/passenger/family-sharing" className="hover:underline">Share your trip with family</Link></li>
              <li className="flex items-start gap-1.5"><CheckCircle2 className="h-4 w-4 text-indiaGreen shrink-0 mt-0.5" /><Link to="/passenger/complaints" className="hover:underline">Report any issue immediately</Link></li>
            </ul>
            <img
              src="/assets/safety-ajji.jpg"
              alt="Friendly Karnataka grandmother holding a phone"
              className="w-28 h-28 sm:w-32 sm:h-32 object-cover rounded-lg shrink-0 mix-blend-multiply"
            />
          </div>
        </div>
      </section>

      {/* Bottom Trust & Live Computed Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-stretch">
        <div className="lg:col-span-3 rounded-xl bg-navy text-white p-4 flex items-center gap-3 shadow-card">
          <div className="h-10 w-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5 text-indiaGreen-100" />
          </div>
          <p className="text-xs sm:text-sm font-bold leading-snug">Trusted Prototype<br />for a Safer Journey</p>
        </div>
        <div className="lg:col-span-2 vs-card p-3.5 flex items-center gap-3">
          <Users className="h-6 w-6 text-blue-700 shrink-0" />
          <div><p className="text-lg font-extrabold text-navy tabular-nums leading-none">{fareMitraLocations.filter((l) => l.isActive).length}</p><p className="text-[11px] text-slate-600 mt-0.5">Fare Mitra Desks</p></div>
        </div>
        <div className="lg:col-span-2 vs-card p-3.5 flex items-center gap-3">
          <CarFront className="h-6 w-6 text-indiaGreen shrink-0" />
          <div><p className="text-lg font-extrabold text-navy tabular-nums leading-none">{verifiedDrivers.length}</p><p className="text-[11px] text-slate-600 mt-0.5">Verified Autos</p></div>
        </div>
        <div className="lg:col-span-2 vs-card p-3.5 flex items-center gap-3">
          <CheckSquare className="h-6 w-6 text-saffron-600 shrink-0" />
          <div><p className="text-lg font-extrabold text-navy tabular-nums leading-none">{resolvedCount}/{complaints.length}</p><p className="text-[11px] text-slate-600 mt-0.5">Cases Resolved</p></div>
        </div>
        <div className="lg:col-span-3 rounded-xl bg-navy text-white p-4 shadow-card flex flex-col justify-center">
          <p className="text-sm font-extrabold text-saffron leading-none">VahanaSetu</p>
          <p className="text-[11px] text-slate-200 mt-1 leading-snug">Proposed independent hackathon platform, not an official government service.</p>
        </div>
      </section>
    </div>
  );
};
