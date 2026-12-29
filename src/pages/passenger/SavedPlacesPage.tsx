import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Home, Hospital, Bus, Train, Bookmark, ArrowRight } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { DEFAULT_SAVED_PLACES, SHIVAMOGGA_LANDMARKS } from '../../data/locations';
import type { SavedPlace } from '../../types';

const STORAGE_KEY = 'vs_user_saved_places';

export const SavedPlacesPage: React.FC = () => {
  const { pushToast } = useApp();
  const { lang } = useLanguage();

  const [places, setPlaces] = useState<SavedPlace[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved) as SavedPlace[];
    } catch {
      // ignore
    }
    return DEFAULT_SAVED_PLACES;
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(places));
  }, [places]);

  const iconMap = {
    home: Home,
    hospital: Hospital,
    bus_stand: Bus,
    railway: Train,
  };

  const updateLandmark = (key: SavedPlace['key'], landmarkId: string) => {
    setPlaces((prev) => prev.map((p) => (p.key === key ? { ...p, landmarkId } : p)));
    pushToast('success', 'Saved place updated locally.');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Saved Places"
        description="Configure your frequent Shivamogga destinations for one-tap fare estimation and return journey shortcuts."
        breadcrumbs={[{ label: 'Passenger', to: '/passenger' }, { label: 'Saved Places' }]}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {places.map((sp) => {
          const Icon = iconMap[sp.key];
          const lm = SHIVAMOGGA_LANDMARKS.find((l) => l.id === sp.landmarkId);
          return (
            <div key={sp.key} className="vs-card p-5 space-y-4 border-t-4 border-t-navy">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-navy-50 p-3 text-navy">
                  <Icon className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-navy">
                    {lang === 'kn' ? sp.labelKn : sp.labelEn}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {lang === 'kn' ? lm?.nameKn : lm?.nameEn} ({lm?.area})
                  </p>
                </div>
              </div>

              <div>
                <label className="vs-label text-xs" htmlFor={`sp-${sp.key}`}>
                  <Bookmark className="inline h-3.5 w-3.5 mr-1 text-saffron-600" />
                  Select Landmark
                </label>
                <select
                  id={`sp-${sp.key}`}
                  className="vs-input"
                  value={sp.landmarkId}
                  onChange={(e) => updateLandmark(sp.key, e.target.value)}
                >
                  {SHIVAMOGGA_LANDMARKS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {lang === 'kn' ? `${l.nameKn} (${l.nameEn})` : `${l.nameEn} — ${l.area}`}
                    </option>
                  ))}
                </select>
              </div>

              <Link
                to={`/passenger/fare-estimator?dest=${sp.landmarkId}`}
                className="vs-btn-saffron w-full text-xs"
              >
                Calculate Fare Here <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
};
