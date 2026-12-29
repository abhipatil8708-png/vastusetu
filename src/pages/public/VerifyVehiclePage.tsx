import React, { useState } from 'react';
import { QrCode, ShieldCheck, ShieldAlert, Search, AlertTriangle } from 'lucide-react';
import { GovHeader } from '../../components/layout/GovHeader';
import { GovFooter } from '../../components/layout/GovFooter';
import { QrScannerModal } from '../../components/common/QrScannerModal';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { formatDate, daysUntil } from '../../lib/exportUtils';
import { getEffectiveQrStatus } from '../../lib/ps6Logic';
import type { Driver } from '../../types';

export const VerifyVehiclePage: React.FC = () => {
  const { findVehicleByQrOrPlate } = useApp();
  const [query, setQuery] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [searched, setSearched] = useState(false);
  const [result, setResult] = useState<Driver | null>(null);

  const runLookup = (value: string) => {
    setQuery(value);
    setSearched(true);
    setResult(findVehicleByQrOrPlate(value));
  };

  return (
    <div className="min-h-screen flex flex-col bg-portalBg">
      <GovHeader />
      <main id="main-content" className="flex-1 mx-auto max-w-4xl w-full px-4 py-8 space-y-6">
        <div className="vs-card p-6 border-t-4 border-t-navy">
          <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
            <QrCode className="h-6 w-6 text-saffron-600" />
            <span>Auto Identity &amp; QR Verification</span>
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Check whether an auto-rickshaw has been manually approved inside the VahanaSetu registry.
            We never display a vehicle as Verified unless its approval status is explicitly{' '}
            <strong>verified</strong>.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runLookup(query);
            }}
            className="mt-5 flex flex-col sm:flex-row gap-2.5"
          >
            <input
              className="vs-input flex-1"
              placeholder="Enter plate number (e.g. KA-14-A-4821) or QR token"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button type="submit" className="vs-btn-primary">
              <Search className="h-4 w-4" /> Verify Plate
            </button>
            <button type="button" onClick={() => setScannerOpen(true)} className="vs-btn-saffron">
              <QrCode className="h-4 w-4" /> Scan QR Image
            </button>
          </form>

          <div className="mt-4 flex flex-wrap gap-2 items-center text-xs text-slate-600">
            <span className="font-semibold">Demo plates:</span>
            {['KA-14-A-4821', 'KA-14-A-1190', 'KA-14-B-7319', 'KA-14-D-5567', 'KA-14-UNREG-91'].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => runLookup(p)}
                className="rounded border border-slate-300 bg-slate-50 px-2 py-1 font-semibold text-navy hover:bg-navy-50"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {searched && result && (
          <div
            className={`vs-card p-6 border-l-4 ${
              result.verificationStatus === 'verified'
                ? 'border-l-indiaGreen'
                : result.verificationStatus === 'pending'
                  ? 'border-l-saffron'
                  : 'border-l-red-600'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div
                  className={`rounded-full p-2.5 ${
                    result.verificationStatus === 'verified'
                      ? 'bg-indiaGreen-50 text-indiaGreen'
                      : result.verificationStatus === 'pending'
                        ? 'bg-saffron-50 text-saffron-700'
                        : 'bg-red-50 text-red-700'
                  }`}
                >
                  {result.verificationStatus === 'verified' ? (
                    <ShieldCheck className="h-7 w-7" />
                  ) : (
                    <ShieldAlert className="h-7 w-7" />
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-bold text-navy">{result.vehicle.registrationNumber}</h3>
                  <p className="text-sm text-slate-600">{result.vehicle.makeModel} • {result.vehicle.fuelType}</p>
                </div>
              </div>
              <StatusBadge status={result.verificationStatus} />
            </div>

            {result.verificationStatus !== 'verified' && (
              <div className="mb-4 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 flex gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  This vehicle is <strong>NOT verified</strong> (current status:{' '}
                  {result.verificationStatus}). {result.rejectionReason || 'Do not assume approved compliance.'}
                </span>
              </div>
            )}

            {(() => {
              const qr = getEffectiveQrStatus(result.vehicle);
              if (qr.status === 'active') return null;
              return (
                <div className="mb-4 rounded-md border-2 border-red-400 bg-red-50 p-3 text-sm text-red-900 flex gap-2">
                  <ShieldAlert className="h-5 w-5 shrink-0 mt-0.5 text-red-700" />
                  <span>
                    <strong>QR CARD {qr.status.toUpperCase()}:</strong>{' '}
                    {qr.reason || result.vehicle.qrRevokedReason}
                  </span>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div className="rounded bg-slate-50 border border-slate-200 p-3">
                <p className="text-xs text-slate-500 font-semibold uppercase">Driver Name</p>
                <p className="font-bold text-navy mt-0.5">{result.fullName}</p>
              </div>
              <div className="rounded bg-slate-50 border border-slate-200 p-3">
                <p className="text-xs text-slate-500 font-semibold uppercase">Badge Number</p>
                <p className="font-bold text-navy mt-0.5">{result.badgeNumber || 'Not issued'}</p>
              </div>
              <div className="rounded bg-slate-50 border border-slate-200 p-3">
                <p className="text-xs text-slate-500 font-semibold uppercase">Languages Spoken</p>
                <p className="font-semibold text-navy mt-0.5">{result.languagesSpoken.join(', ')}</p>
              </div>
              <div className="rounded bg-slate-50 border border-slate-200 p-3">
                <p className="text-xs text-slate-500 font-semibold uppercase">Permit Valid Until</p>
                <p className="font-semibold text-navy mt-0.5">{formatDate(result.vehicle.permitExpiry)}</p>
              </div>
              <div className="rounded bg-slate-50 border border-slate-200 p-3">
                <p className="text-xs text-slate-500 font-semibold uppercase">Insurance Valid Until</p>
                <p
                  className={`font-semibold mt-0.5 ${
                    (daysUntil(result.vehicle.insuranceExpiry) ?? 99) < 30 ? 'text-saffron-700' : 'text-navy'
                  }`}
                >
                  {formatDate(result.vehicle.insuranceExpiry)}
                  {(daysUntil(result.vehicle.insuranceExpiry) ?? 99) < 0 && ' (EXPIRED)'}
                </p>
              </div>
              <div className="rounded bg-slate-50 border border-slate-200 p-3">
                <p className="text-xs text-slate-500 font-semibold uppercase">Rating (Verified Trips)</p>
                <p className="font-semibold text-navy mt-0.5">
                  {result.ratingSummary.count > 0
                    ? `${result.ratingSummary.avg} ★ (${result.ratingSummary.count} trips)`
                    : 'No ratings yet'}
                </p>
              </div>
            </div>

            <p className="mt-4 text-xs text-slate-500">
              Confidential documents (DL scan, RC file, personal address) are strictly hidden from public view.
            </p>
          </div>
        )}

        {searched && !result && (
          <div className="vs-card p-6 border-l-4 border-l-red-600 bg-red-50/40">
            <div className="flex items-start gap-3">
              <ShieldAlert className="h-7 w-7 text-red-700 shrink-0" />
              <div>
                <h3 className="text-lg font-bold text-red-800">Vehicle Not Found in Verified Registry</h3>
                <p className="text-sm text-slate-700 mt-1">
                  <strong>{query}</strong> is not registered or approved in VahanaSetu. It may be an
                  unregistered auto or a mistyped plate number. Please prefer verified stand autos or
                  visit a nearby Fare Mitra desk for fare guidance.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      <QrScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onResult={runLookup}
      />
      <GovFooter />
    </div>
  );
};
