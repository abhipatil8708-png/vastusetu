import React from 'react';
import { Phone, ShieldCheck, WifiOff } from 'lucide-react';
import { EMERGENCY_CONTACTS } from '../../data/locations';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';

export const SafetyContactsPage: React.FC = () => {
  const { currentUser, savedFareEstimates } = useApp();
  const { lang } = useLanguage();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-indiaGreen" />
          <span>Safety Assistance &amp; Offline Contacts</span>
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Cached locally in your browser so emergency contacts remain available even without internet.
        </p>
      </div>

      <div className="rounded-md bg-amber-50 border border-amber-300 p-3.5 text-xs text-amber-900">
        No fake emergency-service backend integration is simulated here. All helpline links use direct phone dialing (<code>tel:</code>).
      </div>

      {currentUser?.emergencyContactPhone && (
        <div className="vs-card p-5 border-l-4 border-l-indiaGreen flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase text-indiaGreen-700">Your Personal Emergency Contact</p>
            <p className="text-lg font-bold text-navy mt-0.5">{currentUser.emergencyContactName}</p>
          </div>
          <a href={`tel:${currentUser.emergencyContactPhone}`} className="vs-btn-green">
            <Phone className="h-4 w-4" /> Call {currentUser.emergencyContactPhone}
          </a>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {EMERGENCY_CONTACTS.map((c) => (
          <div key={c.id} className="vs-card p-5 space-y-2">
            <p className="text-xs font-semibold uppercase text-slate-500">
              {c.isOfficialHelpline ? 'Official Public Helpline' : 'Hackathon Demo Desk'}
            </p>
            <h3 className="font-bold text-navy text-base">{lang === 'kn' ? c.nameKn : c.nameEn}</h3>
            <a href={`tel:${c.number}`} className="text-2xl font-bold text-indiaGreen-700 inline-flex items-center gap-1.5 hover:underline">
              <Phone className="h-5 w-5" /> {c.number}
            </a>
            <p className="text-xs text-slate-600">{lang === 'kn' ? c.descriptionKn : c.descriptionEn}</p>
          </div>
        ))}
      </div>

      <div className="vs-card p-5">
        <h3 className="font-bold text-navy flex items-center gap-2 text-sm mb-2">
          <WifiOff className="h-4 w-4 text-saffron-600" /> Offline Saved Fare Snapshots ({savedFareEstimates.length})
        </h3>
        {savedFareEstimates.length === 0 ? (
          <p className="text-xs text-slate-500">Save estimates from the Fare Estimator to view them offline anytime.</p>
        ) : (
          <ul className="divide-y divide-slate-200 text-sm">
            {savedFareEstimates.map((e, i) => (
              <li key={i} className="py-2 flex justify-between">
                <span>{e.pickupName} → {e.destinationName} ({e.distanceKm} km)</span>
                <strong className="text-navy">₹{e.estimatedFare}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
