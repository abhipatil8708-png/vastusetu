import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calculator, BookmarkPlus, Search, AlertTriangle, Navigation, LocateFixed } from 'lucide-react';
import { PassengerMapLibreView, type MapRouteMetrics } from '../../components/common/PassengerMapLibreView';
import { VoiceInputButton, ReadAloudButton } from '../../components/common/VoiceControls';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { SHIVAMOGGA_CENTER, SHIVAMOGGA_LANDMARKS, haversineDistanceKm } from '../../data/locations';
import { calculateFare, compareFareDiscrepancy } from '../../lib/fareEngine';
import { searchNominatimPlaces, type OsmPlaceSuggestion } from '../../lib/osmGeoService';
import { matchLandmarkFromQuery } from '../../lib/voiceSaathi';
import { formatCurrency } from '../../lib/exportUtils';

export const FareEstimatorPage: React.FC = () => {
  const [params] = useSearchParams();
  const { activeTariff, saveFareEstimateOffline, savedFareEstimates, createTrip, currentUser } = useApp();
  const { lang, t } = useLanguage();
  const gps = useGeolocation();

  const initialDest = params.get('dest') || 'lm-mcgann';
  const [pickupId, setPickupId] = useState('lm-ksrtc');
  const [useGpsPickup, setUseGpsPickup] = useState(false);
  const [destId, setDestId] = useState(
    SHIVAMOGGA_LANDMARKS.some((l) => l.id === initialDest) ? initialDest : 'lm-mcgann'
  );
  const [customDest, setCustomDest] = useState<{ name: string; lat: number; lng: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [placeSuggestions, setPlaceSuggestions] = useState<OsmPlaceSuggestion[]>([]);
  const [routeMetrics, setRouteMetrics] = useState<MapRouteMetrics | null>(null);
  const [waitingMins, setWaitingMins] = useState(0);
  const [isNight, setIsNight] = useState(false);
  const [extraLuggage, setExtraLuggage] = useState(false);
  const [quotedFare, setQuotedFare] = useState('');
  const [voiceNote, setVoiceNote] = useState('');

  const pickupLandmark = SHIVAMOGGA_LANDMARKS.find((l) => l.id === pickupId) || SHIVAMOGGA_LANDMARKS[0];
  const destLandmark = SHIVAMOGGA_LANDMARKS.find((l) => l.id === destId) || SHIVAMOGGA_LANDMARKS[2];

  const pickupPoint = useGpsPickup && gps.position
    ? { name: 'Current GPS Location', lat: gps.position.lat, lng: gps.position.lng }
    : {
        name: lang === 'kn' ? pickupLandmark.nameKn : pickupLandmark.nameEn,
        lat: pickupLandmark.lat,
        lng: pickupLandmark.lng,
      };

  const destPoint = customDest
    ? customDest
    : {
        name: lang === 'kn' ? destLandmark.nameKn : destLandmark.nameEn,
        lat: destLandmark.lat,
        lng: destLandmark.lng,
      };

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return SHIVAMOGGA_LANDMARKS.filter(
      (l) =>
        l.nameEn.toLowerCase().includes(q) ||
        l.nameKn.toLowerCase().includes(q) ||
        l.area.toLowerCase().includes(q) ||
        l.aliases.some((a) => a.toLowerCase().includes(q))
    );
  }, [searchQuery]);

  const handleSearchChange = async (value: string) => {
    setSearchQuery(value);
    if (value.trim().length >= 3) {
      const res = await searchNominatimPlaces(value);
      setPlaceSuggestions(res.ok ? res.items : []);
    } else {
      setPlaceSuggestions([]);
    }
  };

  const handleSelectPlace = (suggestion: OsmPlaceSuggestion) => {
    setCustomDest({ name: suggestion.name, lat: suggestion.lat, lng: suggestion.lng });
    setSearchQuery('');
    setPlaceSuggestions([]);
  };

  const distanceKm =
    routeMetrics?.distanceKm ??
    haversineDistanceKm(pickupPoint.lat, pickupPoint.lng, destPoint.lat, destPoint.lng);

  const estimate = useMemo(() => {
    return calculateFare({
      pickupName: pickupPoint.name,
      destinationName: destPoint.name,
      distanceKm,
      tariff: activeTariff,
      waitingMinutes: waitingMins,
      isNightTrip: isNight,
      hasExtraLuggage: extraLuggage,
    });
  }, [pickupPoint.name, destPoint.name, distanceKm, waitingMins, isNight, extraLuggage, activeTariff]);

  const discrepancy = useMemo(
    () => compareFareDiscrepancy(estimate.estimatedFare, Number(quotedFare) || undefined),
    [estimate.estimatedFare, quotedFare]
  );

  const spokenText =
    lang === 'kn'
      ? `${estimate.pickupName} ನಿಂದ ${estimate.destinationName} ವರೆಗೆ ದೂರ ${estimate.distanceKm} ಕಿಲೋಮೀಟರ್. ಅಂದಾಜು ದರ ${estimate.estimatedFare} ರೂಪಾಯಿ.`
      : `From ${estimate.pickupName} to ${estimate.destinationName}, distance is ${estimate.distanceKm} kilometers. Estimated applicable fare is ${estimate.estimatedFare} rupees.`;

  const handleVoiceDest = (text: string) => {
    setSearchQuery(text);
    const match = matchLandmarkFromQuery(text);
    if (match) {
      setCustomDest(null);
      setDestId(match.id);
      setVoiceNote(`Destination set to: ${lang === 'kn' ? match.nameKn : match.nameEn}`);
    } else {
      setVoiceNote(`Heard "${text}". Pick a matching landmark or Google Place suggestion.`);
    }
  };

  const handleUseGps = () => {
    setUseGpsPickup(true);
    gps.locateOnce();
  };

  const handleLogTrip = () => {
    createTrip({
      passengerId: currentUser?.id,
      passengerName: currentUser?.fullName || 'Passenger',
      tariffVersionCode: activeTariff.versionCode,
      pickupName: pickupPoint.name,
      pickupLat: pickupPoint.lat,
      pickupLng: pickupPoint.lng,
      destinationName: destPoint.name,
      destinationLat: destPoint.lat,
      destinationLng: destPoint.lng,
      distanceKm: estimate.distanceKm,
      waitingMinutes: waitingMins,
      isNightTrip: isNight,
      estimatedFare: estimate.estimatedFare,
      quotedFare: Number(quotedFare) || undefined,
      status: 'requested',
    });
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
          <Calculator className="h-6 w-6 text-saffron-600" />
          <span>{t.nav.fareEstimator}</span>
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Powered by MapLibre (OpenStreetMap), Nominatim search, OSRM routing &amp; real browser GPS ({activeTariff.versionCode}).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 vs-card p-5 space-y-4">
          {/* Destination Search + Google Places + Voice */}
          <div>
            <label className="vs-label" htmlFor="dest-search">Search Destination (Places / Landmarks)</label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
                <input
                  id="dest-search"
                  className="vs-input pl-9"
                  placeholder="Hospital, Bus stand, Railway Station..."
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                />
              </div>
              <VoiceInputButton
                onTranscript={handleVoiceDest}
                onError={(m) => setVoiceNote(m)}
                label=""
              />
            </div>
            {voiceNote && <p className="text-xs font-semibold text-saffron-700 mt-1.5">{voiceNote}</p>}
            {(placeSuggestions.length > 0 || filteredMatches.length > 0) && (
              <div className="mt-2 rounded-md border border-slate-200 bg-white divide-y max-h-48 overflow-y-auto shadow-sm">
                {placeSuggestions.map((ps) => (
                  <button
                    key={ps.id}
                    type="button"
                    onClick={() => handleSelectPlace(ps)}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-navy-50"
                  >
                    <span className="font-bold text-navy block">{ps.name}</span>
                    <span className="text-slate-500">{ps.secondaryText} (OpenStreetMap)</span>
                  </button>
                ))}
                {filteredMatches.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setCustomDest(null);
                      setDestId(m.id);
                      setSearchQuery('');
                      setPlaceSuggestions([]);
                    }}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-navy-50 flex justify-between"
                  >
                    <span className="font-semibold text-navy">{lang === 'kn' ? m.nameKn : m.nameEn}</span>
                    <span className="text-slate-500">{m.area}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-sm font-semibold text-slate-700" htmlFor="est-pickup">{t.pickup}</label>
              <button
                type="button"
                onClick={handleUseGps}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
              >
                <LocateFixed className="h-3.5 w-3.5" /> Use My GPS
              </button>
            </div>
            {useGpsPickup && gps.position ? (
              <div className="rounded-md bg-blue-50 border border-blue-200 px-3 py-2 text-xs flex items-center justify-between">
                <span className="font-semibold text-blue-900">
                  Live GPS: {gps.position.lat.toFixed(4)}, {gps.position.lng.toFixed(4)}
                </span>
                <button type="button" onClick={() => setUseGpsPickup(false)} className="underline text-navy font-semibold">
                  Pick Landmark
                </button>
              </div>
            ) : (
              <select
                id="est-pickup"
                className="vs-input"
                value={pickupId}
                onChange={(e) => {
                  setUseGpsPickup(false);
                  setPickupId(e.target.value);
                }}
              >
                {SHIVAMOGGA_LANDMARKS.map((l) => (
                  <option key={l.id} value={l.id}>{lang === 'kn' ? l.nameKn : l.nameEn} ({l.area})</option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label className="vs-label" htmlFor="est-dest">{t.destination}</label>
            {customDest ? (
              <div className="rounded-md bg-saffron-50 border border-saffron/40 px-3 py-2 text-xs flex items-center justify-between">
                <span className="font-semibold text-navy">{customDest.name}</span>
                <button type="button" onClick={() => setCustomDest(null)} className="underline text-navy font-semibold">
                  Change
                </button>
              </div>
            ) : (
              <select id="est-dest" className="vs-input" value={destId} onChange={(e) => setDestId(e.target.value)}>
                {SHIVAMOGGA_LANDMARKS.map((l) => (
                  <option key={l.id} value={l.id}>{lang === 'kn' ? l.nameKn : l.nameEn} ({l.area})</option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="vs-label" htmlFor="est-wait">Waiting (mins)</label>
              <input
                id="est-wait"
                type="number"
                min={0}
                max={120}
                className="vs-input"
                value={waitingMins}
                onChange={(e) => setWaitingMins(Math.max(0, Number(e.target.value) || 0))}
              />
            </div>
            <div>
              <label className="vs-label" htmlFor="est-quoted">Driver Quoted (₹)</label>
              <input
                id="est-quoted"
                type="number"
                min={0}
                className="vs-input"
                placeholder="Optional compare"
                value={quotedFare}
                onChange={(e) => setQuotedFare(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={isNight} onChange={(e) => setIsNight(e.target.checked)} />
              Night hours (+{activeTariff.nightSurchargePercent}%)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={extraLuggage} onChange={(e) => setExtraLuggage(e.target.checked)} />
              Extra luggage (+₹{activeTariff.luggageCharge})
            </label>
          </div>

          <div className="rounded-lg bg-navy-50 border border-navy/20 p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Base Fare (first {activeTariff.includedDistanceKm} km)</span>
              <span className="font-semibold">{formatCurrency(estimate.baseFare)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Extra Distance ({estimate.extraDistanceKm} km × ₹{activeTariff.perKmRate})</span>
              <span className="font-semibold">{formatCurrency(estimate.extraDistanceCharge)}</span>
            </div>
            {estimate.waitingCharge > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-600">Waiting Charge ({waitingMins} mins)</span>
                <span className="font-semibold">{formatCurrency(estimate.waitingCharge)}</span>
              </div>
            )}
            {estimate.luggageCharge > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-600">Luggage Allowance</span>
                <span className="font-semibold">{formatCurrency(estimate.luggageCharge)}</span>
              </div>
            )}
            {estimate.nightSurcharge > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-600">Night Surcharge</span>
                <span className="font-semibold">{formatCurrency(estimate.nightSurcharge)}</span>
              </div>
            )}
            <div className="border-t border-navy/20 pt-2 flex justify-between items-baseline">
              <span className="font-bold text-navy">
                Estimated Fare ({estimate.distanceKm} km{routeMetrics ? ` • ${routeMetrics.durationText}` : ''})
              </span>
              <span className="text-2xl font-extrabold text-navy">{formatCurrency(estimate.estimatedFare)}</span>
            </div>
          </div>

          {quotedFare && (
            <div
              className={`rounded-md border p-3 text-xs font-medium flex items-start gap-2 ${
                discrepancy.flagged
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-indiaGreen/30 bg-indiaGreen-50 text-indiaGreen-700'
              }`}
            >
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{lang === 'kn' ? discrepancy.summaryKn : discrepancy.summaryEn}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <ReadAloudButton text={spokenText} className="flex-1" />
            <button
              type="button"
              onClick={() => saveFareEstimateOffline(estimate)}
              className="vs-btn-outline flex-1"
            >
              <BookmarkPlus className="h-4 w-4" /> Save Offline
            </button>
          </div>
          <button type="button" onClick={handleLogTrip} className="vs-btn-primary w-full">
            <Navigation className="h-4 w-4" /> Request Auto / Log Trip
          </button>
          <p className="text-[11px] text-slate-500">
            * SAMPLE/DEMO tariff ({activeTariff.versionCode}). Estimated fare is distinct from an actual calibrated meter reading.
          </p>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="vs-card p-4 space-y-3">
            <h3 className="font-bold text-navy text-sm">Google Maps Route &amp; Directions</h3>
            <PassengerMapLibreView
              center={gps.position ? [gps.position.lat, gps.position.lng] : SHIVAMOGGA_CENTER}
              markers={[
                { id: 'p', lat: pickupPoint.lat, lng: pickupPoint.lng, title: `Pickup: ${pickupPoint.name}`, color: '#138808' },
                { id: 'd', lat: destPoint.lat, lng: destPoint.lng, title: `Destination: ${destPoint.name}`, color: '#F28C28' },
              ]}
              route={{ from: [pickupPoint.lat, pickupPoint.lng], to: [destPoint.lat, destPoint.lng] }}
              userPosition={gps.position}
              onLocateMe={handleUseGps}
              locating={gps.status === 'locating'}
              gpsError={gps.errorMessage}
              onRouteMetrics={setRouteMetrics}
              heightClass="h-96"
            />
          </div>

          {savedFareEstimates.length > 0 && (
            <div className="vs-card p-4">
              <h3 className="font-bold text-navy text-sm mb-3">
                Saved Offline Fare Estimates ({savedFareEstimates.length})
              </h3>
              <div className="divide-y divide-slate-200 text-sm">
                {savedFareEstimates.slice(0, 5).map((e, i) => (
                  <div key={i} className="py-2 flex justify-between items-center gap-3">
                    <div>
                      <p className="font-semibold text-navy">{e.pickupName} → {e.destinationName}</p>
                      <p className="text-xs text-slate-500">{e.distanceKm} km &bull; {e.tariff.versionCode}</p>
                    </div>
                    <span className="font-bold text-indiaGreen-700">{formatCurrency(e.estimatedFare)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
