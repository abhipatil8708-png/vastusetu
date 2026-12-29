import React, { useMemo, useState } from 'react';
import { AlertTriangle, IndianRupee } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { SHIVAMOGGA_LANDMARKS, haversineDistanceKm } from '../../data/locations';
import { calculateFare } from '../../lib/fareEngine';
import { formatCurrency } from '../../lib/exportUtils';

export const DriverFareInfoPage: React.FC = () => {
  const { activeTariff } = useApp();
  const { lang } = useLanguage();
  const [pickupId, setPickupId] = useState('lm-ksrtc');
  const [destId, setDestId] = useState('lm-mcgann');
  const [waitingMinutes, setWaitingMinutes] = useState(0);
  const [isNight, setIsNight] = useState(false);

  const est = useMemo(() => {
    const p = SHIVAMOGGA_LANDMARKS.find((l) => l.id === pickupId) || SHIVAMOGGA_LANDMARKS[0];
    const d = SHIVAMOGGA_LANDMARKS.find((l) => l.id === destId) || SHIVAMOGGA_LANDMARKS[2];
    const dist = pickupId === destId ? 1 : haversineDistanceKm(p.lat, p.lng, d.lat, d.lng);
    return calculateFare({
      pickupName: p.nameEn,
      destinationName: d.nameEn,
      distanceKm: dist,
      tariff: activeTariff,
      waitingMinutes,
      isNightTrip: isNight,
    });
  }, [pickupId, destId, waitingMinutes, isNight, activeTariff]);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Applicable Fare Information"
        description="Reference the active tariff table and check fair trip estimates alongside passengers."
        badge={activeTariff.isSampleDemo ? 'SAMPLE TARIFF' : 'OFFICIAL CONFIGURED'}
        breadcrumbs={[{ label: 'Driver', to: '/driver' }, { label: 'Fare Information' }]}
      />

      {activeTariff.isSampleDemo && (
        <div className="rounded-md border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 flex gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
          <span>{lang === 'kn' ? activeTariff.applicableConditionsKn : activeTariff.applicableConditionsEn}</span>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="vs-card p-4 border-t-4 border-t-navy">
          <p className="text-xs font-semibold uppercase text-slate-500">Minimum Fare</p>
          <p className="text-2xl font-extrabold text-navy mt-1">{formatCurrency(activeTariff.minimumFare)}</p>
          <p className="text-xs text-slate-500">First {activeTariff.includedDistanceKm} km</p>
        </div>
        <div className="vs-card p-4 border-t-4 border-t-indiaGreen">
          <p className="text-xs font-semibold uppercase text-slate-500">Extra Distance</p>
          <p className="text-2xl font-extrabold text-navy mt-1">{formatCurrency(activeTariff.perKmRate)}/km</p>
          <p className="text-xs text-slate-500">Beyond {activeTariff.includedDistanceKm} km</p>
        </div>
        <div className="vs-card p-4 border-t-4 border-t-saffron">
          <p className="text-xs font-semibold uppercase text-slate-500">Waiting Charge</p>
          <p className="text-2xl font-extrabold text-navy mt-1">{formatCurrency(activeTariff.waitingChargePer15Min)}</p>
          <p className="text-xs text-slate-500">Per 15 mins (5 min free)</p>
        </div>
        <div className="vs-card p-4 border-t-4 border-t-slate-600">
          <p className="text-xs font-semibold uppercase text-slate-500">Night Surcharge</p>
          <p className="text-2xl font-extrabold text-navy mt-1">+{activeTariff.nightSurchargePercent}%</p>
          <p className="text-xs text-slate-500">{activeTariff.nightStartHour}:00 – {activeTariff.nightEndHour}:00</p>
        </div>
      </div>

      <div className="vs-card p-6 space-y-4 max-w-2xl">
        <h3 className="font-bold text-navy flex items-center gap-2">
          <IndianRupee className="h-4 w-4 text-saffron-600" /> Quick Fare Lookup for Drivers
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="vs-label" htmlFor="df-p">Pickup</label>
            <select id="df-p" className="vs-input" value={pickupId} onChange={(e) => setPickupId(e.target.value)}>
              {SHIVAMOGGA_LANDMARKS.map((l) => <option key={l.id} value={l.id}>{l.nameEn}</option>)}
            </select>
          </div>
          <div>
            <label className="vs-label" htmlFor="df-d">Destination</label>
            <select id="df-d" className="vs-input" value={destId} onChange={(e) => setDestId(e.target.value)}>
              {SHIVAMOGGA_LANDMARKS.map((l) => <option key={l.id} value={l.id}>{l.nameEn}</option>)}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-36">
            <label className="vs-label" htmlFor="df-w">Waiting (mins)</label>
            <input id="df-w" type="number" min={0} className="vs-input" value={waitingMinutes} onChange={(e) => setWaitingMinutes(Math.max(0, Number(e.target.value) || 0))} />
          </div>
          <label className="flex items-center gap-2 text-sm font-medium mt-5">
            <input type="checkbox" checked={isNight} onChange={(e) => setIsNight(e.target.checked)} />
            Night hours
          </label>
        </div>
        <div className="rounded-md bg-navy-50 border border-navy/20 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-slate-600">Estimated Fare ({est.distanceKm} km)</p>
            <p className="text-3xl font-extrabold text-navy tabular-nums">{formatCurrency(est.estimatedFare)}</p>
          </div>
          <span className="text-xs text-slate-500">Version: {activeTariff.versionCode}</span>
        </div>
      </div>
    </div>
  );
};
