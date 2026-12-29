import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertOctagon, Ban, ArrowRight } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { useApp } from '../../store/AppContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export const AdminFilteredComplaintsPage: React.FC<{ mode: 'disputes' | 'refusals' }> = ({ mode }) => {
  const { complaints } = useApp();
  const [search, setSearch] = useState('');

  const items = complaints.filter((c) => {
    const isTarget =
      mode === 'disputes' ? c.category === 'overcharging' : c.category === 'refusal_of_service';
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      c.referenceNumber.toLowerCase().includes(q) ||
      c.vehicleRegistration.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q);
    return isTarget && matchQ;
  });

  const isDisputes = mode === 'disputes';

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title={isDisputes ? 'Fare Disputes (Overcharging)' : 'Service Refusal Reports'}
        description={
          isDisputes
            ? 'Review alleged fare discrepancies comparing sample tariff estimates against driver-quoted amounts.'
            : 'Track passenger and Fare Mitra reports where rides were allegedly declined.'
        }
        badge={`${items.length} Record(s)`}
        breadcrumbs={[
          { label: 'Authority', to: '/admin' },
          { label: isDisputes ? 'Fare Disputes' : 'Refusal Reports' },
        ]}
        actions={
          <Link to="/admin/complaints" className="vs-btn-primary text-xs py-2">
            Open Full Review Console <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="vs-card p-4">
        <input
          className="vs-input"
          placeholder="Search reference number, vehicle plate, or description..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={isDisputes ? AlertOctagon : Ban}
          title="No matching records"
          description="No complaints found under this filter."
        />
      ) : (
        <div className="vs-card overflow-x-auto">
          <table className="vs-table">
            <thead>
              <tr>
                <th>Ref #</th>
                <th>Vehicle</th>
                <th>Route</th>
                {isDisputes && <th className="text-right">Est / Quoted</th>}
                <th>Reporter</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id}>
                  <td className="font-mono font-bold text-navy">{c.referenceNumber}</td>
                  <td>
                    <span className="font-mono text-xs">{c.vehicleRegistration}</span>
                    {!c.isVehicleRegistered && (
                      <span className="ml-1.5 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                        UNREG
                      </span>
                    )}
                  </td>
                  <td className="text-xs">{c.pickupLocation || '—'} → {c.destinationLocation || '—'}</td>
                  {isDisputes && (
                    <td className="text-right tabular-nums text-xs">
                      <span className="text-indiaGreen-700 font-semibold">
                        {c.estimatedFare ? formatCurrency(c.estimatedFare) : '—'}
                      </span>{' '}
                      /{' '}
                      <span className="text-red-700 font-bold">
                        {c.quotedFare ? formatCurrency(c.quotedFare) : '—'}
                      </span>
                    </td>
                  )}
                  <td className="text-xs">{c.reporterName}</td>
                  <td><StatusBadge status={c.priority} /></td>
                  <td><StatusBadge status={c.status} /></td>
                  <td className="text-xs text-slate-500 whitespace-nowrap">{formatDateTime(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
