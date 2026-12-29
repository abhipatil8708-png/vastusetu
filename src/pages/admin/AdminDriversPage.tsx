import React, { useState } from 'react';
import { UserCheck, Search, AlertTriangle, CheckCircle2, XCircle, Ban } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { useApp } from '../../store/AppContext';
import { daysUntil, formatDate } from '../../lib/exportUtils';
import type { Driver, VerificationStatus } from '../../types';

export const AdminDriversPage: React.FC = () => {
  const { drivers, adminUpdateDriverStatus, adminReviewDocument } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<Driver | null>(null);
  const [reason, setReason] = useState('');

  const filtered = drivers.filter((d) => {
    const matchStatus = statusFilter === 'all' || d.verificationStatus === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      d.fullName.toLowerCase().includes(q) ||
      d.vehicle.registrationNumber.toLowerCase().includes(q) ||
      d.licenseNumber.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const activeSelected = selected ? drivers.find((d) => d.id === selected.id) || null : null;

  const handleStatusChange = (driverId: string, status: VerificationStatus) => {
    adminUpdateDriverStatus(driverId, status, reason || undefined);
    setReason('');
    setSelected(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-navy flex items-center gap-2">
          <UserCheck className="h-6 w-6 text-saffron-600" />
          <span>Driver &amp; Vehicle Verification Queue</span>
        </h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Manually review submitted records and OCR flags before approving, rejecting, or suspending.
          Every action is written to the immutable audit log.
        </p>
      </div>

      <div className="vs-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <input
            className="vs-input pl-9"
            placeholder="Search driver name, KA-14 plate, or licence number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="vs-input sm:w-52" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="vs-card overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-navy text-white text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Driver</th>
              <th className="px-4 py-3">Vehicle Plate</th>
              <th className="px-4 py-3">Permit / Insurance Expiry</th>
              <th className="px-4 py-3">OCR Flags</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {filtered.map((d) => {
              const mismatchCount = d.documents.reduce((acc, doc) => acc + doc.ocrMismatchFlags.length, 0);
              const insDays = daysUntil(d.vehicle.insuranceExpiry) ?? 999;
              return (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-bold text-navy">{d.fullName}</p>
                    <p className="text-xs text-slate-500">{d.phone} • DL: {d.licenseNumber}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-mono font-bold text-navy">{d.vehicle.registrationNumber}</p>
                    <p className="text-xs text-slate-500">{d.vehicle.makeModel} ({d.vehicle.fuelType})</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p>Permit: {formatDate(d.vehicle.permitExpiry)}</p>
                    <p className={insDays <= 30 ? 'text-red-700 font-bold' : 'text-slate-600'}>
                      Insurance: {formatDate(d.vehicle.insuranceExpiry)} {insDays < 0 ? '(EXPIRED)' : insDays <= 30 ? `(${insDays}d)` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    {mismatchCount > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded bg-red-50 border border-red-200 px-2 py-0.5 text-xs font-bold text-red-700">
                        <AlertTriangle className="h-3.5 w-3.5" /> {mismatchCount} Flag(s)
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">None</span>
                    )}
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={d.verificationStatus} /></td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => setSelected(d)} className="vs-btn-outline text-xs py-1.5 px-3">
                      Review Docs
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal
        open={Boolean(activeSelected)}
        title={`Document & Identity Review — ${activeSelected?.vehicle.registrationNumber || ''}`}
        onClose={() => {
          setSelected(null);
          setReason('');
        }}
        maxWidthClass="max-w-2xl"
      >
        {activeSelected && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between bg-slate-50 p-3 rounded border">
              <div>
                <p className="font-bold text-navy">{activeSelected.fullName}</p>
                <p className="text-xs text-slate-600">DL: {activeSelected.licenseNumber} (exp {formatDate(activeSelected.licenseExpiry)})</p>
              </div>
              <StatusBadge status={activeSelected.verificationStatus} />
            </div>

            <div className="space-y-2">
              <h4 className="font-bold text-navy text-xs uppercase">Uploaded Documents ({activeSelected.documents.length})</h4>
              {activeSelected.documents.length === 0 && (
                <p className="text-xs text-slate-500">No documents uploaded yet.</p>
              )}
              {activeSelected.documents.map((doc) => (
                <div key={doc.id} className="rounded border border-slate-200 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold capitalize">{doc.documentType.replace(/_/g, ' ')} — <code className="text-xs">{doc.fileName}</code></span>
                    <StatusBadge status={doc.reviewStatus} />
                  </div>
                  {doc.ocrExtracted && <p className="text-xs text-slate-600">{doc.ocrExtracted.rawSummary}</p>}
                  {doc.ocrMismatchFlags.map((fl, i) => (
                    <p key={i} className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded p-2">
                      ⚠ {fl}
                    </p>
                  ))}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => adminReviewDocument(activeSelected.id, doc.id, 'approved', 'Manually verified')}
                      className="text-xs font-semibold text-indiaGreen-700 underline"
                    >
                      Mark Approved
                    </button>
                    <button
                      type="button"
                      onClick={() => adminReviewDocument(activeSelected.id, doc.id, 'rejected', 'Re-upload required')}
                      className="text-xs font-semibold text-red-700 underline"
                    >
                      Mark Rejected
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="vs-label" htmlFor="adm-reason">Authority Remarks (required for reject / suspend)</label>
              <textarea
                id="adm-reason"
                rows={2}
                className="vs-input"
                placeholder="Enter verification note or rejection reason..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-2 justify-end pt-2 border-t">
              <button
                type="button"
                onClick={() => handleStatusChange(activeSelected.id, 'verified')}
                className="vs-btn-green text-xs"
              >
                <CheckCircle2 className="h-4 w-4" /> Approve &amp; Verify
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange(activeSelected.id, 'rejected')}
                className="vs-btn-saffron text-xs"
              >
                <XCircle className="h-4 w-4" /> Reject
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange(activeSelected.id, 'suspended')}
                className="inline-flex items-center gap-1.5 rounded-md bg-red-700 px-3 py-2 text-xs font-semibold text-white hover:bg-red-800"
              >
                <Ban className="h-4 w-4" /> Suspend
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
