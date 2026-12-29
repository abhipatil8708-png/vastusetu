import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Map as MapIcon,
  MessageSquareWarning,
  AlertTriangle,
  Radio,
  Database,
  RefreshCw,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ComplaintHeatmapView } from '../../components/common/ComplaintHeatmapView';
import { useApp } from '../../store/AppContext';
import {
  DENSITY_STYLE,
  HEATMAP_CATEGORY_FILTERS,
  SHIVAMOGGA_HEATMAP_BOUNDS,
  aggregateComplaintHeatmap,
  matchesHeatmapCategory,
  type HeatmapCell,
} from '../../lib/complaintHeatmap';
import { fetchComplaintsFromSupabase } from '../../lib/supabaseDb';
import { isSupabaseConfigured } from '../../lib/supabase';
import { subscribeComplaintUpdates } from '../../lib/liveTrackingChannel';
import { formatDateTime } from '../../lib/exportUtils';
import type { Complaint, ComplaintStatus } from '../../types';

export const AdminHotspotMapPage: React.FC = () => {
  const {
    complaints: localComplaints,
    updateComplaintAdmin,
    mergeRemoteComplaint,
    mergeRemoteComplaintStatus,
  } = useApp();

  const [remoteComplaints, setRemoteComplaints] = useState<Complaint[] | null>(null);
  const [dataSourceLabel, setDataSourceLabel] = useState<'loading' | 'supabase' | 'demo_fallback'>(
    isSupabaseConfigured ? 'loading' : 'demo_fallback'
  );
  const [dbError, setDbError] = useState('');

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'investigating' | 'resolved'>('all');
  const [dateFilter, setDateFilter] = useState<'all' | '1d' | '7d' | '30d'>('all');
  const [showMarkers, setShowMarkers] = useState(true);
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [statusDraft, setStatusDraft] = useState<ComplaintStatus>('under_review');

  const loadFromSupabase = async () => {
    if (!isSupabaseConfigured) {
      setDataSourceLabel('demo_fallback');
      return;
    }
    setDataSourceLabel('loading');
    setDbError('');
    const res = await fetchComplaintsFromSupabase();
    if (res.ok) {
      setRemoteComplaints(res.complaints);
      setDataSourceLabel('supabase');
    } else {
      setRemoteComplaints(null);
      setDbError(res.error || 'Failed to read public.complaints');
      setDataSourceLabel('demo_fallback');
    }
  };

  useEffect(() => {
    loadFromSupabase();
  }, []);

  // Real-time updates when new complaints are registered or updated
  useEffect(() => {
    return subscribeComplaintUpdates((event) => {
      if (event.type === 'COMPLAINT_CREATED') {
        mergeRemoteComplaint(event.complaint);
        setRemoteComplaints((prev) =>
          prev ? [event.complaint, ...prev.filter((c) => c.id !== event.complaint.id)] : prev
        );
      } else if (event.type === 'COMPLAINT_UPDATED') {
        mergeRemoteComplaintStatus(event.complaintId, event.status);
        setRemoteComplaints((prev) =>
          prev
            ? prev.map((c) =>
                c.id === event.complaintId ? { ...c, status: event.status } : c
              )
            : prev
        );
      }
    });
  }, [mergeRemoteComplaint, mergeRemoteComplaintStatus]);

  const sourceComplaints =
    dataSourceLabel === 'supabase' && remoteComplaints ? remoteComplaints : localComplaints;

  const filtered = useMemo(() => {
    const now = Date.now();
    return sourceComplaints.filter((c) => {
      if (!matchesHeatmapCategory(c, categoryFilter)) return false;
      if (statusFilter === 'pending' && c.status !== 'submitted') return false;
      if (
        statusFilter === 'investigating' &&
        c.status !== 'under_review' &&
        c.status !== 'investigating'
      ) {
        return false;
      }
      if (statusFilter === 'resolved' && c.status !== 'resolved') return false;
      if (dateFilter !== 'all') {
        const days = dateFilter === '1d' ? 1 : dateFilter === '7d' ? 7 : 30;
        if (now - new Date(c.createdAt).getTime() > days * 86400000) return false;
      }
      return true;
    });
  }, [sourceComplaints, categoryFilter, statusFilter, dateFilter]);

  const heatmap = useMemo(() => aggregateComplaintHeatmap(filtered), [filtered]);

  const activeCell = selectedCell
    ? heatmap.cells.find((c) => c.id === selectedCell.id) || null
    : null;
  const activeComplaint = selectedComplaint
    ? sourceComplaints.find((c) => c.id === selectedComplaint.id) || null
    : null;

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Shivamogga Complaint Density Heatmap"
        description="Leaflet geographic aggregation across Shivamogga (6×6 uniform grid, ~1.7×1.8 km/cell). Blue strictly means no reported data — not proof an area has zero issues."
        badge="Police Priority View"
        breadcrumbs={[{ label: 'Authority', to: '/admin' }, { label: 'Complaint Heatmap' }]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadFromSupabase}
              className="vs-btn-outline text-xs py-1.5 px-3"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Refresh DB
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-indiaGreen-50 border border-indiaGreen/30 px-3 py-1 text-xs font-bold text-indiaGreen-700">
              <Radio className="h-3.5 w-3.5" /> Realtime Active
            </span>
          </div>
        }
      />

      {/* Honest Data Source Indicator */}
      <div
        className={`rounded-md border px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
          dataSourceLabel === 'supabase'
            ? 'bg-indiaGreen-50 border-indiaGreen/30 text-indiaGreen-800'
            : 'bg-amber-50 border-amber-300 text-amber-900'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <Database className="h-4 w-4 shrink-0" />
          {dataSourceLabel === 'supabase'
            ? `Live Supabase Data: reading ${remoteComplaints?.length ?? 0} real record(s) from public.complaints.`
            : dataSourceLabel === 'loading'
              ? 'Loading live complaints from Supabase...'
              : `Demo / Local Fallback Active${dbError ? ` (${dbError})` : ''}: showing local workspace records until Supabase migrations 001–007 are run.`}
        </span>
        <span className="font-semibold">
          Excluded (missing coordinates): <strong>{heatmap.excludedMissingCoordsCount}</strong>
          {heatmap.outsideBoundsCount > 0 && ` • Outside grid: ${heatmap.outsideBoundsCount}`}
        </span>
      </div>

      {/* Density Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        <StatCard label="Located Complaints" value={heatmap.locatedCount} icon={MessageSquareWarning} accent="navy" />
        <StatCard label="High Density (Red)" value={heatmap.highCount} icon={AlertTriangle} subtext="≥ 3 per zone" accent="red" />
        <StatCard label="Moderate (Yellow)" value={heatmap.moderateCount} icon={MapIcon} subtext="2 per zone" accent="saffron" />
        <StatCard label="Low Density (Green)" value={heatmap.lowCount} icon={MapIcon} subtext="1 per zone" accent="green" />
        <StatCard label="No Data Zones (Blue)" value={heatmap.noDataCount} icon={MapIcon} subtext="0 reported" accent="navy" />
      </div>

      {/* Category & Date Filters */}
      <div className="vs-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {([
              { id: 'all', label: 'All Statuses' },
              { id: 'pending', label: 'Pending' },
              { id: 'investigating', label: 'Investigating' },
              { id: 'resolved', label: 'Resolved' },
            ] as const).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                  statusFilter === pill.id
                    ? 'bg-navy text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              className="vs-input w-44 py-1.5 text-xs"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
            >
              {HEATMAP_CATEGORY_FILTERS.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
            <select
              className="vs-input w-36 py-1.5 text-xs"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as 'all' | '1d' | '7d' | '30d')}
              aria-label="Filter by date range"
            >
              <option value="all">All Dates</option>
              <option value="1d">Last 24 hrs</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>
            <label className="inline-flex items-center gap-1.5 font-semibold text-navy cursor-pointer px-2">
              <input
                type="checkbox"
                checked={showMarkers}
                onChange={(e) => setShowMarkers(e.target.checked)}
              />
              Show Pins
            </label>
          </div>
        </div>
      </div>

      {/* Main Leaflet Heatmap + Hotspot Details Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 vs-card p-4 min-w-0">
          <ComplaintHeatmapView
            cells={heatmap.cells}
            complaints={filtered}
            selectedCellId={activeCell?.id}
            showMarkers={showMarkers}
            onSelectCell={(cell) => {
              setSelectedCell(cell);
              setSelectedComplaint(null);
            }}
            onSelectComplaint={(cmp) => {
              setSelectedComplaint(cmp);
              setStatusDraft(cmp.status);
            }}
            heightClass="h-[460px] sm:h-[500px]"
          />
          <p className="mt-2 text-[11px] text-slate-500">
            Grid coverage: {SHIVAMOGGA_HEATMAP_BOUNDS.minLat}–{SHIVAMOGGA_HEATMAP_BOUNDS.maxLat}°N,{' '}
            {SHIVAMOGGA_HEATMAP_BOUNDS.minLng}–{SHIVAMOGGA_HEATMAP_BOUNDS.maxLng}°E ({SHIVAMOGGA_HEATMAP_BOUNDS.rows}×{SHIVAMOGGA_HEATMAP_BOUNDS.cols} zones).
            Blue zones indicate no recorded complaints in the selected filter — not proof that an area has no issues.
          </p>
        </div>

        {/* Zone / Complaint Inspector Panel */}
        <div className="lg:col-span-4 vs-card p-5 space-y-4 min-w-0">
          <h3 className="font-bold text-navy text-sm flex items-center gap-1.5 border-b pb-2">
            <MapIcon className="h-4 w-4 text-saffron-600" />
            {activeComplaint ? 'Complaint Details' : 'Selected Zone Details'}
          </h3>

          {activeComplaint ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-start justify-between gap-2">
                <span className="font-mono font-bold text-navy text-sm">{activeComplaint.referenceNumber}</span>
                <StatusBadge status={activeComplaint.status} />
              </div>
              <p className="font-semibold capitalize text-portalText">
                {activeComplaint.category.replace(/_/g, ' ')} &bull;{' '}
                <span className="font-mono">{activeComplaint.vehicleRegistration}</span>
              </p>
              <p className="text-slate-700 leading-relaxed">{activeComplaint.description}</p>
              <div className="rounded bg-slate-50 border p-2.5 space-y-1 text-slate-600">
                <p><strong>Address:</strong> {activeComplaint.address || activeComplaint.pickupLocation || 'Shivamogga'}</p>
                <p><strong>Registered:</strong> {formatDateTime(activeComplaint.createdAt)}</p>
              </div>
              <div className="flex gap-2 pt-2 border-t">
                <select
                  className="vs-input py-1.5 text-xs flex-1"
                  value={statusDraft}
                  onChange={(e) => setStatusDraft(e.target.value as ComplaintStatus)}
                >
                  <option value="submitted">Pending</option>
                  <option value="under_review">Under Review</option>
                  <option value="investigating">Investigating</option>
                  <option value="driver_responded">Driver Responded</option>
                  <option value="resolved">Resolved</option>
                  <option value="dismissed">Dismissed</option>
                </select>
                <button
                  type="button"
                  onClick={() => updateComplaintAdmin(activeComplaint.id, { status: statusDraft })}
                  className="vs-btn-primary text-xs py-1.5 px-3"
                >
                  Save
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSelectedComplaint(null)}
                className="text-xs font-semibold text-navy underline"
              >
                ← Back to Zone Summary
              </button>
            </div>
          ) : activeCell ? (
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-extrabold text-navy">{activeCell.label}</span>
                <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${DENSITY_STYLE[activeCell.level].badgeClass}`}>
                  {activeCell.count} complaint{activeCell.count === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-slate-600">
                <strong>Density:</strong> {DENSITY_STYLE[activeCell.level].label} ({DENSITY_STYLE[activeCell.level].thresholdText})
              </p>
              <p className="text-slate-500 font-mono text-[11px]">
                Center: {activeCell.centerLat}, {activeCell.centerLng}
              </p>

              {Object.keys(activeCell.categoryCounts).length > 0 && (
                <div className="rounded bg-slate-50 border p-2.5 space-y-1">
                  <p className="font-bold text-navy uppercase text-[10px]">Category Breakdown</p>
                  {Object.entries(activeCell.categoryCounts).map(([cat, cnt]) => (
                    <div key={cat} className="flex justify-between capitalize">
                      <span>{cat}</span>
                      <strong className="text-navy">{cnt}</strong>
                    </div>
                  ))}
                </div>
              )}

              {activeCell.complaints.length === 0 ? (
                <div className="rounded bg-blue-50 border border-blue-200 p-3 text-blue-900">
                  No reported complaints in this zone for the current filters. This indicates no recorded data — not proof that the area has no issues.
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {activeCell.complaints.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedComplaint(c);
                        setStatusDraft(c.status);
                      }}
                      className="w-full text-left rounded border border-slate-200 bg-white hover:border-saffron p-2.5 transition space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-navy">{c.referenceNumber}</span>
                        <StatusBadge status={c.status} />
                      </div>
                      <p className="capitalize font-semibold text-slate-700">{c.category.replace(/_/g, ' ')}</p>
                      <p className="text-slate-500 truncate">{c.description}</p>
                    </button>
                  ))}
                </div>
              )}
              <Link to="/admin/complaints" className="vs-btn-outline w-full text-xs py-2">
                Open Full Complaints Table
              </Link>
            </div>
          ) : (
            <p className="text-xs text-slate-500 py-8 text-center">
              Click any coloured grid zone (Red, Yellow, Green, or Blue) or pin on the Shivamogga map to inspect complaint density, categories, and individual records.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
