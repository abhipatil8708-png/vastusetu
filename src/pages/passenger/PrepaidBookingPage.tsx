import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ticket,
  Printer,
  ShieldCheck,
  Navigation,
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Building2,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { SHIVAMOGGA_LANDMARKS, haversineDistanceKm } from '../../data/locations';
import { calculateFare } from '../../lib/fareEngine';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';
import type { Trip } from '../../types';

const PREPAID_COUNTERS = [
  { id: 'cnt-ksrtc', name: 'KSRTC Bus Stand Prepaid Booth', landmarkId: 'lm-ksrtc' },
  { id: 'cnt-rail', name: 'Shivamogga Town Railway Prepaid Desk', landmarkId: 'lm-railway' },
  { id: 'cnt-mcgann', name: 'McGann Hospital Main Gate Booth', landmarkId: 'lm-mcgann' },
];

export const PrepaidBookingPage: React.FC = () => {
  const { activeTariff, createPrepaidBooking, trips, currentUser } = useApp();
  const { lang } = useLanguage();

  const [counterId, setCounterId] = useState(PREPAID_COUNTERS[0].id);
  const [destId, setDestId] = useState('lm-mcgann');
  const [isNight, setIsNight] = useState(false);
  const [issuedTrip, setIssuedTrip] = useState<Trip | null>(null);

  const counter = PREPAID_COUNTERS.find((c) => c.id === counterId) || PREPAID_COUNTERS[0];
  const pickupLm = SHIVAMOGGA_LANDMARKS.find((l) => l.id === counter.landmarkId) || SHIVAMOGGA_LANDMARKS[0];
  const destLm = SHIVAMOGGA_LANDMARKS.find((l) => l.id === destId) || SHIVAMOGGA_LANDMARKS[2];

  const distanceKm = haversineDistanceKm(pickupLm.lat, pickupLm.lng, destLm.lat, destLm.lng);
  const fare = useMemo(
    () =>
      calculateFare({
        pickupName: lang === 'kn' ? pickupLm.nameKn : pickupLm.nameEn,
        destinationName: lang === 'kn' ? destLm.nameKn : destLm.nameEn,
        distanceKm,
        tariff: activeTariff,
        isNightTrip: isNight,
      }),
    [pickupLm, destLm, distanceKm, activeTariff, isNight, lang]
  );

  const myPrepaidTrips = trips.filter(
    (t) => t.isPrepaid && (!currentUser || t.passengerId === currentUser.id)
  );

  const handleIssueSlip = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createPrepaidBooking({
      counterName: counter.name,
      pickupName: lang === 'kn' ? pickupLm.nameKn : pickupLm.nameEn,
      pickupLat: pickupLm.lat,
      pickupLng: pickupLm.lng,
      destinationName: lang === 'kn' ? destLm.nameKn : destLm.nameEn,
      destinationLat: destLm.lat,
      destinationLng: destLm.lng,
      distanceKm,
      estimatedFare: fare.estimatedFare,
      isNightTrip: isNight,
    });
    setIssuedTrip(created);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Prepaid Auto Counter & Digital PIN Slip"
        description="Official counter-style prepaid booking: locks the standardized tariff fare and generates a 4-digit PIN that the driver must verify before starting the trip."
        badge="PS 6 • Module 2"
        breadcrumbs={[{ label: 'Passenger', to: '/passenger' }, { label: 'Prepaid Counter' }]}
      />

      {issuedTrip && (
        <div className="vs-card p-6 border-2 border-indiaGreen bg-indiaGreen-50/40 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-9 w-9 text-indiaGreen shrink-0" />
              <div>
                <p className="text-xs font-bold uppercase text-indiaGreen-700">
                  Digital Prepaid Slip Issued (Simulated Counter Payment — Demo Mode)
                </p>
                <h3 className="text-2xl font-extrabold text-navy font-mono mt-0.5">
                  {issuedTrip.referenceCode}
                </h3>
                <p className="text-xs text-slate-600">{issuedTrip.prepaidCounterName}</p>
              </div>
            </div>
            <div className="rounded-lg border-2 border-navy bg-white px-5 py-2.5 text-center shadow-sm">
              <p className="text-[10px] font-bold uppercase text-slate-500 flex items-center justify-center gap-1">
                <KeyRound className="h-3 w-3 text-saffron-600" /> Ride-Start PIN
              </p>
              <p className="text-3xl font-black tracking-[0.25em] text-navy tabular-nums">
                {issuedTrip.prepaidPin}
              </p>
              <p className="text-[10px] text-slate-500">Share ONLY after boarding</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-white border border-slate-200 rounded-md p-4">
            <div>
              <p className="text-slate-500 font-semibold uppercase">Route</p>
              <p className="font-bold text-navy mt-0.5">{issuedTrip.pickupName} → {issuedTrip.destinationName}</p>
            </div>
            <div>
              <p className="text-slate-500 font-semibold uppercase">Assigned Auto</p>
              <p className="font-mono font-bold text-navy mt-0.5">
                {issuedTrip.vehicleRegistration || 'No verified auto available'}
              </p>
              <p className="text-slate-500">{issuedTrip.driverName || 'Visit stand counter'}</p>
            </div>
            <div>
              <p className="text-slate-500 font-semibold uppercase">Prepaid Fare</p>
              <p className="text-lg font-extrabold text-indiaGreen-700 mt-0.5">
                {formatCurrency(issuedTrip.estimatedFare)}
              </p>
              <p className="text-slate-500">{issuedTrip.distanceKm} km • {issuedTrip.tariffVersionCode}</p>
            </div>
            <div>
              <p className="text-slate-500 font-semibold uppercase">Issued At</p>
              <p className="font-semibold text-navy mt-0.5">{formatDateTime(issuedTrip.createdAt)}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 no-print">
            <Link to={`/passenger/tracking/${issuedTrip.id}`} className="vs-btn-primary text-xs">
              <Navigation className="h-4 w-4" /> Open Live Trip Tracking
            </Link>
            <button type="button" onClick={() => window.print()} className="vs-btn-outline text-xs">
              <Printer className="h-4 w-4" /> Print Slip
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleIssueSlip} className="lg:col-span-7 vs-card p-6 space-y-4">
          <h3 className="font-bold text-navy flex items-center gap-2 border-b pb-2">
            <Building2 className="h-5 w-5 text-saffron-600" />
            <span>Issue New Prepaid Auto Slip</span>
          </h3>

          <div>
            <label className="vs-label" htmlFor="prp-counter">Prepaid Counter / Stand *</label>
            <select
              id="prp-counter"
              className="vs-input"
              value={counterId}
              onChange={(e) => setCounterId(e.target.value)}
            >
              {PREPAID_COUNTERS.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="vs-label" htmlFor="prp-dest">Destination *</label>
            <select
              id="prp-dest"
              className="vs-input"
              value={destId}
              onChange={(e) => setDestId(e.target.value)}
            >
              {SHIVAMOGGA_LANDMARKS.filter((l) => l.id !== counter.landmarkId).map((l) => (
                <option key={l.id} value={l.id}>
                  {lang === 'kn' ? l.nameKn : l.nameEn} ({l.area})
                </option>
              ))}
            </select>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={isNight}
              onChange={(e) => setIsNight(e.target.checked)}
            />
            Night Tariff Hours ({activeTariff.nightStartHour}:00 – {activeTariff.nightEndHour}:00, +{activeTariff.nightSurchargePercent}%)
          </label>

          <div className="rounded-md bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              {activeTariff.isSampleDemo
                ? 'Using clearly labelled SAMPLE / DEMO tariff values. No real payment gateway is charged in prototype mode.'
                : 'Using active authority-configured tariff.'}
            </span>
          </div>

          <button type="submit" className="vs-btn-saffron w-full sm:w-auto">
            <Ticket className="h-4 w-4" /> Generate Prepaid Slip &amp; 4-Digit PIN ({formatCurrency(fare.estimatedFare)})
          </button>
        </form>

        <div className="lg:col-span-5 vs-card p-6 space-y-3 border-t-4 border-t-navy">
          <h3 className="font-bold text-navy flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indiaGreen" />
            <span>Standardized Fare Breakdown</span>
          </h3>
          <dl className="space-y-2 text-sm border-t pt-3">
            <div className="flex justify-between"><dt className="text-slate-600">Distance</dt><dd className="font-bold text-navy">{fare.distanceKm} km</dd></div>
            <div className="flex justify-between"><dt className="text-slate-600">Base Fare (incl. {activeTariff.includedDistanceKm} km)</dt><dd className="font-semibold">{formatCurrency(fare.baseFare)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-600">Extra Distance ({fare.extraDistanceKm} km)</dt><dd className="font-semibold">{formatCurrency(fare.extraDistanceCharge)}</dd></div>
            {fare.nightSurcharge > 0 && (
              <div className="flex justify-between"><dt className="text-slate-600">Night Surcharge</dt><dd className="font-semibold">{formatCurrency(fare.nightSurcharge)}</dd></div>
            )}
            <div className="flex justify-between pt-2 border-t text-base font-extrabold text-indiaGreen-700">
              <dt>Prepaid Total</dt>
              <dd>{formatCurrency(fare.estimatedFare)}</dd>
            </div>
          </dl>
          <p className="text-[11px] text-slate-500">
            Tariff version: <code>{activeTariff.versionCode}</code>
          </p>
        </div>
      </div>

      {myPrepaidTrips.length > 0 && (
        <div className="vs-card overflow-hidden">
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200">
            <h3 className="font-bold text-navy text-sm">My Prepaid Slips History</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="vs-table">
              <thead>
                <tr>
                  <th>Slip Ref</th>
                  <th>Counter</th>
                  <th>Destination</th>
                  <th>Fare</th>
                  <th>PIN</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {myPrepaidTrips.map((t) => (
                  <tr key={t.id}>
                    <td className="font-mono font-bold text-navy">{t.referenceCode}</td>
                    <td className="text-xs">{t.prepaidCounterName}</td>
                    <td>{t.destinationName}</td>
                    <td className="font-bold text-indiaGreen-700">{formatCurrency(t.estimatedFare)}</td>
                    <td className="font-mono font-bold tracking-widest text-navy">{t.prepaidPin}</td>
                    <td>
                      <Link to={`/passenger/tracking/${t.id}`} className="text-xs font-semibold text-navy underline">
                        Track
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
