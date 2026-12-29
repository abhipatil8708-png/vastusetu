import React, { useState } from 'react';
import { Search, AlertTriangle } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { useApp } from '../../store/AppContext';
import { daysUntil, formatDate } from '../../lib/exportUtils';
import type { Driver } from '../../types';

export const AdminVehiclesPage: React.FC = () => {
  const { drivers } = useApp();
  const [search, setSearch] = useState('');
  const [fuelFilter, setFuelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selected, setSelected] = useState<Driver | null>(null);

  const filtered = drivers.filter((d) => {
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      d.vehicle.registrationNumber.toLowerCase().includes(q) ||
      d.vehicle.makeModel.toLowerCase().includes(q) ||
      d.fullName.toLowerCase().includes(q) ||
      d.vehicle.permitNumber.toLowerCase().includes(q);
    const matchFuel = fuelFilter === 'all' || d.vehicle.fuelType === fuelFilter;
    const matchStatus = statusFilter === 'all' || d.verificationStatus === statusFilter;
    return matchQ && matchFuel && matchStatus;
  });

  return (
    <div className="space-y-5 animate-fade-in">
      <PageHeader
        title="Vehicle Management Registry"
        description="Search registered auto-rickshaws, inspect permit/insurance validity, and track compliance statuses."
        breadcrumbs={[{ label: 'Authority', to: '/admin' }, { label: 'Vehicle Management' }]}
      />

      <div className="vs-card p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-3" />
          <input
            className="vs-input pl-9"
            placeholder="Search registration plate, model, permit #, or driver..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="vs-input md:w-40" value={fuelFilter} onChange={(e) => setFuelFilter(e.target.value)}>
          <option value="all">All Fuels</option>
          <option value="LPG">LPG</option>
          <option value="CNG">CNG</option>
          <option value="Electric">Electric</option>
          <option value="Petrol">Petrol</option>
        </select>
        <select className="vs-input md:w-44" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending</option>
          <option value="rejected">Rejected</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      <div className="vs-card overflow-x-auto">
        <table className="vs-table">
          <thead>
            <tr>
              <th>Registration #</th>
              <th>Make &amp; Model</th>
              <th>Owner / Driver</th>
              <th>Permit Expiry</th>
              <th>Insurance Expiry</th>
              <th>Status</th>
              <th className="text-right">Details</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((d) => {
              const insDays = daysUntil(d.vehicle.insuranceExpiry) ?? 999;
              const prmDays = daysUntil(d.vehicle.permitExpiry) ?? 999;
              return (
                <tr key={d.vehicle.id}>
                  <td className="font-mono font-bold text-navy">{d.vehicle.registrationNumber}</td>
                  <td>
                    <p className="font-medium text-portalText">{d.vehicle.makeModel}</p>
                    <p className="text-xs text-slate-500">{d.vehicle.fuelType} &bull; {d.vehicle.manufactureYear}</p>
                  </td>
                  <td>{d.fullName}</td>
                  <td className={`text-xs ${prmDays < 0 ? 'text-red-700 font-bold' : prmDays <= 30 ? 'text-amber-700 font-semibold' : ''}`}>
                    {formatDate(d.vehicle.permitExpiry)}
                  </td>
                  <td className={`text-xs ${insDays < 0 ? 'text-red-700 font-bold' : insDays <= 30 ? 'text-amber-700 font-semibold' : ''}`}>
                    {formatDate(d.vehicle.insuranceExpiry)}
                    {insDays <= 30 && <AlertTriangle className="inline h-3.5 w-3.5 ml-1" />}
                  </td>
                  <td><StatusBadge status={d.verificationStatus} /></td>
                  <td className="text-right">
                    <button type="button" onClick={() => setSelected(d)} className="vs-btn-outline text-xs py-1.5 px-3">
                      View
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Modal open={Boolean(selected)} title={`Vehicle Dossier — ${selected?.vehicle.registrationNumber || ''}`} onClose={() => setSelected(null)}>
        {selected && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 border rounded p-3"><p className="text-[11px] uppercase text-slate-500 font-semibold">Driver</p><p className="font-bold text-navy">{selected.fullName}</p></div>
              <div className="bg-slate-50 border rounded p-3"><p className="text-[11px] uppercase text-slate-500 font-semibold">Badge</p><p className="font-bold text-navy">{selected.badgeNumber || 'Unassigned'}</p></div>
              <div className="bg-slate-50 border rounded p-3"><p className="text-[11px] uppercase text-slate-500 font-semibold">Permit #</p><p className="font-mono font-semibold text-navy">{selected.vehicle.permitNumber}</p></div>
              <div className="bg-slate-50 border rounded p-3"><p className="text-[11px] uppercase text-slate-500 font-semibold">Insurance Policy</p><p className="font-mono font-semibold text-navy">{selected.vehicle.insurancePolicyNumber}</p></div>
              <div className="bg-slate-50 border rounded p-3"><p className="text-[11px] uppercase text-slate-500 font-semibold">Fitness Expiry</p><p className="font-semibold text-navy">{formatDate(selected.vehicle.fitnessExpiry)}</p></div>
              <div className="bg-slate-50 border rounded p-3"><p className="text-[11px] uppercase text-slate-500 font-semibold">Meter Calibrated</p><p className="font-semibold text-navy">{formatDate(selected.vehicle.meterCalibratedAt)}</p></div>
            </div>
            <p className="text-xs text-slate-500">QR Token: <code>{selected.vehicle.qrCodeToken}</code></p>
          </div>
        )}
      </Modal>
    </div>
  );
};
