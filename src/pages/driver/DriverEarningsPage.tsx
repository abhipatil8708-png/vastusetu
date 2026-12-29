import React from 'react';
import { Wallet, Star, TrendingUp } from 'lucide-react';
import { StatCard } from '../../components/common/StatCard';
import { useApp } from '../../store/AppContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';

export const DriverEarningsPage: React.FC = () => {
  const { currentUser, drivers, trips } = useApp();
  const driver = drivers.find((d) => d.profileId === currentUser?.id);
  const completed = driver
    ? trips.filter((t) => t.driverId === driver.id && t.status === 'completed')
    : [];

  const totalEarnings = completed.reduce((sum, t) => sum + (t.finalFarePaid ?? t.estimatedFare), 0);
  const avgFare = completed.length > 0 ? totalEarnings / completed.length : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
          <Wallet className="h-6 w-6 text-indiaGreen" />
          <span>Earnings &amp; Passenger Feedback</span>
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">Calculated objectively from verified completed trip records.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Total Trip Earnings" value={formatCurrency(totalEarnings)} icon={Wallet} accent="green" />
        <StatCard label="Average Fare / Trip" value={formatCurrency(avgFare)} icon={TrendingUp} accent="navy" />
        <StatCard
          label="Verified Rating"
          value={driver && driver.ratingSummary.count > 0 ? `${driver.ratingSummary.avg} ★` : '—'}
          icon={Star}
          subtext={`${driver?.ratingSummary.count || 0} ratings`}
          accent="saffron"
        />
      </div>

      <div className="vs-card overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 font-bold text-navy">
          Trip Earnings &amp; Feedback Ledger
        </div>
        <div className="divide-y divide-slate-200">
          {completed.map((tr) => (
            <div key={tr.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-sm text-navy">{tr.pickupName} → {tr.destinationName}</p>
                <p className="text-xs text-slate-500">{formatDateTime(tr.completedAt || tr.createdAt)} • {tr.distanceKm} km</p>
                {tr.passengerFeedback && (
                  <p className="text-xs italic text-slate-700 mt-1">"{tr.passengerFeedback}"</p>
                )}
              </div>
              <div className="text-right shrink-0">
                <p className="font-bold text-indiaGreen-700 text-base">{formatCurrency(tr.finalFarePaid ?? tr.estimatedFare)}</p>
                {tr.passengerRating && (
                  <p className="text-xs font-semibold text-saffron-700">{tr.passengerRating} ★</p>
                )}
              </div>
            </div>
          ))}
          {completed.length === 0 && (
            <p className="p-5 text-sm text-slate-500">No completed trips recorded yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};
