import React from 'react';
import { Download, Printer, FileSpreadsheet } from 'lucide-react';
import { OfficialGovtLogo } from '../../components/common/OfficialGovtLogo';
import { BrandEmblem } from '../../components/common/BrandEmblem';
import { useApp } from '../../store/AppContext';
import { downloadCsv } from '../../lib/exportUtils';

export const AdminReportsPage: React.FC = () => {
  const { drivers, trips, complaints, violations, inspections, fareMitraRecords, auditLogs } = useApp();

  const exportDrivers = () =>
    downloadCsv(
      'vahanasetu-drivers-registry.csv',
      ['Driver Name', 'Phone', 'Licence', 'Plate', 'Model', 'Fuel', 'Status', 'Badge', 'Permit Expiry', 'Insurance Expiry'],
      drivers.map((d) => [
        d.fullName,
        d.phone,
        d.licenseNumber,
        d.vehicle.registrationNumber,
        d.vehicle.makeModel,
        d.vehicle.fuelType,
        d.verificationStatus,
        d.badgeNumber || '',
        d.vehicle.permitExpiry,
        d.vehicle.insuranceExpiry,
      ])
    );

  const exportComplaints = () =>
    downloadCsv(
      'vahanasetu-complaints.csv',
      ['Ref', 'Vehicle', 'Registered', 'Category', 'Priority', 'Status', 'Est Fare', 'Quoted Fare', 'AI Dept', 'AI Confidence', 'Created'],
      complaints.map((c) => [
        c.referenceNumber,
        c.vehicleRegistration,
        c.isVehicleRegistered ? 'YES' : 'NO',
        c.category,
        c.priority,
        c.status,
        c.estimatedFare ?? '',
        c.quotedFare ?? '',
        c.analysis.aiSuggestedDepartment,
        c.analysis.aiConfidence,
        c.createdAt,
      ])
    );

  const exportFareMitra = () =>
    downloadCsv(
      'vahanasetu-fare-mitra.csv',
      ['Ref', 'Desk', 'Passenger', 'Pickup', 'Destination', 'Est Fare', 'Quoted Fare', 'Discrepancy', 'Status', 'Created'],
      fareMitraRecords.map((r) => [
        r.referenceNumber,
        r.locationName,
        r.passengerLabel,
        r.pickupName,
        r.destinationName,
        r.estimatedFare,
        r.driverQuotedFare ?? '',
        r.discrepancyFlagged ? 'YES' : 'NO',
        r.status,
        r.createdAt,
      ])
    );

  const exportAudit = () =>
    downloadCsv(
      'vahanasetu-audit-logs.csv',
      ['Timestamp', 'Actor', 'Role', 'Action', 'Entity Type', 'Entity ID', 'Details'],
      auditLogs.map((a) => [a.createdAt, a.actorName, a.actorRole, a.action, a.entityType, a.entityId, a.details])
    );

  const exportTrips = () =>
    downloadCsv(
      'vahanasetu-trips-prepaid.csv',
      ['Ref', 'Type', 'Counter', 'Pickup', 'Destination', 'Distance km', 'Est Fare', 'Final Fare', 'Status', 'Created'],
      trips.map((t) => [
        t.referenceCode,
        t.isPrepaid ? 'PREPAID' : 'STANDARD',
        t.prepaidCounterName || '',
        t.pickupName,
        t.destinationName,
        t.distanceKm,
        t.estimatedFare,
        t.finalFarePaid ?? '',
        t.bookingState || t.status,
        t.createdAt,
      ])
    );

  const exportViolations = () =>
    downloadCsv(
      'vahanasetu-violations.csv',
      ['Ref', 'Vehicle', 'Driver', 'Type', 'Severity', 'Action', 'Fine', 'Status', 'Issued By', 'Issued At'],
      violations.map((v) => [
        v.referenceNumber,
        v.vehicleRegistration,
        v.driverName || '',
        v.violationType,
        v.severity,
        v.actionTaken,
        v.fineAmount,
        v.status,
        v.issuedByName || '',
        v.issuedAt,
      ])
    );

  const exportInspections = () =>
    downloadCsv(
      'vahanasetu-inspections.csv',
      ['Ref', 'Date', 'Vehicle', 'Driver', 'Meter', 'Permit', 'Insurance', 'Fitness', 'Result', 'Next Due'],
      inspections.map((i) => [
        i.referenceNumber,
        i.inspectionDate,
        i.vehicleRegistration,
        i.driverName || '',
        i.meterStatus,
        i.permitStatus,
        i.insuranceStatus,
        i.fitnessStatus,
        i.result,
        i.nextDueDate || '',
      ])
    );

  const reports = [
    { title: 'Driver & Vehicle Registry', count: `${drivers.length} records`, desc: 'Verification statuses, permit/insurance expiry dates, badges.', action: exportDrivers },
    { title: 'Trips & Prepaid Counter Slips', count: `${trips.length} records`, desc: 'All standard and prepaid trips, fares, distances, and statuses.', action: exportTrips },
    { title: 'Complaints & AI Triage Log', count: `${complaints.length} records`, desc: 'Categories, priorities, fare comparisons, and human-reviewed departments.', action: exportComplaints },
    { title: 'Violations & Warnings Register', count: `${violations.length} records`, desc: 'Traffic Police enforcement actions, warnings, notices, and fines.', action: exportViolations },
    { title: 'Vehicle & Meter Inspections', count: `${inspections.length} records`, desc: 'Meter calibration seals, permit/insurance checks, and re-inspection dates.', action: exportInspections },
    { title: 'Fare Mitra Assistance Slips', count: `${fareMitraRecords.length} records`, desc: 'Elderly & walk-in passenger assistance records and flagged discrepancies.', action: exportFareMitra },
    { title: 'Administrative Audit Logs', count: `${auditLogs.length} entries`, desc: 'Immutable log of driver approvals, QR revocations, complaints, and tariff changes.', action: exportAudit },
  ];

  return (
    <div className="space-y-6">
      <div className="vs-card p-4 flex flex-wrap items-center justify-between gap-4 border-b-2 border-b-navy">
        <div className="flex items-center gap-3">
          <OfficialGovtLogo size={46} className="rounded-full bg-white p-0.5" />
          <span className="h-9 w-px bg-slate-300" aria-hidden="true" />
          <BrandEmblem size={44} />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              VahanaSetu &bull; Traffic Police / Transport Authority
            </p>
            <h2 className="text-xl font-bold text-navy flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-indiaGreen" />
              <span>Exportable Official Reports</span>
            </h2>
          </div>
        </div>
        <button type="button" onClick={() => window.print()} className="vs-btn-outline text-xs no-print">
          <Printer className="h-4 w-4" /> Print Summary
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {reports.map((r) => (
          <div key={r.title} className="vs-card p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-bold text-navy text-base">{r.title}</h3>
              <span className="rounded bg-navy-50 px-2 py-0.5 text-xs font-bold text-navy">{r.count}</span>
            </div>
            <p className="text-sm text-slate-600 flex-1">{r.desc}</p>
            <button type="button" onClick={r.action} className="vs-btn-primary text-xs self-start">
              <Download className="h-4 w-4" /> Export CSV
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
