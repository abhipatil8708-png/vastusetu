import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  ShieldCheck,
  Clock,
  MessageSquareWarning,
  SearchCode,
  CheckCircle2,
  ArrowRight,
  Download,
  Map as MapIcon,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ComplaintHeatmapView } from '../../components/common/ComplaintHeatmapView';
import { aggregateComplaintHeatmap } from '../../lib/complaintHeatmap';
import {
  CategoryBarChart,
  StatusDonutChart,
  DisputeRefusalTrendChart,
} from '../../components/common/SimpleCharts';
import { useApp } from '../../store/AppContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';
import { computeDriverComplaintStats, countExpiringPermits } from '../../lib/ps6Logic';

export const AdminDashboard: React.FC = () => {
  const { drivers, trips, complaints, violations, inspections, auditLogs } = useApp();

  const metrics = useMemo(() => {
    const verified = drivers.filter((d) => d.verificationStatus === 'verified').length;
    const availableDrivers = drivers.filter((d) => d.verificationStatus === 'verified' && d.isAvailable).length;
    const pending = drivers.filter((d) => d.verificationStatus === 'pending').length;
    const rejected = drivers.filter((d) => d.verificationStatus === 'rejected').length;
    const suspended = drivers.filter((d) => d.verificationStatus === 'suspended').length;
    const activeTrips = trips.filter((t) => t.status === 'requested' || t.status === 'accepted' || t.status === 'in_progress').length;
    const completedTrips = trips.filter((t) => t.status === 'completed').length;
    const totalFareVolume = trips
      .filter((t) => t.status === 'completed')
      .reduce((sum, t) => sum + (t.finalFarePaid ?? t.estimatedFare), 0);
    const expiringPermits = countExpiringPermits(drivers, 30);
    const openViolations = violations.filter((v) => v.status !== 'resolved').length;
    const driverComplaintRows = computeDriverComplaintStats(drivers, complaints);
    const openInvestigations = complaints.filter(
      (c) => c.status === 'investigating' || c.status === 'under_review' || c.status === 'submitted'
    ).length;
    const resolved = complaints.filter((c) => c.status === 'resolved').length;

    const categoryColors: Record<string, string> = {
      overcharging: '#F28C28',
      refusal_of_service: '#DC2626',
      unsafe_driving: '#D97706',
      harassment: '#7C2D12',
      lost_property: '#183153',
      other: '#64748B',
    };
    const categoryCounts: Record<string, number> = {};
    for (const c of complaints) {
      categoryCounts[c.category] = (categoryCounts[c.category] || 0) + 1;
    }

    const categoryData = Object.entries(categoryCounts).map(([label, value]) => ({
      label: label.replace(/_/g, ' '),
      value,
      color: categoryColors[label] || '#183153',
    }));

    // Build honest 5-day rolling trend strictly from actual complaint timestamps
    const trendPoints = Array.from({ length: 5 }).map((_, idx) => {
      const daysBack = 4 - idx;
      const targetDate = new Date(Date.now() - daysBack * 86400000);
      const dayKey = targetDate.toISOString().slice(0, 10);
      const label = targetDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const dayItems = complaints.filter((c) => c.createdAt.slice(0, 10) === dayKey);
      return {
        label,
        disputes: dayItems.filter((c) => c.category === 'overcharging').length,
        refusals: dayItems.filter((c) => c.category === 'refusal_of_service').length,
      };
    });

    const heatmap = aggregateComplaintHeatmap(complaints);

    return {
      totalDrivers: drivers.length,
      verified,
      availableDrivers,
      pending,
      rejected,
      suspended,
      activeTrips,
      completedTrips,
      totalFareVolume,
      expiringPermits,
      openViolations,
      inspectionsCount: inspections.length,
      driverComplaintRows,
      totalComplaints: complaints.length,
      openInvestigations,
      resolved,
      categoryData,
      trendPoints,
      heatmap,
    };
  }, [drivers, trips, complaints, violations, inspections]);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Transport Authority Command Centre"
        description="Consolidated monitoring for driver verification, complaint triage, hotspots, and tariff compliance. All metrics computed from live app records (sample demo dataset)."
        badge="Executive View"
        breadcrumbs={[{ label: 'Authority' }, { label: 'Overview' }]}
        actions={
          <>
            <Link to="/admin/verification-requests" className="vs-btn-saffron text-xs py-2">
              Verification Queue ({metrics.pending})
            </Link>
            <Link to="/admin/reports" className="vs-btn-outline text-xs py-2">
              <Download className="h-3.5 w-3.5" /> Export Reports
            </Link>
          </>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard label="Registered Drivers" value={metrics.totalDrivers} icon={Users} accent="navy" />
        <StatCard label="Verified Vehicles" value={metrics.verified} icon={ShieldCheck} accent="green" />
        <StatCard label="Available Now" value={metrics.availableDrivers} icon={Users} accent="green" />
        <StatCard label="Pending Requests" value={metrics.pending} icon={Clock} accent="saffron" />
        <StatCard label="Open Investigations" value={metrics.openInvestigations} icon={SearchCode} accent="saffron" />
        <StatCard label="Resolved" value={metrics.resolved} icon={CheckCircle2} accent="green" />
      </div>

      {/* Operational & Compliance KPI Strip (PS 6 Module 8) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        <Link to="/admin/active-bookings" className="vs-card p-3.5 hover:border-navy transition">
          <p className="text-slate-500 font-semibold uppercase">Active Bookings</p>
          <p className="text-xl font-extrabold text-navy mt-0.5">{metrics.activeTrips}</p>
        </Link>
        <div className="vs-card p-3.5">
          <p className="text-slate-500 font-semibold uppercase">Completed Trips</p>
          <p className="text-xl font-extrabold text-indiaGreen-700 mt-0.5">{metrics.completedTrips}</p>
        </div>
        <div className="vs-card p-3.5">
          <p className="text-slate-500 font-semibold uppercase">Recorded Fare Volume</p>
          <p className="text-xl font-extrabold text-navy mt-0.5">{formatCurrency(metrics.totalFareVolume)}</p>
        </div>
        <Link to="/admin/qr-management" className="vs-card p-3.5 hover:border-amber-400 transition">
          <p className="text-slate-500 font-semibold uppercase">Permits/Ins ≤30d</p>
          <p className="text-xl font-extrabold text-amber-800 mt-0.5">{metrics.expiringPermits}</p>
        </Link>
        <Link to="/admin/violations" className="vs-card p-3.5 hover:border-red-300 transition">
          <p className="text-slate-500 font-semibold uppercase">Open Violations</p>
          <p className="text-xl font-extrabold text-red-700 mt-0.5">{metrics.openViolations}</p>
        </Link>
      </div>

      {/* Analytics Row: Trend Chart + Category Chart + Verification Donut */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5">
        <div className="min-w-0 overflow-hidden md:col-span-2 lg:col-span-5 vs-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <h3 className="font-bold text-navy text-sm truncate">Fare Dispute &amp; Refusal Trends (Last 5 Days)</h3>
            <span className="text-[11px] text-slate-500 shrink-0">Live counts</span>
          </div>
          <DisputeRefusalTrendChart points={metrics.trendPoints} />
        </div>

        <div className="min-w-0 overflow-hidden lg:col-span-4 vs-card p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <h3 className="font-bold text-navy text-sm truncate">Complaint Categories</h3>
            <Link to="/admin/complaints" className="text-[11px] font-semibold text-navy underline shrink-0">
              Details
            </Link>
          </div>
          <CategoryBarChart data={metrics.categoryData} />
        </div>

        <div className="min-w-0 overflow-hidden lg:col-span-3 vs-card p-5 space-y-3">
          <h3 className="font-bold text-navy text-sm truncate">Vehicle Approval Split</h3>
          <StatusDonutChart
            layout="vertical"
            centerLabel="Vehicles"
            centerValue={metrics.totalDrivers}
            segments={[
              { label: 'Verified', value: metrics.verified, color: '#138808' },
              { label: 'Pending', value: metrics.pending, color: '#F28C28' },
              { label: 'Rejected', value: metrics.rejected, color: '#DC2626' },
              { label: 'Suspended', value: metrics.suspended, color: '#64748B' },
            ]}
          />
        </div>
      </div>

      {/* Hotspot Map + Recent Administrative Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 vs-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-navy text-sm flex items-center gap-1.5">
              <MapIcon className="h-4 w-4 text-saffron-600" />
              Geographic Complaint Hotspot Map (Shivamogga)
            </h3>
            <Link to="/admin/hotspots" className="text-xs font-semibold text-navy hover:text-saffron-700 inline-flex items-center gap-1">
              Full map <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <ComplaintHeatmapView
            cells={metrics.heatmap.cells}
            complaints={complaints}
            heightClass="h-72"
            showMarkers={true}
          />
        </div>

        <div className="lg:col-span-5 vs-card overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-navy text-sm">Recent Administrative Activity</h3>
            <Link to="/admin/audit-logs" className="text-xs font-semibold text-navy hover:text-saffron-700 inline-flex items-center gap-1">
              Audit Logs <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-200 flex-1 overflow-y-auto max-h-80">
            {auditLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-navy">{log.action}</span>
                  <span className="text-slate-400 shrink-0">{formatDateTime(log.createdAt)}</span>
                </div>
                <p className="text-slate-700">{log.details}</p>
                <p className="text-slate-500">By: {log.actorName}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Driver-Wise Complaint Record Summary (PS 6 Module 8) */}
      {metrics.driverComplaintRows.length > 0 && (
        <div className="vs-card overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-navy text-sm">Driver-Wise Complaint Summary (Human Review Required)</h3>
            <Link to="/admin/violations" className="text-xs font-semibold text-navy hover:text-saffron-700">
              Violations Console
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="vs-table">
              <thead>
                <tr>
                  <th>Driver</th>
                  <th>Vehicle</th>
                  <th>Status</th>
                  <th>Total</th>
                  <th>Open</th>
                  <th>Overcharge</th>
                  <th>Refusal</th>
                </tr>
              </thead>
              <tbody>
                {metrics.driverComplaintRows.map((row) => (
                  <tr key={row.driverId}>
                    <td className="font-semibold text-navy">{row.driverName}</td>
                    <td className="font-mono text-xs">{row.vehicleRegistration}</td>
                    <td><StatusBadge status={row.verificationStatus} /></td>
                    <td className="font-bold">{row.totalComplaints}</td>
                    <td className="font-bold text-saffron-700">{row.openComplaints}</td>
                    <td>{row.overchargeCount}</td>
                    <td>{row.refusalCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Latest Complaints Queue Table */}
      <div className="vs-card overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-bold text-navy text-sm">Recent Complaints &amp; AI Triage Suggestions</h3>
          <Link to="/admin/complaints" className="text-xs font-semibold text-navy hover:text-saffron-700">
            Manage All
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="vs-table">
            <thead>
              <tr>
                <th>Ref #</th>
                <th>Vehicle</th>
                <th>Category</th>
                <th>Priority</th>
                <th>Status</th>
                <th>Suggested Dept (AI)</th>
              </tr>
            </thead>
            <tbody>
              {complaints.slice(0, 5).map((c) => (
                <tr key={c.id}>
                  <td className="font-mono font-bold text-navy">{c.referenceNumber}</td>
                  <td className="font-mono text-xs">{c.vehicleRegistration}</td>
                  <td className="capitalize">{c.category.replace(/_/g, ' ')}</td>
                  <td><StatusBadge status={c.priority} /></td>
                  <td><StatusBadge status={c.status} /></td>
                  <td className="text-xs text-slate-600">{c.analysis.aiSuggestedDepartment}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
