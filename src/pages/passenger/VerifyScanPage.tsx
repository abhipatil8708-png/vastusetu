import React, { useState } from 'react';
import { QrCode, ShieldCheck, ShieldAlert, Search } from 'lucide-react';
import { QrScannerModal } from '../../components/common/QrScannerModal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { getEffectiveQrStatus } from '../../lib/ps6Logic';
import type { Driver } from '../../types';

export const VerifyScanPage: React.FC = () => {
  const { findVehicleByQrOrPlate } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searched, setSearched] = useState(false);
  const [match, setMatch] = useState<Driver | null>(null);

  const check = (val: string) => {
    setQuery(val);
    setSearched(true);
    setMatch(findVehicleByQrOrPlate(val));
  };

  return (
    <div className="space-y-6">
      <div className="vs-card p-6 border-t-4 border-t-indiaGreen">
        <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
          <QrCode className="h-6 w-6 text-indiaGreen" />
          <span>Auto Identity Scanner</span>
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Verify the auto-rickshaw's QR card or registration plate before boarding.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            check(query);
          }}
          className="mt-4 flex flex-col sm:flex-row gap-2.5"
        >
          <input
            className="vs-input flex-1"
            placeholder="Enter plate (e.g. KA-14-A-4821) or QR token"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className="vs-btn-primary"><Search className="h-4 w-4" /> Check</button>
          <button type="button" onClick={() => setOpen(true)} className="vs-btn-saffron"><QrCode className="h-4 w-4" /> Scan QR Image</button>
        </form>
      </div>

      {searched && match && (() => {
        const qr = getEffectiveQrStatus(match.vehicle);
        const safe = match.verificationStatus === 'verified' && qr.allowBoarding;
        return (
          <div className={`vs-card p-5 border-l-4 ${safe ? 'border-l-indiaGreen' : 'border-l-red-600'} space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                {safe ? (
                  <ShieldCheck className="h-8 w-8 text-indiaGreen" />
                ) : (
                  <ShieldAlert className="h-8 w-8 text-red-700" />
                )}
                <div>
                  <h3 className="text-lg font-bold text-navy">{match.vehicle.registrationNumber} — {match.fullName}</h3>
                  <p className="text-xs text-slate-600">{match.vehicle.makeModel} • Badge: {match.badgeNumber || 'None'}</p>
                </div>
              </div>
              <div className="flex gap-1.5">
                <StatusBadge status={match.verificationStatus} />
                {qr.status !== 'active' && <StatusBadge status={qr.status} />}
              </div>
            </div>
            {!qr.allowBoarding && qr.reason && (
              <p className="text-xs font-semibold text-red-800 bg-red-50 border border-red-200 rounded p-2.5">
                {qr.reason}
              </p>
            )}
          </div>
        );
      })()}

      {searched && !match && (
        <div className="vs-card p-5 border-l-4 border-l-red-600 bg-red-50/50 text-sm text-red-800">
          <strong>Not Verified:</strong> No matching approved record found for <code>{query}</code>. Consider boarding a verified stand auto.
        </div>
      )}

      <QrScannerModal open={open} onClose={() => setOpen(false)} onResult={check} />
    </div>
  );
};
