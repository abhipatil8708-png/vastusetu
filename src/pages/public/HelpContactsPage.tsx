import React from 'react';
import { Phone, MapPin, ShieldAlert, Clock } from 'lucide-react';
import { GovHeader } from '../../components/layout/GovHeader';
import { GovFooter } from '../../components/layout/GovFooter';
import { PassengerMapLibreView } from '../../components/common/PassengerMapLibreView';
import { EMERGENCY_CONTACTS, SHIVAMOGGA_CENTER } from '../../data/locations';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';

export const HelpContactsPage: React.FC = () => {
  const { fareMitraLocations } = useApp();
  const { lang } = useLanguage();

  const markers = fareMitraLocations.map((l) => ({
    id: l.id,
    lat: l.lat,
    lng: l.lng,
    title: lang === 'kn' ? l.nameKn : l.nameEn,
    subtitle: `${l.address} • ${l.operatingHours}`,
    color: '#F28C28',
  }));

  return (
    <div className="min-h-screen flex flex-col bg-portalBg">
      <GovHeader />
      <main id="main-content" className="flex-1 mx-auto max-w-6xl w-full px-4 py-8 space-y-6">
        <div>
          <h2 className="text-2xl font-bold text-navy">
            {lang === 'kn' ? 'ಸಹಾಯ ಮತ್ತು ತುರ್ತು ಸಂಪರ್ಕಗಳು' : 'Help, Emergency Contacts & Fare Mitra Directory'}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Standard public helplines are cached locally for offline viewing.
          </p>
        </div>

        <div className="rounded-md border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-start gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
          <span>
            VahanaSetu does <strong>not</strong> connect to live emergency dispatch APIs. In an urgent
            situation, dial <strong>112</strong> directly from your phone.
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {EMERGENCY_CONTACTS.map((c) => (
            <div key={c.id} className="vs-card p-5 border-t-4 border-t-navy flex flex-col">
              <p className="text-xs font-bold uppercase text-slate-500">
                {c.isOfficialHelpline ? 'Standard Helpline' : 'Demo Sample Desk'}
              </p>
              <h3 className="text-base font-bold text-navy mt-1">
                {lang === 'kn' ? c.nameKn : c.nameEn}
              </h3>
              <a
                href={`tel:${c.number}`}
                className="mt-2 text-2xl font-bold text-indiaGreen-700 hover:underline inline-flex items-center gap-1.5"
              >
                <Phone className="h-5 w-5" /> {c.number}
              </a>
              <p className="text-xs text-slate-600 mt-2 flex-1">
                {lang === 'kn' ? c.descriptionKn : c.descriptionEn}
              </p>
            </div>
          ))}
        </div>

        <div className="vs-card p-5 space-y-4">
          <h3 className="font-bold text-navy text-lg flex items-center gap-2">
            <MapPin className="h-5 w-5 text-saffron-600" /> Participating Fare Mitra Locations (Shivamogga Demo)
          </h3>
          <PassengerMapLibreView center={SHIVAMOGGA_CENTER} markers={markers} heightClass="h-80" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {fareMitraLocations.map((loc) => (
              <div key={loc.id} className="rounded-md border border-slate-200 p-3.5 bg-slate-50">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-sm text-navy">
                    {lang === 'kn' ? loc.nameKn : loc.nameEn}
                  </p>
                  <span className="text-[10px] font-semibold uppercase rounded bg-white border border-slate-300 px-1.5 py-0.5 text-slate-600">
                    {loc.locationType.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1">{loc.address}</p>
                <p className="text-xs text-slate-500 mt-1.5 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {loc.operatingHours}</span>
                  <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {loc.contactPhone}</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>
      <GovFooter />
    </div>
  );
};
