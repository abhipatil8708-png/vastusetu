import React from 'react';
import { Database, WifiOff, AlertCircle } from 'lucide-react';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';

export const DemoBanner: React.FC = () => {
  const { isLiveSupabase, isOffline } = useApp();
  const { t } = useLanguage();

  return (
    <div className="no-print">
      {isOffline && (
        <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-xs sm:text-sm font-medium text-amber-900 flex items-center justify-center gap-2">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>{t.offlineNotice}</span>
        </div>
      )}
      <div
        className={`border-b px-4 py-1.5 text-xs flex flex-wrap items-center justify-center gap-x-4 gap-y-1 ${
          isLiveSupabase
            ? 'bg-indiaGreen-50 border-indiaGreen/20 text-indiaGreen-700'
            : 'bg-saffron-50 border-saffron/30 text-navy'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Database className="h-3.5 w-3.5" />
          {isLiveSupabase ? t.liveModeLabel : t.demoModeLabel}
        </span>
        <span className="hidden sm:inline text-slate-400">|</span>
        <span className="inline-flex items-center gap-1 text-slate-700">
          <AlertCircle className="h-3.5 w-3.5 text-saffron-700" />
          {t.prototypeNotice}
        </span>
      </div>
    </div>
  );
};
