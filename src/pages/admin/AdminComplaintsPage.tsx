import React, { useState } from 'react';
import { MessageSquareWarning, Sparkles, Search, ShieldCheck } from 'lucide-react';
import { OfficialGovtLogo } from '../../components/common/OfficialGovtLogo';
import { BrandEmblem } from '../../components/common/BrandEmblem';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { useApp } from '../../store/AppContext';
import { formatCurrency, formatDateTime } from '../../lib/exportUtils';
import type { Complaint, ComplaintCategory, ComplaintStatus, PriorityLevel } from '../../types';

export const AdminComplaintsPage: React.FC = () => {
  const { complaints, updateComplaintAdmin } = useApp();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<Complaint | null>(null);

  const [editStatus, setEditStatus] = useState<ComplaintStatus>('under_review');
  const [editPriority, setEditPriority] = useState<PriorityLevel>('medium');
  const [editCategory, setEditCategory] = useState<ComplaintCategory>('overcharging');
  const [editDept, setEditDept] = useState('');
  const [editAssignee, setEditAssignee] = useState('Inspector Venkatesh Rao');
  const [overrideNote, setOverrideNote] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');

  const filtered = complaints.filter((c) => {
    const matchStatus = statusFilter === 'all' || c.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      c.referenceNumber.toLowerCase().includes(q) ||
      c.vehicleRegistration.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  const openReview = (c: Complaint) => {
    setSelected(c);
    setEditStatus(c.status);
    setEditPriority(c.priority);
    setEditCategory(c.category);
    setEditDept(c.assignedDepartment || c.analysis.aiSuggestedDepartment);
    setEditAssignee(c.assignedTo || 'Inspector Venkatesh Rao');
    setOverrideNote(c.humanOverrideNote || '');
    setResolutionNotes(c.resolutionNotes || '');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    updateComplaintAdmin(selected.id, {
      status: editStatus,
      priority: editPriority,
      category: editCategory,
      assignedDepartment: editDept,
      assignedTo: editAssignee,
      humanOverrideNote: overrideNote,
      resolutionNotes,
    });
    setSelected(null);
  };

  return (
    <div className="space-y-5">
      <div className="vs-card p-4 flex flex-wrap items-center gap-3.5 border-l-4 border-l-navy">
        <div className="flex items-center gap-2.5 shrink-0">
          <OfficialGovtLogo size={42} className="rounded-full bg-white p-0.5" />
          <span className="h-8 w-px bg-slate-300" aria-hidden="true" />
          <BrandEmblem size={40} />
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-navy flex items-center gap-2">
            <MessageSquareWarning className="h-5 w-5 text-red-700" />
            <span>Complaint Management &amp; AI Triage Intelligence</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            AI classifies, summarizes, and highlights urgency indicators — <strong>human officials make every decision</strong> and can override AI suggestions anytime.
          </p>
        </div>
      </div>

      <div className="vs-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <input className="vs-input pl-9" placeholder="Search complaint ref, plate, or text..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="vs-input sm:w-52" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="investigating">Investigating</option>
          <option value="driver_responded">Driver Responded</option>
          <option value="resolved">Resolved</option>
          <option value="dismissed">Dismissed</option>
        </select>
      </div>

      <div className="space-y-4">
        {filtered.map((c) => (
          <div key={c.id} className="vs-card p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  {c.referenceNumber} • {formatDateTime(c.createdAt)} • Reporter: {c.reporterName} ({c.reporterRole})
                </p>
                <h3 className="font-bold text-navy text-base mt-0.5">
                  <span className="font-mono">{c.vehicleRegistration}</span>{' '}
                  {!c.isVehicleRegistered && (
                    <span className="text-[10px] rounded bg-red-100 text-red-700 px-1.5 py-0.5 uppercase ml-1">Unregistered</span>
                  )}{' '}
                  — <span className="capitalize">{c.category.replace(/_/g, ' ')}</span>
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={c.priority} />
                <StatusBadge status={c.status} />
                <button type="button" onClick={() => openReview(c)} className="vs-btn-primary text-xs py-1.5 px-3">
                  Review / Assign
                </button>
              </div>
            </div>

            <p className="text-sm text-slate-700">{c.description}</p>

            {(c.estimatedFare || c.quotedFare) && (
              <p className="text-xs text-slate-600">
                Fare check: Est. <strong>{c.estimatedFare ? formatCurrency(c.estimatedFare) : '—'}</strong> • Quoted <strong>{c.quotedFare ? formatCurrency(c.quotedFare) : '—'}</strong>
              </p>
            )}

            <div className="rounded-md bg-navy-50 border border-navy/15 p-3 text-xs space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-bold text-navy">
                  <Sparkles className="h-3.5 w-3.5 text-saffron-600" /> AI Analysis ({c.analysis.aiMode.toUpperCase()} — {Math.round(c.analysis.aiConfidence * 100)}% confidence)
                </span>
                <span className="text-slate-600">
                  Suggested Dept: <strong>{c.analysis.aiSuggestedDepartment}</strong>
                </span>
              </div>
              <p className="text-slate-700">Summary: {c.analysis.aiSummary}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {c.analysis.aiUrgencyIndicators.map((ind, idx) => (
                  <span key={idx} className="rounded bg-white border border-slate-300 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    {ind}
                  </span>
                ))}
              </div>
            </div>

            {c.driverResponse && (
              <div className="rounded-md bg-blue-50 border border-blue-200 p-3 text-xs text-blue-900">
                <strong>Driver Response / Appeal ({c.driverAppealStatus}):</strong> {c.driverResponse}
              </div>
            )}

            {c.humanReviewedBy && (
              <p className="text-[11px] text-indiaGreen-700 inline-flex items-center gap-1 font-semibold">
                <ShieldCheck className="h-3.5 w-3.5" /> Last human review by {c.humanReviewedBy} on {formatDateTime(c.humanReviewedAt)}
              </p>
            )}
          </div>
        ))}
      </div>

      <Modal open={Boolean(selected)} title={`Human Review & Assignment — ${selected?.referenceNumber || ''}`} onClose={() => setSelected(null)}>
        <form onSubmit={handleSave} className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="vs-label" htmlFor="ac-status">Status</label>
              <select id="ac-status" className="vs-input" value={editStatus} onChange={(e) => setEditStatus(e.target.value as ComplaintStatus)}>
                <option value="submitted">Submitted</option>
                <option value="under_review">Under Review</option>
                <option value="investigating">Investigating</option>
                <option value="driver_responded">Driver Responded</option>
                <option value="resolved">Resolved</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="ac-priority">Priority</label>
              <select id="ac-priority" className="vs-input" value={editPriority} onChange={(e) => setEditPriority(e.target.value as PriorityLevel)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className="vs-label" htmlFor="ac-cat">Category (override AI if needed)</label>
            <select id="ac-cat" className="vs-input" value={editCategory} onChange={(e) => setEditCategory(e.target.value as ComplaintCategory)}>
              <option value="overcharging">Overcharging</option>
              <option value="refusal_of_service">Refusal of Service</option>
              <option value="unsafe_driving">Unsafe Driving</option>
              <option value="harassment">Harassment</option>
              <option value="lost_property">Lost Property</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="vs-label" htmlFor="ac-dept">Assigned Department</label>
              <input id="ac-dept" className="vs-input" value={editDept} onChange={(e) => setEditDept(e.target.value)} />
            </div>
            <div>
              <label className="vs-label" htmlFor="ac-officer">Assigned Officer</label>
              <input id="ac-officer" className="vs-input" value={editAssignee} onChange={(e) => setEditAssignee(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="vs-label" htmlFor="ac-ovr">Human Review / Override Note</label>
            <textarea id="ac-ovr" rows={2} className="vs-input" value={overrideNote} onChange={(e) => setOverrideNote(e.target.value)} />
          </div>
          <div>
            <label className="vs-label" htmlFor="ac-res">Resolution Notes</label>
            <textarea id="ac-res" rows={2} className="vs-input" value={resolutionNotes} onChange={(e) => setResolutionNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSelected(null)} className="vs-btn-outline">Cancel</button>
            <button type="submit" className="vs-btn-primary">Save &amp; Write Audit Log</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
