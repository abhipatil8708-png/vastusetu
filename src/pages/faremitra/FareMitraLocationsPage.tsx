import React from 'react';
import { MapPin, Clock, Phone, Building2 } from 'lucide-react';
import { PassengerMapLibreView } from '../../components/common/PassengerMapLibreView';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { SHIVAMOGGA_CENTER } from '../../data/locations';

export const FareMitraLocationsPage: React.FC = () => {
  const { fareMitraLocations } = useApp();
  const { lang } = useLanguage();

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
          <Building2 className="h-6 w-6 text-saffron-600" />
          <span>Fare Mitra Network Locations</span>
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Leveraging existing auto stands, bus terminals, hospital helpdesks, and local shops — no expensive kiosks assumed.
        </p>
      </div>

      <div className="vs-card p-4">
        <PassengerMapLibreView
          center={SHIVAMOGGA_CENTER}
          markers={fareMitraLocations.map((l) => ({
            id: l.id,
            lat: l.lat,
            lng: l.lng,
            title: lang === 'kn' ? l.nameKn : l.nameEn,
            subtitle: l.address,
            color: l.isActive ? '#138808' : '#64748B',
          }))}
          heightClass="h-80"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {fareMitraLocations.map((loc) => (
          <div key={loc.id} className="vs-card p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-mono text-slate-500">{loc.code}</span>
                <h3 className="font-bold text-navy">{lang === 'kn' ? loc.nameKn : loc.nameEn}</h3>
              </div>
              <StatusBadge status={loc.isActive ? 'active' : 'closed'} />
            </div>
            <p className="text-xs text-slate-600 flex items-start gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-saffron-600" /> {loc.address}
            </p>
            <p className="text-xs text-slate-600">Partner: <strong>{loc.partnerName}</strong></p>
            <div className="flex flex-wrap gap-3 text-xs text-slate-500 pt-1">
              <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {loc.operatingHours}</span>
              <span className="inline-flex items-center gap-1"><Phone className="h-3.5 w-3.5" /> {loc.contactPhone}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
