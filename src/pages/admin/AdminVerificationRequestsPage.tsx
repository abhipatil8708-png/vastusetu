import React, { useState } from 'react';
import { CheckCircle2, XCircle, AlertTriangle, Clock } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { useApp } from '../../store/AppContext';
import { formatDate } from '../../lib/exportUtils';
import type { Driver } from '../../types';

export const AdminVerificationRequestsPage: React.FC = () => {
  const { drivers, adminUpdateDriverStatus } = useApp();
  const pending = drivers.filter((d) => d.verificationStatus === 'pending');

  const [confirmAction, setConfirmAction] = useState<{ driver: Driver; mode: 'verified' | 'rejected' } | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Pending Verification Requests"
        description="Manually review newly submitted drivers, OCR mismatch flags, and document validity before issuing verified status."
        badge={`${pending.length} Pending`}
        breadcrumbs={[{ label: 'Authority', to: '/admin' }, { label: 'Verification Requests' }]}
      />

      {pending.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="Verification queue is clear"
          description="All submitted driver applications have been reviewed."
        />
      ) : (
        <div className="space-y-4">
          {pending.map((d) => {
            const flags = d.documents.flatMap((doc) => doc.ocrMismatchFlags);
            return (
              <div key={d.id} className="vs-card p-5 border-l-4 border-l-saffron space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-navy">
                      {d.fullName} — <span className="font-mono">{d.vehicle.registrationNumber}</span>
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5">
                      DL: {d.licenseNumber} (exp {formatDate(d.licenseExpiry)}) &bull; Permit exp {formatDate(d.vehicle.permitExpiry)} &bull; Insurance exp {formatDate(d.vehicle.insuranceExpiry)}
                    </p>
                  </div>
                  <StatusBadge status="pending" />
                </div>

                {flags.length > 0 && (
                  <div className="rounded-md bg-red-50 border border-red-200 p-3 text-xs text-red-800 space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4" /> OCR Assistant Mismatch Flags ({flags.length})
                    </p>
                    {flags.map((f, i) => <p key={i}>• {f}</p>)}
                  </div>
                )}

                <div>
                  <label className="vs-label text-xs" htmlFor={`vr-note-${d.id}`}>
                    Officer Review Remarks
                  </label>
                  <input
                    id={`vr-note-${d.id}`}
                    className="vs-input"
                    placeholder="Add verification note or reason for rejection..."
                    value={notesById[d.id] || ''}
                    onChange={(e) => setNotesById((prev) => ({ ...prev, [d.id]: e.target.value }))}
                  />
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ driver: d, mode: 'verified' })}
                    className="vs-btn-green text-xs py-2"
                  >
                    <CheckCircle2 className="h-4 w-4" /> Approve &amp; Issue QR Badge
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ driver: d, mode: 'rejected' })}
                    className="vs-btn-danger text-xs py-2"
                  >
                    <XCircle className="h-4 w-4" /> Reject Application
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction?.mode === 'verified'
            ? `Approve ${confirmAction.driver.vehicle.registrationNumber}?`
            : `Reject ${confirmAction?.driver.vehicle.registrationNumber}?`
        }
        message={
          confirmAction?.mode === 'verified'
            ? `This will mark ${confirmAction.driver.fullName} and vehicle ${confirmAction.driver.vehicle.registrationNumber} as VERIFIED in public discovery and record the action in the audit log.`
            : `This will mark ${confirmAction?.driver.fullName}'s application as REJECTED and notify the driver to resubmit.`
        }
        confirmLabel={confirmAction?.mode === 'verified' ? 'Confirm Approval' : 'Confirm Rejection'}
        variant={confirmAction?.mode === 'verified' ? 'green' : 'danger'}
        onConfirm={() => {
          if (!confirmAction) return;
          adminUpdateDriverStatus(
            confirmAction.driver.id,
            confirmAction.mode,
            notesById[confirmAction.driver.id] || undefined
          );
        }}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  );
};
