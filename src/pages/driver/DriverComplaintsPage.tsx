import React, { useState } from 'react';
import { MessageSquareWarning, Scale } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { useApp } from '../../store/AppContext';
import { formatDateTime } from '../../lib/exportUtils';

export const DriverComplaintsPage: React.FC = () => {
  const { currentUser, drivers, complaints, submitDriverComplaintResponse } = useApp();
  const driver = drivers.find((d) => d.profileId === currentUser?.id);
  const myComplaints = driver ? complaints.filter((c) => c.driverId === driver.id) : [];

  const [drafts, setDrafts] = useState<Record<string, string>>({});

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
          <Scale className="h-6 w-6 text-saffron-600" />
          <span>Complaints, Responses &amp; Appeals</span>
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Fair due process: AI never automatically penalizes or suspends a driver. Submit your explanation or formal appeal for human review.
        </p>
      </div>

      {myComplaints.length === 0 ? (
        <EmptyState
          icon={MessageSquareWarning}
          title="No complaints linked to your vehicle"
          description="Keep delivering transparent and courteous service."
        />
      ) : (
        <div className="space-y-4">
          {myComplaints.map((c) => (
            <div key={c.id} className="vs-card p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-mono text-slate-500">{c.referenceNumber} • {formatDateTime(c.createdAt)}</p>
                  <h3 className="font-bold text-navy capitalize">{c.category.replace(/_/g, ' ')}</h3>
                </div>
                <StatusBadge status={c.status} />
              </div>
              <p className="text-sm text-slate-700">{c.description}</p>

              {c.driverResponse ? (
                <div className="rounded-md bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
                  <strong>Your submitted response ({c.driverAppealStatus}):</strong> {c.driverResponse}
                </div>
              ) : (
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <textarea
                    rows={2}
                    className="vs-input text-sm"
                    placeholder="Write your factual response or appeal..."
                    value={drafts[c.id] || ''}
                    onChange={(e) => setDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!drafts[c.id]?.trim()}
                      onClick={() => submitDriverComplaintResponse(c.id, drafts[c.id], false)}
                      className="vs-btn-primary text-xs py-2"
                    >
                      Submit Response
                    </button>
                    <button
                      type="button"
                      disabled={!drafts[c.id]?.trim()}
                      onClick={() => submitDriverComplaintResponse(c.id, drafts[c.id], true)}
                      className="vs-btn-saffron text-xs py-2"
                    >
                      Submit Formal Appeal
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
