import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, XCircle, Ban, FileCheck2, ShieldCheck } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { formatDateTime } from '../../lib/exportUtils';

export const DriverVerificationPage: React.FC = () => {
  const { currentUser, drivers } = useApp();
  const driver = drivers.find((d) => d.profileId === currentUser?.id);

  if (!driver) {
    return (
      <div className="space-y-4">
        <PageHeader title="Verification Status" breadcrumbs={[{ label: 'Driver', to: '/driver' }, { label: 'Verification Status' }]} />
        <div className="vs-card p-6 text-sm text-slate-600">
          Submit your registration details first on the <Link to="/driver/vehicle" className="text-navy font-semibold underline">My Vehicle</Link> page.
        </div>
      </div>
    );
  }

  const steps = [
    { label: 'Driver & Vehicle Form Submitted', done: true, detail: `Plate: ${driver.vehicle.registrationNumber}` },
    {
      label: 'Document Uploads & OCR Check',
      done: driver.documents.length > 0,
      detail: `${driver.documents.length} document(s) uploaded`,
    },
    {
      label: 'Traffic Police / Admin Manual Review',
      done: driver.verificationStatus !== 'pending',
      detail: driver.verifiedAt
        ? `Reviewed on ${formatDateTime(driver.verifiedAt)} by ${driver.verifiedBy || 'Authority'}`
        : 'Currently in verification queue',
    },
    {
      label: 'Verified QR Identity Activated',
      done: driver.verificationStatus === 'verified',
      detail: driver.badgeNumber ? `Badge ${driver.badgeNumber}` : 'Issued upon approval only',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Verification Status"
        description="Only authorized Traffic Police / Transport Authority administrators can approve, reject, or suspend verification status."
        breadcrumbs={[{ label: 'Driver', to: '/driver' }, { label: 'Verification Status' }]}
        actions={<StatusBadge status={driver.verificationStatus} />}
      />

      <div className="vs-card p-6 space-y-5">
        <div className="flex items-start gap-3 pb-4 border-b border-slate-200">
          {driver.verificationStatus === 'verified' ? (
            <ShieldCheck className="h-9 w-9 text-indiaGreen shrink-0" />
          ) : driver.verificationStatus === 'pending' ? (
            <Clock className="h-9 w-9 text-saffron-600 shrink-0" />
          ) : driver.verificationStatus === 'suspended' ? (
            <Ban className="h-9 w-9 text-red-700 shrink-0" />
          ) : (
            <XCircle className="h-9 w-9 text-red-600 shrink-0" />
          )}
          <div>
            <h3 className="text-lg font-bold text-navy capitalize">
              Current Status: {driver.verificationStatus}
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              {driver.rejectionReason ||
                (driver.verificationStatus === 'verified'
                  ? 'Your auto-rickshaw appears in passenger Verified Auto discovery and scans as Verified.'
                  : 'Your vehicle will NOT appear as verified until explicitly approved.')}
            </p>
          </div>
        </div>

        <ol className="space-y-4">
          {steps.map((s, idx) => (
            <li key={s.label} className="flex items-start gap-3.5">
              <div
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  s.done ? 'bg-indiaGreen text-white' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {s.done ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
              </div>
              <div>
                <p className="font-bold text-sm text-navy">{s.label}</p>
                <p className="text-xs text-slate-500 mt-0.5">{s.detail}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="pt-2 flex flex-wrap gap-2">
          <Link to="/driver/documents" className="vs-btn-outline text-xs">
            <FileCheck2 className="h-4 w-4" /> Manage Documents
          </Link>
          {driver.verificationStatus === 'verified' && (
            <Link to="/driver/qr-card" className="vs-btn-green text-xs">
              Open QR Identity Card
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};
