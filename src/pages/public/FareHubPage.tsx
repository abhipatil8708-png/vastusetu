import React from 'react';
import { BookOpen, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { GovHeader } from '../../components/layout/GovHeader';
import { GovFooter } from '../../components/layout/GovFooter';
import { ReadAloudButton } from '../../components/common/VoiceControls';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { calculateFare } from '../../lib/fareEngine';
import { formatCurrency } from '../../lib/exportUtils';
import { SHIVAMOGGA_LANDMARKS, haversineDistanceKm } from '../../data/locations';

export const FareHubPage: React.FC = () => {
  const { activeTariff } = useApp();
  const { lang } = useLanguage();

  const sampleRoutes = [
    ['lm-ksrtc', 'lm-mcgann'],
    ['lm-ksrtc', 'lm-railway'],
    ['lm-ksrtc', 'lm-vidyanagar'],
    ['lm-railway', 'lm-dc-office'],
    ['lm-gopi', 'lm-sahyadri'],
    ['lm-ksrtc', 'lm-vinobanagar'],
  ].map(([fromId, toId]) => {
    const p = SHIVAMOGGA_LANDMARKS.find((l) => l.id === fromId)!;
    const d = SHIVAMOGGA_LANDMARKS.find((l) => l.id === toId)!;
    const dist = haversineDistanceKm(p.lat, p.lng, d.lat, d.lng);
    const day = calculateFare({
      pickupName: lang === 'kn' ? p.nameKn : p.nameEn,
      destinationName: lang === 'kn' ? d.nameKn : d.nameEn,
      distanceKm: dist,
      tariff: activeTariff,
      isNightTrip: false,
    });
    const night = calculateFare({
      pickupName: lang === 'kn' ? p.nameKn : p.nameEn,
      destinationName: lang === 'kn' ? d.nameKn : d.nameEn,
      distanceKm: dist,
      tariff: activeTariff,
      isNightTrip: true,
    });
    return { day, night };
  });

  const summarySpeech =
    lang === 'kn'
      ? `ಪ್ರಸ್ತುತ ಮಾದರಿ ದರ: ಮೊದಲ ${activeTariff.includedDistanceKm} ಕಿಲೋಮೀಟರ್‌ಗೆ ${activeTariff.minimumFare} ರೂಪಾಯಿ. ನಂತರ ಪ್ರತಿ ಕಿಲೋಮೀಟರ್‌ಗೆ ${activeTariff.perKmRate} ರೂಪಾಯಿ. ಇದು ಹ್ಯಾಕಥಾನ್ ಮಾದರಿ ದರವಾಗಿದೆ.`
      : `Current sample tariff: Minimum fare is ${activeTariff.minimumFare} rupees for the first ${activeTariff.includedDistanceKm} kilometers, then ${activeTariff.perKmRate} rupees per kilometer. Night surcharge is ${activeTariff.nightSurchargePercent} percent.`;

  return (
    <div className="min-h-screen flex flex-col bg-portalBg">
      <GovHeader />
      <main id="main-content" className="flex-1 mx-auto max-w-6xl w-full px-4 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-saffron-600" />
              <span>{lang === 'kn' ? 'ಸಾರ್ವಜನಿಕ ದರ ಮಾಹಿತಿ ಕೇಂದ್ರ' : 'Public Fare Knowledge Hub'}</span>
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {lang === 'kn'
                ? 'ಸರಳ ಕನ್ನಡ ಮತ್ತು ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಆಟೋ-ರಿಕ್ಷಾ ದರ ನಿಯಮಗಳ ವಿವರ.'
                : 'Simple bilingual reference explaining applicable tariff rules and common route estimates.'}
            </p>
          </div>
          <ReadAloudButton text={summarySpeech} label={lang === 'kn' ? 'ದರ ನಿಯಮ ಕೇಳಿ' : 'Read Rules Aloud'} />
        </div>

        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-sm text-amber-900">
            <p className="font-bold">
              {activeTariff.isSampleDemo ? 'SAMPLE / DEMO Tariff Active' : 'Configured Official Tariff'} — Version {activeTariff.versionCode}
            </p>
            <p className="mt-0.5">
              {lang === 'kn' ? activeTariff.applicableConditionsKn : activeTariff.applicableConditionsEn}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="vs-card p-4 border-t-4 border-t-navy">
            <p className="text-xs font-semibold uppercase text-slate-500">Minimum Fare</p>
            <p className="text-3xl font-bold text-navy mt-1">{formatCurrency(activeTariff.minimumFare)}</p>
            <p className="text-xs text-slate-600 mt-1">Includes first {activeTariff.includedDistanceKm} km</p>
          </div>
          <div className="vs-card p-4 border-t-4 border-t-indiaGreen">
            <p className="text-xs font-semibold uppercase text-slate-500">Per Extra KM</p>
            <p className="text-3xl font-bold text-navy mt-1">{formatCurrency(activeTariff.perKmRate)}</p>
            <p className="text-xs text-slate-600 mt-1">After {activeTariff.includedDistanceKm} km distance</p>
          </div>
          <div className="vs-card p-4 border-t-4 border-t-saffron">
            <p className="text-xs font-semibold uppercase text-slate-500">Waiting Charge</p>
            <p className="text-3xl font-bold text-navy mt-1">{formatCurrency(activeTariff.waitingChargePer15Min)}</p>
            <p className="text-xs text-slate-600 mt-1">Per 15 mins (first 5 mins free)</p>
          </div>
          <div className="vs-card p-4 border-t-4 border-t-slate-600">
            <p className="text-xs font-semibold uppercase text-slate-500">Night Surcharge</p>
            <p className="text-3xl font-bold text-navy mt-1">+{activeTariff.nightSurchargePercent}%</p>
            <p className="text-xs text-slate-600 mt-1">{activeTariff.nightStartHour}:00 to {activeTariff.nightEndHour}:00</p>
          </div>
        </div>

        <div className="vs-card overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-navy">
              {lang === 'kn' ? 'ಶಿವಮೊಗ್ಗ ಮಾದರಿ ಮಾರ್ಗ ದರ ಪಟ್ಟಿ' : 'Common Shivamogga Routes (Sample Estimates)'}
            </h3>
            <span className="text-xs text-slate-500">Effective: {activeTariff.effectiveFrom}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-navy text-white text-xs uppercase">
                <tr>
                  <th className="px-4 py-3">From</th>
                  <th className="px-4 py-3">To</th>
                  <th className="px-4 py-3 text-right">Est. Distance</th>
                  <th className="px-4 py-3 text-right">Day Estimate</th>
                  <th className="px-4 py-3 text-right">Night Estimate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {sampleRoutes.map(({ day, night }, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-navy">{day.pickupName}</td>
                    <td className="px-4 py-3 text-slate-700">{day.destinationName}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{day.distanceKm} km</td>
                    <td className="px-4 py-3 text-right font-bold text-indiaGreen-700 tabular-nums">{formatCurrency(day.estimatedFare)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-saffron-700 tabular-nums">{formatCurrency(night.estimatedFare)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="vs-card p-5 space-y-2.5">
            <h3 className="font-bold text-navy flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-indiaGreen" /> Passenger Rights Checklist (General Guidance)
            </h3>
            <ul className="text-sm text-slate-700 space-y-2 list-disc list-inside">
              <li>Check the estimated fare before boarding or ask a Fare Mitra desk helper.</li>
              <li>Confirm whether the auto displays a verified badge / QR card.</li>
              <li>Note the vehicle registration plate (e.g. KA-14-X-0000) before paying if a dispute arises.</li>
              <li>Share your trip summary with a trusted family member when travelling late.</li>
            </ul>
          </div>
          <div className="vs-card p-5 space-y-2.5">
            <h3 className="font-bold text-navy flex items-center gap-2">
              <Info className="h-5 w-5 text-navy" /> Estimated vs Actual Metered Fare
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              VahanaSetu estimates use road-adjusted map distance and the administrator-configured
              tariff table. Actual legally payable fare depends on calibrated meter distance, real
              traffic waiting time, and the latest official District Transport Authority order.
              Discrepancies are flagged for human review — never automatically assumed as driver misconduct.
            </p>
          </div>
        </div>
      </main>
      <GovFooter />
    </div>
  );
};
