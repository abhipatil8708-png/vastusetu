import React from 'react';
import { Link } from 'react-router-dom';
import { HandHelping, AlertTriangle, FileText, Building2, ArrowRight } from 'lucide-react';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { useApp } from '../../store/AppContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export const FareMitraDashboard: React.FC = () => {
  const { currentUser, fareMitraRecords, fareMitraLocations } = useApp();

  const flagged = fareMitraRecords.filter((r) => r.discrepancyFlagged).length;
  const escalated = fareMitraRecords.filter((r) => r.status === 'escalated_to_authority').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-navy">
            Fare Mitra Helper Dashboard
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Welcome, {currentUser?.fullName}. Assist walk-in, elderly, and rural passengers with transparent fares.
          </p>
        </div>
        <Link to="/fare-mitra/assist" className="vs-btn-saffron">
          <HandHelping className="h-4 w-4" /> Open Elderly Assist Screen
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Passengers Assisted" value={fareMitraRecords.length} icon={HandHelping} accent="navy" />
        <StatCard label="Discrepancies Flagged" value={flagged} icon={AlertTriangle} accent="saffron" />
        <StatCard label="Escalated Cases" value={escalated} icon={FileText} accent="red" />
        <StatCard label="Active Mitra Desks" value={fareMitraLocations.filter((l) => l.isActive).length} icon={Building2} accent="green" />
      </div>

      <div className="vs-card overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-bold text-navy">Recent Assistance Records</h3>
          <Link to="/fare-mitra/reports" className="text-xs font-semibold text-navy hover:text-saffron-700 inline-flex items-center gap-1">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-100 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Ref #</th>
                <th className="px-4 py-2.5">Passenger</th>
                <th className="px-4 py-2.5">Route</th>
                <th className="px-4 py-2.5 text-right">Est. / Quoted</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {fareMitraRecords.slice(0, 6).map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono font-semibold text-navy">{rec.referenceNumber}</td>
                  <td className="px-4 py-3">{rec.passengerLabel}</td>
                  <td className="px-4 py-3 text-slate-700">{rec.pickupName} → {rec.destinationName}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <span className="font-semibold text-indiaGreen-700">{formatCurrency(rec.estimatedFare)}</span>
                    {rec.driverQuotedFare ? (
                      <span className={rec.discrepancyFlagged ? ' text-red-700 font-bold' : ' text-slate-600'}>
                        {' '}/ {formatCurrency(rec.driverQuotedFare)}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={rec.status} /></td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(rec.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
