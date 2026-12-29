import React from 'react';
import { ToggleRight, ToggleLeft, Ticket, AlertTriangle } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { formatDateTime } from '../../lib/exportUtils';

export const DriverAvailabilityPage: React.FC = () => {
  const { currentUser, drivers, autoStands, queueTokens, toggleDriverAvailability, issueQueueToken, updateQueueTokenStatus } = useApp();
  const driver = drivers.find((d) => d.profileId === currentUser?.id);
  const myTokens = driver ? queueTokens.filter((t) => t.driverId === driver.id) : [];

  if (!driver) {
    return (
      <div className="vs-card p-6 text-sm text-slate-600">
        Complete driver registration first to toggle availability.
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Availability & Auto Stand Queue"
        description="Control whether passengers can see your verified auto as available and join digital stand queues."
        breadcrumbs={[{ label: 'Driver', to: '/driver' }, { label: 'Availability' }]}
      />

      <div className="vs-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4 border-l-navy">
        <div>
          <p className="text-xs font-bold uppercase text-slate-500">Current Duty Status</p>
          <h3 className="text-2xl font-bold text-navy mt-0.5">
            {driver.isAvailable ? 'On Duty — Available for Rides' : 'Off Duty — Hidden from Discovery'}
          </h3>
          {driver.verificationStatus !== 'verified' && (
            <p className="text-xs text-amber-800 mt-1 flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5" />
              Availability toggle unlocks once your vehicle status is <strong>verified</strong>.
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={driver.verificationStatus !== 'verified'}
          onClick={() => toggleDriverAvailability(driver.id, !driver.isAvailable)}
          className={`px-6 py-3.5 text-base font-bold rounded-md inline-flex items-center gap-2 transition disabled:opacity-50 ${
            driver.isAvailable ? 'bg-indiaGreen text-white hover:bg-indiaGreen-700' : 'bg-saffron text-white hover:bg-saffron-600'
          }`}
        >
          {driver.isAvailable ? <ToggleRight className="h-6 w-6" /> : <ToggleLeft className="h-6 w-6" />}
          {driver.isAvailable ? 'Go Off Duty' : 'Go Available'}
        </button>
      </div>

      <div className="vs-card p-6 space-y-4">
        <h3 className="font-bold text-navy text-base">Join Participating Auto Stand Queue</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {autoStands.map((st) => (
            <div key={st.id} className="rounded-md border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-bold text-sm text-navy">{st.nameEn}</p>
                <p className="text-xs text-slate-500">{st.area} &bull; Capacity {st.capacity}</p>
              </div>
              <button
                type="button"
                disabled={driver.verificationStatus !== 'verified'}
                onClick={() => issueQueueToken({ standId: st.id, queueType: 'driver_stand', driverId: driver.id })}
                className="vs-btn-outline text-xs py-2 px-3 shrink-0"
              >
                <Ticket className="h-3.5 w-3.5 text-saffron-600" /> Get Token
              </button>
            </div>
          ))}
        </div>

        {myTokens.length > 0 && (
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <h4 className="text-xs font-bold uppercase text-slate-500">Your Issued Queue Tokens</h4>
            {myTokens.map((tk) => (
              <div key={tk.id} className="rounded border p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  <strong className="font-mono text-navy text-sm">{tk.tokenNumber}</strong> — {tk.standName} ({formatDateTime(tk.issuedAt)})
                </span>
                <div className="flex items-center gap-2">
                  <StatusBadge status={tk.status} />
                  {tk.status === 'waiting' && (
                    <button type="button" onClick={() => updateQueueTokenStatus(tk.id, 'completed')} className="font-semibold text-indiaGreen-700 underline">
                      Complete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
