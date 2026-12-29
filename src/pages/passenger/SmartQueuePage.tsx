import React, { useState } from 'react';
import { ListOrdered, Ticket } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { SHIVAMOGGA_LANDMARKS } from '../../data/locations';
import { formatDateTime } from '../../lib/exportUtils';

export const SmartQueuePage: React.FC = () => {
  const { autoStands, queueTokens, issueQueueToken, updateQueueTokenStatus } = useApp();
  const { lang } = useLanguage();
  const [selectedStandId, setSelectedStandId] = useState(autoStands[0]?.id || 'stand-1');
  const [destName, setDestName] = useState('McGann District Hospital');

  const standTokens = queueTokens.filter((t) => t.standId === selectedStandId);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
          <ListOrdered className="h-6 w-6 text-saffron-600" />
          <span>Smart Auto Queue (Digital Stand Tokens)</span>
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Fair first-come-first-served digital queues at participating Shivamogga auto stands.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 vs-card p-5 space-y-4">
          <h3 className="font-bold text-navy">Take Passenger Queue Token</h3>
          <div>
            <label className="vs-label" htmlFor="q-stand">Participating Auto Stand</label>
            <select id="q-stand" className="vs-input" value={selectedStandId} onChange={(e) => setSelectedStandId(e.target.value)}>
              {autoStands.map((s) => (
                <option key={s.id} value={s.id}>{lang === 'kn' ? s.nameKn : s.nameEn}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="vs-label" htmlFor="q-dest">Destination</label>
            <select id="q-dest" className="vs-input" value={destName} onChange={(e) => setDestName(e.target.value)}>
              {SHIVAMOGGA_LANDMARKS.map((l) => (
                <option key={l.id} value={l.nameEn}>{lang === 'kn' ? l.nameKn : l.nameEn}</option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() =>
              issueQueueToken({
                standId: selectedStandId,
                queueType: 'passenger_wait',
                destinationName: destName,
              })
            }
            className="vs-btn-saffron w-full"
          >
            <Ticket className="h-4 w-4" /> Issue Digital Token
          </button>
        </div>

        <div className="lg:col-span-7 vs-card overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <h3 className="font-bold text-navy">Live Stand Queue</h3>
            <span className="text-xs font-semibold text-slate-500">{standTokens.length} tokens</span>
          </div>
          <div className="divide-y divide-slate-200">
            {standTokens.map((tk) => (
              <div key={tk.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-extrabold text-base text-navy bg-navy-50 px-2 py-0.5 rounded border border-navy/20">
                      {tk.tokenNumber}
                    </span>
                    <span className="text-xs font-semibold uppercase text-slate-500">
                      {tk.queueType === 'driver_stand' ? 'Auto Waiting' : 'Passenger Waiting'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    {tk.queueType === 'driver_stand'
                      ? `${tk.driverName || 'Driver'} • ${tk.vehicleRegistration || ''}`
                      : `${tk.passengerName || 'Passenger'} → ${tk.destinationName || ''}`}
                  </p>
                  <p className="text-[11px] text-slate-400">{formatDateTime(tk.issuedAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={tk.status} />
                  {tk.status === 'waiting' && (
                    <button
                      type="button"
                      onClick={() => updateQueueTokenStatus(tk.id, 'cancelled')}
                      className="text-xs text-slate-500 underline hover:text-red-700"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            ))}
            {standTokens.length === 0 && (
              <p className="p-5 text-sm text-slate-500">No tokens issued for this stand yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
