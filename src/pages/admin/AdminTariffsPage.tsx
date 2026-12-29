import React, { useState } from 'react';
import { IndianRupee, Plus, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { useApp } from '../../store/AppContext';
import { formatCurrency } from '../../lib/exportUtils';

export const AdminTariffsPage: React.FC = () => {
  const { tariffs, activeTariff, saveTariff, activateTariff } = useApp();
  const [open, setOpen] = useState(false);

  const [versionCode, setVersionCode] = useState('SMG-2026-REV1');
  const [title, setTitle] = useState('Updated District Tariff Configuration');
  const [isSampleDemo, setIsSampleDemo] = useState(true);
  const [minimumFare, setMinimumFare] = useState(36);
  const [includedDistanceKm, setIncludedDistanceKm] = useState(2.0);
  const [perKmRate, setPerKmRate] = useState(18);
  const [waitingCharge, setWaitingCharge] = useState(10);
  const [nightPercent, setNightPercent] = useState(50);
  const [luggageCharge, setLuggageCharge] = useState(20);
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10));
  const [condEn, setCondEn] = useState('Replace with verified District Transport Authority notification details.');
  const [condKn, setCondKn] = useState('ಅಧಿಕೃತ ಜಿಲ್ಲಾ ಸಾರಿಗೆ ಪ್ರಾಧಿಕಾರದ ಅಧಿಸೂಚನೆ ವಿವರಗಳನ್ನು ನಮೂದಿಸಿ.');
  const [activateNow, setActivateNow] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveTariff(
      {
        versionCode: versionCode.trim().toUpperCase(),
        city: 'Shivamogga',
        title,
        isSampleDemo,
        minimumFare: Number(minimumFare),
        includedDistanceKm: Number(includedDistanceKm),
        perKmRate: Number(perKmRate),
        waitingChargePer15Min: Number(waitingCharge),
        nightSurchargePercent: Number(nightPercent),
        nightStartHour: 22,
        nightEndHour: 5,
        luggageCharge: Number(luggageCharge),
        applicableConditionsEn: condEn,
        applicableConditionsKn: condKn,
        effectiveFrom,
        status: 'draft',
      },
      activateNow
    );
    setOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
            <IndianRupee className="h-6 w-6 text-saffron-600" />
            <span>Configurable Official Tariff Management</span>
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Tariff values are never hardcoded. Replace the clearly labelled SAMPLE/DEMO values once verified official district rates are available.
          </p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className="vs-btn-saffron">
          <Plus className="h-4 w-4" /> Create New Tariff Version
        </button>
      </div>

      {activeTariff.isSampleDemo && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 flex items-start gap-2.5 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
          <span>
            Active tariff <strong>{activeTariff.versionCode}</strong> is marked as{' '}
            <strong>SAMPLE / DEMO</strong>. Uncheck "Sample / Demo" only when entering an officially verified District Transport Authority notification.
          </span>
        </div>
      )}

      <div className="space-y-4">
        {tariffs.map((tr) => (
          <div
            key={tr.id}
            className={`vs-card p-5 border-l-4 ${tr.status === 'active' ? 'border-l-indiaGreen' : 'border-l-slate-300'}`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-navy">{tr.versionCode}</span>
                  <StatusBadge status={tr.status} />
                  {tr.isSampleDemo && (
                    <span className="rounded bg-amber-100 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-900 uppercase">
                      Sample / Demo Values
                    </span>
                  )}
                </div>
                <h3 className="font-semibold text-slate-800 mt-1">{tr.title}</h3>
              </div>
              {tr.status !== 'active' && (
                <button type="button" onClick={() => activateTariff(tr.id)} className="vs-btn-outline text-xs py-1.5 px-3">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Activate
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4 text-xs">
              <div className="bg-slate-50 border rounded p-2.5"><span className="text-slate-500">Min Fare</span><p className="font-bold text-navy text-sm">{formatCurrency(tr.minimumFare)}</p></div>
              <div className="bg-slate-50 border rounded p-2.5"><span className="text-slate-500">Included</span><p className="font-bold text-navy text-sm">{tr.includedDistanceKm} km</p></div>
              <div className="bg-slate-50 border rounded p-2.5"><span className="text-slate-500">Extra / km</span><p className="font-bold text-navy text-sm">{formatCurrency(tr.perKmRate)}</p></div>
              <div className="bg-slate-50 border rounded p-2.5"><span className="text-slate-500">Waiting / 15m</span><p className="font-bold text-navy text-sm">{formatCurrency(tr.waitingChargePer15Min)}</p></div>
              <div className="bg-slate-50 border rounded p-2.5"><span className="text-slate-500">Night Surcharge</span><p className="font-bold text-navy text-sm">+{tr.nightSurchargePercent}%</p></div>
            </div>
            <p className="text-xs text-slate-600 mt-3">{tr.applicableConditionsEn}</p>
          </div>
        ))}
      </div>

      <Modal open={open} title="Create Tariff Version" onClose={() => setOpen(false)} maxWidthClass="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label className="vs-label" htmlFor="tr-code">Version Code</label><input id="tr-code" required className="vs-input uppercase" value={versionCode} onChange={(e) => setVersionCode(e.target.value)} /></div>
            <div><label className="vs-label" htmlFor="tr-date">Effective Date</label><input id="tr-date" type="date" required className="vs-input" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} /></div>
          </div>
          <div><label className="vs-label" htmlFor="tr-title">Tariff Title / Notification Ref</label><input id="tr-title" required className="vs-input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div><label className="vs-label">Minimum Fare (₹)</label><input type="number" step="0.5" min={0} className="vs-input" value={minimumFare} onChange={(e) => setMinimumFare(Number(e.target.value))} /></div>
            <div><label className="vs-label">Included Dist (km)</label><input type="number" step="0.1" min={0} className="vs-input" value={includedDistanceKm} onChange={(e) => setIncludedDistanceKm(Number(e.target.value))} /></div>
            <div><label className="vs-label">Per Extra KM (₹)</label><input type="number" step="0.5" min={0} className="vs-input" value={perKmRate} onChange={(e) => setPerKmRate(Number(e.target.value))} /></div>
            <div><label className="vs-label">Waiting / 15m (₹)</label><input type="number" min={0} className="vs-input" value={waitingCharge} onChange={(e) => setWaitingCharge(Number(e.target.value))} /></div>
            <div><label className="vs-label">Night Surcharge (%)</label><input type="number" min={0} max={100} className="vs-input" value={nightPercent} onChange={(e) => setNightPercent(Number(e.target.value))} /></div>
            <div><label className="vs-label">Extra Luggage (₹)</label><input type="number" min={0} className="vs-input" value={luggageCharge} onChange={(e) => setLuggageCharge(Number(e.target.value))} /></div>
          </div>
          <div><label className="vs-label">Conditions (English)</label><textarea rows={2} className="vs-input" value={condEn} onChange={(e) => setCondEn(e.target.value)} /></div>
          <div><label className="vs-label">Conditions (Kannada)</label><textarea rows={2} className="vs-input" value={condKn} onChange={(e) => setCondKn(e.target.value)} /></div>
          <div className="flex flex-wrap gap-5 text-xs font-medium">
            <label className="flex items-center gap-2"><input type="checkbox" checked={isSampleDemo} onChange={(e) => setIsSampleDemo(e.target.checked)} /> Mark as Sample / Demo Tariff</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={activateNow} onChange={(e) => setActivateNow(e.target.checked)} /> Activate Immediately (archives previous)</label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="vs-btn-outline">Cancel</button>
            <button type="submit" className="vs-btn-primary">Save Tariff</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
