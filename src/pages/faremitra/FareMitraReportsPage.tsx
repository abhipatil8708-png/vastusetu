import React, { useState } from 'react';
import { FileText, Search, Download } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EmptyState } from '../../components/common/EmptyState';
import { useApp } from '../../store/AppContext';
import { downloadCsv, formatCurrency, formatDateTime } from '../../lib/exportUtils';

export const FareMitraReportsPage: React.FC = () => {
  const { fareMitraRecords } = useApp();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const rows = fareMitraRecords.filter((r) => {
    const matchFilter = filter === 'all' || r.status === filter || (filter === 'flagged' && r.discrepancyFlagged);
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      r.referenceNumber.toLowerCase().includes(q) ||
      r.passengerLabel.toLowerCase().includes(q) ||
      (r.vehicleRegistration || '').toLowerCase().includes(q) ||
      r.destinationName.toLowerCase().includes(q);
    return matchFilter && matchSearch;
  });

  const handleExport = () => {
    downloadCsv(
      'vahanasetu-fare-mitra-reports.csv',
      ['Reference', 'Passenger', 'Desk', 'Pickup', 'Destination', 'Est Fare', 'Quoted Fare', 'Vehicle', 'Type', 'Discrepancy', 'Status', 'Created'],
      rows.map((r) => [
        r.referenceNumber,
        r.passengerLabel,
        r.locationName,
        r.pickupName,
        r.destinationName,
        r.estimatedFare,
        r.driverQuotedFare ?? '',
        r.vehicleRegistration ?? '',
        r.incidentType,
        r.discrepancyFlagged ? 'YES' : 'NO',
        r.status,
        r.createdAt,
      ])
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-navy">Submitted Assistance Reports</h2>
          <p className="text-sm text-slate-600">Track reference numbers, fare discrepancies, and escalations.</p>
        </div>
        <button type="button" onClick={handleExport} className="vs-btn-outline text-xs">
          <Download className="h-4 w-4" /> Export CSV
        </button>
      </div>

      <div className="vs-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <input
            className="vs-input pl-9"
            placeholder="Search reference, vehicle plate, or destination..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="vs-input sm:w-56" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All Records</option>
          <option value="flagged">Discrepancy Flagged</option>
          <option value="escalated_to_authority">Escalated to Authority</option>
          <option value="assisted">Routine Assisted</option>
        </select>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={FileText} title="No matching reports" description="Try clearing filters or record a new passenger assistance slip." />
      ) : (
        <div className="vs-card overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-navy text-white text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Ref #</th>
                <th className="px-4 py-3">Desk / Passenger</th>
                <th className="px-4 py-3">Route</th>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3 text-right">Est / Quoted</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-bold text-navy">{r.referenceNumber}</td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-navy">{r.passengerLabel}</p>
                    <p className="text-xs text-slate-500">{r.locationName}</p>
                  </td>
                  <td className="px-4 py-3">{r.pickupName} → {r.destinationName}</td>
                  <td className="px-4 py-3 font-mono text-xs">{r.vehicleRegistration || '—'}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatCurrency(r.estimatedFare)} /{' '}
                    <span className={r.discrepancyFlagged ? 'text-red-700 font-bold' : ''}>
                      {r.driverQuotedFare ? formatCurrency(r.driverQuotedFare) : '—'}
                    </span>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
