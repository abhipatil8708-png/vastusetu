import React, { useState } from 'react';
import { ShieldAlert, ClipboardCheck, Plus, CheckCircle2 } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { useApp } from '../../store/AppContext';
import { formatCurrency, formatDate, formatDateTime } from '../../lib/exportUtils';
import type {
  Inspection,
  InspectionResult,
  ViolationAction,
  ViolationSeverity,
  ViolationType,
} from '../../types';

export const AdminViolationsPage: React.FC = () => {
  const { drivers, complaints, violations, inspections, addViolation, updateViolationStatus, addInspection } = useApp();
  const [tab, setTab] = useState<'violations' | 'inspections'>('violations');
  const [vioOpen, setVioOpen] = useState(false);
  const [insOpen, setInsOpen] = useState(false);

  // Violation form
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [plate, setPlate] = useState('');
  const [complaintId, setComplaintId] = useState('');
  const [vioType, setVioType] = useState<ViolationType>('overcharging');
  const [severity, setSeverity] = useState<ViolationSeverity>('medium');
  const [actionTaken, setActionTaken] = useState<ViolationAction>('warning');
  const [fineAmount, setFineAmount] = useState('0');
  const [description, setDescription] = useState('');

  // Inspection form
  const [insDriverId, setInsDriverId] = useState(drivers[0]?.id || '');
  const [insDate, setInsDate] = useState(new Date().toISOString().slice(0, 10));
  const [meterStatus, setMeterStatus] = useState<Inspection['meterStatus']>('ok');
  const [permitStatus, setPermitStatus] = useState<Inspection['permitStatus']>('valid');
  const [insuranceStatus, setInsuranceStatus] = useState<Inspection['insuranceStatus']>('valid');
  const [fitnessStatus, setFitnessStatus] = useState<Inspection['fitnessStatus']>('valid');
  const [safetyOk, setSafetyOk] = useState(true);
  const [insResult, setInsResult] = useState<InspectionResult>('passed');
  const [insNotes, setInsNotes] = useState('');
  const [nextDue, setNextDue] = useState('');

  const handleSaveViolation = (e: React.FormEvent) => {
    e.preventDefault();
    const drv = drivers.find((d) => d.id === selectedDriverId);
    addViolation({
      driverId: drv?.id,
      driverName: drv?.fullName,
      vehicleId: drv?.vehicle.id,
      vehicleRegistration: (drv?.vehicle.registrationNumber || plate).trim().toUpperCase(),
      complaintId: complaintId || undefined,
      violationType: vioType,
      severity,
      actionTaken,
      description: description.trim(),
      fineAmount: Number(fineAmount) || 0,
      status: 'open',
    });
    setVioOpen(false);
    setDescription('');
    setFineAmount('0');
    setPlate('');
    setComplaintId('');
  };

  const handleSaveInspection = (e: React.FormEvent) => {
    e.preventDefault();
    const drv = drivers.find((d) => d.id === insDriverId);
    if (!drv) return;
    addInspection({
      driverId: drv.id,
      driverName: drv.fullName,
      vehicleId: drv.vehicle.id,
      vehicleRegistration: drv.vehicle.registrationNumber,
      inspectionDate: insDate,
      meterStatus,
      permitStatus,
      insuranceStatus,
      fitnessStatus,
      safetyItemsOk: safetyOk,
      result: insResult,
      notes: insNotes.trim() || undefined,
      nextDueDate: nextDue || undefined,
    });
    setInsOpen(false);
    setInsNotes('');
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Violations, Warnings & Vehicle Inspections"
        description="Human-reviewed Traffic Police enforcement log, meter calibration inspections, and permit compliance records."
        badge="PS 6 • Module 6"
        breadcrumbs={[{ label: 'Authority', to: '/admin' }, { label: 'Violations & Inspections' }]}
        actions={
          <>
            <button type="button" onClick={() => setVioOpen(true)} className="vs-btn-saffron text-xs py-2">
              <Plus className="h-3.5 w-3.5" /> Record Violation / Warning
            </button>
            <button type="button" onClick={() => setInsOpen(true)} className="vs-btn-primary text-xs py-2">
              <ClipboardCheck className="h-3.5 w-3.5" /> Log Inspection
            </button>
          </>
        }
      />

      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('violations')}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition ${
            tab === 'violations'
              ? 'border-saffron text-navy'
              : 'border-transparent text-slate-500 hover:text-navy'
          }`}
        >
          <ShieldAlert className="inline h-4 w-4 mr-1.5 text-red-700" />
          Violations &amp; Warnings ({violations.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('inspections')}
          className={`px-4 py-2.5 text-sm font-bold border-b-2 transition ${
            tab === 'inspections'
              ? 'border-saffron text-navy'
              : 'border-transparent text-slate-500 hover:text-navy'
          }`}
        >
          <ClipboardCheck className="inline h-4 w-4 mr-1.5 text-indiaGreen" />
          Vehicle Inspections ({inspections.length})
        </button>
      </div>

      {tab === 'violations' && (
        <div className="vs-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="vs-table">
              <thead>
                <tr>
                  <th>Ref #</th>
                  <th>Vehicle / Driver</th>
                  <th>Type</th>
                  <th>Action</th>
                  <th>Severity</th>
                  <th>Fine</th>
                  <th>Status</th>
                  <th>Manage</th>
                </tr>
              </thead>
              <tbody>
                {violations.map((v) => (
                  <tr key={v.id}>
                    <td className="font-mono font-bold text-navy text-xs">
                      {v.referenceNumber}
                      <p className="text-[10px] font-normal text-slate-400">{formatDateTime(v.issuedAt)}</p>
                    </td>
                    <td>
                      <p className="font-mono font-bold text-navy text-xs">{v.vehicleRegistration}</p>
                      <p className="text-xs text-slate-500">{v.driverName || 'Unregistered / External'}</p>
                    </td>
                    <td className="capitalize text-xs">{v.violationType.replace(/_/g, ' ')}</td>
                    <td className="capitalize text-xs font-semibold">{v.actionTaken.replace(/_/g, ' ')}</td>
                    <td><StatusBadge status={v.severity} /></td>
                    <td className="font-bold text-xs">{formatCurrency(v.fineAmount)}</td>
                    <td><StatusBadge status={v.status} /></td>
                    <td>
                      {v.status !== 'resolved' ? (
                        <button
                          type="button"
                          onClick={() => updateViolationStatus(v.id, 'resolved', 'Resolved after officer review.')}
                          className="rounded border border-indiaGreen/30 bg-indiaGreen-50 px-2 py-1 text-[11px] font-semibold text-indiaGreen-700 hover:bg-indiaGreen-100 inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="h-3 w-3" /> Resolve
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Closed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'inspections' && (
        <div className="vs-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="vs-table">
              <thead>
                <tr>
                  <th>Ref #</th>
                  <th>Date</th>
                  <th>Vehicle / Driver</th>
                  <th>Meter</th>
                  <th>Permit</th>
                  <th>Insurance</th>
                  <th>Result</th>
                  <th>Next Due</th>
                </tr>
              </thead>
              <tbody>
                {inspections.map((i) => (
                  <tr key={i.id}>
                    <td className="font-mono font-bold text-navy text-xs">{i.referenceNumber}</td>
                    <td className="text-xs">{formatDate(i.inspectionDate)}</td>
                    <td>
                      <p className="font-mono font-bold text-navy text-xs">{i.vehicleRegistration}</p>
                      <p className="text-xs text-slate-500">{i.driverName || '—'}</p>
                    </td>
                    <td className="capitalize text-xs">{i.meterStatus.replace(/_/g, ' ')}</td>
                    <td className="capitalize text-xs">{i.permitStatus.replace(/_/g, ' ')}</td>
                    <td className="capitalize text-xs">{i.insuranceStatus.replace(/_/g, ' ')}</td>
                    <td><StatusBadge status={i.result} /></td>
                    <td className="text-xs">{i.nextDueDate ? formatDate(i.nextDueDate) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Record Violation Modal */}
      <Modal open={vioOpen} title="Record Violation or Official Warning" onClose={() => setVioOpen(false)}>
        <form onSubmit={handleSaveViolation} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="vs-label" htmlFor="v-drv">Registered Driver (optional)</label>
              <select
                id="v-drv"
                className="vs-input"
                value={selectedDriverId}
                onChange={(e) => {
                  setSelectedDriverId(e.target.value);
                  const found = drivers.find((d) => d.id === e.target.value);
                  if (found) setPlate(found.vehicle.registrationNumber);
                }}
              >
                <option value="">-- Unregistered / Manual Plate --</option>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.vehicle.registrationNumber} — {d.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="v-plate">Vehicle Plate *</label>
              <input
                id="v-plate"
                required
                className="vs-input uppercase"
                placeholder="KA-14-..."
                value={plate}
                onChange={(e) => setPlate(e.target.value)}
              />
            </div>
            <div>
              <label className="vs-label" htmlFor="v-type">Violation Type</label>
              <select id="v-type" className="vs-input" value={vioType} onChange={(e) => setVioType(e.target.value as ViolationType)}>
                <option value="overcharging">Overcharging</option>
                <option value="refusal_of_service">Refusal of Service</option>
                <option value="expired_permit">Expired Permit</option>
                <option value="expired_insurance">Expired Insurance</option>
                <option value="uncalibrated_meter">Uncalibrated Meter</option>
                <option value="unsafe_driving">Unsafe Driving</option>
                <option value="missing_qr_display">Missing QR Display</option>
                <option value="document_mismatch">Document Mismatch</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="v-sev">Severity</label>
              <select id="v-sev" className="vs-input" value={severity} onChange={(e) => setSeverity(e.target.value as ViolationSeverity)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="v-act">Action Taken</label>
              <select id="v-act" className="vs-input" value={actionTaken} onChange={(e) => setActionTaken(e.target.value as ViolationAction)}>
                <option value="warning">Official Warning</option>
                <option value="notice">Show-Cause Notice</option>
                <option value="fine_recorded">Fine Recorded</option>
                <option value="suspension_recommended">Suspension Recommended (Human Review)</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="v-fine">Fine Amount (₹)</label>
              <input id="v-fine" type="number" min={0} className="vs-input" value={fineAmount} onChange={(e) => setFineAmount(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="vs-label" htmlFor="v-cmp">Link Complaint (optional)</label>
            <select id="v-cmp" className="vs-input" value={complaintId} onChange={(e) => setComplaintId(e.target.value)}>
              <option value="">None</option>
              {complaints.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.referenceNumber} — {c.vehicleRegistration} ({c.category})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="vs-label" htmlFor="v-desc">Officer Remarks *</label>
            <textarea id="v-desc" required rows={3} className="vs-input" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setVioOpen(false)} className="vs-btn-outline text-xs">Cancel</button>
            <button type="submit" className="vs-btn-saffron text-xs">Record Enforcement Entry</button>
          </div>
        </form>
      </Modal>

      {/* Log Inspection Modal */}
      <Modal open={insOpen} title="Log Vehicle & Meter Inspection" onClose={() => setInsOpen(false)}>
        <form onSubmit={handleSaveInspection} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="vs-label" htmlFor="i-drv">Vehicle / Driver *</label>
              <select id="i-drv" className="vs-input" value={insDriverId} onChange={(e) => setInsDriverId(e.target.value)}>
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.vehicle.registrationNumber} — {d.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="i-date">Inspection Date</label>
              <input id="i-date" type="date" className="vs-input" value={insDate} onChange={(e) => setInsDate(e.target.value)} />
            </div>
            <div>
              <label className="vs-label" htmlFor="i-meter">Meter Status</label>
              <select id="i-meter" className="vs-input" value={meterStatus} onChange={(e) => setMeterStatus(e.target.value as Inspection['meterStatus'])}>
                <option value="ok">OK &amp; Sealed</option>
                <option value="needs_calibration">Needs Calibration</option>
                <option value="tampered">Tampered</option>
                <option value="missing">Missing</option>
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="i-permit">Permit</label>
              <select id="i-permit" className="vs-input" value={permitStatus} onChange={(e) => setPermitStatus(e.target.value as Inspection['permitStatus'])}>
                <option value="valid">Valid</option>
                <option value="expiring_soon">Expiring Soon</option>
                <option value="expired">Expired</option>
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="i-ins">Insurance</label>
              <select id="i-ins" className="vs-input" value={insuranceStatus} onChange={(e) => setInsuranceStatus(e.target.value as Inspection['insuranceStatus'])}>
                <option value="valid">Valid</option>
                <option value="expiring_soon">Expiring Soon</option>
                <option value="expired">Expired</option>
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="i-fit">Fitness</label>
              <select id="i-fit" className="vs-input" value={fitnessStatus} onChange={(e) => setFitnessStatus(e.target.value as Inspection['fitnessStatus'])}>
                <option value="valid">Valid</option>
                <option value="expiring_soon">Expiring Soon</option>
                <option value="expired">Expired</option>
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="i-res">Overall Result</label>
              <select id="i-res" className="vs-input" value={insResult} onChange={(e) => setInsResult(e.target.value as InspectionResult)}>
                <option value="passed">Passed</option>
                <option value="warning">Warning / Follow-up</option>
                <option value="failed">Failed</option>
              </select>
            </div>
            <div>
              <label className="vs-label" htmlFor="i-next">Next Due Date</label>
              <input id="i-next" type="date" className="vs-input" value={nextDue} onChange={(e) => setNextDue(e.target.value)} />
            </div>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={safetyOk} onChange={(e) => setSafetyOk(e.target.checked)} />
            Safety reflectors, lights, horn &amp; QR card placement OK
          </label>
          <div>
            <label className="vs-label" htmlFor="i-notes">Inspection Notes</label>
            <textarea id="i-notes" rows={2} className="vs-input" value={insNotes} onChange={(e) => setInsNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setInsOpen(false)} className="vs-btn-outline text-xs">Cancel</button>
            <button type="submit" className="vs-btn-green text-xs">Save Inspection</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
