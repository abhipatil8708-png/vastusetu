import React, { useState } from 'react';
import { QrCode, Ban, RefreshCw, Clock, ShieldCheck, Eye } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { QrCodeCard } from '../../components/common/QrCodeCard';
import { useApp } from '../../store/AppContext';
import { getEffectiveQrStatus } from '../../lib/ps6Logic';
import { buildVehicleQrString } from '../../lib/qrUtils';
import { formatDate } from '../../lib/exportUtils';
import type { Driver } from '../../types';

export const AdminQrManagementPage: React.FC = () => {
  const { drivers, adminRevokeQr, adminReissueQr, adminSetQrExpired } = useApp();
  const [previewDriver, setPreviewDriver] = useState<Driver | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<Driver | null>(null);
  const [revokeReason, setRevokeReason] = useState('Suspected duplicate/compromised QR display');
  const [reissueTarget, setReissueTarget] = useState<Driver | null>(null);

  const activeCount = drivers.filter((d) => getEffectiveQrStatus(d.vehicle).status === 'active').length;
  const revokedCount = drivers.filter((d) => d.vehicle.qrStatus === 'revoked').length;
  const expiredCount = drivers.filter((d) => getEffectiveQrStatus(d.vehicle).status === 'expired').length;

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="QR Verification Management"
        description="Issue, inspect, revoke, and reissue unique auto-rickshaw verification QR codes. Public scans never reveal confidential driver documents or personal phone numbers."
        badge="PS 6 • Module 4"
        breadcrumbs={[{ label: 'Authority', to: '/admin' }, { label: 'QR Management' }]}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="vs-card p-4 border-l-4 border-l-indiaGreen">
          <p className="text-xs font-semibold uppercase text-slate-500">Active QR Cards</p>
          <p className="text-2xl font-extrabold text-navy mt-1">{activeCount}</p>
        </div>
        <div className="vs-card p-4 border-l-4 border-l-red-600">
          <p className="text-xs font-semibold uppercase text-slate-500">Revoked QR Cards</p>
          <p className="text-2xl font-extrabold text-red-700 mt-1">{revokedCount}</p>
        </div>
        <div className="vs-card p-4 border-l-4 border-l-amber-500">
          <p className="text-xs font-semibold uppercase text-slate-500">Expired / Permit Due</p>
          <p className="text-2xl font-extrabold text-amber-800 mt-1">{expiredCount}</p>
        </div>
      </div>

      <div className="vs-card overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-bold text-navy text-sm flex items-center gap-2">
            <QrCode className="h-4 w-4 text-saffron-600" />
            Registered Vehicle QR Registry
          </h3>
          <span className="text-xs text-slate-500">{drivers.length} vehicles</span>
        </div>
        <div className="overflow-x-auto">
          <table className="vs-table">
            <thead>
              <tr>
                <th>Vehicle Plate</th>
                <th>Driver</th>
                <th>Verification</th>
                <th>QR Token</th>
                <th>QR Status</th>
                <th>Permit Expiry</th>
                <th>Reissues</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {drivers.map((d) => {
                const eff = getEffectiveQrStatus(d.vehicle);
                return (
                  <tr key={d.id}>
                    <td className="font-mono font-bold text-navy">{d.vehicle.registrationNumber}</td>
                    <td>{d.fullName}</td>
                    <td><StatusBadge status={d.verificationStatus} /></td>
                    <td className="font-mono text-xs">{d.vehicle.qrCodeToken}</td>
                    <td>
                      <StatusBadge status={eff.status} />
                      {d.vehicle.qrRevokedReason && eff.status === 'revoked' && (
                        <p className="text-[10px] text-red-700 mt-0.5 max-w-[180px] truncate" title={d.vehicle.qrRevokedReason}>
                          {d.vehicle.qrRevokedReason}
                        </p>
                      )}
                    </td>
                    <td className="text-xs">{formatDate(d.vehicle.permitExpiry)}</td>
                    <td className="text-center font-bold">{d.vehicle.qrReissuedCount ?? 0}</td>
                    <td>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPreviewDriver(d)}
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-navy hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <Eye className="h-3 w-3" /> QR
                        </button>
                        {eff.status !== 'revoked' && (
                          <button
                            type="button"
                            onClick={() => setRevokeTarget(d)}
                            className="rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 inline-flex items-center gap-1"
                          >
                            <Ban className="h-3 w-3" /> Revoke
                          </button>
                        )}
                        {eff.status !== 'expired' && eff.status !== 'revoked' && (
                          <button
                            type="button"
                            onClick={() => adminSetQrExpired(d.id)}
                            className="rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 inline-flex items-center gap-1"
                          >
                            <Clock className="h-3 w-3" /> Expire
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReissueTarget(d)}
                          className="rounded border border-indiaGreen/30 bg-indiaGreen-50 px-2 py-1 text-[11px] font-semibold text-indiaGreen-700 hover:bg-indiaGreen-100 inline-flex items-center gap-1"
                        >
                          <RefreshCw className="h-3 w-3" /> Reissue
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Revoke QR Modal */}
      <Modal
        open={Boolean(revokeTarget)}
        title={`Revoke QR — ${revokeTarget?.vehicle.registrationNumber || ''}`}
        onClose={() => setRevokeTarget(null)}
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-700">
            Revoking immediately flags this QR token as <strong>REVOKED</strong> whenever passengers
            scan it. This action is recorded in the immutable Admin Audit Log.
          </p>
          <div>
            <label className="vs-label" htmlFor="revoke-reason">Reason for Revocation *</label>
            <textarea
              id="revoke-reason"
              rows={3}
              className="vs-input"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRevokeTarget(null)} className="vs-btn-outline text-xs">Cancel</button>
            <button
              type="button"
              disabled={!revokeReason.trim()}
              onClick={() => {
                if (revokeTarget) adminRevokeQr(revokeTarget.id, revokeReason.trim());
                setRevokeTarget(null);
              }}
              className="vs-btn-danger text-xs"
            >
              Confirm Revocation
            </button>
          </div>
        </div>
      </Modal>

      {/* Reissue Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(reissueTarget)}
        title="Reissue New Unique QR Token?"
        message={`This replaces ${reissueTarget?.vehicle.qrCodeToken || ''} with a fresh token and marks QR status active for ${reissueTarget?.vehicle.registrationNumber || ''}. Old printed stickers will stop matching.`}
        confirmLabel="Reissue Token"
        variant="green"
        onConfirm={() => {
          if (reissueTarget) adminReissueQr(reissueTarget.id);
          setReissueTarget(null);
        }}
        onCancel={() => setReissueTarget(null)}
      />

      {/* Preview / Print QR Modal */}
      <Modal
        open={Boolean(previewDriver)}
        title={`QR Identity Card — ${previewDriver?.vehicle.registrationNumber || ''}`}
        onClose={() => setPreviewDriver(null)}
      >
        {previewDriver && (
          <div className="space-y-3">
            <QrCodeCard
              value={buildVehicleQrString(previewDriver.vehicle.qrCodeToken, previewDriver.vehicle.registrationNumber)}
              title={previewDriver.vehicle.registrationNumber}
              subtitle={`${previewDriver.fullName} • ${previewDriver.vehicle.makeModel}`}
              badgeText={`QR: ${getEffectiveQrStatus(previewDriver.vehicle).status.toUpperCase()} • ${previewDriver.verificationStatus.toUpperCase()}`}
              footerNote={`Token: ${previewDriver.vehicle.qrCodeToken} • No private documents exposed.`}
              downloadName={`vahanasetu-${previewDriver.vehicle.registrationNumber}.png`}
            />
            <p className="text-[11px] text-slate-500 flex items-center gap-1 justify-center">
              <ShieldCheck className="h-3.5 w-3.5 text-indiaGreen" /> Logged in Administrative Audit History.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
};
