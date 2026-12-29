import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CarFront,
  LocateFixed,
  Search,
  CheckCircle2,
  HandHelping,
  MapPin,
  Loader2,
  ShieldCheck,
  AlertTriangle,
  IndianRupee,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { PassengerMapLibreView, type MapRouteMetrics } from '../../components/common/PassengerMapLibreView';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { SHIVAMOGGA_LANDMARKS, haversineDistanceKm } from '../../data/locations';
import { calculateFare } from '../../lib/fareEngine';
import { findEligibleDrivers } from '../../lib/bookingEngine';
import { searchNominatimPlaces, type OsmPlaceSuggestion } from '../../lib/osmGeoService';
import { formatCurrency } from '../../lib/exportUtils';

export const BookAutoPage: React.FC = () => {
  const {
    drivers,
    autoStands,
    fareMitraLocations,
    activeTariff,
    createBookingWithMatching,
  } = useApp();
  const { lang } = useLanguage();
  const gps = useGeolocation();
  const navigate = useNavigate();

  const [pickupId, setPickupId] = useState('lm-ksrtc');
  const [pickupLandmarkNote, setPickupLandmarkNote] = useState('Near Main Entrance Gate');
  const [useGpsPickup, setUseGpsPickup] = useState(false);
  const [destId, setDestId] = useState('lm-mcgann');
  const [customDest, setCustomDest] = useState<{ name: string; lat: number; lng: number } | null>(null);
  const [destSearch, setDestSearch] = useState('');
  const [suggestions, setSuggestions] = useState<OsmPlaceSuggestion[]>([]);
  const [routeMetrics, setRouteMetrics] = useState<MapRouteMetrics | null>(null);
  const [isNight, setIsNight] = useState(false);
  const [requireLiveGpsOnly, setRequireLiveGpsOnly] = useState(false);
  const [step, setStep] = useState<'form' | 'confirm' | 'searching' | 'no_drivers'>('form');

  const pickupLm = SHIVAMOGGA_LANDMARKS.find((l) => l.id === pickupId) || SHIVAMOGGA_LANDMARKS[0];
  const destLm = SHIVAMOGGA_LANDMARKS.find((l) => l.id === destId) || SHIVAMOGGA_LANDMARKS[2];

  const pickupPt = useGpsPickup && gps.position
    ? { name: 'My Current GPS Location', lat: gps.position.lat, lng: gps.position.lng }
    : { name: lang === 'kn' ? pickupLm.nameKn : pickupLm.nameEn, lat: pickupLm.lat, lng: pickupLm.lng };

  const destPt = customDest || {
    name: lang === 'kn' ? destLm.nameKn : destLm.nameEn,
    lat: destLm.lat,
    lng: destLm.lng,
  };

  const distanceKm =
    routeMetrics?.distanceKm ??
    haversineDistanceKm(pickupPt.lat, pickupPt.lng, destPt.lat, destPt.lng);
  const estDurationMins = routeMetrics?.durationMinutes ?? Math.max(4, Math.round((distanceKm / 22) * 60));

  const fare = useMemo(
    () =>
      calculateFare({
        pickupName: pickupPt.name,
        destinationName: destPt.name,
        distanceKm,
        tariff: activeTariff,
        isNightTrip: isNight,
      }),
    [pickupPt.name, destPt.name, distanceKm, activeTariff, isNight]
  );

  const eligibleMatches = useMemo(
    () =>
      findEligibleDrivers({
        drivers,
        pickup: { lat: pickupPt.lat, lng: pickupPt.lng },
        requireLiveGps: requireLiveGpsOnly,
      }),
    [drivers, pickupPt.lat, pickupPt.lng, requireLiveGpsOnly]
  );

  const landmarkMatches = useMemo(() => {
    const q = destSearch.trim().toLowerCase();
    if (!q) return [];
    return SHIVAMOGGA_LANDMARKS.filter(
      (l) =>
        l.nameEn.toLowerCase().includes(q) ||
        l.nameKn.toLowerCase().includes(q) ||
        l.area.toLowerCase().includes(q)
    );
  }, [destSearch]);

  const handleDestSearch = async (val: string) => {
    setDestSearch(val);
    if (val.trim().length >= 3) {
      const res = await searchNominatimPlaces(val);
      setSuggestions(res.ok ? res.items : []);
    } else {
      setSuggestions([]);
    }
  };

  const handleBookConfirm = () => {
    setStep('searching');
    window.setTimeout(() => {
      const created = createBookingWithMatching({
        pickupName: pickupPt.name,
        pickupLandmark: pickupLandmarkNote.trim() || undefined,
        pickupLat: pickupPt.lat,
        pickupLng: pickupPt.lng,
        destinationName: destPt.name,
        destinationLat: destPt.lat,
        destinationLng: destPt.lng,
        distanceKm,
        estimatedFare: fare.estimatedFare,
        isNightTrip: isNight,
        requireLiveGps: requireLiveGpsOnly,
      });

      if (created.bookingState === 'no_drivers_available') {
        setStep('no_drivers');
      } else {
        navigate(`/passenger/tracking/${created.id}`);
      }
    }, 1100);
  };

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Book a Verified Auto-Rickshaw"
        description="Transparent Fare Guardian breakdown before booking — matches only approved, verified, available drivers."
        badge="Fare Guardian"
        breadcrumbs={[{ label: 'Passenger', to: '/passenger' }, { label: 'Book Auto' }]}
      />

      {step === 'searching' && (
        <div className="vs-card p-10 text-center space-y-4 border-t-4 border-t-saffron">
          <div className="mx-auto h-16 w-16 rounded-full bg-saffron-50 border-4 border-saffron/30 flex items-center justify-center">
            <Loader2 className="h-8 w-8 text-saffron-600 animate-spin" />
          </div>
          <h3 className="text-xl font-bold text-navy">Searching for Verified Autos Nearby...</h3>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Checking approved participating drivers closest to <strong>{pickupPt.name}</strong>.
            A driver is never shown as assigned until matched and accepted.
          </p>
        </div>
      )}

      {step === 'no_drivers' && (
        <div className="vs-card p-6 border-l-4 border-l-amber-500 space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-6 w-6 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-lg font-bold text-navy">
                No verified participating autos are currently available nearby.
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                Try disabling the Live GPS-only filter for demo testing, or visit a participating auto stand / Fare Mitra desk below.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="rounded-md bg-slate-50 border p-3.5 space-y-1">
              <p className="font-bold text-navy uppercase">Nearby Participating Auto Stands</p>
              {autoStands.slice(0, 3).map((s) => (
                <p key={s.id} className="text-slate-700">&bull; {s.nameEn} ({s.area})</p>
              ))}
            </div>
            <div className="rounded-md bg-saffron-50 border border-saffron/30 p-3.5 space-y-1">
              <p className="font-bold text-navy uppercase">Fare Mitra Assisted Desks</p>
              {fareMitraLocations.slice(0, 3).map((l) => (
                <p key={l.id} className="text-slate-700">&bull; {l.nameEn} ({l.contactPhone})</p>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setStep('form')} className="vs-btn-primary text-xs">
              Try Again / Change Filters
            </button>
            <Link to="/passenger/fare-mitra" className="vs-btn-saffron text-xs">
              <HandHelping className="h-4 w-4" /> Open Fare Mitra Help
            </Link>
          </div>
        </div>
      )}

      {(step === 'form' || step === 'confirm') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 vs-card p-5 space-y-4">
            {/* Pickup */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-sm font-semibold text-slate-700" htmlFor="bk-pickup">Pickup Location</label>
                <button
                  type="button"
                  onClick={() => {
                    setUseGpsPickup(true);
                    gps.locateOnce();
                  }}
                  className="text-xs font-bold text-blue-700 inline-flex items-center gap-1 hover:underline"
                >
                  <LocateFixed className="h-3.5 w-3.5" /> Use GPS
                </button>
              </div>
              {useGpsPickup && gps.position ? (
                <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-xs flex justify-between">
                  <span className="font-semibold text-blue-900">
                    GPS: {gps.position.lat.toFixed(4)}, {gps.position.lng.toFixed(4)}
                  </span>
                  <button type="button" onClick={() => setUseGpsPickup(false)} className="underline text-navy font-semibold">
                    Change
                  </button>
                </div>
              ) : (
                <select id="bk-pickup" className="vs-input" value={pickupId} onChange={(e) => setPickupId(e.target.value)}>
                  {SHIVAMOGGA_LANDMARKS.map((l) => (
                    <option key={l.id} value={l.id}>{lang === 'kn' ? l.nameKn : l.nameEn} ({l.area})</option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="vs-label text-xs" htmlFor="bk-landmark">Pickup Landmark Note (for Driver)</label>
              <input
                id="bk-landmark"
                className="vs-input text-xs"
                placeholder="e.g. Outside Platform 1 Exit / Blue Pharmacy"
                value={pickupLandmarkNote}
                onChange={(e) => setPickupLandmarkNote(e.target.value)}
              />
            </div>

            {/* Destination */}
            <div>
              <label className="vs-label" htmlFor="bk-dest-search">Destination (Nominatim Search / Landmark)</label>
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <input
                  id="bk-dest-search"
                  className="vs-input pl-9"
                  placeholder="Search hospital, bus stand, railway station..."
                  value={destSearch}
                  onChange={(e) => handleDestSearch(e.target.value)}
                />
              </div>
              {(suggestions.length > 0 || landmarkMatches.length > 0) && (
                <div className="mt-1.5 rounded-md border bg-white divide-y max-h-40 overflow-y-auto shadow-sm">
                  {suggestions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setCustomDest({ name: s.name, lat: s.lat, lng: s.lng });
                        setDestSearch('');
                        setSuggestions([]);
                      }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-navy-50"
                    >
                      <strong>{s.name}</strong> — <span className="text-slate-500">{s.secondaryText}</span>
                    </button>
                  ))}
                  {landmarkMatches.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => {
                        setCustomDest(null);
                        setDestId(l.id);
                        setDestSearch('');
                      }}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-navy-50 flex justify-between"
                    >
                      <span className="font-semibold text-navy">{lang === 'kn' ? l.nameKn : l.nameEn}</span>
                      <span className="text-slate-500">{l.area}</span>
                    </button>
                  ))}
                </div>
              )}
              {!customDest && (
                <select className="vs-input mt-2" value={destId} onChange={(e) => setDestId(e.target.value)}>
                  {SHIVAMOGGA_LANDMARKS.map((l) => (
                    <option key={l.id} value={l.id}>{lang === 'kn' ? l.nameKn : l.nameEn} ({l.area})</option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={isNight} onChange={(e) => setIsNight(e.target.checked)} />
                Night Tariff (+{activeTariff.nightSurchargePercent}%)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={requireLiveGpsOnly} onChange={(e) => setRequireLiveGpsOnly(e.target.checked)} />
                Strict Live-GPS Drivers Only
              </label>
            </div>

            {/* Fare Guardian Breakdown Card */}
            <div className="rounded-lg bg-navy-50 border border-navy/20 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between font-bold text-navy text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <IndianRupee className="h-4 w-4 text-saffron-600" /> Fare Guardian Estimate
                </span>
                <span className="text-xl font-extrabold">{formatCurrency(fare.estimatedFare)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Distance &amp; Duration</span>
                <span>{distanceKm} km &bull; ~{estDurationMins} min</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Base Fare ({activeTariff.includedDistanceKm} km included)</span>
                <span>{formatCurrency(fare.baseFare)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Extra Distance ({fare.extraDistanceKm} km)</span>
                <span>{formatCurrency(fare.extraDistanceCharge)}</span>
              </div>
              {fare.nightSurcharge > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Night Surcharge</span>
                  <span>{formatCurrency(fare.nightSurcharge)}</span>
                </div>
              )}
              <p className="text-[10px] text-slate-500 pt-1 border-t border-navy/15">
                Tariff: {activeTariff.versionCode} ({activeTariff.isSampleDemo ? 'SAMPLE/DEMO' : 'Official'}). Estimates are NOT guaranteed final metered fares.
              </p>
            </div>

            {/* Matching Readiness */}
            <div className="flex items-center justify-between text-xs px-1">
              <span className="inline-flex items-center gap-1.5 font-semibold text-navy">
                <ShieldCheck className="h-4 w-4 text-indiaGreen" />
                Eligible Verified Autos Nearby:
              </span>
              <span className={`font-bold ${eligibleMatches.length > 0 ? 'text-indiaGreen-700' : 'text-red-700'}`}>
                {eligibleMatches.length} available
              </span>
            </div>

            {step === 'form' ? (
              <button
                type="button"
                onClick={() => setStep('confirm')}
                className="vs-btn-saffron w-full py-3.5 text-base font-bold"
              >
                <CarFront className="h-5 w-5" /> Review &amp; Confirm Booking
              </button>
            ) : (
              <div className="rounded-lg border-2 border-indiaGreen bg-indiaGreen-50 p-3.5 space-y-2.5">
                <p className="text-xs font-bold text-indiaGreen-800 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4" /> Confirm Booking: {pickupPt.name} → {destPt.name} ({formatCurrency(fare.estimatedFare)} est.)
                </p>
                <div className="flex gap-2">
                  <button type="button" onClick={handleBookConfirm} className="vs-btn-green flex-1 py-2.5 font-bold">
                    BOOK AUTO NOW
                  </button>
                  <button type="button" onClick={() => setStep('form')} className="vs-btn-outline py-2.5 text-xs">
                    Edit
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 vs-card p-4 space-y-2.5">
            <h3 className="font-bold text-navy text-sm flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-saffron-600" /> Pickup, Destination &amp; Nearby Verified Autos
            </h3>
            <PassengerMapLibreView
              center={[pickupPt.lat, pickupPt.lng]}
              markers={[
                { id: 'pickup', lat: pickupPt.lat, lng: pickupPt.lng, title: `Pickup: ${pickupPt.name}`, color: '#138808', label: 'P' },
                { id: 'dest', lat: destPt.lat, lng: destPt.lng, title: `Destination: ${destPt.name}`, color: '#DC2626', label: 'D' },
                ...eligibleMatches.map((m) => ({
                  id: m.driver.id,
                  lat: m.driver.vehicle.lastLat,
                  lng: m.driver.vehicle.lastLng,
                  title: `${m.driver.vehicle.registrationNumber} (${m.distanceToPickupKm} km)`,
                  subtitle: m.isLiveGps ? 'Live GPS Shared' : 'Demo Sample Location',
                  color: '#F28C28',
                  isLiveGps: m.isLiveGps,
                })),
              ]}
              route={{ from: [pickupPt.lat, pickupPt.lng], to: [destPt.lat, destPt.lng] }}
              userPosition={gps.position}
              onLocateMe={() => {
                setUseGpsPickup(true);
                gps.locateOnce();
              }}
              locating={gps.status === 'locating'}
              gpsError={gps.errorMessage}
              onRouteMetrics={setRouteMetrics}
              heightClass="h-[460px]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
