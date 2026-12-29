import React from 'react';
import { QrCode, AlertTriangle } from 'lucide-react';
import { QrCodeCard } from '../../components/common/QrCodeCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { buildVehicleQrString } from '../../lib/qrUtils';
import { getEffectiveQrStatus } from '../../lib/ps6Logic';

export const DriverQrCardPage: React.FC = () => {
  const { currentUser, drivers } = useApp();
  const driver = drivers.find((d) => d.profileId === currentUser?.id);

  if (!driver) {
    return (
      <div className="vs-card p-6 text-sm text-slate-600">
        Complete driver registration first to generate your identity QR card.
      </div>
    );
  }

  const qrValue = buildVehicleQrString(driver.vehicle.qrCodeToken, driver.vehicle.registrationNumber);
  const effectiveQr = getEffectiveQrStatus(driver.vehicle);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
            <QrCode className="h-6 w-6 text-saffron-600" />
            <span>Auto QR Identity Card</span>
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Passengers can scan this card inside VahanaSetu to check your current approval status.
          </p>
        </div>
        <StatusBadge status={driver.verificationStatus} />
      </div>

      {effectiveQr.status !== 'active' && (
        <div className="rounded-lg border-2 border-red-400 bg-red-50 p-4 text-sm text-red-900 flex gap-2.5">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-red-700" />
          <span>
            <strong>QR CARD {effectiveQr.status.toUpperCase()}:</strong>{' '}
            {effectiveQr.reason || driver.vehicle.qrRevokedReason} Contact Traffic Police / Transport Authority for reissue.
          </span>
        </div>
      )}

      {driver.verificationStatus !== 'verified' && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 flex gap-2.5">
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-amber-700" />
          <span>
            This QR code will display as <strong>{driver.verificationStatus.toUpperCase()}</strong>{' '}
            when scanned until an authorized administrator approves your application.
          </span>
        </div>
      )}

      <QrCodeCard
        value={qrValue}
        title={driver.vehicle.registrationNumber}
        subtitle={`${driver.fullName} • ${driver.vehicle.makeModel}`}
        badgeText={`STATUS: ${driver.verificationStatus.toUpperCase()}${driver.badgeNumber ? ` • ${driver.badgeNumber}` : ''}`}
        footerNote={`Token: ${driver.vehicle.qrCodeToken} • Proposed Hackathon Prototype (Not an official RTO ID)`}
        downloadName={`vahanasetu-${driver.vehicle.registrationNumber}.png`}
      />
    </div>
  );
};
